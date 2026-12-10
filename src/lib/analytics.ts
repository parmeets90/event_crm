import { isBilled } from "./reports";

export type EventLite = { id: string; name: string; start_date: string; status: string; category: string | null; guest_count: number | null; budget: number };
export type EventMoney = { event_id: string | null; amount: number };
export type InvoiceLite = { event_id: string | null; total: number; status: string };

export type EventProfit = EventLite & { invoiced: number; received: number; costs: number; margin: number; marginPct: number | null };

function byEvent(rows: EventMoney[]) {
  const m = new Map<string, number>();
  for (const r of rows) if (r.event_id) m.set(r.event_id, (m.get(r.event_id) ?? 0) + r.amount);
  return m;
}

/** Per-event money: billed invoices, receipts, recorded costs; margin = received − costs. */
export function eventProfit(events: EventLite[], invoices: InvoiceLite[], payments: EventMoney[], expenses: EventMoney[]): EventProfit[] {
  const inv = byEvent(invoices.filter((i) => isBilled(i.status)).map((i) => ({ event_id: i.event_id, amount: i.total })));
  const rec = byEvent(payments); const cost = byEvent(expenses);
  return events.map((e) => {
    const received = rec.get(e.id) ?? 0; const costs = cost.get(e.id) ?? 0;
    const margin = received - costs;
    return { ...e, invoiced: inv.get(e.id) ?? 0, received, costs, margin, marginPct: received > 0 ? Math.round((margin / received) * 1000) / 10 : null };
  });
}

export type CategoryRow = { category: string; events: number; received: number; margin: number };

export function byCategory(rows: EventProfit[]): CategoryRow[] {
  const m = new Map<string, CategoryRow>();
  for (const r of rows) {
    const key = r.category?.trim() || "Uncategorised";
    const c = m.get(key) ?? { category: key, events: 0, received: 0, margin: 0 };
    c.events += 1; c.received += r.received; c.margin += r.margin; m.set(key, c);
  }
  return [...m.values()].toSorted((a, b) => b.received - a.received);
}

export function averageGuests(rows: EventLite[]): number | null {
  const g = rows.map((r) => r.guest_count).filter((n): n is number => n !== null && n > 0);
  return g.length ? Math.round(g.reduce((a, b) => a + b, 0) / g.length) : null;
}
