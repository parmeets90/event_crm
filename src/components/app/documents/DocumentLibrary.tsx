import { useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Download, FolderOpen, Search, Trash2, Upload } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { EmptyState, ErrorNote, Pill } from "@/components/app/ui";
import { NativeSelect } from "@/components/app/NativeSelect";
import { FormField, str } from "@/components/app/forms/FormField";
import { fdText } from "@/lib/form-data";
import { formatDate } from "@/lib/format";
import { useOrg } from "@/lib/org";
import { DOCUMENT_CATEGORIES, documentFileError, documentPath, formatBytes } from "@/lib/documents";

const BUCKET = "org-documents";
const label = (v: string) => DOCUMENT_CATEGORIES.find((c) => c.value === v)?.label ?? v;

interface DocRow { id: string; title: string; category: string; file_path: string; file_name: string; size_bytes: number; created_at: string; event: { id: string; name: string } | null; client: { id: string; full_name: string } | null }

function useOptions(orgId: string) {
  return useQuery({
    queryKey: ["document-links", orgId],
    queryFn: async () => {
      const [ev, cl] = await Promise.all([
        supabase.from("events").select("id, name").eq("organization_id", orgId).order("start_date", { ascending: false }).limit(300),
        supabase.from("clients").select("id, full_name").eq("organization_id", orgId).order("full_name").limit(500),
      ]);
      if (ev.error) throw ev.error;
      if (cl.error) throw cl.error;
      return { events: ev.data.map((e) => ({ value: e.id, label: e.name })), clients: cl.data.map((c) => ({ value: c.id, label: c.full_name })) };
    },
  });
}

function UploadForm({ eventId, onDone }: { eventId: string | undefined; onDone: () => void }) {
  const { orgId } = useOrg();
  const qc = useQueryClient();
  const opts = useOptions(orgId);
  const save = useMutation({
    mutationFn: async (fd: FormData) => {
      const file = fd.get("file");
      const f = file instanceof File ? file : null;
      const err = documentFileError(f);
      if (err || !f) throw new Error(err ?? "Choose a file to upload.");
      const id = crypto.randomUUID();
      const path = documentPath(orgId, id, f.name);
      const up = await supabase.storage.from(BUCKET).upload(path, f, { contentType: f.type || undefined });
      if (up.error) throw up.error;
      const title = fdText(fd, "title").trim() || f.name;
      const { error } = await supabase.from("documents").insert({
        id, organization_id: orgId, title, category: fdText(fd, "category") || "other",
        event_id: eventId ?? str(fd, "event_id"), client_id: str(fd, "client_id"),
        file_path: path, file_name: f.name, mime_type: f.type || null, size_bytes: f.size, notes: str(fd, "notes"),
      });
      if (error) { await supabase.storage.from(BUCKET).remove([path]); throw error; }
    },
    onSuccess: async () => { await qc.invalidateQueries({ queryKey: ["documents", orgId] }); toast.success("Document uploaded"); onDone(); },
    onError: (e) => toast.error(e.message),
  });
  return <form className="grid gap-4" onSubmit={(e: FormEvent<HTMLFormElement>) => { e.preventDefault(); save.mutate(new FormData(e.currentTarget)); }}>
    <FormField label="File" htmlFor="doc-file" hint="Up to 20 MB."><Input id="doc-file" name="file" type="file" required /></FormField>
    <FormField label="Title" htmlFor="doc-title" hint="Leave blank to use the file name."><Input id="doc-title" name="title" /></FormField>
    <FormField label="Category" htmlFor="doc-category"><NativeSelect id="doc-category" name="category" defaultValue="other" options={DOCUMENT_CATEGORIES} /></FormField>
    {!eventId && <FormField label="Event" htmlFor="doc-event"><NativeSelect id="doc-event" name="event_id" placeholder="Not linked" options={opts.data?.events ?? []} /></FormField>}
    <FormField label="Client" htmlFor="doc-client"><NativeSelect id="doc-client" name="client_id" placeholder="Not linked" options={opts.data?.clients ?? []} /></FormField>
    <FormField label="Notes" htmlFor="doc-notes"><Input id="doc-notes" name="notes" /></FormField>
    <div className="flex justify-end gap-2"><Button type="button" variant="ghost" onClick={onDone}>Cancel</Button><Button type="submit" disabled={save.isPending}>{save.isPending ? "Uploading…" : "Upload"}</Button></div>
  </form>;
}

