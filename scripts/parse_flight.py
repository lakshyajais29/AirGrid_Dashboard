#!/usr/bin/env python3
"""
AirGrid Drone Flight CSV Parser
================================
Parses raw drone sensor logs into GeoJSON for the AirGrid OS dashboard.

Usage:
  python3 parse_flight.py <csv_path> [output_geojson_path] [output_summary_path]

Column layout (by index, not header name):
  0: Millis   1: Latitude   2: Longitude   3: Altitude(raw)   4: Satellites
  5: MQ135_Raw (NH3/NOx/Benzene/CO2)       6: MQ9_Raw (CO/combustible gas)
  7: Temperature(°C)        8: Humidity(%)        9: extra (ignore)

Delimiter rows: first 3 columns are -1,-1,-1 or -9,-9,-9
  col[3] = mq135_baseline (clean-air calibration Ro)
  col[4] = mq9_baseline
"""

import sys
import json
import math
import warnings
import numpy as np
import pandas as pd
from pathlib import Path

warnings.filterwarnings("ignore")

# ── H3 spatial gridding ───────────────────────────────────────────────────
try:
    import h3
    H3_AVAILABLE = True
    # h3 v4 API: h3.latlng_to_cell(lat, lng, res)
    def latlng_to_h3(lat, lng, res=14):
        return h3.latlng_to_cell(lat, lng, res)
except ImportError:
    H3_AVAILABLE = False
    def latlng_to_h3(lat, lng, res=14):
        # Fallback: encode as rounded coordinate string
        return f"{round(lat,5)},{round(lng,5)}"

# ── DBSCAN clustering ─────────────────────────────────────────────────────
try:
    from sklearn.cluster import DBSCAN
    SKLEARN_AVAILABLE = True
except ImportError:
    SKLEARN_AVAILABLE = False

# ═══════════════════════════════════════════════════════════════════════════
# SENSOR CALIBRATION HELPERS
# ═══════════════════════════════════════════════════════════════════════════

def temp_hum_correction_factors(temp_c: float, humidity_pct: float):
    """
    Temperature and humidity correction factors for MQ sensors.
    Returns (temp_factor, hum_factor) used as: corrected = raw / (tf * hf)
    """
    temp_factor = -0.01223 * temp_c + 1.30435
    hum_factor  = -0.00609 * humidity_pct + 1.50926
    return temp_factor, hum_factor


def mq135_to_ppm(raw: float, baseline: float, temp_c: float, humidity: float) -> float:
    """
    MQ135 → estimated equivalent CO2-class pollution PPM.
    Curve fit: ppm = 116.602 * (Rs/Ro)^(-2.769)  where Rs = corrected raw, Ro = baseline.
    """
    tf, hf = temp_hum_correction_factors(temp_c, humidity)
    correction = tf * hf
    if correction <= 0:
        correction = 1.0
    rs = raw / correction        # temperature/humidity corrected reading (Rs proxy)
    ro = baseline                # clean-air baseline (Ro)
    if ro <= 0 or rs <= 0:
        return 0.0
    ratio = rs / ro              # Rs/Ro
    ppm = 116.602 * (ratio ** -2.769)
    return max(0.0, ppm)


def mq9_to_ppm(raw: float, baseline: float, temp_c: float, humidity: float) -> float:
    """
    MQ9 → estimated CO PPM.
    Curve fit: ppm = 200.0 * (Rs/Ro)^(-1.522)  where Rs = corrected raw, Ro = baseline.
    """
    tf, hf = temp_hum_correction_factors(temp_c, humidity)
    correction = tf * hf
    if correction <= 0:
        correction = 1.0
    rs = raw / correction
    ro = baseline
    if ro <= 0 or rs <= 0:
        return 0.0
    ratio = rs / ro
    ppm = 200.0 * (ratio ** -1.522)
    return max(0.0, ppm)


# ═══════════════════════════════════════════════════════════════════════════
# AQI CALCULATION  (US EPA standard breakpoints)
# ═══════════════════════════════════════════════════════════════════════════

# CO AQI breakpoints (8-hr avg, PPM)
CO_BREAKPOINTS = [
    (0.0,   4.4,   0,  50),
    (4.5,   9.4,  51, 100),
    (9.5,  12.4, 101, 150),
    (12.5, 15.4, 151, 200),
    (15.5, 30.4, 201, 300),
    (30.5, 40.4, 301, 400),
    (40.5, 50.4, 401, 500),
]

