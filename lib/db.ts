import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { FocusSummary, Review } from "./types";

// All database access happens on the server with the service-role key.
// RLS is enabled with no policies, so the public anon key can read nothing.
let client: SupabaseClient | null = null;

function db(): SupabaseClient {
  if (client) return client;
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be set");
  client = createClient(url, key, { auth: { persistSession: false } });
  return client;
}

/** Newest first. */
export async function getReviewsForEmployee(employeeId: string): Promise<Review[]> {
  const { data, error } = await db()
    .from("reviews")
    .select("*")
    .eq("employee_id", employeeId)
    .order("month", { ascending: false });
  if (error) throw new Error(`Could not load reviews: ${error.message}`);
  return data as Review[];
}

/** Newest first. */
export async function getAllReviews(): Promise<Review[]> {
  const { data, error } = await db().from("reviews").select("*").order("month", { ascending: false });
  if (error) throw new Error(`Could not load reviews: ${error.message}`);
  return data as Review[];
}

export type NewReview = Omit<Review, "id" | "created_at">;

export async function insertReview(review: NewReview): Promise<{ ok: true } | { ok: false; duplicate: boolean; message: string }> {
  const { error } = await db().from("reviews").insert(review);
  if (!error) return { ok: true };
  return { ok: false, duplicate: error.code === "23505", message: error.message };
}

export async function getCachedFocus(employeeId: string, sourceReviewId: string): Promise<FocusSummary | null> {
  const { data } = await db()
    .from("ai_summaries")
    .select("content, source_review_id")
    .eq("employee_id", employeeId)
    .maybeSingle();
  if (!data || data.source_review_id !== sourceReviewId) return null;
  return data.content as FocusSummary;
}

export async function saveFocus(employeeId: string, sourceReviewId: string, content: FocusSummary, model: string) {
  await db()
    .from("ai_summaries")
    .upsert({ employee_id: employeeId, source_review_id: sourceReviewId, content, model, created_at: new Date().toISOString() });
}