export function DocumentLibrary({ eventId }: { eventId?: string }) {
  const { orgId, can } = useOrg();
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [cat, setCat] = useState("");
  const [deleting, setDeleting] = useState<DocRow | null>(null);
  const list = useQuery({
    queryKey: ["documents", orgId, eventId ?? "all"],
    queryFn: async () => {
      let query = supabase.from("documents").select("id, title, category, file_path, file_name, size_bytes, created_at, event:events(id, name), client:clients(id, full_name)").eq("organization_id", orgId).order("created_at", { ascending: false });
      if (eventId) query = query.eq("event_id", eventId);
      const { data, error } = await query;
      if (error) throw error;
      return data satisfies DocRow[];
    },
  });
  const download = useMutation({
    mutationFn: async (d: DocRow) => {
      const { data, error } = await supabase.storage.from(BUCKET).createSignedUrl(d.file_path, 300, { download: d.file_name });
      if (error) throw error;
      window.location.assign(data.signedUrl);
    },
    onError: (e) => toast.error(e.message),
  });
  const del = useMutation({
    mutationFn: async (d: DocRow) => {
      const { error } = await supabase.from("documents").delete().eq("id", d.id).eq("organization_id", orgId).select("id").single();
      if (error) throw error;
      await supabase.storage.from(BUCKET).remove([d.file_path]);
    },
    onSuccess: async () => { setDeleting(null); await qc.invalidateQueries({ queryKey: ["documents", orgId] }); toast.success("Document deleted"); },
    onError: (e) => { setDeleting(null); toast.error(e.message); },
  });
  if (!can("documents", "view")) return <p className="text-sm text-muted-foreground">Your role does not have access to documents.</p>;
  const needle = q.trim().toLowerCase();
  const rows = (list.data ?? []).filter((d) => (!cat || d.category === cat) && (!needle || `${d.title} ${d.file_name} ${d.event?.name ?? ""} ${d.client?.full_name ?? ""}`.toLowerCase().includes(needle)));
  return <>
    <div className="mb-4 grid gap-2 sm:flex sm:items-center">
      <div className="relative sm:w-72"><Search className="pointer-events-none absolute left-2.5 top-2.5 size-4 text-muted-foreground" /><Input aria-label="Search documents" placeholder="Search documents" className="pl-8" value={q} onChange={(e) => setQ(e.target.value)} /></div>
      <div className="sm:w-48"><NativeSelect aria-label="Category" value={cat} placeholder="All categories" options={DOCUMENT_CATEGORIES} onChange={(e) => setCat(e.target.value)} /></div>
      {can("documents", "create") && <Button className="sm:ml-auto" onClick={() => setOpen(true)}><Upload className="size-4" /> Upload document</Button>}
    </div>
    {list.isError ? <ErrorNote error={list.error} /> : list.isPending ? <Skeleton className="h-32" /> : rows.length === 0 ? <EmptyState icon={FolderOpen} title={(list.data ?? []).length ? "No matching documents" : "No documents yet"} body="Upload permits, layouts, signed papers, bills and photos to keep them in one place." /> :
      <ul className="divide-y overflow-hidden rounded-xl border bg-card">{rows.map((d) => <li key={d.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-4 py-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2"><p className="truncate font-medium">{d.title}</p><Pill>{label(d.category)}</Pill></div>
          <p className="truncate text-xs text-muted-foreground">{[d.file_name, formatBytes(d.size_bytes), formatDate(d.created_at), !eventId && d.event?.name, d.client?.full_name].filter(Boolean).join(" · ")}</p>
        </div>
        <div className="flex shrink-0">
          <Button size="icon" variant="ghost" aria-label={`Download ${d.title}`} disabled={download.isPending} onClick={() => download.mutate(d)}><Download className="size-4" /></Button>
          {can("documents", "delete") && <Button size="icon" variant="ghost" aria-label={`Delete ${d.title}`} onClick={() => setDeleting(d)}><Trash2 className="size-4" /></Button>}
        </div>
      </li>)}</ul>}
    <Dialog open={open} onOpenChange={setOpen}><DialogContent><DialogHeader><DialogTitle>Upload document</DialogTitle><DialogDescription>Files are private to your workspace.</DialogDescription></DialogHeader>{open && <UploadForm eventId={eventId} onDone={() => setOpen(false)} />}</DialogContent></Dialog>
    <AlertDialog open={deleting !== null} onOpenChange={(v) => !v && setDeleting(null)}><AlertDialogContent><AlertDialogHeader><AlertDialogTitle>Delete {deleting?.title}?</AlertDialogTitle><AlertDialogDescription>The file is removed permanently.</AlertDialogDescription></AlertDialogHeader><AlertDialogFooter><AlertDialogCancel>Cancel</AlertDialogCancel><AlertDialogAction onClick={() => deleting && del.mutate(deleting)}>Delete</AlertDialogAction></AlertDialogFooter></AlertDialogContent></AlertDialog>
  </>;
}
