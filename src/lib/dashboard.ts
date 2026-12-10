import { addMonths, format, startOfMonth } from "date-fns";

export interface DashEvent { status: string; start_date: string; estimated_revenue: number; actual_expenses: number; estimated_expenses: number; budget: number }
export interface DashLead { stage: string; created_at: string }

const ACTIVE = ["planning", "awaiting_approval", "confirmed", "in_preparation", "ready", "in_progress"];

export function summarize(events: DashEvent[], leads: DashLead[], today: Date) {
  const iso = format(today, "yyyy-MM-dd");
  const monthStart = startOfMonth(today).toISOString();
  const live = events.filter((e) => e.status !== "cancelled" && e.status !== "archived");
  const won = leads.filter((l) => l.stage === "won").length;
  const lost = leads.filter((l) => l.stage === "lost").length;
  const months = Array.from({ length: 6 }, (_, i) => startOfMonth(addMonths(today, i - 5)));
  return {
    activeEvents: events.filter((e) => ACTIVE.includes(e.status)).length,
    upcomingEvents: live.filter((e) => e.start_date >= iso && e.status !== "completed").length,
    completedEvents: events.filter((e) => e.status === "completed").length,
    newLeads: leads.filter((l) => l.created_at >= monthStart).length,
    openLeads: leads.filter((l) => !["won", "lost"].includes(l.stage)).length,
    conversionRate: won + lost === 0 ? null : Math.round((won / (won + lost)) * 100),
    estRevenue: live.reduce((s, e) => s + e.estimated_revenue, 0),
    actualExpenses: live.reduce((s, e) => s + e.actual_expenses, 0),
    overBudget: live.filter((e) => e.budget > 0 && e.actual_expenses > e.budget).length,
    monthly: months.map((m) => {
      const key = format(m, "yyyy-MM");
      const inMonth = live.filter((e) => e.start_date.startsWith(key));
      return {
        month: format(m, "MMM"),
        revenue: inMonth.reduce((s, e) => s + e.estimated_revenue, 0),
        expenses: inMonth.reduce((s, e) => s + e.actual_expenses, 0),
      };
    }),
  };
}
