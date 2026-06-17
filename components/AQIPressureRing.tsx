"use client";

import { arcPath, aqiToAngle, getAQIHex } from "@/lib/aqi-utils";
import type { WardData } from "@/lib/types";

interface Props {
  data: WardData;
  size?: number;
}

export function AQIPressureRing({ data, size = 120 }: Props) {
  const { aqi, trend } = data;
  const cx = size / 2;
  const cy = size / 2;

  const thick = size * 0.065;
  const outerR = cx - thick * 0.6;
  const midR   = outerR - thick - 3;
  const innerR = midR   - thick - 3;

  const START = -135;
  const END   =  135;

  const currentAngle  = aqiToAngle(aqi.current);
  const avg1hAngle    = aqiToAngle(trend.aqi_1h_ago);
  const avg24hAngle   = aqiToAngle(trend.aqi_24h_avg);

  const color = getAQIHex(aqi.current);
  const isPulsing = aqi.current > 150;
  const filterId = `glow-${data.id}`;

  return (
    <svg
      width={size}
      height={size}
      viewBox={`0 0 ${size} ${size}`}
      className={isPulsing ? "animate-pulse-ring" : undefined}
    >
      <defs>
        <filter id={filterId} x="-40%" y="-40%" width="180%" height="180%">
          <feGaussianBlur stdDeviation={size * 0.035} result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>

      {/* 24h average — grey track */}
      <path d={arcPath(cx, cy, outerR, START, END)} fill="none" stroke="#21262D" strokeWidth={thick} strokeLinecap="round" />
      <path d={arcPath(cx, cy, outerR, START, avg24hAngle)} fill="none" stroke="#30363D" strokeWidth={thick} strokeLinecap="round" />

      {/* 1h average — semi-transparent */}
      <path d={arcPath(cx, cy, midR, START, END)} fill="none" stroke="#21262D" strokeWidth={thick} strokeLinecap="round" />
      <path
        d={arcPath(cx, cy, midR, START, avg1hAngle)}
        fill="none"
        stroke={color}
        strokeWidth={thick}
        strokeLinecap="round"
        opacity={0.45}
      />

      {/* Current AQI — full brightness with glow */}
      <path d={arcPath(cx, cy, innerR, START, END)} fill="none" stroke="#161B22" strokeWidth={thick + 2} strokeLinecap="round" />
      <path
        d={arcPath(cx, cy, innerR, START, currentAngle)}
        fill="none"
        stroke={color}
        strokeWidth={thick}
        strokeLinecap="round"
        filter={`url(#${filterId})`}
      />

      {/* AQI number */}
      <text
        x={cx}
        y={cy - size * 0.04}
        textAnchor="middle"
        dominantBaseline="middle"
        fill={color}
        fontSize={size * 0.22}
        fontWeight="700"
        fontFamily="var(--font-jetbrains, monospace)"
      >
        {aqi.current}
      </text>
      <text
        x={cx}
        y={cy + size * 0.16}
        textAnchor="middle"
        dominantBaseline="middle"
        fill="#484F58"
        fontSize={size * 0.09}
        fontFamily="var(--font-inter, sans-serif)"
      >
        AQI
      </text>
    </svg>
  );
}
