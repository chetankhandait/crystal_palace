import Link from "next/link";
import { logout } from "@/app/actions";
import type { Person } from "@/lib/team";
import { SCORE_LABELS } from "@/lib/types";

export function scoreTone(score: number): "low" | "mid" | "high" {
  return score <= 2 ? "low" : score === 3 ? "mid" : "high";
}

const TONE_CLASSES = {
  low: "bg-low-soft text-low",
  mid: "bg-mid-soft text-mid",
  high: "bg-high-soft text-high",
} as const;

/** A score is always shown as its number; colour only reinforces it. */
export function Score({ value, size = "md", label }: { value: number; size?: "sm" | "md" | "lg"; label?: string }) {
  const sizes = { sm: "h-6 min-w-6 text-xs", md: "h-8 min-w-8 text-sm", lg: "h-12 min-w-12 text-xl" };
  return (
    <span
      className={`inline-flex items-center justify-center rounded-md px-1.5 font-mono font-medium tabular-nums ${sizes[size]} ${TONE_CLASSES[scoreTone(value)]}`}
      title={`${label ? label + ": " : ""}${value}/5, ${SCORE_LABELS[value]}`}
      aria-label={`${label ? label + " " : ""}${value} out of 5`}
    >
      {value}
    </span>
  );
}

export function Delta({ value }: { value: number | null }) {
  if (value === null) return <span className="text-faint text-xs">first</span>;
  if (value === 0) return <span className="text-faint text-xs font-mono">±0</span>;
  const up = value > 0;
  return (
    <span className={`text-xs font-mono font-medium ${up ? "text-high" : "text-low"}`} aria-label={`${up ? "up" : "down"} ${Math.abs(value)}`}>
      {up ? "▲" : "▼"} {Math.abs(value)}
    </span>
  );
}

export function Wordmark() {
  return (
    <span className="font-display text-[26px] leading-none tracking-[-0.01em]">
      Crystal <em className="text-muted">People</em>
    </span>
  );
}

export function AppHeader({ user, nav }: { user: Person; nav?: { href: string; label: string } }) {
  return (
    <header className="sticky top-0 z-10 border-b border-line bg-paper/85 backdrop-blur-md">
      <a href="#main" className="sr-only rounded-md bg-ink px-3 py-2 text-sm text-paper focus:not-sr-only focus:absolute focus:top-2 focus:left-2">
        Skip to content
      </a>
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4 sm:px-6">
        <div className="flex items-center gap-6">
          <Link href={user.role === "manager" ? "/manager" : "/employee"} aria-label="Crystal People home">
            <Wordmark />
          </Link>
          {nav && (
            <Link href={nav.href} className="hidden text-sm text-muted transition-colors hover:text-ink sm:inline">
              {nav.label}
            </Link>
          )}
        </div>
        <div className="flex items-center gap-3">
          <div className="hidden text-right leading-tight sm:block">
            <div className="text-sm font-medium">{user.name}</div>
            <div className="text-xs text-muted">{user.role === "manager" ? "Manager" : user.title}</div>
          </div>
          <span className="sm:hidden">
            <Initials name={user.name} />
          </span>
          <form action={logout}>
            <button className="rounded-md px-2 py-1.5 text-sm text-muted underline-offset-4 transition-colors hover:text-ink hover:underline active:translate-y-px">
              Sign out
            </button>
          </form>
        </div>
      </div>
    </header>
  );
}

export function Initials({ name }: { name: string }) {
  const letters = name
    .split(" ")
    .map((p) => p[0])
    .slice(0, 2)
    .join("");
  return (
    <span aria-hidden className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] border border-line bg-paper font-mono text-[11px] font-medium tracking-wide text-muted">
      {letters}
    </span>
  );
}

/** Sentence-case section heading with an optional count and note. */
export function SectionHeading({ id, title, count, note }: { id?: string; title: string; count?: number; note?: string }) {
  return (
    <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
      <h2 id={id} className="font-display text-[26px] leading-none">
        {title}
      </h2>
      {count !== undefined && <span className="font-mono text-sm text-faint">{count}</span>}
      {note && <span className="text-sm text-muted">{note}</span>}
    </div>
  );
}

/** Tiny 1–5 line, oldest → newest. The last point is emphasised. */
export function Sparkline({ values, className = "text-ink", label }: { values: number[]; className?: string; label?: string }) {
  if (values.length < 2) return <span className="inline-block h-6 w-16" aria-hidden />;
  const W = 64;
  const H = 24;
  // Local scale (floor at 3 or lower) so a 4.0 → 4.3 change is visible; the dashed line marks 3, "meets".
  const lo = Math.min(3, ...values);
  const hi = Math.max(lo + 1, ...values);
  const x = (i: number) => 2 + (i * (W - 4)) / (values.length - 1);
  const y = (v: number) => 3 + ((hi - v) * (H - 6)) / (hi - lo);
  const last = values.length - 1;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className={`h-6 w-16 overflow-visible ${className}`} role={label ? "img" : undefined} aria-label={label} aria-hidden={label ? undefined : true}>
      <line x1="0" x2={W} y1={y(3)} y2={y(3)} stroke="var(--faint)" strokeOpacity="0.5" strokeDasharray="2 3" />
      <polyline points={values.map((v, i) => `${x(i)},${y(v)}`).join(" ")} fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" strokeLinecap="round" />
      <circle cx={x(last)} cy={y(values[last])} r="2.5" fill="currentColor" />
    </svg>
  );
}

export function AIBadge({ children = "AI" }: { children?: React.ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1 rounded-[5px] bg-accent px-1.5 py-0.5 text-[11px] font-medium text-paper">
      <svg viewBox="0 0 12 12" className="h-2.5 w-2.5" aria-hidden>
        <path d="M6 0l1.4 4.6L12 6l-4.6 1.4L6 12l-1.4-4.6L0 6l4.6-1.4z" fill="currentColor" />
      </svg>
      {children}
    </span>
  );
}