# CO2 AQI breakpoints (simplified / non-EPA, for indoor air quality)
CO2_BREAKPOINTS = [
    (0.0,    0.5,   0,  50),   # formula gives tiny ppm in clean air
    (0.5,    1.0,  51, 100),
    (1.0,    5.0, 101, 150),
    (5.0,   20.0, 151, 200),
    (20.0, 100.0, 201, 300),
    (100.0, 500.0, 301, 500),
]


def _linear_aqi(c_lo, c_hi, i_lo, i_hi, c):
    return round(((i_hi - i_lo) / (c_hi - c_lo)) * (c - c_lo) + i_lo)


def ppm_to_aqi_co(ppm: float) -> int:
    ppm = max(0.0, ppm)
    for c_lo, c_hi, i_lo, i_hi in CO_BREAKPOINTS:
        if c_lo <= ppm <= c_hi:
            return _linear_aqi(c_lo, c_hi, i_lo, i_hi, ppm)
    return 500 if ppm > 50.4 else 0


def ppm_to_aqi_co2(ppm: float) -> int:
    ppm = max(0.0, ppm)
    for c_lo, c_hi, i_lo, i_hi in CO2_BREAKPOINTS:
        if c_lo <= ppm <= c_hi:
            return _linear_aqi(c_lo, c_hi, i_lo, i_hi, ppm)
    return 500 if ppm > 500 else 0


def combined_aqi(mq135_ppm: float, mq9_ppm: float) -> int:
    """Combine CO2 and CO AQI — return the dominant (max) value."""
    aqi_co2 = ppm_to_aqi_co2(mq135_ppm)
    aqi_co  = ppm_to_aqi_co(mq9_ppm)
    return max(aqi_co2, aqi_co)


# ═══════════════════════════════════════════════════════════════════════════
# CSV PARSING
# ═══════════════════════════════════════════════════════════════════════════

def is_delimiter_row(row_vals) -> bool:
    """Check if the first 3 numeric values are -1 or -9 (flight break markers)."""
    try:
        v0, v1, v2 = float(row_vals[0]), float(row_vals[1]), float(row_vals[2])
        return (v0 in (-1, -9)) and (v1 in (-1, -9)) and (v2 in (-1, -9))
    except (ValueError, IndexError):
        return False


def is_header_row(row_vals) -> bool:
    """Detect repeated header rows (non-numeric first column)."""
    try:
        float(row_vals[0])
        return False
    except (ValueError, IndexError):
        return True


def parse_csv(csv_path: str):
    """
    Parse the drone CSV into a list of flight sessions.

    Returns:
        sessions: list of dicts, each with:
          'flight_id': int (1-indexed)
          'mq135_baseline': float
          'mq9_baseline': float
          'rows': list of dicts (one per valid data row)
    """
    sessions = []
    current_session = None
    current_baseline = {"mq135": None, "mq9": None}

    with open(csv_path, "r", encoding="utf-8-sig") as f:
        raw_lines = f.readlines()

    for line in raw_lines:
        line = line.strip()
        if not line:
            continue

        parts = [p.strip() for p in line.split(",")]

        # Skip header rows
        if is_header_row(parts):
            continue

        # Check for delimiter row (flight boundary)
        if is_delimiter_row(parts):
            # Save current session if open
            if current_session is not None and len(current_session["rows"]) > 0:
                sessions.append(current_session)

            # Extract baselines from delimiter col[3] and col[4]
            try:
                b135 = float(parts[3]) if len(parts) > 3 and parts[3] not in ("", "-9") else None
                b9   = float(parts[4]) if len(parts) > 4 and parts[4] not in ("", "-9") else None
            except (ValueError, IndexError):
                b135 = b9 = None

            if b135 is not None and b9 is not None:
                current_baseline = {"mq135": b135, "mq9": b9}

            # Start new session
            current_session = {
                "flight_id":      len(sessions) + 1,
                "mq135_baseline": current_baseline.get("mq135"),
                "mq9_baseline":   current_baseline.get("mq9"),
                "rows":           [],
                "alt_zero":       None,   # first valid altitude in this session
            }
            continue

        # Parse data row
        if current_session is None:
            # Data before any delimiter — treat as session 1 with no baseline
            current_session = {
                "flight_id":      1,
                "mq135_baseline": current_baseline.get("mq135", 1.0),
                "mq9_baseline":   current_baseline.get("mq9",   1.0),
                "rows":           [],
                "alt_zero":       None,
            }

        try:
            millis   = float(parts[0])
            lat      = float(parts[1])
            lon      = float(parts[2])
            alt_raw  = float(parts[3])
            sats     = int(float(parts[4]))  if len(parts) > 4 else 0
            mq135    = float(parts[5])       if len(parts) > 5 else 0.0
            mq9      = float(parts[6])       if len(parts) > 6 else 0.0
            temp_c   = float(parts[7])       if len(parts) > 7 else 25.0
            humidity = float(parts[8])       if len(parts) > 8 else 60.0
        except (ValueError, IndexError):
            continue  # skip malformed rows

        # Sanity check: valid GPS
        if not (-90 <= lat <= 90 and -180 <= lon <= 180):
            continue

        # Altitude zeroing: subtract first valid altitude
        if current_session["alt_zero"] is None:
            current_session["alt_zero"] = alt_raw
        zeroed_alt = alt_raw - current_session["alt_zero"]

        current_session["rows"].append({
            "millis":    millis,
            "lat":       lat,
            "lon":       lon,
            "alt_raw":   alt_raw,
            "altitude":  round(zeroed_alt, 2),
            "satellites": sats,
            "mq135_raw": mq135,
            "mq9_raw":   mq9,
            "temp_c":    temp_c,
            "humidity":  humidity,
        })

    # Close final session
    if current_session is not None and len(current_session["rows"]) > 0:
        sessions.append(current_session)

    return sessions


