/**
 * Dependency-free SVG/CSS charts for dashboard statistics.
 *
 * Every value is rendered as visible text next to its bar or segment, so the
 * charts stay readable without relying on colour or hover.
 */
import type { ChartDatum } from "@/lib/dashboard";

export type { ChartDatum };

// ---------------------------------------------------------------------------
// Horizontal bar chart
// ---------------------------------------------------------------------------

interface BarChartProps {
  data: ChartDatum[];
  emptyLabel?: string;
}

/** Bars sized against the sum of all values, with the number on the right. */
export function BarChart({ data, emptyLabel = "No data yet" }: BarChartProps) {
  const total = data.reduce((sum, datum) => sum + datum.value, 0);

  if (total <= 0) {
    return <p className="text-sm text-mist-400">{emptyLabel}</p>;
  }

  return (
    <ul className="space-y-3.5">
      {data.map((datum) => {
        const percent = Math.round((datum.value / total) * 100);

        return (
          <li key={datum.label} className="flex items-center gap-3">
            <span className="w-20 shrink-0 text-xs font-medium tracking-wide text-mist-300 uppercase sm:w-24">
              {datum.label}
            </span>
            <span
              aria-hidden
              className="h-2.5 flex-1 overflow-hidden rounded-full bg-white/[0.07]"
            >
              <span
                className="block h-full rounded-full"
                style={{
                  width: `${percent}%`,
                  backgroundColor: datum.color,
                }}
              />
            </span>
            <span className="w-8 shrink-0 text-right font-mono text-xs text-white">
              {datum.value}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

// ---------------------------------------------------------------------------
// Donut chart
// ---------------------------------------------------------------------------

interface DonutChartProps {
  data: ChartDatum[];
  /** Small caption under the number in the middle of the ring. */
  centerLabel: string;
  emptyLabel?: string;
}

const RADIUS = 60;
const STROKE_WIDTH = 18;
const SVG_SIZE = RADIUS * 2 + STROKE_WIDTH;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

/** Ring chart for share-of-total data (for example users by role). */
export function DonutChart({
  data,
  centerLabel,
  emptyLabel = "No data yet",
}: DonutChartProps) {
  const total = data.reduce((sum, datum) => sum + datum.value, 0);

  if (total <= 0) {
    return <p className="text-sm text-mist-400">{emptyLabel}</p>;
  }

  // Build the arcs one after another: each arc starts where the previous
  // one ended (prefix sum, no mutable state across renders).
  const visible = data.filter((datum) => datum.value > 0);
  const arcs = visible.map((datum, index) => {
    const length = (datum.value / total) * CIRCUMFERENCE;
    const start = visible
      .slice(0, index)
      .reduce((sum, prev) => sum + (prev.value / total) * CIRCUMFERENCE, 0);

    return {
      key: datum.label,
      color: datum.color,
      dashArray: `${length} ${CIRCUMFERENCE - length}`,
      dashOffset: -start,
    };
  });

  const summary = data.map((datum) => `${datum.label} ${datum.value}`).join(", ");

  return (
    <div className="flex flex-col items-center gap-5 sm:flex-row">
      <svg
        width={SVG_SIZE}
        height={SVG_SIZE}
        viewBox={`0 0 ${SVG_SIZE} ${SVG_SIZE}`}
        role="img"
        aria-label={`${centerLabel}: ${summary}`}
        className="shrink-0"
      >
        <g transform={`rotate(-90 ${SVG_SIZE / 2} ${SVG_SIZE / 2})`}>
          <circle
            cx={SVG_SIZE / 2}
            cy={SVG_SIZE / 2}
            r={RADIUS}
            fill="none"
            stroke="rgba(255,255,255,0.07)"
            strokeWidth={STROKE_WIDTH}
          />
          {arcs.map((arc) => (
            <circle
              key={arc.key}
              cx={SVG_SIZE / 2}
              cy={SVG_SIZE / 2}
              r={RADIUS}
              fill="none"
              stroke={arc.color}
              strokeWidth={STROKE_WIDTH}
              strokeDasharray={arc.dashArray}
              strokeDashoffset={arc.dashOffset}
            />
          ))}
        </g>
        <text
          x="50%"
          y="50%"
          textAnchor="middle"
          dominantBaseline="central"
          className="fill-white font-display text-3xl font-bold"
        >
          {total}
        </text>
        <text
          x="50%"
          y="64%"
          textAnchor="middle"
          dominantBaseline="central"
          className="fill-mist-400 font-mono text-[9px] tracking-[0.16em] uppercase"
        >
          {centerLabel}
        </text>
      </svg>

      <ul className="w-full min-w-0 space-y-2.5">
        {data.map((datum) => (
          <li key={datum.label} className="flex items-center gap-2.5 text-sm">
            <span
              aria-hidden
              className="size-2.5 shrink-0 rounded-full"
              style={{ backgroundColor: datum.color }}
            />
            <span className="truncate text-mist-300">{datum.label}</span>
            <span className="ml-auto font-mono text-xs text-white">
              {datum.value}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
