export interface PortalLinkRow { revoked_at: string | null; expires_at: string | null }

/** Whether a share link still opens, mirroring get_portal in the database. */
export function linkState(l: PortalLinkRow, today: string): "active" | "expired" | "revoked" {
  if (l.revoked_at) return "revoked";
  if (l.expires_at && l.expires_at < today) return "expired";
  return "active";
}

export function portalPath(token: string): string {
  return `/portal/${token}`;
}

export interface PortalInvoice { number: number; title: string | null; issue_date: string | null; due_date: string | null; total: number; paid: number }

/** Billed = issued invoice totals; received = all recorded payments; balance never below zero. */
export function portalBalance(invoices: PortalInvoice[], payments: { amount: number }[]) {
  const billed = invoices.reduce((s, i) => s + i.total, 0);
  const received = payments.reduce((s, p) => s + p.amount, 0);
  return { billed, received, outstanding: Math.max(0, billed - received) };
}