# ═══════════════════════════════════════════════════════════════════════════
# MAIN PROCESSING
# ═══════════════════════════════════════════════════════════════════════════

def process_sessions(sessions):
    """Calibrate, compute PPM/AQI, assign H3 cells for all sessions."""
    all_points = []

    for session in sessions:
        b135 = session["mq135_baseline"] or 1.0
        b9   = session["mq9_baseline"]   or 1.0
        fid  = session["flight_id"]

        for row in session["rows"]:
            mq135_ppm = mq135_to_ppm(row["mq135_raw"], b135, row["temp_c"], row["humidity"])
            mq9_ppm   = mq9_to_ppm(  row["mq9_raw"],   b9,   row["temp_c"], row["humidity"])
            aqi       = combined_aqi(mq135_ppm, mq9_ppm)
            h3_cell   = latlng_to_h3(row["lat"], row["lon"], 14)

            # Calibrated (raw - baseline)
            mq135_cal = max(0.0, row["mq135_raw"] - b135)
            mq9_cal   = max(0.0, row["mq9_raw"]   - b9)

            all_points.append({
                "flight_id":  fid,
                "millis":     row["millis"],
                "lat":        row["lat"],
                "lon":        row["lon"],
                "altitude":   row["altitude"],
                "alt_raw":    row["alt_raw"],
                "temperature": row["temp_c"],
                "humidity":   row["humidity"],
                "mq135_raw":  row["mq135_raw"],
                "mq9_raw":    row["mq9_raw"],
                "mq135_cal":  round(mq135_cal, 2),
                "mq9_cal":    round(mq9_cal, 2),
                "mq135_ppm":  round(mq135_ppm, 4),
                "mq9_ppm":    round(mq9_ppm, 3),
                "aqi":        aqi,
                "h3_cell":    h3_cell,
                "is_hotspot": False,  # updated later
            })

    return all_points


def spatial_grid_average(points):
    """Average readings within the same H3 cell, return per-cell summary."""
    cells = {}
    for p in points:
        cell = p["h3_cell"]
        if cell not in cells:
            cells[cell] = {"points": [], "lats": [], "lons": [], "aqis": [], "mq135": [], "mq9": []}
        cells[cell]["points"].append(p)
        cells[cell]["lats"].append(p["lat"])
        cells[cell]["lons"].append(p["lon"])
        cells[cell]["aqis"].append(p["aqi"])
        cells[cell]["mq135"].append(p["mq135_ppm"])
        cells[cell]["mq9"].append(p["mq9_ppm"])

    summaries = {}
    for cell, data in cells.items():
        summaries[cell] = {
            "avg_lat":     np.mean(data["lats"]),
            "avg_lon":     np.mean(data["lons"]),
            "avg_aqi":     float(np.mean(data["aqis"])),
            "avg_mq135":   float(np.mean(data["mq135"])),
            "avg_mq9":     float(np.mean(data["mq9"])),
            "point_count": len(data["points"]),
        }
    return summaries


