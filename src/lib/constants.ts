import type { Database } from "@/integrations/supabase/types";

export type LeadStage = Database["public"]["Enums"]["lead_stage"];
export type LeadPriority = Database["public"]["Enums"]["lead_priority"];
export type EventStatus = Database["public"]["Enums"]["event_status"];
export type TaskStatus = Database["public"]["Enums"]["task_status"];
export type OrgRole = Database["public"]["Enums"]["org_role"];

export const LEAD_STAGES: { value: LeadStage; label: string }[] = [
  { value: "new", label: "New" },
  { value: "contacted", label: "Contacted" },
  { value: "qualified", label: "Qualified" },
  { value: "consultation", label: "Consultation Scheduled" },
  { value: "proposal_prep", label: "Proposal Preparation" },
  { value: "proposal_sent", label: "Proposal Sent" },
  { value: "negotiation", label: "Negotiation" },
  { value: "won", label: "Won" },
  { value: "lost", label: "Lost" },
  { value: "on_hold", label: "On Hold" },
];

export const LEAD_SOURCES = [
  { value: "website", label: "Website" },
  { value: "instagram", label: "Instagram" },
  { value: "facebook", label: "Facebook" },
  { value: "whatsapp", label: "WhatsApp" },
  { value: "google", label: "Google" },
  { value: "referral", label: "Referral" },
  { value: "phone", label: "Phone" },
  { value: "walk_in", label: "Walk-in" },
  { value: "wedding_portal", label: "Wedding portal" },
  { value: "manual", label: "Manual entry" },
] as const;

export const PRIORITIES: { value: LeadPriority; label: string }[] = [
  { value: "low", label: "Low" },
  { value: "medium", label: "Medium" },
  { value: "high", label: "High" },
  { value: "urgent", label: "Urgent" },
];

export const EVENT_CATEGORIES = [
  "Wedding",
  "Corporate",
  "Birthday",
  "Concert",
  "Festival",
  "Exhibition",
  "Conference",
  "Private party",
  "Product launch",
  "Other",
];

export const EVENT_STATUSES: { value: EventStatus; label: string }[] = [
  { value: "draft", label: "Draft" },
  { value: "planning", label: "Planning" },
  { value: "awaiting_approval", label: "Awaiting Approval" },
  { value: "confirmed", label: "Confirmed" },
  { value: "in_preparation", label: "In Preparation" },
  { value: "ready", label: "Ready" },
  { value: "in_progress", label: "In Progress" },
  { value: "completed", label: "Completed" },
  { value: "on_hold", label: "On Hold" },
  { value: "cancelled", label: "Cancelled" },
  { value: "archived", label: "Archived" },
];

export const TASK_STATUSES: { value: TaskStatus; label: string }[] = [
  { value: "todo", label: "To Do" },
  { value: "in_progress", label: "In Progress" },
  { value: "under_review", label: "Under Review" },
  { value: "blocked", label: "Blocked" },
  { value: "completed", label: "Completed" },
  { value: "cancelled", label: "Cancelled" },
];

export const ROLES: { value: OrgRole; label: string }[] = [
  { value: "owner", label: "Business Owner" },
  { value: "admin", label: "Business Admin" },
  { value: "branch_manager", label: "Branch Manager" },
  { value: "event_manager", label: "Event Manager" },
  { value: "sales_manager", label: "Sales Manager" },
  { value: "sales_executive", label: "Sales Executive" },
  { value: "accountant", label: "Accountant" },
  { value: "inventory_manager", label: "Inventory Manager" },
  { value: "vendor_manager", label: "Vendor Manager" },
  { value: "hr_manager", label: "HR Manager" },
  { value: "coordinator", label: "Event Coordinator" },
  { value: "staff", label: "Event Staff" },
];

export const BUSINESS_CATEGORIES = [
  { value: "wedding_planner", label: "Wedding planner" },
  { value: "event_management", label: "Event management company" },
  { value: "corporate_events", label: "Corporate events / MICE" },
  { value: "concerts_festivals", label: "Concerts & festivals" },
  { value: "exhibitions", label: "Exhibitions" },
  { value: "decor", label: "Decoration company" },
  { value: "rentals", label: "Tent & furniture rental" },
  { value: "sound_light", label: "Sound & lighting" },
  { value: "catering", label: "Catering" },
  { value: "freelance", label: "Freelance planner" },
];

export function labelOf<T extends string>(list: readonly { value: T; label: string }[], v: T | null | undefined): string {
  return list.find((x) => x.value === v)?.label ?? (v ?? "—");
}

export const QUOTE_STATUSES = [
  { value: "draft", label: "Draft" },
  { value: "sent", label: "Sent" },
  { value: "accepted", label: "Accepted" },
  { value: "rejected", label: "Rejected" },
  { value: "superseded", label: "Superseded" },
] as const;

export const GST_RATES = [0, 5, 12, 18, 28].map((r) => ({ value: String(r), label: `${r}%` }));

/** GST state codes (first two digits of a GSTIN). */
export const GST_STATES = [
  ["01", "Jammu & Kashmir"], ["02", "Himachal Pradesh"], ["03", "Punjab"], ["04", "Chandigarh"], ["05", "Uttarakhand"], ["06", "Haryana"], ["07", "Delhi"], ["08", "Rajasthan"], ["09", "Uttar Pradesh"], ["10", "Bihar"], ["11", "Sikkim"], ["12", "Arunachal Pradesh"], ["13", "Nagaland"], ["14", "Manipur"], ["15", "Mizoram"], ["16", "Tripura"], ["17", "Meghalaya"], ["18", "Assam"], ["19", "West Bengal"], ["20", "Jharkhand"], ["21", "Odisha"], ["22", "Chhattisgarh"], ["23", "Madhya Pradesh"], ["24", "Gujarat"], ["26", "Dadra & Nagar Haveli and Daman & Diu"], ["27", "Maharashtra"], ["29", "Karnataka"], ["30", "Goa"], ["31", "Lakshadweep"], ["32", "Kerala"], ["33", "Tamil Nadu"], ["34", "Puducherry"], ["35", "Andaman & Nicobar"], ["36", "Telangana"], ["37", "Andhra Pradesh"], ["38", "Ladakh"],
].map(([value, label]) => ({ value: value ?? "", label: `${value} · ${label}` }));
