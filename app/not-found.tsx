import Link from "next/link";
import { Wordmark } from "@/components/ui";

export default function NotFound() {
  return (
    <main id="main" className="mx-auto flex min-h-dvh w-full max-w-xl flex-col justify-center px-6 py-16">
      <Wordmark />
      <p className="mt-14 font-mono text-sm text-faint">404</p>
      <h1 className="mt-2 font-display text-5xl leading-[0.98]">This page isn&rsquo;t here.</h1>
      <p className="mt-4 text-[15px] text-muted">The link may be old, or the person you were looking for isn&rsquo;t on the team.</p>
      <Link href="/" className="mt-8 inline-flex w-fit rounded-lg bg-ink px-4 py-2.5 text-sm font-medium text-paper transition-opacity hover:opacity-90">
        Back to your dashboard
      </Link>
    </main>
  );
}
