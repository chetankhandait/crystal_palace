# Crystal People (Lite)

Monthly performance check-ins for a 20-person team. Managers score each person 1–5 on Output Quality, Attendance and Teamwork and write a comment; employees see their history as a timeline. An AI feedback check reviews the manager's comment against the scores before it is sent.

**Stack:** Next.js 16 (App Router, Server Actions) · Supabase Postgres · Gemini free tier (or Groq) through an OpenAI-compatible API · Tailwind CSS · Vercel.

- Technical document: [`docs/TECHNICAL.md`](docs/TECHNICAL.md)
- Why AI is used this way, and what's next: [`docs/AI_NOTE.md`](docs/AI_NOTE.md)

## Demo logins

All accounts use the password `crystal2026`.

| Role | User |
|---|---|
| Manager | Ritika Sen |
| Employee | any of the 20 team members (e.g. Vikram Rao) |

The data is fictional demo data: Aug–Nov 2026 reviews for everyone, and December 2026 reviews for some.

## Run locally

1. Create a Supabase project. In the SQL editor, run [`supabase/setup.sql`](supabase/setup.sql) (schema + seed). Or run `schema.sql` and then `seed.sql` separately.
2. Copy `.env.example` to `.env.local` and fill in:
   - `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` (Project Settings → API)
   - `SESSION_SECRET`: any long random string (`openssl rand -base64 32`)
   - `GEMINI_API_KEY` (free key from Google AI Studio) **or** `GROQ_API_KEY`
3. `npm install && npm run dev`, then open http://localhost:3000.

To regenerate the seed data: `node scripts/generate-seed.ts` (Node 23+).

## Project layout

```
app/
  login/                      login page + form (server action)
  manager/                    team dashboard
  manager/employees/[id]/     review form with AI feedback check, history
  employee/                   timeline, trend chart, AI focus summary
  actions.ts                  all server actions: login, logout, AI check, submit
lib/
  ai.ts                       AI provider, prompts, response validation
  insights.ts                 score deltas, trends, "worth a conversation" rules
  db.ts                       Supabase queries (server only)
  session.ts                  signed-cookie session
  team.ts                     hardcoded users
supabase/                     schema.sql, seed.sql, setup.sql
```
