"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { endSession, getSessionUser, startSession } from "@/lib/session";
import { DEMO_PASSWORD, findEmployee, findUser } from "@/lib/team";
import { getReviewsForEmployee, insertReview } from "@/lib/db";
import { AIUnavailable, checkFeedback } from "@/lib/ai";
import { isValidMonth } from "@/lib/months";
import { DIMENSIONS, type FeedbackCheck, type Scores } from "@/lib/types";

/* ---------------- Auth ---------------- */

export type LoginState = { error: string | null };

export async function login(_prev: LoginState, form: FormData): Promise<LoginState> {
  const userId = String(form.get("userId") ?? "");
  const password = String(form.get("password") ?? "");
  const user = findUser(userId);
  if (!user) return { error: "Choose who you are signing in as." };
  if (password !== DEMO_PASSWORD) return { error: "That password is not right. The demo password is shown below." };
  await startSession(user.id);
  redirect(user.role === "manager" ? "/manager" : "/employee");
}

export async function logout() {
  await endSession();
  redirect("/login");
}

/* ---------------- Reviews ---------------- */

function parseScores(input: Record<string, unknown>): Scores | null {
  const out = {} as Scores;
  for (const { key } of DIMENSIONS) {
    const n = Number(input[key]);
    if (!Number.isInteger(n) || n < 1 || n > 5) return null;
    out[key] = n;
  }
  return out;
}

// Small per-instance limiter so one session cannot burn the free AI quota.
const aiCalls = new Map<string, number[]>();
function allowAI(userId: string): boolean {
  const now = Date.now();
  const recent = (aiCalls.get(userId) ?? []).filter((t) => now - t < 10 * 60_000);
  if (recent.length >= 20) return false;
  recent.push(now);
  aiCalls.set(userId, recent);
  return true;
}

export type CheckResult = { ok: true; check: FeedbackCheck } | { ok: false; error: string };

export async function runFeedbackCheck(input: {
  employeeId: string;
  month: string;
  scores: Record<string, unknown>;
  comment: string;
}): Promise<CheckResult> {
  const user = await getSessionUser();
  if (user?.role !== "manager") return { ok: false, error: "Only managers can do this." };
  const employee = findEmployee(input.employeeId);
  const scores = parseScores(input.scores);
  if (!employee || !scores || !isValidMonth(input.month)) return { ok: false, error: "Pick a score for all three areas first." };
  if (input.comment.length > 3000) return { ok: false, error: "The comment is too long (3000 characters max)." };
  if (!allowAI(user.id)) return { ok: false, error: "Too many AI checks in a short time. Wait a few minutes." };

  try {
    const history = (await getReviewsForEmployee(employee.id)).filter((r) => r.month < input.month);
    const check = await checkFeedback({
      employeeName: employee.name,
      employeeTitle: employee.title,
      month: input.month,
      scores,
      comment: input.comment,
      history,
    });
    return { ok: true, check };
  } catch (e) {
    if (e instanceof AIUnavailable) return { ok: false, error: `${e.message} You can still submit the review without the check.` };
    console.error(e);
    return { ok: false, error: "The check failed. You can still submit the review." };
  }
}

export type SubmitResult = { ok: true } | { ok: false; error: string };

export async function submitReview(input: {
  employeeId: string;
  month: string;
  scores: Record<string, unknown>;
  comment: string;
  aiCheck: FeedbackCheck | null;
  aiSuggestionUsed: boolean;
}): Promise<SubmitResult> {
  const user = await getSessionUser();
  if (user?.role !== "manager") return { ok: false, error: "Only managers can submit reviews." };
  const employee = findEmployee(input.employeeId);
  const scores = parseScores(input.scores);
  const comment = input.comment.trim();
  if (!employee) return { ok: false, error: "Unknown employee." };
  if (!isValidMonth(input.month)) return { ok: false, error: "Pick a valid month." };
  if (!scores) return { ok: false, error: "Score all three areas from 1 to 5." };
  if (comment.length < 20) return { ok: false, error: "Write a comment of at least 20 characters. It is what the employee reads." };
  if (comment.length > 3000) return { ok: false, error: "The comment is too long (3000 characters max)." };

  const result = await insertReview({
    employee_id: employee.id,
    manager_id: user.id,
    month: input.month,
    ...scores,
    comment,
    // Client-supplied, stored only for analysis: keep it bounded.
    ai_flags: input.aiCheck && JSON.stringify(input.aiCheck).length < 8000 ? input.aiCheck : null,
    ai_suggestion_used: input.aiSuggestionUsed,
  });
  if (!result.ok) {
    if (result.duplicate) return { ok: false, error: `${employee.name} already has a review for this month.` };
    console.error(result.message);
    return { ok: false, error: "Could not save the review. Try again." };
  }
  revalidatePath("/manager");
  revalidatePath(`/manager/employees/${employee.id}`);
  return { ok: true };
}
