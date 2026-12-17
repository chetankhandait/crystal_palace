import { Suspense } from "react";
import { requireRole } from "@/lib/session";
import { getReviewsForEmployee } from "@/lib/db";
import { formatMonth } from "@/lib/months";
import { average, round1 } from "@/lib/insights";
import { DIMENSIONS, SCORE_LABELS } from "@/lib/types";
import { AppHeader, Delta, Score, Sparkline } from "@/components/ui";
import { Timeline } from "@/components/timeline";
import { TrendChart } from "@/components/trend-chart";
import { FocusCard, FocusCardSkeleton } from "./focus-card";

export default async function EmployeeDashboard() {
  const user = await requireRole("employee");
  const reviews = await getReviewsForEmployee(user.id);
  const [latest, prev] = reviews;
  const firstName = user.name.split(" ")[0];
  const trend = reviews.slice(0, 6).map(average).reverse();

  return (
    <>
      <AppHeader user={user} />
      <main id="main" className="mx-auto w-full max-w-6xl flex-1 px-4 pt-10 pb-20 sm:px-6 sm:pt-14">
        {!latest ? (
          <section className="max-w-xl">
            <p className="text-sm text-muted">{user.title}</p>
            <h1 className="mt-1 font-display text-5xl leading-[0.95] tracking-[-0.01em] sm:text-6xl">Hi {firstName}</h1>
            <p className="mt-5 text-[15px] leading-relaxed text-muted">
              You don&rsquo;t have any check-ins yet. After your manager reviews your month, your scores and their feedback will appear here, newest first.
            </p>
          </section>
        ) : (
          <>
            {/* Latest month at a glance */}
            <section aria-labelledby="latest" className="grid gap-8 border-b border-line pb-10 md:grid-cols-[1fr_auto] md:items-end">
              <div>
                <p className="text-sm text-muted">
                  {user.title} · {reviews.length} check-in{reviews.length === 1 ? "" : "s"}
                </p>
                <h1 id="latest" className="mt-1 font-display text-5xl leading-[0.95] tracking-[-0.01em] text-balance sm:text-6xl">
                  Your {formatMonth(latest.month).split(" ")[0]} review
                </h1>
                {trend.length >= 2 && (
                  <p className="mt-4 flex items-center gap-3 text-[15px] text-muted">
                    <Sparkline values={trend} className="text-accent" label={`Average score trend: ${trend.map(round1).join(", ")}`} />
                    <span>
                      Average <span className="font-mono text-ink tabular-nums">{round1(trend[trend.length - 1])}</span> this month, trend over {trend.length} months
                    </span>
                  </p>
                )}
              </div>
              <dl className="grid grid-cols-3 gap-3 sm:gap-5">
                {DIMENSIONS.map((d) => (
                  <div key={d.key} className="min-w-0">
                    <dt className="truncate text-xs text-muted">{d.label}</dt>
                    <dd className="mt-2 flex items-center gap-2">
                      <Score value={latest[d.key]} size="lg" label={d.label} />
                      <span className="flex flex-col gap-0.5">
                        <Delta value={prev ? latest[d.key] - prev[d.key] : null} />
                        <span className="hidden text-xs text-faint sm:block">{SCORE_LABELS[latest[d.key]]}</span>
                      </span>
                    </dd>
                  </div>
                ))}
              </dl>
            </section>

            <div className="mt-12 grid gap-12 lg:grid-cols-[minmax(0,1fr)_23rem] lg:gap-14">
              <section aria-labelledby="timeline" className="order-2 lg:order-1">
                <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                  <h2 id="timeline" className="font-display text-[26px] leading-none">
                    Feedback from your manager
                  </h2>
                  <span className="font-mono text-sm text-faint">{reviews.length}</span>
                </div>
                <div className="mt-6">
                  <Timeline reviews={reviews} />
                </div>
              </section>
              <div className="order-1 lg:order-2">
                <div className="space-y-6 lg:sticky lg:top-24">
                  <Suspense fallback={<FocusCardSkeleton />}>
                    <FocusCard employeeId={user.id} reviews={reviews} />
                  </Suspense>
                  {reviews.length >= 2 && (
                    <section aria-labelledby="trend" className="rounded-2xl border border-line bg-surface p-5">
                      <h2 id="trend" className="font-display text-[22px] leading-none">
                        Last {Math.min(reviews.length, 6)} months
                      </h2>
                      <div className="mt-4">
                        <TrendChart reviews={reviews} />
                      </div>
                    </section>
                  )}
                </div>
              </div>
            </div>
          </>
        )}
      </main>
    </>
  );
}
