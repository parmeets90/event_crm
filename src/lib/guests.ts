import type { Database } from "@/integrations/supabase/types";

export type Guest = Database["public"]["Tables"]["event_guests"]["Row"];
export const RSVP_STATUSES = [
  { value: "invited", label: "Invited" },
  { value: "attending", label: "Attending" },
  { value: "maybe", label: "Maybe" },
  { value: "declined", label: "Declined" },
];
export const rsvpLabel = (value: string) => RSVP_STATUSES.find((s) => s.value === value)?.label ?? value;

/** Head counts weigh each guest by party size; arrived counts checked-in parties of any RSVP. */
export function guestCounts(rows: readonly Pick<Guest, "rsvp" | "party_size" | "checked_in_at">[]) {
  const c = { invited: 0, attending: 0, maybe: 0, declined: 0, arrived: 0, total: 0 };
  for (const g of rows) {
    if (g.rsvp === "invited" || g.rsvp === "attending" || g.rsvp === "maybe" || g.rsvp === "declined") c[g.rsvp] += g.party_size;
    if (g.rsvp !== "declined") c.total += g.party_size;
    if (g.checked_in_at) c.arrived += g.party_size;
  }
  return c;
}

/** One guest per line: "Name, phone, group, party size" — only the name is required. */
export function parseGuestLines(text: string) {
  return text.split("\n").map((line) => line.split(",").map((p) => p.trim())).filter(([name]) => Boolean(name)).map(([name = "", phone = "", group = "", size = ""]) => {
    const n = Number.parseInt(size, 10);
    return { full_name: name, phone: phone || null, guest_group: group || null, party_size: Number.isFinite(n) && n >= 1 && n <= 50 ? n : 1 };
  });
}
