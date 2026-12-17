// Generates supabase/seed.sql: 20 employees and Aug-Nov 2026 demo reviews
// (plus a few December ones), so dashboards and timelines are not empty.
// Run: node scripts/generate-seed.ts   (Node 23+ runs TypeScript directly)
import { writeFileSync } from "node:fs";
import { EMPLOYEES, MANAGER } from "../lib/team.ts";

type S = [number, number, number]; // output, attendance, teamwork
const MONTHS = ["2026-08-01", "2026-09-01", "2026-10-01", "2026-11-01", "2026-12-01"];

// One arc per employee: scores per month (null = no review that month).
const ARCS: Record<string, (S | null)[]> = {
  e01: [[4, 4, 4], [4, 5, 4], [5, 4, 4], [4, 4, 5], [5, 4, 5]],
  e02: [[3, 4, 3], [3, 4, 3], [4, 4, 4], [4, 5, 4], null],
  e03: [[4, 4, 4], [4, 3, 4], [4, 3, 3], [4, 2, 3], null],
  e04: [[5, 5, 4], [5, 5, 5], [4, 5, 5], [5, 5, 5], [5, 5, 5]],
  e05: [[4, 4, 3], [5, 4, 2], [4, 4, 2], [5, 4, 3], null],
  e06: [[3, 5, 4], [3, 5, 4], [4, 5, 4], [4, 5, 5], null],
  e07: [[4, 4, 4], [4, 4, 4], [4, 4, 4], [2, 3, 4], null],
  e08: [[4, 5, 5], [4, 5, 5], [4, 5, 4], [4, 5, 5], [4, 5, 5]],
  e09: [null, null, [3, 4, 3], [3, 4, 4], null],
  e10: [[4, 4, 4], [4, 4, 4], [4, 4, 3], [4, 4, 4], null],
  e11: [[3, 3, 3], [3, 2, 3], [3, 3, 3], [2, 3, 3], null],
  e12: [[4, 4, 5], [5, 4, 5], [5, 5, 5], [5, 4, 5], [4, 4, 5]],
  e13: [[4, 4, 4], [4, 4, 3], [3, 4, 3], [3, 3, 3], null],
  e14: [[5, 4, 4], [5, 4, 4], [5, 4, 4], [5, 5, 4], null],
  e15: [[2, 3, 3], [3, 3, 3], [3, 4, 3], [4, 4, 3], null],
  e16: [[4, 3, 4], [4, 3, 4], [4, 4, 4], [5, 4, 4], [4, 4, 4]],
  e17: [[4, 5, 3], [4, 5, 3], [4, 5, 4], [4, 5, 4], null],
  e18: [[3, 4, 4], [4, 4, 4], [4, 4, 4], [4, 4, 4], null],
  e19: [[5, 3, 4], [5, 3, 4], [5, 2, 4], [5, 3, 4], null],
  e20: [[4, 4, 4], [4, 4, 5], [4, 4, 5], [4, 4, 5], [4, 5, 5]],
};

const LINES = {
  output: {
    5: ["Your output this month was excellent: work came in complete and needed almost no rework.", "The quality of what you delivered was outstanding, with very few review comments."],
    4: ["Your output was solid and dependable, with only minor corrections needed.", "Good, reliable work this month; small details occasionally needed a second pass."],
    3: ["Your output met expectations, but a few pieces needed rework before they were ready.", "Work quality was acceptable; checking your work once more before handing it over would lift it."],
    2: ["Output dropped this month: several tasks came back for corrections and two deadlines slipped.", "The quality of finished work was below where it needs to be, with repeated errors."],
  },
  attendance: {
    5: ["Attendance and punctuality were spotless.", "You were on time every day and planned leave well in advance."],
    4: ["Attendance was good.", "Attendance was reliable this month."],
    3: ["There were a few late starts and one unplanned absence; please flag leave earlier.", "Punctuality slipped a little, with some late starts that affected morning handovers."],
    2: ["Attendance is a concern: several unplanned absences made planning hard for the team.", "Unplanned absences went up this month and the team had to cover at short notice."],
  },
  teamwork: {
    5: ["You were a great teammate, helping others without being asked.", "Your collaboration stood out; colleagues often mentioned your help."],
    4: ["You worked well with the team and shared updates on time.", "Collaboration was good and you kept others informed."],
    3: ["Teamwork was okay, though updates to the team were sometimes late.", "You tend to work alone; sharing progress earlier would help the team plan."],
    2: ["Teamwork needs attention: you missed team syncs and handovers were unclear.", "There was friction in a couple of handovers this month, and others were left waiting on you."],
  },
} as const;

const NEXT = {
  output: "For next month, focus on a final self-check of each task before marking it done.",
  attendance: "For next month, aim for on-time starts every day and tell me about leave at least a day ahead.",
  teamwork: "For next month, post a short end-of-day update in the team channel and join every sync.",
} as const;

const VAGUE = ["Good month overall, keep it up.", "Decent work this month. Keep going.", "Fine month, nothing major to add."];

function comment(s: S, seed: number): string {
  if (seed % 9 === 4) return VAGUE[seed % VAGUE.length];
  const dims = [
    { key: "output" as const, v: s[0] },
    { key: "attendance" as const, v: s[1] },
    { key: "teamwork" as const, v: s[2] },
  ];
  const pick = (key: keyof typeof LINES, v: number) => {
    const bank = LINES[key][Math.max(2, v) as 2 | 3 | 4 | 5];
    return bank[seed % bank.length];
  };
  const best = [...dims].sort((a, b) => b.v - a.v)[0];
  const worst = [...dims].sort((a, b) => a.v - b.v)[0];
  const parts = [pick(best.key, best.v)];
  for (const d of dims) if (d !== best && (d.v <= 3 || d.v === 5)) parts.push(pick(d.key, d.v));
  if (worst.v <= 3) parts.push(NEXT[worst.key]);
  else parts.push("Keep this standard going next month.");
  return parts.join(" ");
}

const q = (s: string) => `'${s.replace(/'/g, "''")}'`;

const out: string[] = [
  "-- Demo data, generated by scripts/generate-seed.ts. Names and reviews are fictional.",
  "delete from ai_summaries;",
  "delete from reviews;",
  "delete from employees;",
  "",
  "insert into employees (id, name, title, manager_id) values",
  EMPLOYEES.map((e) => `  (${q(e.id)}, ${q(e.name)}, ${q(e.title)}, ${q(MANAGER.id)})`).join(",\n") + ";",
  "",
  "insert into reviews (employee_id, manager_id, month, output_quality, attendance, teamwork, comment, created_at) values",
];

const rows: string[] = [];
EMPLOYEES.forEach((e, ei) => {
  ARCS[e.id].forEach((s, mi) => {
    if (!s) return;
    const month = MONTHS[mi];
    const [y, m] = month.split("-").map(Number);
    const created = mi === 4 ? "2026-12-15T11:00:00+05:30" : new Date(Date.UTC(y, m, 2 + (ei % 4), 5, 30)).toISOString();
    rows.push(`  (${q(e.id)}, ${q(MANAGER.id)}, ${q(month)}, ${s[0]}, ${s[1]}, ${s[2]}, ${q(comment(s, ei * 5 + mi))}, ${q(created)})`);
  });
});
out.push(rows.join(",\n") + ";", "");

writeFileSync(new URL("../supabase/seed.sql", import.meta.url), out.join("\n"));
console.log(`seed.sql: ${EMPLOYEES.length} employees, ${rows.length} reviews`);
