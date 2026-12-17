import "server-only";
import { describeFacts, scoreFacts } from "./insights";
import { formatMonth } from "./months";
import { DIMENSIONS, type DimensionKey, type FeedbackCheck, type FeedbackIssue, type FocusSummary, type Review, type Scores } from "./types";

// One OpenAI-compatible chat call works for Gemini (free tier), Groq (free tier)
// or any other compatible endpoint, chosen by environment variables.
interface Provider {
  baseUrl: string;
  apiKey: string;
  /** Tried in order: free tiers are often overloaded (503) or rate-limited (429). */
  models: string[];
}

function provider(): Provider | null {
  if (process.env.AI_API_KEY && process.env.AI_BASE_URL && process.env.AI_MODEL) {
    return { baseUrl: process.env.AI_BASE_URL, apiKey: process.env.AI_API_KEY, models: [process.env.AI_MODEL] };
  }
  if (process.env.GEMINI_API_KEY) {
    const primary = process.env.AI_MODEL ?? process.env.GEMINI_MODEL ?? "gemini-2.5-flash";
    const fallback = process.env.GEMINI_FALLBACK_MODEL ?? "gemini-2.5-flash";
    return {
      baseUrl: "https://generativelanguage.googleapis.com/v1beta/openai",
      apiKey: process.env.GEMINI_API_KEY,
      models: [...new Set([primary, fallback])],
    };
  }
  if (process.env.GROQ_API_KEY) {
    return { baseUrl: "https://api.groq.com/openai/v1", apiKey: process.env.GROQ_API_KEY, models: [process.env.AI_MODEL ?? "llama-3.3-70b-versatile"] };
  }
  return null;
}

export class AIUnavailable extends Error {}

const RETRYABLE = new Set([429, 500, 502, 503, 504]);

