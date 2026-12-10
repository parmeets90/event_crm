export interface LeadRow { stage: string; source: string | null; created_at: string }
export interface MoneyRow { date: string; amount: number }

export const inRange = (date: string, from: string, to: string) => {
  const d = date.slice(0, 10);
  return d >= from && d <= to;
};

/** Win rate counts only decided leads (won or lost). */
export function leadFunnel(leads: LeadRow[]) {
  const won = leads.filter((l) => l.stage === "won").length;
  const lost = leads.filter((l) => l.stage === "lost").length;
  const decided = won + lost;
  return { total: leads.length, won, lost, open: leads.length - decided, winRate: decided ? Math.round((won / decided) * 100) : null };
}

export function bySource(leads: LeadRow[]) {
  const map = new Map<string, { source: string; leads: number; won: number }>();
  for (const l of leads) {
    const key = l.source ?? "manual";
    const row = map.get(key) ?? { source: key, leads: 0, won: 0 };
    row.leads += 1;
    if (l.stage === "won") row.won += 1;
    map.set(key, row);
  }
  return [...map.values()].toSorted((a, b) => b.leads - a.leads);
}

/** Invoices count as billed only once issued (not draft or cancelled). */
export const isBilled = (status: string) => status !== "draft" && status !== "cancelled";

export const sum = (rows: MoneyRow[]) => rows.reduce((s, r) => s + r.amount, 0);

/** Month-by-month money in vs recorded costs, covering every month in the range. */
export function monthly(received: MoneyRow[], spent: MoneyRow[], from: string, to: string) {
  const months: { month: string; received: number; spent: number }[] = [];
  let y = Number(from.slice(0, 4)), m = Number(from.slice(5, 7));
  const end = to.slice(0, 7);
  while (months.length < 60) {
    const key = `${y}-${String(m).padStart(2, "0")}`;
    if (key > end) break;
    months.push({ month: key, received: 0, spent: 0 });
    m += 1; if (m > 12) { m = 1; y += 1; }
  }
  const idx = new Map(months.map((r, i) => [r.month, i]));
  for (const r of received) { const i = idx.get(r.date.slice(0, 7)); if (i !== undefined) months[i]!.received += r.amount; }
  for (const r of spent) { const i = idx.get(r.date.slice(0, 7)); if (i !== undefined) months[i]!.spent += r.amount; }
  return months;
}
