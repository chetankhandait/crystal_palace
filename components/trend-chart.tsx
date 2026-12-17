import { formatMonth } from "@/lib/months";
import { DIMENSIONS, type Review } from "@/lib/types";

const COLORS = { output_quality: "var(--accent)", attendance: "#b07d2b", teamwork: "#6d5ba8" } as const;
const DASH = { output_quality: "", attendance: "5 4", teamwork: "1.5 3.5" } as const;

/** Small multi-line chart of the three scores over time (oldest → newest). */
export function TrendChart({ reviews }: { reviews: Review[] }) {
  const points = [...reviews].reverse().slice(-6);
  if (points.length < 2) return null;

  const W = 560;
  const H = 180;
  const pad = { l: 28, r: 16, t: 14, b: 28 };
  const x = (i: number) => pad.l + (i * (W - pad.l - pad.r)) / (points.length - 1);
  const y = (v: number) => pad.t + ((5 - v) * (H - pad.t - pad.b)) / 4;

  return (
    <figure>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-labelledby="trend-title trend-desc">
        <title id="trend-title">Scores over time</title>
        <desc id="trend-desc">
          {points.map((r) => `${formatMonth(r.month, "short")}: output ${r.output_quality}, attendance ${r.attendance}, teamwork ${r.teamwork}`).join("; ")}
        </desc>
        {[1, 2, 3, 4, 5].map((v) => (
          <g key={v}>
            <line x1={pad.l} x2={W - pad.r} y1={y(v)} y2={y(v)} stroke="var(--line)" strokeWidth="1" />
            <text x={pad.l - 10} y={y(v) + 4} textAnchor="end" className="fill-[var(--faint)] font-mono text-[10px]">
              {v}
            </text>
          </g>
        ))}
        {points.map((r, i) => (
          <text key={r.id} x={x(i)} y={H - 8} textAnchor="middle" className="fill-[var(--muted)] text-[11px]">
            {formatMonth(r.month, "short").split(" ")[0]}
          </text>
        ))}
        {DIMENSIONS.map((d) => (
          <g key={d.key}>
            <polyline
              points={points.map((r, i) => `${x(i)},${y(r[d.key])}`).join(" ")}
              fill="none"
              stroke={COLORS[d.key]}
              strokeWidth="2"
              strokeDasharray={DASH[d.key]}
              strokeLinejoin="round"
              strokeLinecap="round"
            />
            {points.map((r, i) => (
              <circle key={r.id} cx={x(i)} cy={y(r[d.key])} r="3" fill="var(--surface)" stroke={COLORS[d.key]} strokeWidth="2" />
            ))}
          </g>
        ))}
      </svg>
      <figcaption className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-xs text-muted">
        {DIMENSIONS.map((d) => (
          <span key={d.key} className="inline-flex items-center gap-2">
            <svg width="22" height="6" aria-hidden>
              <line x1="0" x2="22" y1="3" y2="3" stroke={COLORS[d.key]} strokeWidth="2" strokeDasharray={DASH[d.key]} />
            </svg>
            {d.label}
          </span>
        ))}
      </figcaption>
    </figure>
  );
}
