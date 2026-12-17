# Crystal People (Lite): technical document

## What it does
- **Manager** (Ritika Sen): a team dashboard for the current month, showing who is reviewed and who is pending, everyone's latest scores and change, and a rule-based "worth a conversation" list (a score fell by 2 or more, a score at 2 or lower, or an average that has dropped three months in a row). Opening a person shows the review form: 1–5 on Output Quality, Attendance and Teamwork, with last month's score and the change shown next to each; a comment box; an optional **AI feedback check**; and their history.
- **Employee**: latest scores with the change since last month, a timeline of every month (scores, change, the manager's comment), a trend chart, and an **AI "what to work on next"** card.

## Architecture
```
Browser ──(Server Actions / RSC)──▶ Next.js on Vercel ──▶ Supabase Postgres (service-role key)
                                              └────────▶ Gemini / Groq (OpenAI-compatible chat API)
```
- **No secrets in the browser.** Every Supabase query and AI call runs on the server (`lib/db.ts` and `lib/ai.ts` import `server-only`). RLS is enabled on every table with no policies, so the public anon key can read nothing.
- **Login:** hardcoded users (`lib/team.ts`), as the brief allows. A successful login sets an httpOnly cookie that holds the user id plus an HMAC-SHA256 signature (`lib/session.ts`). Every page and every server action checks the role again on the server.
- **Rendering:** Next.js 16 with Cache Components. Pages stream: the shell renders instantly, the data arrives after, and the employee's AI card loads in its own Suspense boundary, so a slow model never blocks the timeline.

## Data model (Supabase)
| Table | Purpose |
|---|---|
| `employees` | id, name, title, manager_id (seeded from `lib/team.ts`) |
| `reviews` | **one row per employee per month**: `output_quality`, `attendance`, `teamwork` (smallint, 1–5 enforced by a check), `comment`, `month` (first day of the month), `created_at`, plus `ai_flags` (jsonb: what the check said) and `ai_suggestion_used` (bool). `unique(employee_id, month)` stops duplicates at the database level. |
| `ai_summaries` | caches the employee focus summary, keyed by the review it was built from |

## AI design
**1. Feedback check (manager, before submit).** Code first works out the facts: each score versus last month, and the average of earlier reviews (`lib/insights.ts`). The model gets those facts, the draft comment and the last two comments. It returns strict JSON:
- issues typed as `mismatch` (the words contradict a score), `missing` (a low score or a big change the comment ignores), `vague` or `tone`, each with the exact quote it refers to
- a suggested rewrite in the manager's voice

The prompt forbids changing scores and inventing facts. When a specific example is needed, the model inserts a `[placeholder]`, and the form will not submit until every placeholder is replaced. The check result and whether the rewrite was used are stored with the review.

**2. Focus summary (employee).** The model turns the last four months of scores and comments into 1–3 focus areas, each with a reason and a next step. It is generated once per new review and cached in `ai_summaries`.

**Guardrails:** 20-second timeout per call, with one retry and then a fallback Gemini model when the free tier returns 429 or 503; responses validated against the expected shape (bad output is rejected, not shown); a per-user rate limit (20 checks per 10 minutes) to protect the free quota. If the AI is down, the manager can still submit and the employee still sees the full timeline. The provider can be switched with environment variables (Gemini, Groq or any OpenAI-compatible endpoint).

## Tradeoffs and limits
- Hardcoded login and a shared demo password: fine for a prototype, but real use needs SSO (e.g. Supabase Auth or Google Workspace) and per-user RLS policies.
- One manager and one team. Multiple managers would need `manager_id` filtering and policies.
- Submitted reviews cannot be edited (the unique constraint enforces this). Edits would need an audit trail.
- The rate limiter is per server instance and in memory. Production would use Redis or a database counter.
- Months are calculated in IST (Asia/Kolkata).
