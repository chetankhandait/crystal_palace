export const DIMENSIONS = [
  { key: "output_quality", label: "Output Quality", short: "Output" },
  { key: "attendance", label: "Attendance", short: "Attendance" },
  { key: "teamwork", label: "Teamwork", short: "Teamwork" },
] as const;

export type DimensionKey = (typeof DIMENSIONS)[number]["key"];

export type Scores = Record<DimensionKey, number>;

export const SCORE_LABELS: Record<number, string> = {
  1: "Well below",
  2: "Below",
  3: "Meets",
  4: "Above",
  5: "Outstanding",
};

export interface Review extends Scores {
  id: string;
  employee_id: string;
  manager_id: string;
  month: string; // YYYY-MM-01
  comment: string;
  ai_flags: FeedbackCheck | null;
  ai_suggestion_used: boolean;
  created_at: string;
}

export type IssueType = "mismatch" | "missing" | "vague" | "tone";

export interface FeedbackIssue {
  type: IssueType;
  dimension: DimensionKey | null;
  quote: string | null;
  message: string;
}

export interface FeedbackCheck {
  verdict: "ready" | "needs_work";
  issues: FeedbackIssue[];
  suggested_comment: string;
  model?: string;
}

export interface FocusSummary {
  headline: string;
  strength: string;
  focus: { area: string; why: string; next_step: string }[];
}
