import type { Database } from "@/integrations/supabase/types";

export type StaffMember = Database["public"]["Tables"]["staff_members"]["Row"];
export type StaffAssignment = Database["public"]["Tables"]["staff_assignments"]["Row"];
export const EMPLOYMENT_TYPES = [
  { value: "employee", label: "Employee" },
  { value: "freelancer", label: "Freelancer" },
];
export const ASSIGNMENT_STATUSES = [
  { value: "planned", label: "Planned" },
  { value: "confirmed", label: "Confirmed" },
  { value: "completed", label: "Completed" },
  { value: "cancelled", label: "Cancelled" },
];
export const assignmentStatusLabel = (value: string) => ASSIGNMENT_STATUSES.find((s) => s.value === value)?.label ?? value;

/** Inclusive number of days between two ISO dates. */
export function assignmentDays(start: string, end: string) {
  const ms = Date.parse(`${end}T00:00:00Z`) - Date.parse(`${start}T00:00:00Z`);
  return Number.isFinite(ms) && ms >= 0 ? Math.round(ms / 86_400_000) + 1 : 0;
}

/** Committed = confirmed + completed; planned is tentative; cancelled counts nowhere. */
export function assignmentTotals(rows: readonly Pick<StaffAssignment, "amount" | "status">[]) {
  let committed = 0, planned = 0;
  for (const row of rows) {
    if (row.status === "confirmed" || row.status === "completed") committed += row.amount;
    else if (row.status === "planned") planned += row.amount;
  }
  return { committed, planned };
}

/** Two assignments of the same person clash when their date ranges overlap and neither is cancelled. */
export function assignmentsClash(a: Pick<StaffAssignment, "staff_id" | "start_date" | "end_date" | "status">, b: Pick<StaffAssignment, "staff_id" | "start_date" | "end_date" | "status">) {
  if (a.status === "cancelled" || b.status === "cancelled" || a.staff_id !== b.staff_id) return false;
  return a.start_date <= b.end_date && b.start_date <= a.end_date;
}

export const parseSkills = (text: string) => [...new Set(text.split(",").map((s) => s.trim()).filter(Boolean))];

export type StaffShift = Database["public"]["Tables"]["staff_shifts"]["Row"];
export const ATTENDANCE_STATUSES = [
  { value: "scheduled", label: "Not marked" },
  { value: "present", label: "Present" },
  { value: "late", label: "Late" },
  { value: "absent", label: "Absent" },
];
export const attendanceLabel = (value: string) => ATTENDANCE_STATUSES.find((s) => s.value === value)?.label ?? value;

const toMinutes = (t: string) => { const [h = "0", m = "0"] = t.split(":"); return Number(h) * 60 + Number(m); };
/** Minutes between two clock times; an end before the start runs past midnight. */
export function minutesBetween(start: string, end: string) {
  const diff = toMinutes(end) - toMinutes(start);
  return diff < 0 ? diff + 1440 : diff;
}
/** Worked minutes from check-in/out; null until both are recorded. */
export function workedMinutes(shift: Pick<StaffShift, "check_in" | "check_out">) {
  return shift.check_in && shift.check_out ? minutesBetween(shift.check_in, shift.check_out) : null;
}
export const formatHours = (minutes: number) => `${Math.floor(minutes / 60)}h ${String(minutes % 60).padStart(2, "0")}m`;
export const clock = (t: string | null) => (t ? t.slice(0, 5) : "—");
