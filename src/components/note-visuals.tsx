import type { Block } from "@/lib/data";
import { BarChart3, Workflow } from "lucide-react";

type ChartBlock = Extract<Block, { kind: "chart" }>;
type DiagramBlock = Extract<Block, { kind: "diagram" }>;

const CHART_WIDTH = 560;
const CHART_HEIGHT = 236;
const PAD_LEFT = 46;
const PAD_RIGHT = 16;
const PAD_TOP = 18;
const PAD_BOTTOM = 42;

function formatValue(value: number) {
  if (Math.abs(value) >= 1000) {
    return value.toLocaleString("en-US", { maximumFractionDigits: 1 });
  }
  return String(Math.round(value * 100) / 100);
}

function truncateLabel(label: string) {
  return label.length > 13 ? `${label.slice(0, 12)}…` : label;
}

export function ChartVisual({
  block,
  compact = false,
}: {
  block: ChartBlock;
  compact?: boolean;
}) {
  const { labels, values, chartType, unit } = block;

  const width = compact ? 700 : CHART_WIDTH;
  const height = compact ? 176 : CHART_HEIGHT;
  const padLeft = compact ? 38 : PAD_LEFT;
  const padRight = compact ? 12 : PAD_RIGHT;
  const padTop = compact ? 14 : PAD_TOP;
  const padBottom = compact ? 32 : PAD_BOTTOM;
  const labelSize = compact ? 10 : 8.5;
  const axisSize = compact ? 10 : 9;

  const min = Math.min(0, ...values);
  const max = Math.max(0, ...values);
  const range = max - min || 1;
  const plotWidth = width - padLeft - padRight;
  const plotHeight = height - padTop - padBottom;
  const y = (value: number) => padTop + ((max - value) / range) * plotHeight;
  const baseline = y(0);

  const ticks = Array.from(new Set([min, min + range / 2, max]))
    .filter((tick) => Number.isFinite(tick))
    .sort((a, b) => b - a);

  const band = plotWidth / labels.length;
  const barWidth = Math.max(10, band * 0.52);

  const points = values.map((value, index) => ({
    x: padLeft + band * index + band / 2,
    y: y(value),
    value,
    label: labels[index] ?? "",
  }));

  return (
    <figure className="rounded-xl border border-line bg-paper/50 p-3.5 sm:p-4">
      <div className="flex items-start gap-2">
        <span className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-md bg-forest-soft text-forest">
          <BarChart3 className="size-3.5" />
        </span>
        <div className="min-w-0">
          <p className="text-[11px] font-semibold text-ink">
            {block.title}
            {unit ? (
              <span className="ml-1.5 font-normal text-ink-faint">({unit})</span>
            ) : null}
          </p>
          {block.caption ? (
            <p className="mt-0.5 text-[9.5px] leading-4 text-ink-faint">
              {block.caption}
            </p>
          ) : null}
        </div>
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label={`${block.title}. ${labels
          .map((label, index) => `${label}: ${formatValue(values[index] ?? 0)}`)
          .join(", ")}`}
        className="mt-2.5 h-auto w-full"
      >
        {ticks.map((tick) => (
          <g key={tick}>
            <line
              x1={padLeft}
              x2={width - padRight}
              y1={y(tick)}
              y2={y(tick)}
              stroke="#e5dfd2"
              strokeWidth={tick === 0 ? 1.4 : 1}
              strokeDasharray={tick === 0 ? undefined : "3 4"}
            />
            <text
              x={padLeft - 7}
              y={y(tick) + 3}
              textAnchor="end"
              fontSize={labelSize}
              fill="#8b938b"
            >
              {formatValue(tick)}
            </text>
          </g>
        ))}

        {chartType === "line" ? (
          <>
            <polyline
              points={points.map((point) => `${point.x},${point.y}`).join(" ")}
              fill="none"
              stroke="#1f4d3f"
              strokeWidth="2.2"
              strokeLinejoin="round"
              strokeLinecap="round"
            />
            {points.map((point) => (
              <g key={`${point.label}-${point.x}`}>
                <circle
                  cx={point.x}
                  cy={point.y}
                  r="3.6"
                  fill="#fffdf8"
                  stroke="#1f4d3f"
                  strokeWidth="2"
                />
                <text
                  x={point.x}
                  y={point.y - 8}
                  textAnchor="middle"
                  fontSize={labelSize}
                  fontWeight="600"
                  fill="#1d2a24"
                >
                  {formatValue(point.value)}
                </text>
              </g>
            ))}
          </>
        ) : (
          points.map((point) => {
            const top = Math.min(point.y, baseline);
            const height = Math.max(1.5, Math.abs(baseline - point.y));
            return (
              <g key={`${point.label}-${point.x}`}>
                <rect
                  x={point.x - barWidth / 2}
                  y={top}
                  width={barWidth}
                  height={height}
                  rx="3"
                  fill="#1f4d3f"
                  opacity="0.82"
                />
                <text
                  x={point.x}
                  y={point.value >= 0 ? top - 5 : top + height + 10}
                  textAnchor="middle"
                  fontSize={labelSize}
                  fontWeight="600"
                  fill="#1d2a24"
                >
                  {formatValue(point.value)}
                </text>
              </g>
            );
          })
        )}

        {points.map((point) => (
          <text
            key={`label-${point.label}-${point.x}`}
            x={point.x}
            y={height - 12}
            textAnchor="middle"
            fontSize={axisSize}
            fill="#5b665f"
          >
            <title>{point.label}</title>
            {truncateLabel(point.label)}
          </text>
        ))}
      </svg>
    </figure>
  );
}

export function DiagramVisual({ block }: { block: DiagramBlock }) {
  return (
    <figure className="rounded-xl border border-line bg-paper/50 p-3.5 sm:p-4">
      <div className="flex items-start gap-2">
        <span className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-md bg-ocean-soft text-ocean">
          <Workflow className="size-3.5" />
        </span>
        <div className="min-w-0">
          <p className="text-[11px] font-semibold text-ink">{block.title}</p>
          {block.caption ? (
            <p className="mt-0.5 text-[9.5px] leading-4 text-ink-faint">
              {block.caption}
            </p>
          ) : null}
        </div>
      </div>

      <ol className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {block.steps.map((step, index) => (
          <li
            key={`${step.label}-${index}`}
            className="relative rounded-lg border border-line bg-surface px-2.5 py-2.5"
          >
            <div className="flex items-start gap-2">
              <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-ocean-soft font-serif text-[10px] font-semibold text-ocean">
                {index + 1}
              </span>
              <div className="min-w-0">
                <p className="text-[10.5px] font-medium leading-4 text-ink">
                  {step.label}
                </p>
                {step.detail ? (
                  <p className="mt-0.5 text-[9.5px] leading-4 text-ink-faint">
                    {step.detail}
                  </p>
                ) : null}
              </div>
            </div>
          </li>
        ))}
      </ol>
    </figure>
  );
}
