import { NextRequest, NextResponse } from "next/server";

interface WardPayload {
  name: string;
  zone: string;
  aqi: number;
  pm25: number;
  pm10: number;
  no2: number;
  trend: string;
  rateOfChange: number;
  aqi24hAvg: number;
  aqi1hAgo: number;
  dominantSource: string;
  sourceBreakdown: string;
  dispersionRating: string;
  wind: string;
  mixingHeight: number;
  hasIncident: boolean;
  incidentDesc?: string;
}

interface RequestBody {
  ward: WardPayload;
  cityAvgAqi: number;
  flightSummary?: {
    avg_aqi: number;
    peak_aqi: number;
    hotspot_count: number;
  };
}

export async function POST(req: NextRequest) {
  const apiKey = process.env.MISTRAL_API_KEY;
  if (!apiKey) {
    return NextResponse.json({ error: "MISTRAL_API_KEY not set in .env.local" }, { status: 500 });
  }

  const body: RequestBody = await req.json();
  const { ward, cityAvgAqi, flightSummary } = body;

  const trendStr =
    ward.trend === "rising"  ? `rising ↑ +${Math.abs(ward.rateOfChange)} AQI/h` :
    ward.trend === "falling" ? `falling ↓ -${Math.abs(ward.rateOfChange)} AQI/h` : "stable";

  const delta = ward.aqi - ward.aqi24hAvg;
  const deltaStr = delta > 0 ? `+${delta} vs 24h avg` : `${delta} vs 24h avg`;

  const incidentCtx = ward.hasIncident && ward.incidentDesc
    ? `\nActive Incident: ${ward.incidentDesc}`
    : "";

  const droneCtx = flightSummary
    ? `\nDrone Survey Data: Avg AQI ${flightSummary.avg_aqi}, Peak AQI ${flightSummary.peak_aqi}, Hotspots detected: ${flightSummary.hotspot_count}`
    : "";

  const prompt = `You are an expert air quality advisor for the Delhi Municipal Corporation (MCD) and the Delhi Pollution Control Committee (DPCC). Analyse the real-time sensor data for the ward below and provide 4 specific, actionable recommendations for senior government officials.

=== WARD DATA ===
Ward: ${ward.name} (${ward.zone})
Current AQI: ${ward.aqi} | 1h ago: ${ward.aqi1hAgo} | 24h avg: ${ward.aqi24hAvg} (${deltaStr})
Trend: ${trendStr}
PM2.5: ${ward.pm25} µg/m³ | PM10: ${ward.pm10} µg/m³ | NO₂: ${ward.no2} ppb
Dominant Source: ${ward.dominantSource}
Source Breakdown: ${ward.sourceBreakdown}
Dispersion: ${ward.dispersionRating} | Wind: ${ward.wind} | Mixing Height: ${ward.mixingHeight} m
City Average AQI: ${cityAvgAqi}${incidentCtx}${droneCtx}

=== INSTRUCTIONS ===
- Recommendations must be specific to ${ward.name}, referencing actual data above
- Cite specific values (AQI, PM2.5, source %, mixing height) in rationale
- Use Delhi-specific context: GRAP, DPCC, MCD, CPCB norms, NGT orders, specific Delhi roads/agencies
- Be realistic for an Indian municipal body — concrete, actionable, not generic

Return ONLY a valid JSON object (no markdown, no code blocks) with this exact structure:
{
  "summary": "One sentence assessment of ${ward.name}'s air quality situation citing key data",
  "recommendations": [
    {
      "priority": 1,
      "type": "enforcement",
      "title": "Max 7 word action title",
      "action": "Specific action: name the department, the measure, the location. 1-2 sentences.",
      "rationale": "One sentence citing specific numbers from the data above.",
      "impact": "HIGH",
      "timeline": "immediate"
    }
  ]
}

Constraints:
- type: enforcement | deployment | advisory | infrastructure
- impact: HIGH | MEDIUM | LOW
- timeline: immediate | 24h | 1week
- Exactly 4 recommendations, priority 1 = most urgent`;

  try {
    const mistralRes = await fetch("https://api.mistral.ai/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: "mistral-small-latest",
        messages: [{ role: "user", content: prompt }],
        response_format: { type: "json_object" },
        temperature: 0.25,
        max_tokens: 1400,
      }),
    });

    if (!mistralRes.ok) {
      const errText = await mistralRes.text();
      return NextResponse.json(
        { error: `Mistral API error ${mistralRes.status}`, details: errText },
        { status: 502 }
      );
    }

    const data = await mistralRes.json();
    const content = data.choices?.[0]?.message?.content;
    if (!content) {
      return NextResponse.json({ error: "Empty response from Mistral" }, { status: 502 });
    }

    return NextResponse.json(JSON.parse(content));
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Unknown error" },
      { status: 500 }
    );
  }
}
