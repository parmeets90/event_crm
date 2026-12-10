import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Pencil, Plus, MapPin, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { EmptyState, ErrorNote, PageHeader, Pill } from "@/components/app/ui";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { VenueBookings } from "@/components/app/venues/VenueBookings";
import { VenueForm } from "@/components/app/venues/VenueForm";
import { useOrg } from "@/lib/org";
import { type Venue } from "@/lib/venues";

export const Route = createFileRoute("/_authenticated/app/venues")({
  head: () => ({ meta: [
    { title: "Venues · EventFlow" },
    { name: "description", content: "Your venue directory and event bookings." },
    { property: "og:title", content: "Venues · EventFlow" },
    { property: "og:description", content: "Manage venue capacity, contacts and event bookings." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: VenuesPage,
});

function VenuesPage() {
  const { orgId, can } = useOrg();
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Venue | null>(null);
  const [deleting, setDeleting] = useState<Venue | null>(null);
  const [search, setSearch] = useState("");
  const allowed = can("events", "view");
  const venues = useQuery({
    queryKey: ["venues", orgId, "directory"],
    queryFn: async () => {
      const { data, error } = await supabase.from("venues").select("*").eq("organization_id", orgId).order("name");
      if (error) throw error;
      return data ?? [];
    },
    enabled: allowed,
  });
  const del = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("venues").delete().eq("id", id).eq("organization_id", orgId).select("id").single();
      if (error) throw new Error(error.code === "23503" ? "This venue has bookings. Mark it inactive instead." : error.message);
    },
    onSuccess: async () => { setDeleting(null); await qc.invalidateQueries({ queryKey: ["venues", orgId] }); toast.success("Venue removed"); },
    onError: (error) => { setDeleting(null); toast.error(error.message); },
  });
  const all = venues.data ?? [];
  const rows = all.filter((v) => `${v.name} ${v.contact_person ?? ""} ${v.city ?? ""} ${v.phone ?? ""}`.toLowerCase().includes(search.toLowerCase()));
  return <>
    <PageHeader title="Venues" subtitle="Event spaces, contacts and booking dates." />
    <Tabs defaultValue="directory"><TabsList><TabsTrigger value="directory">Directory</TabsTrigger><TabsTrigger value="bookings">Bookings</TabsTrigger></TabsList><TabsContent value="directory">
    {!allowed ? <p className="text-sm text-muted-foreground">Your role does not have access to venues.</p> : <section className="grid gap-4">
      <div className="flex flex-wrap items-center gap-3">
        <Input className="w-full sm:max-w-xs" aria-label="Search venues" placeholder="Search name, contact or city" value={search} onChange={(e) => setSearch(e.target.value)} />
        {can("events", "edit") && <Button className="sm:ml-auto" onClick={() => { setEditing(null); setOpen(true); }}><Plus className="size-4" /> Add venue</Button>}
      </div>
      {venues.isError ? <ErrorNote error={venues.error} /> : venues.isPending ? <Skeleton className="h-40" /> : all.length === 0 ? <EmptyState icon={MapPin} title="No venues yet" body="Your event spaces will appear here." /> : rows.length === 0 ? <p className="py-8 text-center text-sm text-muted-foreground">No matching venues.</p> : <div className="overflow-x-auto"><table className="w-full min-w-[720px] text-sm"><thead><tr className="border-b text-left text-xs text-muted-foreground"><th className="py-3 font-medium">Venue</th><th className="font-medium">Contact</th><th className="font-medium">City</th><th className="font-medium">Capacity</th><th /></tr></thead><tbody className="divide-y">{rows.map((v) => <tr key={v.id}>
        <td className="py-4"><p className="font-medium">{v.name}</p>{!v.is_active && <Pill>Inactive</Pill>}{v.address && <p className="text-xs text-muted-foreground">{v.address}</p>}</td>
        <td><p>{v.contact_person ?? "—"}</p><p className="text-xs text-muted-foreground">{[v.phone, v.email].filter(Boolean).join(" · ")}</p></td>
        <td>{v.city ?? "—"}</td><td>{v.capacity?.toLocaleString("en-IN") ?? "—"}</td>
        <td><div className="flex justify-end">{can("events", "edit") && <Button size="icon" variant="ghost" aria-label={`Edit venue ${v.name}`} onClick={() => { setEditing(v); setOpen(true); }}><Pencil className="size-4" /></Button>}{can("events", "edit") && <Button size="icon" variant="ghost" aria-label={`Delete venue ${v.name}`} onClick={() => setDeleting(v)}><Trash2 className="size-4" /></Button>}</div></td>
      </tr>)}</tbody></table></div>}
    </section>}
    </TabsContent><TabsContent value="bookings"><VenueBookings /></TabsContent></Tabs>
    <Dialog open={open} onOpenChange={setOpen}><DialogContent className="max-h-[90dvh] overflow-y-auto"><DialogHeader><DialogTitle>{editing ? "Edit venue" : "Add venue"}</DialogTitle><DialogDescription>Contact details are for your team only.</DialogDescription></DialogHeader>{open && <VenueForm venue={editing} onDone={() => setOpen(false)} />}</DialogContent></Dialog>
    <AlertDialog open={deleting !== null} onOpenChange={(v) => !v && setDeleting(null)}><AlertDialogContent><AlertDialogHeader><AlertDialogTitle>Remove {deleting?.name}?</AlertDialogTitle><AlertDialogDescription>Venues with bookings can't be removed; mark them inactive instead.</AlertDialogDescription></AlertDialogHeader><AlertDialogFooter><AlertDialogCancel>Cancel</AlertDialogCancel><AlertDialogAction disabled={del.isPending} onClick={() => deleting && del.mutate(deleting.id)}>Remove</AlertDialogAction></AlertDialogFooter></AlertDialogContent></AlertDialog>
  </>;
}
