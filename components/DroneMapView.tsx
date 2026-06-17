"use client";

import { useEffect, useRef } from "react";
import type { Map as LeafletMap } from "leaflet";
import type { FlightGeoJSON } from "@/hooks/useOperationalState";

function aqiToColor(aqi: number): string {
  if (aqi <= 50)  return "#3FB950";
  if (aqi <= 100) return "#D29922";
  if (aqi <= 150) return "#E3622A";
  if (aqi <= 200) return "#F85149";
  return "#C678DD";
}

interface Props {
  geojson: FlightGeoJSON;
}

export default function DroneMapView({ geojson }: Props) {
  const mapRef     = useRef<HTMLDivElement>(null);
  const leafletRef = useRef<LeafletMap | null>(null);

  useEffect(() => {
    if (!mapRef.current) return;

    // Destroy previous map instance when geojson changes
    if (leafletRef.current) {
      leafletRef.current.remove();
      leafletRef.current = null;
    }

    void (async () => {
      // Import Leaflet + its CSS (both browser-only)
      await import("leaflet/dist/leaflet.css");
      const L = (await import("leaflet")).default;

      if (!mapRef.current) return;

      const coords  = geojson.features.map((f) => f.geometry.coordinates as [number, number]);
      const lats    = coords.map(([, lat]) => lat);
      const lons    = coords.map(([lon]) => lon);
      const cLat    = (Math.min(...lats) + Math.max(...lats)) / 2;
      const cLon    = (Math.min(...lons) + Math.max(...lons)) / 2;

      const map = L.map(mapRef.current, {
        center: [cLat, cLon],
        zoom:   17,
        attributionControl: true,
      });
      leafletRef.current = map;

      // OSM base layer
      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 20,
        attribution: "© OpenStreetMap",
      }).addTo(map);

      // Group by flight for polylines
      const paths: Record<number, [number, number][]> = {};

      for (const feature of geojson.features) {
        const [lon, lat] = feature.geometry.coordinates;
        const p          = feature.properties;
        const color      = aqiToColor(p.aqi);

        L.circleMarker([lat, lon], {
          radius:      8,
          fillColor:   color,
          fillOpacity: 0.72,
          color:       color,
          weight:      1,
          opacity:     0.5,
        })
          .bindPopup(
            `<div style="font-family:monospace;font-size:11px;line-height:1.7">
              <b>Flight ${p.flight_id}</b><br/>
              AQI <b style="color:${color}">${p.aqi}</b><br/>
              Alt ${p.altitude.toFixed(1)} m<br/>
              Temp ${p.temperature}°C · Hum ${p.humidity}%<br/>
              MQ135 ${p.mq135_ppm.toFixed(4)} ppm<br/>
              MQ9 (CO) ${p.mq9_ppm.toFixed(3)} ppm<br/>
              <span style="color:#484F58">${p.millis} ms</span>
            </div>`,
            { maxWidth: 210 }
          )
          .addTo(map);

        if (!paths[p.flight_id]) paths[p.flight_id] = [];
        paths[p.flight_id].push([lat, lon]);
      }

      // Flight path polylines
      const lineColors = ["#388BFD", "#F85149", "#4CAF50", "#FFB300", "#C678DD"];
      Object.entries(paths).forEach(([fid, path], i) => {
        L.polyline(path, {
          color:     lineColors[i % lineColors.length],
          weight:    1.5,
          opacity:   0.55,
          dashArray: "5 5",
        }).addTo(map);
      });

      // Hotspot markers
      for (const hs of geojson.hotspots) {
        L.circleMarker([hs.lat, hs.lon], {
          radius:      18,
          fillColor:   "#E53935",
          fillOpacity: 0.12,
          color:       "#E53935",
          weight:      2,
          opacity:     0.6,
        }).addTo(map);

        L.circleMarker([hs.lat, hs.lon], {
          radius:      7,
          fillColor:   "#E53935",
          fillOpacity: 0.9,
          color:       "#fff",
          weight:      1.5,
        })
          .bindPopup(
            `<div style="font-family:monospace;font-size:11px">
              <b>⚠ HOTSPOT</b><br/>
              Avg AQI <b style="color:#E53935">${hs.avg_aqi}</b><br/>
              ${hs.point_count} readings
            </div>`
          )
          .addTo(map);
      }

      // Fit bounds
      if (lats.length > 0) {
        map.fitBounds(
          [[Math.min(...lats), Math.min(...lons)], [Math.max(...lats), Math.max(...lons)]],
          { padding: [32, 32] }
        );
      }
    })();

    return () => {
      if (leafletRef.current) {
        leafletRef.current.remove();
        leafletRef.current = null;
      }
    };
  }, [geojson]);

  return (
    <div
      ref={mapRef}
      style={{
        width: "100%",
        height: "100%",
        background: "#161B22",
      }}
    />
  );
}
