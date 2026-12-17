import { DIMENSIONS, type DimensionKey, type Review, type Scores } from "./types";
import { formatMonth } from "./months";

// Deterministic analysis. Numbers are computed here, never by the model:
// the AI only receives these facts as input and judges the written comment.

export function average(s: Scores): number {
  return (s.output_quality + s.attendance + s.teamwork) / 3;
}

export interface DimensionFact {
  key: DimensionKey;
  label: string;
  current: number;
  previous: number | null;
  delta: number | null;
  threeMonthAvg: number | null;
  lowStreak: number; // consecutive reviews, including this one, at 3 or below
}

/** Compare a (draft or saved) score set against the reviews before it. `history` is newest first and must not include the current one. */
export function scoreFacts(current: Scores, history: Review[]): DimensionFact[] {
  const prev = history[0] ?? null;
  const recent = history.slice(0, 3);
  return DIMENSIONS.map(({ key, label }) => ({
    key,
    label,
    current: current[key],
    previous: prev ? prev[key] : null,
    delta: prev ? current[key] - prev[key] : null,
    threeMonthAvg: recent.length ? round1(recent.reduce((a, r) => a + r[key], 0) / recent.length) : null,
    lowStreak: current[key] > 3 ? 0 : 1 + countWhile(history, (r) => r[key] <= 3),
  }));
}

export function describeFacts(facts: DimensionFact[]): string[] {
  return facts.map((f) => {
    const parts = [`${f.label}: ${f.current}/5`];
    if (f.previous !== null) parts.push(`last month ${f.previous}/5 (${signed(f.delta!)})`);
    if (f.threeMonthAvg !== null) parts.push(`average of previous reviews ${f.threeMonthAvg}`);
    if (f.lowStreak >= 2) parts.push(`RECURRING: 3 or lower in each of the last ${f.lowStreak} monthly reviews (${f.lowStreak} months in a row, counting this one)`);
    return parts.join(", ");
  });
}

export interface AttentionItem {
  employeeId: string;
  reason: string;
  severity: "high" | "medium";
  /** Oldest → newest values behind the flag (one dimension, or the average), for a sparkline. */
  series: number[];
}

function seriesOf(reviews: Review[], pick: (r: Review) => number): number[] {
  return reviews.slice(0, 5).map(pick).reverse();
}

/** Rule-based flags for the manager dashboard. Cheap, explainable, no AI needed. */
export function attentionFor(employeeId: string, reviews: Review[]): AttentionItem | null {
  const [latest, prev] = reviews;
  if (!latest) return null;
  const drops = prev
    ? DIMENSIONS.map((d) => ({ key: d.key, label: d.label, drop: prev[d.key] - latest[d.key], from: prev[d.key], to: latest[d.key] })).filter((d) => d.drop >= 2)
    : [];
  if (drops.length) {
    const d = drops.sort((a, b) => b.drop - a.drop)[0];
    return { employeeId, severity: "high", reason: `${d.label} fell ${d.from} → ${d.to} in ${formatMonth(latest.month, "short")}`, series: seriesOf(reviews, (r) => r[d.key]) };
  }
  const low = DIMENSIONS.filter((d) => latest[d.key] <= 2);
  if (low.length) {
    return {
      employeeId,
      severity: "medium",
      reason: `${low.map((d) => d.label).join(" and ")} at ${low.map((d) => latest[d.key]).join("/")} in ${formatMonth(latest.month, "short")}`,
      series: seriesOf(reviews, (r) => r[low[0].key]),
    };
  }
  const slide = reviews.slice(0, 3);
  // Only flag a slide that has landed at or below "meets": 5 → 4.7 → 4.3 is not a problem.
  if (slide.length === 3 && average(slide[0]) < average(slide[1]) && average(slide[1]) < average(slide[2]) && average(slide[0]) <= 3.5) {
    return { employeeId, severity: "medium", reason: "Average has slipped three months running", series: seriesOf(reviews, average) };
  }
  return null;
}

function countWhile<T>(items: T[], test: (item: T) => boolean): number {
  const i = items.findIndex((item) => !test(item));
  return i === -1 ? items.length : i;
}

export function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

export function signed(n: number): string {
  return n > 0 ? `+${n}` : n === 0 ? "no change" : `${n}`;
}
