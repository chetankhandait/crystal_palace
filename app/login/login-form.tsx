"use client";

import { useActionState, useState } from "react";
import { login, type LoginState } from "@/app/actions";
import { DEMO_PASSWORD, EMPLOYEES, MANAGER } from "@/lib/team";

const QUICK = [
  { id: MANAGER.id, name: MANAGER.name, role: "Manager · scores the team" },
  { id: "e05", name: "Vikram Rao", role: "Employee · reads the timeline" },
];

export function LoginForm() {
  const [state, action, pending] = useActionState<LoginState, FormData>(login, { error: null });
  const [userId, setUserId] = useState("");
  const [password, setPassword] = useState("");

  function fill(id: string) {
    setUserId(id);
    setPassword(DEMO_PASSWORD);
  }

  return (
    <div>
      <div className="grid gap-2" role="group" aria-label="Demo accounts">
        {QUICK.map((q) => {
          const active = userId === q.id;
          return (
            <button
              key={q.id}
              type="button"
              onClick={() => fill(q.id)}
              aria-pressed={active}
              className={`flex items-center justify-between rounded-xl border px-4 py-3 text-left transition-[border-color,background-color,transform] active:scale-[0.99] ${
                active ? "border-accent bg-accent-soft" : "border-line bg-paper hover:border-ink/40"
              }`}
            >
              <span>
                <span className="block text-sm font-medium">{q.name}</span>
                <span className="block text-xs text-muted">{q.role}</span>
              </span>
              <span className={`text-sm ${active ? "text-accent" : "text-faint"}`} aria-hidden>
                {active ? "Selected" : "Use"}
              </span>
            </button>
          );
        })}
      </div>

      <div className="my-6 flex items-center gap-3 text-xs text-faint">
        <span className="h-px flex-1 bg-line" />
        or choose anyone
        <span className="h-px flex-1 bg-line" />
      </div>

      <form action={action} className="space-y-4">
        <div className="space-y-1.5">
          <label htmlFor="userId" className="text-sm font-medium">
            Person
          </label>
          <select
            id="userId"
            name="userId"
            value={userId}
            onChange={(e) => setUserId(e.target.value)}
            required
            className="block w-full rounded-lg border border-line bg-paper px-3 py-2.5 text-sm transition-colors hover:border-ink/40"
          >
            <option value="" disabled>
              Choose a person
            </option>
            <optgroup label="Manager">
              <option value={MANAGER.id}>{MANAGER.name}</option>
            </optgroup>
            <optgroup label="Team">
              {EMPLOYEES.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.name} · {e.title}
                </option>
              ))}
            </optgroup>
          </select>
        </div>
        <div className="space-y-1.5">
          <div className="flex items-baseline justify-between">
            <label htmlFor="password" className="text-sm font-medium">
              Password
            </label>
            <span className="text-xs text-muted">
              demo: <code className="font-mono text-ink">{DEMO_PASSWORD}</code>
            </span>
          </div>
          <input
            id="password"
            name="password"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            className="block w-full rounded-lg border border-line bg-paper px-3 py-2.5 text-sm transition-colors hover:border-ink/40"
          />
        </div>
        {state.error && (
          <p role="alert" className="rounded-md bg-low-soft px-3 py-2 text-sm text-low">
            {state.error}
          </p>
        )}
        <button
          disabled={pending}
          className="w-full rounded-lg bg-ink px-4 py-3 text-sm font-medium text-paper transition-[opacity,transform] hover:opacity-90 active:scale-[0.99] disabled:opacity-50"
        >
          {pending ? "Signing in…" : "Sign in"}
        </button>
      </form>
    </div>
  );
}
