import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Pencil, Plus, Star, Store, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { EmptyState, ErrorNote, PageHeader, Pill } from "@/components/app/ui";
import { NativeSelect } from "@/components/app/NativeSelect";
import { VendorForm } from "@/components/app/vendors/VendorForm";
import { useOrg } from "@/lib/org";
import { VENDOR_CATEGORIES, categoryLabel, type Vendor } from "@/lib/vendors";

export const Route = createFileRoute("/_authenticated/app/vendors")({
  head: () => ({ meta: [
    { title: "Vendors · EventFlow" },
    { name: "description", content: "Your directory of event vendors, contacts and ratings." },
    { property: "og:title", content: "Vendors · EventFlow" },
    { property: "og:description", content: "Keep vendor contacts, categories and ratings in one place." },
  ] }),
  component: VendorsPage,
});

function VendorsPage() {
  const { orgId, can } = useOrg();
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Vendor | null>(null);
  const [deleting, setDeleting] = useState<Vendor | null>(null);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("");
  const allowed = can("vendors", "view");
  const vendors = useQuery({
    queryKey: ["vendors", orgId, "directory"],
    queryFn: async () => {
      const { data, error } = await supabase.from("vendors").select("*").eq("organization_id", orgId).order("name");
      if (error) throw error;
      return data ?? [];
    },
    enabled: allowed,
  });
  const del = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("vendors").delete().eq("id", id).eq("organization_id", orgId).select("id").single();
      if (error) throw new Error(error.code === "23503" ? "This vendor has bookings. Mark it inactive instead." : error.message);
    },
    onSuccess: async () => { setDeleting(null); await qc.invalidateQueries({ queryKey: ["vendors", orgId] }); toast.success("Vendor removed"); },
    onError: (error) => { setDeleting(null); toast.error(error.message); },
  });
  const all = vendors.data ?? [];
  const rows = all.filter((v) => (category === "" || v.category === category) && `${v.name} ${v.contact_person ?? ""} ${v.city ?? ""} ${v.phone ?? ""}`.toLowerCase().includes(search.toLowerCase()));
  return <>
    <PageHeader title="Vendors" subtitle="Suppliers and partners you work with." />
    {!allowed ? <p className="text-sm text-muted-foreground">Your role does not have access to vendors.</p> : <section className="grid gap-4">
      <div className="flex flex-wrap items-center gap-3">
        <Input className="w-full sm:max-w-xs" aria-label="Search vendors" placeholder="Search name, contact or city" value={search} onChange={(e) => setSearch(e.target.value)} />
        <div className="w-48"><NativeSelect aria-label="Filter vendor category" value={category} placeholder="All categories" options={VENDOR_CATEGORIES} onChange={(e) => setCategory(e.target.value)} /></div>
        {can("vendors", "create") && <Button className="sm:ml-auto" onClick={() => { setEditing(null); setOpen(true); }}><Plus className="size-4" /> Add vendor</Button>}
      </div>
      {vendors.isError ? <ErrorNote error={vendors.error} /> : vendors.isPending ? <Skeleton className="h-40" /> : all.length === 0 ? <EmptyState icon={Store} title="No vendors yet" body="Add the décor, catering, photography and other partners you book." /> : rows.length === 0 ? <p className="py-8 text-center text-sm text-muted-foreground">No matching vendors.</p> : <div className="overflow-x-auto"><table className="w-full min-w-[720px] text-sm"><thead><tr className="border-b text-left text-xs text-muted-foreground"><th className="py-3 font-medium">Vendor</th><th className="font-medium">Category</th><th className="font-medium">Contact</th><th className="font-medium">City</th><th className="font-medium">Rating</th><th /></tr></thead><tbody className="divide-y">{rows.map((v) => <tr key={v.id}>
        <td className="py-4"><p className="font-medium">{v.name}</p>{!v.is_active && <Pill>Inactive</Pill>}{v.gstin && <p className="text-xs text-muted-foreground">GSTIN {v.gstin}</p>}</td>
        <td>{categoryLabel(v.category)}</td>
        <td><p>{v.contact_person ?? "—"}</p><p className="text-xs text-muted-foreground">{[v.phone, v.email].filter(Boolean).join(" · ")}</p></td>
        <td>{v.city ?? "—"}</td>
        <td>{v.rating ? <span className="inline-flex items-center gap-1"><Star className="size-3.5 fill-champagne text-champagne" />{v.rating}</span> : "—"}</td>
        <td><div className="flex justify-end">{can("vendors", "edit") && <Button size="icon" variant="ghost" aria-label={`Edit vendor ${v.name}`} onClick={() => { setEditing(v); setOpen(true); }}><Pencil className="size-4" /></Button>}{can("vendors", "delete") && <Button size="icon" variant="ghost" aria-label={`Delete vendor ${v.name}`} onClick={() => setDeleting(v)}><Trash2 className="size-4" /></Button>}</div></td>
      </tr>)}</tbody></table></div>}
    </section>}
    <Dialog open={open} onOpenChange={setOpen}><DialogContent className="max-h-[90dvh] overflow-y-auto"><DialogHeader><DialogTitle>{editing ? "Edit vendor" : "Add vendor"}</DialogTitle><DialogDescription>Contact details are for your team only.</DialogDescription></DialogHeader>{open && <VendorForm vendor={editing} onDone={() => setOpen(false)} />}</DialogContent></Dialog>
    <AlertDialog open={deleting !== null} onOpenChange={(v) => !v && setDeleting(null)}><AlertDialogContent><AlertDialogHeader><AlertDialogTitle>Remove {deleting?.name}?</AlertDialogTitle><AlertDialogDescription>Vendors with bookings can't be removed; mark them inactive instead.</AlertDialogDescription></AlertDialogHeader><AlertDialogFooter><AlertDialogCancel>Cancel</AlertDialogCancel><AlertDialogAction disabled={del.isPending} onClick={() => deleting && del.mutate(deleting.id)}>Remove</AlertDialogAction></AlertDialogFooter></AlertDialogContent></AlertDialog>
  </>;
}