def detect_hotspots(points, eps=0.00005, min_samples=3, aqi_threshold=150):
    """
    Run DBSCAN on lat/lon coordinates. Label clusters with avg AQI > threshold as hotspots.
    Returns list of hotspot dicts and set of hotspot point indices.
    """
    if not SKLEARN_AVAILABLE or len(points) < min_samples:
        return [], set()

    coords = np.array([[p["lat"], p["lon"]] for p in points])
    labels = DBSCAN(eps=eps, min_samples=min_samples).fit_predict(coords)

    # Group points by cluster label
    clusters = {}
    for i, label in enumerate(labels):
        if label == -1:
            continue  # noise
        clusters.setdefault(label, []).append(i)

    hotspots = []
    hotspot_indices = set()

    for label, idxs in clusters.items():
        cluster_points = [points[i] for i in idxs]
        avg_aqi = float(np.mean([p["aqi"] for p in cluster_points]))

        if avg_aqi > aqi_threshold:
            avg_lat = float(np.mean([p["lat"] for p in cluster_points]))
            avg_lon = float(np.mean([p["lon"] for p in cluster_points]))
            hotspots.append({
                "lat":         round(avg_lat, 6),
                "lon":         round(avg_lon, 6),
                "avg_aqi":     round(avg_aqi, 1),
                "point_count": len(cluster_points),
            })
            hotspot_indices.update(idxs)

    return hotspots, hotspot_indices


def build_geojson(points, hotspots, hotspot_indices, sessions):
    """Build the final GeoJSON FeatureCollection."""
    if points:
        aqis = [p["aqi"] for p in points]
        alts = [p["alt_raw"] for p in points]
    else:
        aqis = [0]
        alts = [0]

    metadata = {
        "flights":        len(sessions),
        "total_points":   len(points),
        "avg_aqi":        round(float(np.mean(aqis)), 1) if points else 0,
        "peak_aqi":       int(max(aqis)),
        "peak_altitude":  round(float(max(alts)), 2),
        "hotspot_count":  len(hotspots),
    }

    features = []
    for i, p in enumerate(points):
        features.append({
            "type": "Feature",
            "geometry": {
                "type":        "Point",
                "coordinates": [p["lon"], p["lat"]],
            },
            "properties": {
                "flight_id":   p["flight_id"],
                "millis":      p["millis"],
                "altitude":    p["altitude"],
                "mq135_raw":   p["mq135_raw"],
                "mq9_raw":     p["mq9_raw"],
                "mq135_cal":   p["mq135_cal"],
                "mq9_cal":     p["mq9_cal"],
                "mq135_ppm":   p["mq135_ppm"],
                "mq9_ppm":     p["mq9_ppm"],
                "aqi":         p["aqi"],
                "temperature": p["temperature"],
                "humidity":    p["humidity"],
                "h3_cell":     p["h3_cell"],
                "is_hotspot":  i in hotspot_indices,
            },
        })

    return {
        "type":     "FeatureCollection",
        "metadata": metadata,
        "features": features,
        "hotspots": hotspots,
    }


