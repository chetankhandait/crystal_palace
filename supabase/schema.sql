-- Crystal People (Lite): database schema.
-- Run in the Supabase SQL editor, then run seed.sql.

create table if not exists employees (
  id text primary key,
  name text not null,
  title text not null,
  manager_id text not null
);

-- One row per employee per month.
create table if not exists reviews (
  id uuid primary key default gen_random_uuid(),
  employee_id text not null references employees(id),
  manager_id text not null,
  month date not null check (extract(day from month) = 1),
  output_quality smallint not null check (output_quality between 1 and 5),
  attendance smallint not null check (attendance between 1 and 5),
  teamwork smallint not null check (teamwork between 1 and 5),
  comment text not null check (char_length(comment) between 1 and 3000),
  ai_flags jsonb,                         -- result of the AI feedback check at submit time, if run
  ai_suggestion_used boolean not null default false,
  created_at timestamptz not null default now(),
  unique (employee_id, month)
);

create index if not exists reviews_employee_month on reviews (employee_id, month desc);

-- Cache for the employee "what to work on next" AI summary.
-- Regenerated only when a newer review exists (source_review_id changes).
create table if not exists ai_summaries (
  employee_id text primary key references employees(id),
  source_review_id uuid not null references reviews(id) on delete cascade,
  content jsonb not null,
  model text not null,
  created_at timestamptz not null default now()
);

-- The app reads and writes only from the server with the service-role key.
-- RLS on with no policies means the public anon key gets nothing.
alter table employees enable row level security;
alter table reviews enable row level security;
alter table ai_summaries enable row level security;
