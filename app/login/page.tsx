import { LoginForm } from "./login-form";
import { Score, Wordmark } from "@/components/ui";

export default function LoginPage() {
  return (
    <main id="main" className="mx-auto grid min-h-dvh w-full max-w-6xl gap-14 px-4 py-10 sm:px-6 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] lg:items-center lg:gap-20 lg:py-16">
      <section className="flex flex-col">
        <Wordmark />
        <h1 className="mt-10 max-w-xl font-display text-5xl leading-[0.98] tracking-[-0.015em] text-balance sm:text-6xl lg:mt-16">
          Monthly check-ins that say what the scores mean.
        </h1>
        <p className="mt-5 max-w-md text-[15px] leading-relaxed text-muted text-pretty">
          Managers score Output Quality, Attendance and Teamwork from 1 to 5. Before a review goes out, the feedback coach reads the comment against the
          scores and the months before it.
        </p>

        {/* A static example of what the coach catches. It shows the product instead of describing it. */}
        <figure className="mt-10 hidden max-w-lg rounded-2xl border border-line bg-surface p-5 lg:block" aria-label="Example of the feedback coach">
          <div className="flex items-center justify-between gap-4">
            <span className="text-sm font-medium">Draft for Vikram · December</span>
            <span className="flex gap-1">
              <Score value={4} size="sm" label="Output Quality" />
              <Score value={2} size="sm" label="Attendance" />
              <Score value={2} size="sm" label="Teamwork" />
            </span>
          </div>
          <p className="mt-3 text-[15px] leading-relaxed">
            Great work this month,{" "}
            <mark className="rounded bg-mid-soft px-0.5 text-ink decoration-mid decoration-wavy underline-offset-4 [text-decoration-line:underline]">
              really happy with your teamwork
            </mark>
            . Keep it up!
          </p>
          <figcaption className="mt-4 border-t border-line pt-4 text-sm">
            <span className="mr-2 rounded-[5px] bg-accent px-1.5 py-0.5 text-[11px] font-medium text-paper">Coach</span>
            <span className="text-muted">Teamwork is 2/5 and has been low for five months. The comment praises it, and the attendance drop goes unmentioned.</span>
          </figcaption>
        </figure>
      </section>

      <section className="w-full max-w-sm rounded-2xl border border-line bg-surface p-6 sm:p-8 lg:justify-self-end">
        <h2 className="font-display text-3xl leading-none">Sign in</h2>
        <p className="mt-2 text-sm text-muted">Pick who you are. This prototype uses demo accounts.</p>
        <div className="mt-7">
          <LoginForm />
        </div>
      </section>
    </main>
  );
}
