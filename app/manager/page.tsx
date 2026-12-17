import Link from "next/link";
import { io } from "next/cache";
import { requireRole } from "@/lib/session";
import { getAllReviews } from "@/lib/db";
import { EMPLOYEES, type Person } from "@/lib/team";
import { currentMonth, formatMonth } from "@/lib/months";
import { attentionFor, average, round1, type AttentionItem } from "@/lib/insights";
import { DIMENSIONS, type Review } from "@/lib/types";
import { AppHeader, Score, SectionHeading, Sparkline } from "@/components/ui";

interface Row {
  employee: Person;
  latest: Review | null;
  reviewedThisMonth: boolean;
  avgDelta: number | null;
  trend: number[]; // average per month, oldest → newest
  attention: AttentionItem | null;
}

export default async function ManagerDashboard() {
  const user = await requireRole("manager");
  await io(); // "this month" must be read per request, not at prerender
  const month = currentMonth();
  const reviews = await getAllReviews();

  const byEmployee = new Map<string, Review[]>();
  for (const r of reviews) byEmployee.set(r.employee_id, [...(byEmployee.get(r.employee_id) ?? []), r]);

  const rows: Row[] = EMPLOYEES.map((e) => {
    const list = byEmployee.get(e.id) ?? [];
    const [latest = null, prev = null] = list;
    return {
      employee: e,
      latest,
      reviewedThisMonth: latest?.month === month,
      avgDelta: latest && prev ? round1(average(latest) - average(prev)) : null,
      trend: list.slice(0, 5).map(average).reverse(),
      attention: attentionFor(e.id, list),
    };
  }).sort((a, b) => a.employee.name.localeCompare(b.employee.name));

  const pending = rows.filter((r) => !r.reviewedThisMonth);
  const done = rows.filter((r) => r.reviewedThisMonth);
  const flagged = rows.filter((r) => r.attention).sort((a, b) => Number(b.attention!.severity === "high") - Number(a.attention!.severity === "high"));
  // Suggest starting with whoever is flagged and still pending.
  const startWith = flagged.find((r) => !r.reviewedThisMonth) ?? pending[0] ?? null;
  const [monthName, year] = formatMonth(month).split(" ");

  return (
    <>
      <AppHeader user={user} />
      <main id="main" className="mx-auto w-full max-w-6xl flex-1 px-4 pt-10 pb-20 sm:px-6 sm:pt-14">
        {/* Header: the month and how far the manager has got, one tick per person */}
        <section className="grid gap-8 border-b border-line pb-10 md:grid-cols-[1fr_auto] md:items-end">
          <div>
            <p className="text-sm text-muted">{year} · monthly check-ins</p>
            <h1 className="mt-1 font-display text-5xl leading-[0.95] tracking-[-0.01em] text-balance sm:text-6xl">{monthName} reviews</h1>
            <p className="mt-4 max-w-md text-[15px] text-muted text-pretty">
              {pending.length === 0 ? (
                "Everyone is reviewed for this month."
              ) : (
                <>
                  <span className="text-ink">{pending.length} people</span> still need a review.
                  {startWith && (
                    <>
                      {" "}
                      Start with{" "}
                      <Link href={`/manager/employees/${startWith.employee.id}`} className="text-accent underline decoration-accent/30 underline-offset-4 hover:decoration-accent">
                        {startWith.employee.name}
                      </Link>
                      .
                    </>
                  )}
                </>
              )}
            </p>
          </div>
          <div>
            <div className="flex items-baseline justify-between gap-6 md:justify-end">
              <span className="text-sm text-muted">reviewed</span>
              <span className="font-mono text-4xl font-medium tabular-nums">
                {done.length}
                <span className="text-xl text-faint">/{rows.length}</span>
              </span>
            </div>
            <div className="mt-3 flex gap-1" role="img" aria-label={`${done.length} of ${rows.length} reviewed`}>
              {rows.map((r) => (
                <span key={r.employee.id} title={r.employee.name} className={`h-7 flex-1 rounded-[3px] md:w-2.5 md:flex-none ${r.reviewedThisMonth ? "bg-accent" : "bg-line"}`} />
              ))}
            </div>
          </div>
        </section>

        <div className="mt-12 grid gap-12 lg:grid-cols-[minmax(0,1fr)_19rem] lg:gap-14">
          {/* Team */}
          <div className="order-2 space-y-12 lg:order-1">
            {pending.length > 0 && (
              <section aria-labelledby="pending">
                <SectionHeading id="pending" title="To review" count={pending.length} />
                <TeamList rows={pending} />
              </section>
            )}
            {done.length > 0 && (
              <section aria-labelledby="done">
                <SectionHeading id="done" title="Done this month" count={done.length} />
                <TeamList rows={done} />
              </section>
            )}
          </div>

          {/* Rule-based flags */}
          <aside aria-labelledby="flags" className="order-1 lg:order-2">
            <div className="lg:sticky lg:top-24">
              <SectionHeading id="flags" title="Worth a conversation" />
              <p className="mt-2 text-sm text-muted">Big drops and low scores from recent reviews. Simple score rules, no AI.</p>
              {flagged.length === 0 ? (
                <p className="mt-6 text-sm text-muted">Nothing stands out right now.</p>
              ) : (
                <ul className="mt-5 grid gap-2 sm:grid-cols-2 lg:grid-cols-1">
                  {flagged.map(({ employee, attention: a, reviewedThisMonth }) => (
                    <li key={employee.id}>
                      <Link
                        href={`/manager/employees/${employee.id}`}
                        className={`group block rounded-r-xl border-l-[3px] bg-surface py-3.5 pr-4 pl-4 transition-[transform,box-shadow] hover:shadow-[0_1px_0_var(--line),0_8px_24px_-12px_rgba(60,50,30,0.25)] active:translate-y-px ${
                          a!.severity === "high" ? "border-low" : "border-mid"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-3">
                          <span className="font-medium">{employee.name}</span>
                          <Sparkline values={a!.series} className={a!.severity === "high" ? "text-low" : "text-mid"} label={`Recent values: ${a!.series.map(round1).join(", ")}`} />
                        </div>
                        <p className="mt-1 text-sm text-muted">{a!.reason}</p>
                        <p className="mt-2 text-xs font-medium text-accent">
                          {reviewedThisMonth ? "Reviewed this month" : "Not reviewed yet"} <span className="inline-block transition-transform group-hover:translate-x-0.5">→</span>
                        </p>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </aside>
        </div>
      </main>
    </>
  );
}

function TeamList({ rows }: { rows: Row[] }) {
  return (
    <div className="mt-5">
      <div className="hidden grid-cols-[minmax(0,1fr)_7.5rem_7rem_1.25rem] gap-4 px-3 pb-2 text-xs text-faint md:grid">
        <span>Person</span>
        <span>Output · Att. · Team</span>
        <span>Average trend</span>
        <span />
      </div>
      <ul className="border-t border-line">
        {rows.map(({ employee, latest, reviewedThisMonth, avgDelta, trend }) => (
          <li key={employee.id} className="border-b border-line">
            <Link
              href={`/manager/employees/${employee.id}`}
              className="group grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2.5 rounded-lg px-3 py-3.5 transition-colors hover:bg-surface active:bg-paper md:grid-cols-[minmax(0,1fr)_7.5rem_7rem_1.25rem]"
            >
              <span className="flex min-w-0 items-center gap-3">
                <span className="min-w-0">
                  <span className={`block truncate font-medium ${reviewedThisMonth ? "text-muted" : ""}`}>{employee.name}</span>
                  <span className="block truncate text-xs text-muted">
                    {employee.title}
                    {latest ? ` · last ${formatMonth(latest.month, "short")}` : " · no reviews yet"}
                  </span>
                </span>
              </span>

              <span className="col-span-2 row-start-2 flex items-center gap-1.5 md:col-span-1 md:row-start-auto md:pl-0">
                {latest ? (
                  DIMENSIONS.map((d) => <Score key={d.key} value={latest[d.key]} size="sm" label={d.label} />)
                ) : (
                  <span className="text-sm text-faint">—</span>
                )}
                <span className="ml-auto flex items-center gap-2 md:hidden">
                  <Sparkline values={trend} className="text-muted" />
                  <AvgDelta value={avgDelta} />
                </span>
              </span>

              <span className="hidden items-center gap-2 md:flex">
                <Sparkline values={trend} className="text-muted" label={`Average score trend: ${trend.map(round1).join(", ")}`} />
                <AvgDelta value={avgDelta} />
              </span>

              <span className="row-start-1 flex justify-end md:row-start-auto" aria-hidden>
                {reviewedThisMonth ? (
                  <svg viewBox="0 0 16 16" className="h-4 w-4 text-high">
                    <path d="M3 8.5l3 3 7-7" fill="none" stroke="currentColor" strokeWidth="2" />
                  </svg>
                ) : (
                  <span className="text-lg leading-none text-faint transition-[color,transform] group-hover:translate-x-0.5 group-hover:text-accent">→</span>
                )}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

function AvgDelta({ value }: { value: number | null }) {
  if (value === null) return <span className="w-8" />;
  if (value === 0) return <span className="w-8 font-mono text-xs text-faint">±0</span>;
  return <span className={`w-8 font-mono text-xs ${value > 0 ? "text-high" : "text-low"}`}>{value > 0 ? `+${value}` : value}</span>;
}
