import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Package, Pencil, Plus, Tags, Trash2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Card, EmptyState, ErrorNote, PageHeader, Pill } from "@/components/app/ui";
import { ServiceForm } from "@/components/app/catalogue/ServiceForm";
import { PackageForm } from "@/components/app/catalogue/PackageForm";
import { fetchCatalogue, packagePrice, type CatalogItem, type CatalogPackage } from "@/lib/catalogue";
import { formatMoney } from "@/lib/format";
import { useOrg } from "@/lib/org";

export const Route = createFileRoute("/_authenticated/app/settings/catalogue")({
  head: () => ({ meta: [
    { title: "Service Catalogue · EventFlow" },
    { name: "description", content: "Manage reusable event services, prices, internal costs, GST rates and packages." },
    { property: "og:title", content: "Service Catalogue · EventFlow" },
    { property: "og:description", content: "Build quotations faster with reusable services and packages." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: CatalogueSettings,
});

type DeleteTarget = { kind: "service" | "package"; id: string; name: string };

function CatalogueSettings() {
  const { orgId, can, currency } = useOrg();
  const qc = useQueryClient();
  const [tab, setTab] = useState<"services" | "packages">("services");
  const [serviceOpen, setServiceOpen] = useState(false);
  const [packageOpen, setPackageOpen] = useState(false);
  const [editingService, setEditingService] = useState<CatalogItem | null>(null);
  const [editingPackage, setEditingPackage] = useState<CatalogPackage | null>(null);
  const [deleting, setDeleting] = useState<DeleteTarget | null>(null);
  const manageable = can("catalogue", "manage");
  const q = useQuery({ queryKey: ["catalogue", orgId, "settings"], queryFn: () => fetchCatalogue(orgId), enabled: can("catalogue", "view") });
  const refresh = async () => { await qc.invalidateQueries({ queryKey: ["catalogue", orgId] }); };

  const toggle = useMutation({
    mutationFn: async ({ kind, id, active }: { kind: "service" | "package"; id: string; active: boolean }) => {
      const result = kind === "service"
        ? await supabase.from("catalog_items").update({ is_active: active }).eq("id", id)
        : await supabase.from("catalog_packages").update({ is_active: active }).eq("id", id);
      if (result.error) throw result.error;
    },
    onSuccess: refresh,
    onError: (error) => toast.error(error.message),
  });
  const del = useMutation({
    mutationFn: async (target: DeleteTarget) => {
      const result = target.kind === "service"
        ? await supabase.from("catalog_items").delete().eq("id", target.id)
        : await supabase.from("catalog_packages").delete().eq("id", target.id);
      if (result.error) throw result.error;
    },
    onSuccess: async () => { setDeleting(null); await refresh(); toast.success("Removed from catalogue"); },
    onError: (error) => toast.error(error.message.includes("catalog_package_items") ? "This service is used in a package. Remove it from that package first." : error.message),
  });

  if (!can("catalogue", "view")) return <Card title="Service catalogue"><p className="text-sm text-muted-foreground">Your role does not have access to the service catalogue.</p></Card>;
  const services = q.data?.items ?? [];
  const packages = q.data?.packages ?? [];

  return (
    <>
      <PageHeader title="Service catalogue" subtitle="Reusable services, prices, internal costs and packages for faster quotations." actions={manageable ? (
        tab === "services"
          ? <Button onClick={() => { setEditingService(null); setServiceOpen(true); }}><Plus className="size-4" /> Add service</Button>
          : <Button disabled={!services.some((service) => service.is_active)} onClick={() => { setEditingPackage(null); setPackageOpen(true); }}><Plus className="size-4" /> Add package</Button>
      ) : undefined} />
      {q.isError && <ErrorNote error={q.error} />}
      <div className="mb-4 inline-flex rounded-lg border bg-card p-1" role="tablist" aria-label="Catalogue sections">
        <button type="button" role="tab" aria-selected={tab === "services"} onClick={() => setTab("services")} className={`rounded-md px-4 py-2 text-sm ${tab === "services" ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}>Services ({services.length})</button>
        <button type="button" role="tab" aria-selected={tab === "packages"} onClick={() => setTab("packages")} className={`rounded-md px-4 py-2 text-sm ${tab === "packages" ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}>Packages ({packages.length})</button>
      </div>
      {q.isPending ? <Skeleton className="h-80" /> : tab === "services" ? (
        services.length === 0
          ? <EmptyState icon={Tags} title="Build your service catalogue" body="Save the services you sell with their standard price, cost and GST rate." action={manageable ? <Button onClick={() => { setEditingService(null); setServiceOpen(true); }}><Plus className="size-4" /> Add your first service</Button> : undefined} />
          : <Card><ul className="-my-3 divide-y">{services.map((service) => (
            <li key={service.id} className="grid gap-3 py-4 md:grid-cols-[minmax(0,1fr)_160px_130px_auto] md:items-center">
              <div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><p className="font-medium">{service.name}</p><Pill>{service.category}</Pill>{!service.is_active && <Pill tone="warning">Inactive</Pill>}</div><p className="mt-1 text-xs text-muted-foreground">SAC/HSN {service.sac_code || "—"} · GST {service.gst_rate}%{service.description ? ` · ${service.description}` : ""}</p></div>
              <div><p className="text-sm font-medium">{formatMoney(service.unit_price, currency)} <span className="font-normal text-muted-foreground">/ {service.unit}</span></p><p className="text-xs text-muted-foreground">Cost {formatMoney(service.unit_cost, currency)}</p></div>
              {manageable ? <label className="flex items-center gap-2 text-xs text-muted-foreground"><Switch checked={service.is_active} onCheckedChange={(active) => toggle.mutate({ kind: "service", id: service.id, active })} aria-label={`${service.name} active`} /> Available</label> : <span />}
              {manageable && <div className="flex gap-1 md:justify-end"><Button size="icon" variant="ghost" aria-label={`Edit ${service.name}`} onClick={() => { setEditingService(service); setServiceOpen(true); }}><Pencil className="size-4" /></Button><Button size="icon" variant="ghost" aria-label={`Delete ${service.name}`} onClick={() => setDeleting({ kind: "service", id: service.id, name: service.name })}><Trash2 className="size-4" /></Button></div>}
            </li>
          ))}</ul></Card>
      ) : (
        packages.length === 0
          ? <EmptyState icon={Package} title="Bundle services into packages" body="Create reusable combinations such as wedding décor or corporate event essentials." action={manageable ? <Button disabled={!services.some((service) => service.is_active)} onClick={() => { setEditingPackage(null); setPackageOpen(true); }}><Plus className="size-4" /> Add your first package</Button> : undefined} />
          : <div className="grid gap-4 lg:grid-cols-2">{packages.map((pkg) => (
            <Card key={pkg.id} title={pkg.name} action={manageable ? <div className="flex gap-1"><Button size="icon" variant="ghost" aria-label={`Edit ${pkg.name}`} onClick={() => { setEditingPackage(pkg); setPackageOpen(true); }}><Pencil className="size-4" /></Button><Button size="icon" variant="ghost" aria-label={`Delete ${pkg.name}`} onClick={() => setDeleting({ kind: "package", id: pkg.id, name: pkg.name })}><Trash2 className="size-4" /></Button></div> : undefined}>
              <div className="grid gap-4">
                <div className="flex flex-wrap items-center gap-2"><Pill tone="gold">{pkg.items.length} services</Pill>{!pkg.is_active && <Pill tone="warning">Inactive</Pill>}<span className="text-sm font-semibold">{formatMoney(packagePrice(pkg), currency)} <span className="font-normal text-muted-foreground">before GST</span></span></div>
                {pkg.description && <p className="text-sm text-muted-foreground">{pkg.description}</p>}
                <ul className="grid gap-1.5 text-sm">{pkg.items.map((line) => <li key={line.id} className="flex justify-between gap-3"><span>{line.item.name}</span><span className="text-muted-foreground">× {line.quantity}</span></li>)}</ul>
                {manageable && <label className="flex items-center gap-2 border-t pt-3 text-xs text-muted-foreground"><Switch checked={pkg.is_active} onCheckedChange={(active) => toggle.mutate({ kind: "package", id: pkg.id, active })} aria-label={`${pkg.name} active`} /> Available for new quotations</label>}
              </div>
            </Card>
          ))}</div>
      )}

      <Dialog open={serviceOpen} onOpenChange={setServiceOpen}><DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl"><DialogHeader><DialogTitle>{editingService ? "Edit service" : "Add service"}</DialogTitle><DialogDescription>These details become the defaults when the service is added to a quotation.</DialogDescription></DialogHeader>{serviceOpen && <ServiceForm key={editingService?.id ?? "new"} service={editingService} onDone={() => setServiceOpen(false)} />}</DialogContent></Dialog>
      <Dialog open={packageOpen} onOpenChange={setPackageOpen}><DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl"><DialogHeader><DialogTitle>{editingPackage ? "Edit package" : "Add package"}</DialogTitle><DialogDescription>Combine catalogue services and set the quantity included for each.</DialogDescription></DialogHeader>{packageOpen && <PackageForm key={editingPackage?.id ?? "new"} pkg={editingPackage} services={services} onDone={() => setPackageOpen(false)} />}</DialogContent></Dialog>
      <AlertDialog open={deleting !== null} onOpenChange={(open) => !open && setDeleting(null)}><AlertDialogContent><AlertDialogHeader><AlertDialogTitle>Remove {deleting?.name}?</AlertDialogTitle><AlertDialogDescription>{deleting?.kind === "package" ? "The package will be removed. Its services stay in the catalogue." : "The service will be removed from the catalogue. Existing quotation lines are not changed."}</AlertDialogDescription></AlertDialogHeader><AlertDialogFooter><AlertDialogCancel>Cancel</AlertDialogCancel><AlertDialogAction className="bg-destructive text-destructive-foreground hover:bg-destructive/90" onClick={() => deleting && del.mutate(deleting)}>Remove</AlertDialogAction></AlertDialogFooter></AlertDialogContent></AlertDialog>
    </>
  );
}
