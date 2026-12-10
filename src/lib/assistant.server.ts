import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";

type Client = SupabaseClient<Database>;

/** Collects workspace facts the signed-in user may see (row-level security applies). */
export async function workspaceContext(sb: Client, orgId: string, eventId: string | undefined, today: string): Promise<string> {
  const parts: string[] = [`Today is ${today}. Amounts are in INR.`];
  const org = await sb.from("organizations").select("name").eq("id", orgId).maybeSingle();
  if (org.error || !org.data) throw new Error("Workspace not found");
  parts.push(`Business: ${org.data.name}`);

  const ev = await sb.from("events").select("name, start_date, end_date, status, venue, location, guest_count").eq("organization_id", orgId).gte("end_date", today).order("start_date").limit(15);
  if (ev.data?.length) parts.push("Upcoming events:\n" + ev.data.map((e) => `- ${e.name} (${e.start_date}–${e.end_date}, ${e.status}${e.venue ? `, ${e.venue}` : ""}${e.guest_count ? `, ${e.guest_count} guests` : ""})`).join("\n"));

  const tasks = await sb.from("tasks").select("title, status, due_date, priority").eq("organization_id", orgId).not("status", "in", "(completed,cancelled)").order("due_date", { nullsFirst: false }).limit(25);
  if (tasks.data?.length) parts.push("Open tasks:\n" + tasks.data.map((t) => `- ${t.title} (${t.status}, due ${t.due_date ?? "none"}, ${t.priority})`).join("\n"));

  const leads = await sb.from("leads").select("contact_name, stage, event_title, event_date, next_follow_up_at").eq("organization_id", orgId).not("stage", "in", "(won,lost)").limit(20);
  if (leads.data?.length) parts.push("Open leads:\n" + leads.data.map((l) => `- ${l.contact_name} (${l.stage}${l.event_title ? `, ${l.event_title}` : ""}${l.event_date ? `, ${l.event_date}` : ""}, follow-up ${l.next_follow_up_at?.slice(0, 10) ?? "none"})`).join("\n"));

  if (eventId) {
    const e = await sb.from("events").select("*").eq("organization_id", orgId).eq("id", eventId).maybeSingle();
    if (e.data) {
      const d = e.data;
      parts.push(`Focus event: ${d.name} #${d.event_number}, ${d.start_date}–${d.end_date}, status ${d.status}, venue ${d.venue ?? "not set"}, location ${d.location ?? "not set"}, guests ${d.guest_count ?? "unknown"}, budget ${d.budget}. Notes: ${d.description ?? "none"}`);
      const [fn, ros, et, ck] = await Promise.all([
        sb.from("event_functions").select("name, function_date, start_time, end_time, venue").eq("event_id", eventId).order("function_date"),
        sb.from("run_of_show_items").select("title, cue_time, cue_date, is_done").eq("event_id", eventId).order("cue_date").order("cue_time").limit(40),
        sb.from("tasks").select("title, status, due_date").eq("event_id", eventId).limit(40),
        sb.from("event_checklist_items").select("title, phase, done_at").eq("event_id", eventId),
      ]);
      if (fn.data?.length) parts.push("Functions:\n" + fn.data.map((f) => `- ${f.name} ${f.function_date} ${f.start_time ?? ""}-${f.end_time ?? ""} ${f.venue ?? ""}`).join("\n"));
      if (ros.data?.length) parts.push("Run of show:\n" + ros.data.map((r) => `- ${r.cue_date} ${r.cue_time.slice(0, 5)} ${r.title}${r.is_done ? " (done)" : ""}`).join("\n"));
      if (et.data?.length) parts.push("Event tasks:\n" + et.data.map((t) => `- ${t.title} (${t.status}, due ${t.due_date ?? "none"})`).join("\n"));
      if (ck.data?.length) parts.push("Checklist:\n" + ck.data.map((c) => `- [${c.done_at ? "x" : " "}] ${c.title} (${c.phase})`).join("\n"));
    }
  }
  return parts.join("\n\n");
}