async function callModel(p: Provider, model: string, system: string, user: string): Promise<Response> {
  return fetch(`${p.baseUrl}/chat/completions`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${p.apiKey}` },
    body: JSON.stringify({
      model,
      temperature: 0.2,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: system },
        { role: "user", content: user },
      ],
    }),
    signal: AbortSignal.timeout(20_000),
  });
}

async function chatJSON(system: string, user: string): Promise<{ json: unknown; model: string }> {
  const p = provider();
  if (!p) throw new AIUnavailable("No AI provider is configured.");

  // Each model gets one retry on a transient error, then the next model is tried.
  let lastStatus = 0;
  for (const model of p.models) {
    for (let attempt = 0; attempt < 2; attempt++) {
      let res: Response;
      try {
        res = await callModel(p, model, system, user);
      } catch (e) {
        console.error("AI fetch failed", model, e instanceof Error ? e.name : e);
        lastStatus = -1;
        break; // timeout or network: move to the next model
      }
      if (res.ok) {
        const body = await res.json();
        const text: string = body?.choices?.[0]?.message?.content ?? "";
        const cleaned = text.replace(/^```(?:json)?\s*/i, "").replace(/```\s*$/, "").trim();
        try {
          return { json: JSON.parse(cleaned), model };
        } catch {
          console.error("AI returned non-JSON", model, text.slice(0, 300));
          lastStatus = -2;
          break;
        }
      }
      lastStatus = res.status;
      console.error("AI error", model, res.status, (await res.text().catch(() => "")).slice(0, 300));
      if (!RETRYABLE.has(res.status)) break;
      if (attempt === 0) await new Promise((r) => setTimeout(r, 1200));
    }
  }
  throw new AIUnavailable(
    lastStatus === 429
      ? "The free AI quota is busy. Try again in a minute."
      : lastStatus === -1
        ? "The AI service did not answer in time."
        : "The AI service is busy right now. Try again shortly."
  );
}

/* ------------------------------------------------------------------ */
/* Feedback Check: reviews a manager's draft comment before submission */
/* ------------------------------------------------------------------ */

const FEEDBACK_SYSTEM = `You review a manager's written monthly feedback for one employee BEFORE it is sent.
The employee will read this comment; it is the part of the review that tells them what to keep doing and what to change.

You receive: the scores (1-5) the manager chose for Output Quality, Attendance and Teamwork, computed changes versus earlier months, the manager's draft comment, and the last comments this employee received.

Find real problems only:
- "mismatch": the comment says something that contradicts a score (e.g. praises teamwork while Teamwork is 2/5, or criticises attendance while Attendance is 5/5).
- "missing": a score that is 2 or lower, changed by 2 or more points, or marked RECURRING, and the comment says nothing about it. The employee would be surprised by the number. For RECURRING ones, say it is a repeat issue (e.g. "third month in a row").
- "vague": praise or criticism with no example and no next step ("good work", "needs to improve").
- "tone": wording that is personal, harsh or demotivating rather than about the work.

Then write "suggested_comment": a rewrite in the manager's own voice and language, first person, addressed to the employee ("you"), 60-130 words.
- Keep everything true from the draft. Cover every issue you raised.
- For each dimension at 3 or below, include one next step for next month, in plain text (no brackets). Prefer a next step already given in the previous comments; otherwise keep it general and observable. Next steps are written as normal sentences, NEVER inside brackets.
- If a problem repeats from earlier months, say so plainly.
- NEVER invent facts: no projects, clients, tools, numbers, dates, behaviours or events that are not in the draft or previous comments.
- Where only the manager knows the specific example, insert a placeholder in square brackets that NAMES what to fill in, max 8 words, never a suggestion or a sentence. Good: [a day the handover was missed]. Bad: [such as by giving advance notice]. Brackets are ONLY for facts the manager must supply (an example, a date, a task name). Use at most 2 placeholders, or none if the draft already has specifics.
- Never mention AI or this review process. Use the exact month counts given in the facts; do not recount.

Rules:
- Do not judge or change the scores. They are the manager's decision.
- Each issue "message" is one sentence, max 25 words, addressed to the manager.
- "quote" is the exact phrase from the draft the issue is about, or null.
- "dimension" is one of "output_quality", "attendance", "teamwork", or null.
- If the draft has no real problems, return verdict "ready", an empty issues list, and a lightly polished suggested_comment.
- If the draft is empty or only a few words, return verdict "needs_work" with one "vague" issue and a starter draft built only from the scores, with placeholders.

Return only JSON:
{"verdict":"ready"|"needs_work","issues":[{"type":"mismatch"|"missing"|"vague"|"tone","dimension":string|null,"quote":string|null,"message":string}],"suggested_comment":string}`;

export async function checkFeedback(input: {
  employeeName: string;
  employeeTitle: string;
  month: string;
  scores: Scores;
  comment: string;
  history: Review[]; // newest first, before `month`
}): Promise<FeedbackCheck> {
  const facts = describeFacts(scoreFacts(input.scores, input.history));
  const past = input.history.slice(0, 2).map((r) => `${formatMonth(r.month)}: "${r.comment}"`);
  const user = [
    `Employee: ${input.employeeName} (${input.employeeTitle})`,
    `Review month: ${formatMonth(input.month)}`,
    "",
    "Scores and changes:",
    ...facts.map((f) => `- ${f}`),
    "",
    "Previous comments:",
    ...(past.length ? past.map((p) => `- ${p}`) : ["- none (first review)"]),
    "",
    "Draft comment:",
    `"""${input.comment.trim() || "(empty)"}"""`,
  ].join("\n");

  const { json, model } = await chatJSON(FEEDBACK_SYSTEM, user);
  return { ...parseFeedback(json), model };
}

const ISSUE_TYPES = new Set(["mismatch", "missing", "vague", "tone"]);
const DIM_KEYS = new Set<string>(DIMENSIONS.map((d) => d.key));

function parseFeedback(raw: unknown): FeedbackCheck {
  const o = (raw ?? {}) as Record<string, unknown>;
  const issues: FeedbackIssue[] = Array.isArray(o.issues)
    ? o.issues.flatMap((i): FeedbackIssue[] => {
        const it = (i ?? {}) as Record<string, unknown>;
        if (!ISSUE_TYPES.has(String(it.type)) || typeof it.message !== "string") return [];
        return [
          {
            type: it.type as FeedbackIssue["type"],
            dimension: DIM_KEYS.has(String(it.dimension)) ? (it.dimension as DimensionKey) : null,
            quote: typeof it.quote === "string" && it.quote.trim() ? it.quote : null,
            message: it.message.slice(0, 300),
          },
        ];
      })
    : [];
  // The model sometimes reports one problem twice (a contradiction and an omission on the same dimension).
  const contradicted = new Set(issues.filter((i) => i.type === "mismatch").map((i) => i.dimension));
  const deduped = issues.filter((i) => !(i.type === "missing" && i.dimension && contradicted.has(i.dimension))).slice(0, 6);
  const suggested = typeof o.suggested_comment === "string" ? o.suggested_comment.trim() : "";
  if (!suggested) throw new AIUnavailable("The AI answer was incomplete.");
  return {
    verdict: o.verdict === "ready" && deduped.length === 0 ? "ready" : "needs_work",
    issues: deduped,
    suggested_comment: suggested.slice(0, 2000),
  };
}

/* ------------------------------------------------------------- */
/* Focus summary: turns an employee's feedback history into next steps */
/* ------------------------------------------------------------- */

const FOCUS_SYSTEM = `You help an employee understand their monthly performance feedback.
You receive their reviews (scores 1-5 for Output Quality, Attendance, Teamwork, and the manager's comment), newest first.

Write for the employee, in second person, plain and encouraging but honest.
- "headline": one sentence, max 20 words, on the overall direction across the months.
- "strength": one sentence on what the feedback consistently praises.
- "focus": 1 to 3 items, most important first. Each: "area" (2-4 words), "why" (one sentence citing what the feedback or score trend actually shows), "next_step" (one concrete action for next month).
Only use what is in the reviews. Never invent projects, events or numbers. If a theme repeats across months, say so.

Return only JSON: {"headline":string,"strength":string,"focus":[{"area":string,"why":string,"next_step":string}]}`;

export async function summariseFocus(reviews: Review[]): Promise<{ summary: FocusSummary; model: string }> {
  const lines = reviews.slice(0, 4).map(
    (r) => `${formatMonth(r.month)} | Output ${r.output_quality}/5, Attendance ${r.attendance}/5, Teamwork ${r.teamwork}/5 | "${r.comment}"`
  );
  const { json, model } = await chatJSON(FOCUS_SYSTEM, lines.join("\n"));
  const o = (json ?? {}) as Record<string, unknown>;
  const focus = Array.isArray(o.focus)
    ? o.focus
        .map((f) => (f ?? {}) as Record<string, unknown>)
        .filter((f) => typeof f.area === "string" && typeof f.why === "string" && typeof f.next_step === "string")
        .slice(0, 3)
        .map((f) => ({ area: String(f.area), why: String(f.why), next_step: String(f.next_step) }))
    : [];
  if (typeof o.headline !== "string" || !focus.length) throw new AIUnavailable("The AI answer was incomplete.");
  return { summary: { headline: o.headline, strength: typeof o.strength === "string" ? o.strength : "", focus }, model };
}