def build_summary(sessions, points, hotspots):
    """Build per-flight summary JSON."""
    flight_summaries = []
    for session in sessions:
        fid = session["flight_id"]
        flight_pts = [p for p in points if p["flight_id"] == fid]
        if not flight_pts:
            continue

        aqis  = [p["aqi"] for p in flight_pts]
        lats  = [p["lat"] for p in flight_pts]
        lons  = [p["lon"] for p in flight_pts]
        alts  = [p["alt_raw"] for p in flight_pts]
        mq135 = [p["mq135_ppm"] for p in flight_pts]
        mq9   = [p["mq9_ppm"]   for p in flight_pts]

        # Bounding box area in approx sq meters (Haversine at equator ≈ 111,111m/°)
        lat_range_m = (max(lats) - min(lats)) * 111_111
        lon_range_m = (max(lons) - min(lons)) * 111_111 * math.cos(math.radians(np.mean(lats)))
        area_sqm    = round(lat_range_m * lon_range_m, 1)

        # Peak pollutant
        peak_mq135_ppm = max(mq135)
        peak_mq9_ppm   = max(mq9)
        if peak_mq135_ppm >= peak_mq9_ppm:
            peak_pollutant = f"MQ135 peak {peak_mq135_ppm:.3f} (CO₂-class)"
        else:
            peak_pollutant = f"MQ9 peak {peak_mq9_ppm:.2f} PPM CO"

        # Time of highest MQ9 spike (millis → seconds within flight)
        max_mq9_idx  = int(np.argmax([p["mq9_ppm"] for p in flight_pts]))
        peak_millis  = flight_pts[max_mq9_idx]["millis"]

        flight_summaries.append({
            "flight_id":      fid,
            "point_count":    len(flight_pts),
            "avg_aqi":        round(float(np.mean(aqis)), 1),
            "peak_aqi":       int(max(aqis)),
            "min_aqi":        int(min(aqis)),
            "mq135_baseline": session["mq135_baseline"],
            "mq9_baseline":   session["mq9_baseline"],
            "peak_alt_raw":   round(float(max(alts)), 2),
            "peak_pollutant": peak_pollutant,
            "peak_millis":    peak_millis,
            "area_sqm":       area_sqm,
            "bbox": {
                "lat_min": round(min(lats), 6),
                "lat_max": round(max(lats), 6),
                "lon_min": round(min(lons), 6),
                "lon_max": round(max(lons), 6),
            },
        })

    return {
        "total_flights":  len(sessions),
        "total_points":   len(points),
        "hotspot_count":  len(hotspots),
        "flights":        flight_summaries,
        "hotspots":       hotspots,
    }


# ═══════════════════════════════════════════════════════════════════════════
# ENTRY POINT
# ═══════════════════════════════════════════════════════════════════════════

def main():
    if len(sys.argv) < 2:
        print("Usage: python3 parse_flight.py <csv_path> [output_geojson] [output_summary]", file=sys.stderr)
        sys.exit(1)

    csv_path    = sys.argv[1]
    geo_out     = sys.argv[2] if len(sys.argv) > 2 else "flight_data.geojson"
    summary_out = sys.argv[3] if len(sys.argv) > 3 else "flight_summary.json"

    print(f"[parse_flight] Reading: {csv_path}", file=sys.stderr)

    # 1. Parse into sessions
    sessions = parse_csv(csv_path)
    print(f"[parse_flight] Found {len(sessions)} flight session(s)", file=sys.stderr)

    # 2. Calibrate + compute PPM/AQI
    points = process_sessions(sessions)
    print(f"[parse_flight] Processed {len(points)} data points", file=sys.stderr)

    # 3. Spatial gridding (H3 cells)
    grid_summary = spatial_grid_average(points)
    print(f"[parse_flight] H3 grid cells: {len(grid_summary)}", file=sys.stderr)

    # 4. Hotspot detection (DBSCAN)
    hotspots, hotspot_indices = detect_hotspots(points)
    print(f"[parse_flight] Hotspots detected: {len(hotspots)}", file=sys.stderr)

    # 5. Mark hotspot points
    for i in hotspot_indices:
        points[i]["is_hotspot"] = True

    # 6. Build output
    geojson = build_geojson(points, hotspots, hotspot_indices, sessions)
    summary = build_summary(sessions, points, hotspots)

    # 7. Write output files
    geo_path  = Path(geo_out)
    summ_path = Path(summary_out)
    geo_path.parent.mkdir(parents=True, exist_ok=True)
    summ_path.parent.mkdir(parents=True, exist_ok=True)

    geo_path.write_text(json.dumps(geojson, indent=2), encoding="utf-8")
    summ_path.write_text(json.dumps(summary, indent=2), encoding="utf-8")

    print(f"[parse_flight] GeoJSON → {geo_path}", file=sys.stderr)
    print(f"[parse_flight] Summary → {summ_path}", file=sys.stderr)

    # Print summary to stdout (for the API route to read)
    print(json.dumps({
        "ok":           True,
        "flights":      len(sessions),
        "total_points": len(points),
        "hotspot_count": len(hotspots),
        "avg_aqi":      geojson["metadata"]["avg_aqi"],
        "peak_aqi":     geojson["metadata"]["peak_aqi"],
        "geojson_path": str(geo_path),
        "summary_path": str(summ_path),
    }))


if __name__ == "__main__":
    main()
