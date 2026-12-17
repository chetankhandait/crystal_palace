import { formatMonth } from "@/lib/months";
import { MANAGER } from "@/lib/team";
import { DIMENSIONS, type Review } from "@/lib/types";
import { Delta, Score } from "./ui";

/**
 * Reviews, newest first. Full mode reads like a journal: the month sits in its own
 * column and the manager's words are the main content. Compact mode is for side panels.
 */
export function Timeline({ reviews, compact = false }: { reviews: Review[]; compact?: boolean }) {
  if (!reviews.length) {
    return (
      <div className="rounded-2xl border border-dashed border-line px-6 py-10">
        <p className="font-display text-2xl">No check-ins yet</p>
        <p className="mt-1 max-w-sm text-sm text-muted">Each month&rsquo;s scores and feedback will collect here, newest first.</p>
      </div>
    );
  }

  return (
    <ol className={compact ? "divide-y divide-line border-y border-line" : "border-t border-line"}>
      {reviews.map((r, i) => {
        const prev = reviews[i + 1] ?? null;
        const [monthName, year] = formatMonth(r.month).split(" ");
        const reviewedOn = new Date(r.created_at).toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "Asia/Kolkata" });

        if (compact) {
          return (
            <li key={r.id} className="py-4">
              <div className="flex items-center justify-between gap-3">
                <h3 className="font-medium">
                  {monthName} <span className="text-muted">{year}</span>
                </h3>
                <div className="flex gap-1">
                  {DIMENSIONS.map((d) => (
                    <Score key={d.key} value={r[d.key]} size="sm" label={d.label} />
                  ))}
                </div>
              </div>
              <p className="mt-2 text-sm leading-relaxed text-muted">{r.comment}</p>
            </li>
          );
        }

        return (
          <li key={r.id} className="grid gap-x-8 gap-y-3 border-b border-line py-8 sm:grid-cols-[8rem_1fr]">
            <div className="flex items-baseline gap-2 sm:block">
              <h3 className="font-display text-[28px] leading-none">
                {monthName}
                {i === 0 && <span className="ml-2 inline-block h-2 w-2 -translate-y-1.5 rounded-full bg-accent align-middle sm:hidden" aria-label="latest" />}
              </h3>
              <p className="text-sm text-muted sm:mt-1.5">{year}</p>
              {i === 0 && <p className="mt-3 hidden text-xs font-medium text-accent sm:block">Latest</p>}
            </div>
            <article className="min-w-0">
              <dl className="flex flex-wrap gap-x-5 gap-y-2">
                {DIMENSIONS.map((d) => (
                  <div key={d.key} className="flex items-center gap-2">
                    <dt className="text-xs text-muted">{d.label}</dt>
                    <dd className="flex items-center gap-1.5">
                      <Score value={r[d.key]} size="sm" label={d.label} />
                      <Delta value={prev ? r[d.key] - prev[d.key] : null} />
                    </dd>
                  </div>
                ))}
              </dl>
              <blockquote className="mt-4 max-w-[62ch] text-[16px] leading-[1.7] text-pretty">{r.comment}</blockquote>
              <p className="mt-3 text-xs text-muted">
                {MANAGER.name} · reviewed <time dateTime={r.created_at}>{reviewedOn}</time>
              </p>
            </article>
          </li>
        );
      })}
    </ol>
  );
}
