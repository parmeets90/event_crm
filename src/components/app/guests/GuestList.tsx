import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ListPlus, Pencil, Plus, Trash2, UserRound } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { EmptyState, ErrorNote, Pill, type Tone } from "@/components/app/ui";
import { NativeSelect } from "@/components/app/NativeSelect";
import { BulkGuestForm, GuestForm } from "@/components/app/guests/GuestForm";
import { formatDate } from "@/lib/format";
import { useOrg } from "@/lib/org";
import { RSVP_STATUSES, guestCounts, rsvpLabel, type Guest } from "@/lib/guests";

const TONE: Record<string, Tone> = { invited: "neutral", attending: "success", maybe: "warning", declined: "danger" };

export function GuestList({ eventId }: { eventId: string }) {
  const { orgId, can } = useOrg();
  const qc = useQueryClient();
  const [dialog, setDialog] = useState<"one" | "bulk" | null>(null);
  const [editing, setEditing] = useState<Guest | null>(null);
  const [deleting, setDeleting] = useState<Guest | null>(null);
  const [search, setSearch] = useState("");
  const [rsvp, setRsvp] = useState("");
  const editable = can("events", "edit");
  const guests = useQuery({
    queryKey: ["event_guests", orgId, eventId],
    queryFn: async () => {
      const { data, error } = await supabase.from("event_guests").select("*").eq("organization_id", orgId).eq("event_id", eventId).order("full_name");
      if (error) throw error;
      return data ?? [];
    },
  });
  const checkIn = useMutation({
    mutationFn: async (g: Guest) => {
      const { error } = await supabase.from("event_guests").update({ checked_in_at: g.checked_in_at ? null : new Date().toISOString() }).eq("id", g.id).eq("organization_id", orgId).select("id").single();
      if (error) throw error;
    },
    onSuccess: async () => { await qc.invalidateQueries({ queryKey: ["event_guests", orgId] }); },
    onError: (error) => toast.error(error.message),
  });
  const del = useMutation({
    mutationFn: async (id: string) => { const { error } = await supabase.from("event_guests").delete().eq("id", id).eq("organization_id", orgId).select("id").single(); if (error) throw error; },
    onSuccess: async () => { setDeleting(null); await qc.invalidateQueries({ queryKey: ["event_guests", orgId] }); toast.success("Guest removed"); },
    onError: (error) => toast.error(error.message),
  });
  const all = guests.data ?? [];
  const c = guestCounts(all);
  const rows = all.filter((g) => (rsvp === "" || g.rsvp === rsvp) && `${g.full_name} ${g.phone ?? ""} ${g.guest_group ?? ""}`.toLowerCase().includes(search.toLowerCase()));
  return <section className="grid gap-4">
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
      {[["Expected", c.total], ["Attending", c.attending], ["Maybe", c.maybe], ["Awaiting reply", c.invited], ["Arrived", c.arrived]].map(([label, value]) => <div key={label} className="rounded-lg border p-3"><p className="text-xs text-muted-foreground">{label}</p><p className="text-xl font-semibold">{value}</p></div>)}
    </div>
    <div className="flex flex-wrap items-center gap-3">
      <Input className="w-full sm:max-w-xs" aria-label="Search guests" placeholder="Search name, phone or group" value={search} onChange={(e) => setSearch(e.target.value)} />
      <div className="w-40"><NativeSelect aria-label="Filter RSVP" value={rsvp} placeholder="All RSVPs" options={RSVP_STATUSES} onChange={(e) => setRsvp(e.target.value)} /></div>
      {editable && <div className="flex gap-2 sm:ml-auto"><Button variant="outline" onClick={() => setDialog("bulk")}><ListPlus className="size-4" /> Paste list</Button><Button onClick={() => { setEditing(null); setDialog("one"); }}><Plus className="size-4" /> Add guest</Button></div>}
    </div>
    {guests.isError ? <ErrorNote error={guests.error} /> : guests.isPending ? <Skeleton className="h-40" /> : all.length === 0 ? <EmptyState icon={UserRound} title="No guests yet" body="Add guests one by one or paste a list. Invitations aren't sent from here." /> : rows.length === 0 ? <p className="py-8 text-center text-sm text-muted-foreground">No matching guests.</p> : <div className="overflow-x-auto"><table className="w-full min-w-[720px] text-sm"><thead><tr className="border-b text-left text-xs text-muted-foreground"><th className="py-3 font-medium">Guest</th><th className="font-medium">Group</th><th className="font-medium">Party</th><th className="font-medium">RSVP</th><th className="font-medium">Needs</th><th className="font-medium">Arrival</th><th /></tr></thead><tbody className="divide-y">{rows.map((g) => <tr key={g.id}>
      <td className="py-3"><p className="font-medium">{g.full_name}</p><p className="text-xs text-muted-foreground">{[g.phone, g.email].filter(Boolean).join(" · ")}</p></td>
      <td>{g.guest_group ?? "—"}</td>
      <td>{g.party_size}</td>
      <td><Pill tone={TONE[g.rsvp] ?? "neutral"}>{rsvpLabel(g.rsvp)}</Pill></td>
      <td className="text-xs">{[g.dietary, g.accommodation].filter(Boolean).join(" · ") || "—"}</td>
      <td>{editable ? <Button size="sm" variant={g.checked_in_at ? "secondary" : "outline"} aria-label={`${g.checked_in_at ? "Undo check-in for" : "Check in"} ${g.full_name}`} disabled={checkIn.isPending} onClick={() => checkIn.mutate(g)}>{g.checked_in_at ? `Arrived ${formatDate(g.checked_in_at, "HH:mm")}` : "Check in"}</Button> : g.checked_in_at ? `Arrived ${formatDate(g.checked_in_at, "HH:mm")}` : "—"}</td>
      <td><div className="flex justify-end">{editable && <><Button size="icon" variant="ghost" aria-label={`Edit guest ${g.full_name}`} onClick={() => { setEditing(g); setDialog("one"); }}><Pencil className="size-4" /></Button><Button size="icon" variant="ghost" aria-label={`Delete guest ${g.full_name}`} onClick={() => setDeleting(g)}><Trash2 className="size-4" /></Button></>}</div></td>
    </tr>)}</tbody></table></div>}
    <Dialog open={dialog !== null} onOpenChange={(v) => !v && setDialog(null)}><DialogContent className="max-h-[90dvh] overflow-y-auto"><DialogHeader><DialogTitle>{dialog === "bulk" ? "Paste guest list" : editing ? "Edit guest" : "Add guest"}</DialogTitle><DialogDescription>Guest details stay with your team. Nothing is sent to guests.</DialogDescription></DialogHeader>{dialog === "bulk" ? <BulkGuestForm eventId={eventId} onDone={() => setDialog(null)} /> : dialog === "one" && <GuestForm guest={editing} eventId={eventId} onDone={() => setDialog(null)} />}</DialogContent></Dialog>
    <AlertDialog open={deleting !== null} onOpenChange={(v) => !v && setDeleting(null)}><AlertDialogContent><AlertDialogHeader><AlertDialogTitle>Remove {deleting?.full_name}?</AlertDialogTitle><AlertDialogDescription>This guest will be permanently removed from the list.</AlertDialogDescription></AlertDialogHeader><AlertDialogFooter><AlertDialogCancel>Cancel</AlertDialogCancel><AlertDialogAction disabled={del.isPending} onClick={() => deleting && del.mutate(deleting.id)}>Remove</AlertDialogAction></AlertDialogFooter></AlertDialogContent></AlertDialog>
  </section>;
}
