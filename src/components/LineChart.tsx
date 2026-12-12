import { useState } from 'react';

export interface ChartPoint {
  label: string;
  value: number;
  subtitle?: string;
  detail?: string;
}

interface LineChartProps {
  points: ChartPoint[];
  unit?: string;
  accentColor?: string;
  height?: number;
}

export function LineChart({
  points,
  unit = 'кг',
  accentColor = '#3b82f6',
  height = 190,
}: LineChartProps) {
  const [selectedIdx, setSelectedIdx] = useState<number | null>(
    points.length > 0 ? points.length - 1 : null
  );

  if (points.length === 0) {
    return (
      <div className="flex h-36 items-center justify-center rounded-xl border border-white/5 bg-black/20 px-4 text-center text-xs text-tg-hint">
        Недостаточно данных для графика — заверши хотя бы 1 тренировку с этим упражнением.
      </div>
    );
  }

  const width = 340;
  const padL = 38;
  const padR = 14;
  const padT = 16;
  const padB = 26;
  const innerW = width - padL - padR;
  const innerH = height - padT - padB;

  const vals = points.map((p) => p.value);
  const rawMin = Math.min(...vals);
  const rawMax = Math.max(...vals);
  const span = rawMax - rawMin || Math.max(1, rawMax * 0.1);
  const minVal = Math.max(0, rawMin - span * 0.15);
  const maxVal = rawMax + span * 0.15;
  const range = maxVal - minVal || 1;

  const coords = points.map((p, idx) => {
    const x =
      points.length === 1
        ? padL + innerW / 2
        : padL + (idx / (points.length - 1)) * innerW;
    const y = padT + innerH - ((p.value - minVal) / range) * innerH;
    return { x, y, point: p };
  });

  const linePath = coords
    .map((c, idx) => `${idx === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`)
    .join(' ');

  const areaPath =
    coords.length > 1
      ? `${linePath} L ${coords[coords.length - 1].x.toFixed(1)} ${(padT + innerH).toFixed(1)} L ${coords[0].x.toFixed(1)} ${(padT + innerH).toFixed(1)} Z`
      : '';

  const gridTicks = [0, 0.5, 1].map((t) => {
    const val = minVal + (1 - t) * range;
    const y = padT + t * innerH;
    return { y, label: Math.round(val * 10) / 10 };
  });

  const activeIdx =
    selectedIdx !== null && selectedIdx < points.length ? selectedIdx : points.length - 1;
  const active = coords[activeIdx];

  return (
    <div className="space-y-2">
      {active && (
        <div className="flex items-center justify-between rounded-xl bg-black/25 px-3 py-2 text-xs">
          <div>
            <span className="font-semibold text-tg-text">
              {active.point.value} {unit}
            </span>
            <span className="ml-2 text-tg-hint">{active.point.label}</span>
          </div>
          {active.point.detail && (
            <span className="truncate pl-2 text-right font-mono text-[11px] text-tg-link">
              {active.point.detail}
            </span>
          )}
        </div>
      )}

      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full overflow-visible select-none"
        role="img"
      >
        <defs>
          <linearGradient id="fitlogAreaGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={accentColor} stopOpacity="0.35" />
            <stop offset="100%" stopColor={accentColor} stopOpacity="0.02" />
          </linearGradient>
        </defs>

        {gridTicks.map((tick, i) => (
          <g key={i}>
            <line
              x1={padL}
              y1={tick.y}
              x2={width - padR}
              y2={tick.y}
              stroke="rgba(255,255,255,0.08)"
              strokeDasharray="3 3"
            />
            <text
              x={padL - 6}
              y={tick.y + 3}
              textAnchor="end"
              fill="rgba(255,255,255,0.45)"
              fontSize="9"
            >
              {tick.label}
            </text>
          </g>
        ))}

        {areaPath && <path d={areaPath} fill="url(#fitlogAreaGrad)" />}
        {coords.length > 1 && (
          <path
            d={linePath}
            fill="none"
            stroke={accentColor}
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}

        {coords.map((c, idx) => {
          const isActive = idx === activeIdx;
          const showLabel =
            idx === 0 || idx === coords.length - 1 || idx === activeIdx;
          return (
            <g
              key={idx}
              className="cursor-pointer"
              onClick={() => setSelectedIdx(idx)}
            >
              <circle cx={c.x} cy={c.y} r={14} fill="transparent" />
              <circle
                cx={c.x}
                cy={c.y}
                r={isActive ? 5 : 3.2}
                fill={isActive ? '#ffffff' : accentColor}
                stroke={accentColor}
                strokeWidth={isActive ? 2.5 : 1.5}
              />
              {showLabel && (
                <text
                  x={c.x}
                  y={height - 6}
                  textAnchor={idx === 0 ? 'start' : idx === coords.length - 1 ? 'end' : 'middle'}
                  fill={isActive ? 'rgba(255,255,255,0.85)' : 'rgba(255,255,255,0.45)'}
                  fontSize="9"
                >
                  {c.point.label}
                </text>
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
}
