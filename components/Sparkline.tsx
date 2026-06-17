interface SparklineProps {
  values: number[];
  color: string;
  width?: number;
  height?: number;
}

export function Sparkline({ values, color, width = 120, height = 32 }: SparklineProps) {
  if (values.length < 2) return null;

  const min = Math.min(...values);
  const max = Math.max(...values);
  const range = max - min || 1;
  const pad = 3;

  const pts = values.map((v, i) => ({
    x: pad + (i / (values.length - 1)) * (width - pad * 2),
    y: pad + (1 - (v - min) / range) * (height - pad * 2),
  }));

  const line = pts
    .map((p, i) => `${i === 0 ? "M" : "L"}${p.x.toFixed(1)},${p.y.toFixed(1)}`)
    .join(" ");
  const area = `${line} L${pts[pts.length - 1].x.toFixed(1)},${height} L${pts[0].x.toFixed(1)},${height} Z`;
  const last = pts[pts.length - 1];

  // Hour labels (0h, 6h, 12h, 18h, now)
  const labelIdxs = [0, 6, 12, 18, 23];

  return (
    <svg width={width} height={height + 10} viewBox={`0 0 ${width} ${height + 10}`}>
      {/* Area fill */}
      <path d={area} fill={color} opacity={0.10} />

      {/* Gridlines at 25%, 50%, 75% */}
      {[0.25, 0.5, 0.75].map((frac) => {
        const y = pad + frac * (height - pad * 2);
        return (
          <line key={frac} x1={pad} y1={y} x2={width - pad} y2={y}
            stroke="#21262D" strokeWidth={0.5} />
        );
      })}

      {/* Line */}
      <path d={line} fill="none" stroke={color} strokeWidth={1.5}
        strokeLinecap="round" strokeLinejoin="round" />

      {/* Current value dot */}
      <circle cx={last.x} cy={last.y} r={2.5} fill={color} />

      {/* Min/max labels */}
      <text x={pad} y={pad + 6} fill={color} fontSize={6} fontFamily="var(--font-jetbrains, monospace)" opacity={0.6}>
        {max}
      </text>
      <text x={pad} y={height - 1} fill="#484F58" fontSize={6} fontFamily="var(--font-jetbrains, monospace)">
        {min}
      </text>

      {/* Hour tick labels */}
      {labelIdxs.map((idx) => {
        const x = pad + (idx / (values.length - 1)) * (width - pad * 2);
        const label = idx === 23 ? "now" : idx === 0 ? "24h" : `${idx}h`;
        return (
          <text key={idx} x={x} y={height + 9} textAnchor="middle"
            fill="#30363D" fontSize={5.5} fontFamily="var(--font-inter, sans-serif)">
            {label}
          </text>
        );
      })}
    </svg>
  );
}
