export type AlertKind = "task" | "follow_up" | "payment" | "repair";
export interface Alert { kind: AlertKind; id: string; title: string; detail: string; date: string; overdue: boolean }

const DONE_TASK = new Set(["completed", "cancelled"]);
const CLOSED_LEAD = new Set(["won", "lost"]);

export function taskAlerts(rows: { id: string; title: string; status: string; due_date: string | null }[], today: string): Alert[] {
  return rows.filter((t) => t.due_date && t.due_date <= today && !DONE_TASK.has(t.status))
    .map((t) => ({ kind: "task", id: t.id, title: t.title, detail: t.due_date === today ? "Due today" : "Task overdue", date: t.due_date ?? today, overdue: (t.due_date ?? today) < today }));
}

export function followUpAlerts(rows: { id: string; contact_name: string; stage: string; next_follow_up_at: string | null }[], today: string): Alert[] {
  return rows.filter((l) => l.next_follow_up_at && l.next_follow_up_at.slice(0, 10) <= today && !CLOSED_LEAD.has(l.stage))
    .map((l) => { const d = (l.next_follow_up_at ?? "").slice(0, 10); return { kind: "follow_up", id: l.id, title: l.contact_name, detail: d === today ? "Follow-up due today" : "Follow-up missed", date: d, overdue: d < today }; });
}

/** Overdue = due date passed and less than the amount recorded against it. */
export function paymentAlerts(rows: { id: string; title: string; amount: number; due_date: string; paid: number }[], today: string): Alert[] {
  return rows.filter((m) => m.due_date < today && m.paid < m.amount)
    .map((m) => ({ kind: "payment", id: m.id, title: m.title, detail: `Balance ${m.amount - m.paid}`, date: m.due_date, overdue: true }));
}

export function repairAlerts(rows: { id: string; issue: string | null; status: string; expected_back: string | null }[], today: string): Alert[] {
  return rows.filter((r) => r.status === "in_repair" && r.expected_back !== null && r.expected_back < today)
    .map((r) => ({ kind: "repair", id: r.id, title: r.issue ?? "Item in repair", detail: "Not back from repair", date: r.expected_back ?? today, overdue: true }));
}

export const sortAlerts = (a: Alert[]) => a.toSorted((x, y) => x.date.localeCompare(y.date));
