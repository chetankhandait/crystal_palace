import { getCachedFocus, saveFocus } from "@/lib/db";
import { AIUnavailable, summariseFocus } from "@/lib/ai";
import type { FocusSummary, Review } from "@/lib/types";
import { AIBadge } from "@/components/ui";

// Generated once per new review and cached in Supabase (ai_summaries),
// so viewing the page does not spend free-tier AI quota.
async function loadFocus(employeeId: string, reviews: Review[]): Promise<FocusSummary | null> {
  const latest = reviews[0];
  const cached = await getCachedFocus(employeeId, latest.id);
  if (cached) return cached;
  try {
    const { summary, model } = await summariseFocus(reviews);
    await saveFocus(employeeId, latest.id, summary, model);
    return summary;
  } catch (e) {
    if (!(e instanceof AIUnavailable)) console.error(e);
    return null;
  }
}

export async function FocusCard({ employeeId, reviews }: { employeeId: string; reviews: Review[] }) {
  const focus = await loadFocus(employeeId, reviews);
  return (
    <section aria-labelledby="focus" className="rounded-2xl border border-accent/20 bg-accent-soft/60 p-5 sm:p-6">
      <div className="flex items-center justify-between gap-3">
        <h2 id="focus" className="font-display text-2xl leading-tight">
          What to work on next
        </h2>
        <AIBadge>AI</AIBadge>
      </div>
      {focus ? (
        <>
          <p className="mt-3 text-[15px] leading-relaxed text-pretty">{focus.headline}</p>
          <ol className="mt-5 space-y-4">
            {focus.focus.map((f, i) => (
              <li key={i} className="grid grid-cols-[1.5rem_1fr] gap-3 border-t border-accent/15 pt-4 first:border-t-0 first:pt-0">
                <span className="font-display text-2xl leading-none text-accent">{i + 1}</span>
                <div>
                  <div className="font-medium">{f.area}</div>
                  <p className="mt-0.5 text-sm text-muted">{f.why}</p>
                  <p className="mt-1.5 text-sm">
                    <span className="font-medium text-accent">Next month: </span>
                    {f.next_step}
                  </p>
                </div>
              </li>
            ))}
          </ol>
          {focus.strength && (
            <p className="mt-5 border-t border-accent/15 pt-4 text-sm text-muted">
              <span className="font-medium text-ink">Keep doing: </span>
              {focus.strength}
            </p>
          )}
          <p className="mt-4 text-xs text-muted">Written by AI from your manager&rsquo;s comments and scores. Your manager&rsquo;s words in the timeline are the source.</p>
        </>
      ) : (
        <p className="mt-2 text-sm text-muted">The summary is not available right now. Your full feedback is in the timeline.</p>
      )}
    </section>
  );
}

export function FocusCardSkeleton() {
  return (
    <section className="rounded-2xl border border-accent/20 bg-accent-soft/60 p-5 sm:p-6" aria-busy="true">
      <div className="flex items-center justify-between">
        <div className="font-display text-2xl">What to work on next</div>
        <AIBadge>AI</AIBadge>
      </div>
      <p className="mt-2 text-sm text-muted">Reading your feedback…</p>
      <div className="mt-4 space-y-3" aria-hidden>
        <div className="h-4 w-11/12 animate-pulse rounded bg-accent/10" />
        <div className="h-4 w-4/5 animate-pulse rounded bg-accent/10" />
        <div className="h-4 w-2/3 animate-pulse rounded bg-accent/10" />
      </div>
    </section>
  );
}
