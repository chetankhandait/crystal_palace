import Link from "next/link";
import { io } from "next/cache";
import { notFound } from "next/navigation";
import { requireRole } from "@/lib/session";
import { getAllReviews } from "@/lib/db";
import { EMPLOYEES, findEmployee } from "@/lib/team";
import { currentMonth, formatMonth, shiftMonth } from "@/lib/months";
import { AppHeader, Score, Sparkline } from "@/components/ui";
import { attentionFor, average, round1 } from "@/lib/insights";
import { DIMENSIONS } from "@/lib/types";
import { Timeline } from "@/components/timeline";
import { ReviewForm } from "./review-form";

export default async function EmployeeReviewPage({ params }: PageProps<"/manager/employees/[id]">) {
  const user = await requireRole("manager");
  const { id } = await params;
  const employee = findEmployee(id);
  if (!employee) notFound();

  const all = await getAllReviews();
  const history = all.filter((r) => r.employee_id === employee.id);
  await io(); // "this month" must be read per request, not at prerender
  const month = currentMonth();
  const reviewed = new Set(history.map((r) => r.month));

  // The manager can file this month or catch up on the two before it.
  const monthOptions = [0, -1, -2].map((n) => {
    const m = shiftMonth(month, n);
    return { value: m, label: formatMonth(m), taken: reviewed.has(m) };
  });

  const flag = attentionFor(employee.id, history);
  const last = history[0] ?? null;
  const trend = history.slice(0, 6).map(average).reverse();

  const reviewedThisMonth = new Set(all.filter((r) => r.month === month).map((r) => r.employee_id));
  const nextPending = EMPLOYEES.find((e) => e.id !== employee.id && !reviewedThisMonth.has(e.id)) ?? null;

  return (
    <>
      <AppHeader user={user} nav={{ href: "/manager", label: "← Team" }} />
      <main id="main" className="mx-auto w-full max-w-6xl flex-1 px-4 pt-8 pb-20 sm:px-6 sm:pt-12">
        <Link href="/manager" className="text-sm text-muted hover:text-ink sm:hidden">
          ← Team
        </Link>
        {/* Context the manager needs before scoring */}
        <header className="mt-2 grid gap-6 border-b border-line pb-8 sm:mt-4 md:grid-cols-[1fr_auto] md:items-end">
          <div>
            <p className="text-sm text-muted">{employee.title}</p>
            <h1 className="mt-1 font-display text-5xl leading-[0.95] tracking-[-0.01em]">{employee.name}</h1>
            {flag && (
              <p className={`mt-4 inline-flex items-center gap-2 rounded-md px-2.5 py-1 text-sm ${flag.severity === "high" ? "bg-low-soft text-low" : "bg-mid-soft text-mid"}`}>
                <span className="h-1.5 w-1.5 rounded-full bg-current" aria-hidden />
                {flag.reason}
              </p>
            )}
          </div>
          {last && (
            <dl className="flex items-end gap-6">
              <div>
                <dt className="text-xs text-muted">Last review · {formatMonth(last.month, "short")}</dt>
                <dd className="mt-2 flex gap-1.5">
                  {DIMENSIONS.map((d) => (
                    <Score key={d.key} value={last[d.key]} label={d.label} />
                  ))}
                </dd>
              </div>
              {trend.length >= 2 && (
                <div>
                  <dt className="text-xs text-muted">Average, {trend.length} months</dt>
                  <dd className="mt-2 flex h-8 items-center gap-2">
                    <Sparkline values={trend} className="text-accent" label={`Average score trend: ${trend.map(round1).join(", ")}`} />
                    <span className="font-mono text-sm tabular-nums">{round1(trend[trend.length - 1])}</span>
                  </dd>
                </div>
              )}
            </dl>
          )}
        </header>

        <div className="mt-10 grid gap-12 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] lg:gap-14">
          <section aria-labelledby="new-review">
            <h2 id="new-review" className="sr-only">
              New review
            </h2>
            <ReviewForm key={employee.id} employee={employee} monthOptions={monthOptions} history={history} nextPending={nextPending} />
          </section>
          <aside aria-labelledby="history">
            <h2 id="history" className="font-display text-[26px] leading-none">
              Past reviews
            </h2>
            <div className="mt-4">
              <Timeline reviews={history} compact />
            </div>
          </aside>
        </div>
      </main>
    </>
  );
}
