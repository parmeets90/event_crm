import { useState, type FormEvent } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Plus, Trash2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { FormField, str } from "@/components/app/forms/FormField";
import { NativeSelect } from "@/components/app/NativeSelect";
import { fdText } from "@/lib/form-data";
import { formatMoney } from "@/lib/format";
import { useOrg } from "@/lib/org";
import type { CatalogItem, CatalogPackage } from "@/lib/catalogue";

interface PackageLine { key: string; catalog_item_id: string; quantity: number }

export function PackageForm({ pkg, services, onDone }: { pkg: CatalogPackage | null; services: CatalogItem[]; onDone: () => void }) {
  const { orgId, currency } = useOrg();
  const qc = useQueryClient();
  const [lines, setLines] = useState<PackageLine[]>(() => pkg?.items.map((line) => ({ key: line.id, catalog_item_id: line.catalog_item_id, quantity: line.quantity })) ?? []);
  const [selected, setSelected] = useState("");
  const available = services.filter((service) => service.is_active && !lines.some((line) => line.catalog_item_id === service.id));
  const byId = new Map(services.map((service) => [service.id, service]));
  const total = lines.reduce((sum, line) => sum + line.quantity * (byId.get(line.catalog_item_id)?.unit_price ?? 0), 0);

  const save = useMutation({
    mutationFn: async (fd: FormData) => {
      const name = fdText(fd, "name").trim();
      if (name.length < 2) throw new Error("Enter a package name.");
      if (lines.length === 0) throw new Error("Add at least one service to the package.");
      const { error } = await supabase.rpc("save_catalog_package", {
        _id: pkg?.id ?? "00000000-0000-0000-0000-000000000000",
        _organization_id: orgId,
        _name: name,
        _description: str(fd, "description") ?? "",
        _items: lines.map((line) => ({ catalog_item_id: line.catalog_item_id, quantity: line.quantity })),
      });
      if (error) throw error;
    },
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ["catalogue", orgId] });
      toast.success(pkg ? "Package updated" : "Package added");
      onDone();
    },
    onError: (error) => toast.error(error.message),
  });

  const add = () => {
    if (!selected) return;
    setLines((current) => [...current, { key: crypto.randomUUID(), catalog_item_id: selected, quantity: 1 }]);
    setSelected("");
  };

  return (
    <form className="grid gap-4" onSubmit={(event: FormEvent<HTMLFormElement>) => { event.preventDefault(); save.mutate(new FormData(event.currentTarget)); }}>
      <FormField label="Package name"><Input name="name" defaultValue={pkg?.name ?? ""} placeholder="e.g. Classic wedding décor" autoFocus /></FormField>
      <FormField label="Description"><Textarea name="description" rows={2} defaultValue={pkg?.description ?? ""} placeholder="A short summary of the bundle" /></FormField>
      <div className="grid gap-3 rounded-lg border p-3">
        <p className="text-xs font-medium text-muted-foreground">Included services</p>
        {lines.map((line) => {
          const service = byId.get(line.catalog_item_id);
          if (!service) return null;
          return (
            <div key={line.key} className="grid grid-cols-[minmax(0,1fr)_88px_auto] items-end gap-2">
              <div className="min-w-0 pb-2"><p className="truncate text-sm font-medium">{service.name}</p><p className="text-xs text-muted-foreground">{formatMoney(service.unit_price, currency)} / {service.unit}</p></div>
              <FormField label="Quantity"><Input type="number" min={0.01} step="any" aria-label={`Quantity for ${service.name}`} value={line.quantity} onChange={(event) => setLines((current) => current.map((item) => item.key === line.key ? { ...item, quantity: Math.max(0.01, Number(event.target.value) || 1) } : item))} /></FormField>
              <Button type="button" size="icon" variant="ghost" aria-label={`Remove ${service.name}`} onClick={() => setLines((current) => current.filter((item) => item.key !== line.key))}><Trash2 className="size-4" /></Button>
            </div>
          );
        })}
        {lines.length === 0 && <p className="py-3 text-center text-sm text-muted-foreground">No services added yet.</p>}
        <div className="flex gap-2">
          <NativeSelect aria-label="Service to add" value={selected} placeholder="Choose a service" options={available.map((service) => ({ value: service.id, label: service.name }))} onChange={(event) => setSelected(event.target.value)} />
          <Button type="button" variant="outline" disabled={!selected} onClick={add}><Plus className="size-4" /> Add</Button>
        </div>
      </div>
      <p className="text-sm text-muted-foreground">Package selling price before GST: <span className="font-semibold text-foreground">{formatMoney(total, currency)}</span></p>
      <p className="text-xs text-muted-foreground">Adding a package to a quotation creates separate editable lines for these services.</p>
      <div className="flex justify-end gap-2"><Button type="button" variant="ghost" onClick={onDone}>Cancel</Button><Button type="submit" disabled={save.isPending}>{save.isPending ? "Saving…" : pkg ? "Save package" : "Add package"}</Button></div>
    </form>
  );
}
