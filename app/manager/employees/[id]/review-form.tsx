"use client";

import Link from "next/link";
import { useMemo, useState, useTransition } from "react";
import { runFeedbackCheck, submitReview } from "@/app/actions";
import type { Person } from "@/lib/team";
import { DIMENSIONS, SCORE_LABELS, type DimensionKey, type FeedbackCheck, type FeedbackIssue, type Review } from "@/lib/types";
import { AIBadge, Delta, scoreTone } from "@/components/ui";

type MonthOption = { value: string; label: string; taken: boolean };
type Draft = Record<DimensionKey, number | null>;

const ISSUE_LABEL: Record<FeedbackIssue["type"], string> = {
  mismatch: "Contradicts score",
  missing: "Not mentioned",
  vague: "Too vague",
  tone: "Tone",
};

const PLACEHOLDER = /\[[^\]]{2,}\]/;

export function ReviewForm({
  employee,
  monthOptions,
  history,
  nextPending,
}: {
  employee: Person;
  monthOptions: MonthOption[];
  history: Review[];
  nextPending: Person | null;
}) {
  const [month, setMonth] = useState(monthOptions.find((m) => !m.taken)?.value ?? monthOptions[0].value);
  const [scores, setScores] = useState<Draft>({ output_quality: null, attendance: null, teamwork: null });
  const [comment, setComment] = useState("");
  const [check, setCheck] = useState<FeedbackCheck | null>(null);
  const [checkedText, setCheckedText] = useState<string | null>(null);
  const [usedSuggestion, setUsedSuggestion] = useState(false);
  const [checkError, setCheckError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [checking, startCheck] = useTransition();
  const [saving, startSave] = useTransition();

  const previous = useMemo(() => history.find((r) => r.month < month) ?? null, [history, month]);
  const allScored = DIMENSIONS.every((d) => scores[d.key] !== null);
  const snapshot = JSON.stringify({ month, scores, comment });
  const stale = check !== null && checkedText !== snapshot;
  const hasPlaceholder = PLACEHOLDER.test(comment);

  function onCheck() {
    setCheckError(null);
    startCheck(async () => {
      const res = await runFeedbackCheck({ employeeId: employee.id, month, scores, comment });
      if (res.ok) {
        setCheck(res.check);
        setCheckedText(snapshot);
      } else {
        setCheckError(res.error);
      }
    });
  }

  function applySuggestion() {
    if (!check) return;
    setComment(check.suggested_comment);
    setUsedSuggestion(true);
    // Applying the rewrite is the answer to the check, so it is not "stale".
    setCheckedText(JSON.stringify({ month, scores, comment: check.suggested_comment }));
  }

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!allScored) return setError("Score all three areas first.");
    if (hasPlaceholder) return setError("Replace the [bracketed] placeholders with real examples before submitting.");
    startSave(async () => {
      const res = await submitReview({ employeeId: employee.id, month, scores, comment, aiCheck: check, aiSuggestionUsed: usedSuggestion });
      if (res.ok) setSaved(true);
      else setError(res.error);
    });
  }

  if (saved) {
    return (
      <div className="rounded-2xl border border-line bg-surface p-8">
        <div className="flex h-10 w-10 items-center justify-center rounded-full bg-high-soft text-high">
          <svg viewBox="0 0 16 16" className="h-5 w-5" aria-hidden>
            <path d="M3 8.5l3 3 7-7" fill="none" stroke="currentColor" strokeWidth="2" />
          </svg>
        </div>
        <p className="mt-4 font-display text-3xl">Review saved</p>
        <p className="mt-1 text-sm text-muted">
          {employee.name} can now see it in their timeline for {monthOptions.find((m) => m.value === month)?.label}.
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          {nextPending && (
            <Link href={`/manager/employees/${nextPending.id}`} className="rounded-lg bg-ink px-4 py-2.5 text-sm font-medium text-paper hover:opacity-90">
              Next: {nextPending.name} →
            </Link>
          )}
          <Link href="/manager" className="rounded-lg border border-line px-4 py-2.5 text-sm hover:border-ink">
            Back to team
          </Link>
        </div>
      </div>
    );
  }

  if (monthOptions.every((m) => m.taken)) {
    return (
      <div className="rounded-2xl border border-line bg-surface p-8">
        <p className="font-display text-2xl">All caught up</p>
        <p className="mt-1 text-sm text-muted">{employee.name} has reviews for the last three months.</p>
        {nextPending && (
          <Link href={`/manager/employees/${nextPending.id}`} className="mt-5 inline-flex rounded-lg bg-ink px-4 py-2.5 text-sm font-medium text-paper hover:opacity-90">
            Next: {nextPending.name} →
          </Link>
        )}
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="space-y-8">
      <div className="flex flex-wrap items-center gap-3">
        <label htmlFor="month" className="text-sm text-muted">
          Review for
        </label>
        <select
          id="month"
          value={month}
          onChange={(e) => setMonth(e.target.value)}
          className="rounded-lg border border-line bg-surface px-3 py-2 text-sm font-medium"
        >
          {monthOptions.map((m) => (
            <option key={m.value} value={m.value} disabled={m.taken}>
              {m.label}
              {m.taken ? " (done)" : ""}
            </option>
          ))}
        </select>
      </div>

      <fieldset>
        <legend className="mb-3 flex w-full flex-wrap items-baseline justify-between gap-2">
          <span className="font-display text-[26px] leading-none">Scores</span>
          <span className="font-mono text-xs text-faint">1 well below · 3 meets · 5 outstanding</span>
        </legend>
        <div className="divide-y divide-line rounded-2xl border border-line bg-surface">
        {DIMENSIONS.map((d) => {
          const value = scores[d.key];
          const last = previous ? previous[d.key] : null;
          return (
            <div key={d.key} className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <div className="font-medium">{d.label}</div>
                <div className="mt-0.5 flex items-center gap-2 text-xs text-muted">
                  {last !== null ? (
                    <>
                      <span>Last: {last}</span>
                      {value !== null && <Delta value={value - last} />}
                    </>
                  ) : (
                    <span>First review</span>
                  )}
                  {value !== null && <span className="text-ink">· {SCORE_LABELS[value]}</span>}
                </div>
              </div>
              <div role="radiogroup" aria-label={d.label} className="flex gap-1.5">
                {[1, 2, 3, 4, 5].map((n) => {
                  const selected = value === n;
                  const tone = scoreTone(n);
                  const selectedClass = { low: "bg-low text-white border-low", mid: "bg-mid text-white border-mid", high: "bg-high text-white border-high" }[tone];
                  return (
                    <button
                      key={n}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      aria-label={`${n}, ${SCORE_LABELS[n]}`}
                      onClick={() => setScores((s) => ({ ...s, [d.key]: n }))}
                      className={`h-11 w-11 rounded-lg border font-mono text-sm font-medium transition-[background-color,border-color,color,transform] active:scale-95 ${
                        selected ? selectedClass : "border-line bg-paper text-muted hover:border-ink hover:text-ink"
                      }`}
                    >
                      {n}
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
        </div>
      </fieldset>

      <div className="space-y-2">
        <div className="flex items-end justify-between">
          <label htmlFor="comment" className="font-display text-[26px] leading-none">
            Feedback for {employee.name.split(" ")[0]}
          </label>
          <span className="font-mono text-xs text-faint">{comment.length} / 3000</span>
        </div>
        <textarea
          id="comment"
          value={comment}
          onChange={(e) => {
            setComment(e.target.value);
            if (usedSuggestion && check && e.target.value.trim() === "") setUsedSuggestion(false);
          }}
          rows={7}
          maxLength={3000}
          placeholder="What went well, what to change, and one thing to focus on next month."
          className="block w-full resize-y rounded-2xl border border-line bg-surface px-4 py-3 text-[15px] leading-relaxed placeholder:text-faint"
        />
        {hasPlaceholder && <p className="text-sm text-mid">Fill in the [bracketed] parts with a real example before submitting.</p>}
      </div>

      <AIPanel
        check={check}
        stale={stale}
        checking={checking}
        error={checkError}
        canCheck={allScored}
        onCheck={onCheck}
        onApply={applySuggestion}
        applied={usedSuggestion && comment === check?.suggested_comment}
      />

      {error && (
        <p role="alert" className="rounded-md bg-low-soft px-3 py-2 text-sm text-low">
          {error}
        </p>
      )}

      <div className="flex flex-col-reverse gap-3 border-t border-line pt-6 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-xs text-muted">The employee sees the scores and this comment. The coach is optional and never changes scores.</p>
        <button
          type="submit"
          disabled={saving || !allScored}
          className="rounded-lg bg-ink px-5 py-3 text-sm font-medium text-paper transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
        >
          {saving ? "Saving…" : "Submit review"}
        </button>
      </div>
    </form>
  );
}

function AIPanel({
  check,
  stale,
  checking,
  error,
  canCheck,
  onCheck,
  onApply,
  applied,
}: {
  check: FeedbackCheck | null;
  stale: boolean;
  checking: boolean;
  error: string | null;
  canCheck: boolean;
  onCheck: () => void;
  onApply: () => void;
  applied: boolean;
}) {
  return (
    <section className="overflow-hidden rounded-2xl border border-accent/20 bg-accent-soft/60" aria-live="polite" aria-labelledby="coach">
      <div className="flex flex-col gap-4 p-5 sm:flex-row sm:items-start sm:justify-between sm:p-6">
        <div className="max-w-md">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <AIBadge>AI</AIBadge>
            <h3 id="coach" className="font-display text-[24px] leading-none">
              Feedback coach
            </h3>
          </div>
          <p className="mt-2 text-sm text-muted text-pretty">
            Reads your comment against the scores and earlier months. It flags contradictions, drops you didn&rsquo;t mention and vague lines, then
            suggests a rewrite. Scores stay yours.
          </p>
        </div>
        <button
          type="button"
          onClick={onCheck}
          disabled={!canCheck || checking}
          className="shrink-0 rounded-lg bg-accent px-4 py-2.5 text-sm font-medium text-paper transition-[opacity,transform] hover:opacity-90 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40"
        >
          {checking ? "Reading…" : check ? "Check again" : "Check my feedback"}
        </button>
      </div>

      {(!canCheck && !check) || error ? (
        <div className="border-t border-accent/15 px-5 py-3 text-sm sm:px-6">
          {error ? <span className="text-low">{error}</span> : <span className="text-muted">Pick all three scores first.</span>}
        </div>
      ) : null}

      {checking && !check && (
        <div className="space-y-2.5 border-t border-accent/15 px-5 py-5 sm:px-6" aria-hidden>
          <div className="h-3.5 w-3/4 animate-pulse rounded bg-accent/10" />
          <div className="h-3.5 w-2/3 animate-pulse rounded bg-accent/10" />
          <div className="h-3.5 w-1/2 animate-pulse rounded bg-accent/10" />
        </div>
      )}

      {check && (
        <div className={`border-t border-accent/15 transition-opacity ${stale || checking ? "opacity-50" : ""}`}>
          <div className="flex items-center justify-between gap-3 px-5 pt-4 sm:px-6">
            <span className={`text-sm font-medium ${check.verdict === "ready" ? "text-high" : "text-mid"}`}>
              {check.verdict === "ready" ? "Clear and consistent with the scores" : `${check.issues.length} thing${check.issues.length === 1 ? "" : "s"} to fix`}
            </span>
            {stale && <span className="text-xs text-muted">You edited since this check</span>}
          </div>

          {check.issues.length > 0 && (
            <ol className="mt-3 space-y-px px-5 sm:px-6">
              {check.issues.map((issue, i) => (
                <li key={i} className="grid grid-cols-[7.5rem_1fr] gap-3 rounded-lg bg-surface/70 px-3 py-2.5 text-sm max-sm:grid-cols-1 max-sm:gap-1">
                  <span className="text-xs font-medium leading-5 text-mid">{ISSUE_LABEL[issue.type]}</span>
                  <span className="leading-relaxed">
                    {issue.quote && <span className="mr-1 rounded bg-mid-soft px-1 italic">&ldquo;{issue.quote}&rdquo;</span>}
                    {issue.message}
                  </span>
                </li>
              ))}
            </ol>
          )}

          <div className="p-5 sm:p-6">
            <div className="text-sm font-medium">Suggested rewrite</div>
            <p className="mt-2 rounded-xl border border-line bg-surface p-4 text-[15px] leading-[1.7] whitespace-pre-line">
              <Highlighted text={check.suggested_comment} />
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
              <button
                type="button"
                onClick={onApply}
                disabled={applied}
                className="rounded-lg border border-accent bg-surface px-4 py-2 text-sm font-medium text-accent transition-[background-color,color,transform] hover:bg-accent hover:text-paper active:scale-[0.98] disabled:border-line disabled:text-muted disabled:hover:bg-surface"
              >
                {applied ? "Applied, edit it above" : "Use this rewrite"}
              </button>
              <span className="text-xs text-muted">
                <mark className="rounded bg-mid-soft px-0.5 text-mid">[Highlighted]</mark> parts are yours to fill in. The coach doesn&rsquo;t invent examples.
              </span>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

function Highlighted({ text }: { text: string }) {
  const parts = text.split(/(\[[^\]]+\])/g);
  return (
    <>
      {parts.map((p, i) =>
        p.startsWith("[") && p.endsWith("]") ? (
          <mark key={i} className="rounded bg-mid-soft px-0.5 text-mid">
            {p}
          </mark>
        ) : (
          <span key={i}>{p}</span>
        )
      )}
    </>
  );
}
