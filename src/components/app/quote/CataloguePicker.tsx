import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { PackageOpen, Plus, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { formatMoney } from "@/lib/format";
import { itemQuoteLine, packagePrice, packageQuoteLines, type CatalogItem, type CatalogPackage, type CatalogQuoteLine } from "@/lib/catalogue";

export function CataloguePicker({ items, packages, currency, onAdd }: { items: CatalogItem[]; packages: CatalogPackage[]; currency: string; onAdd: (lines: CatalogQuoteLine[]) => void }) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const term = search.trim().toLowerCase();
  const matches = (name: string, category?: string) => !term || `${name} ${category ?? ""}`.toLowerCase().includes(term);
  const visibleItems = items.filter((item) => matches(item.name, item.category));
  const visiblePackages = packages.filter((pkg) => matches(pkg.name, pkg.description ?? ""));
  const add = (lines: CatalogQuoteLine[]) => { onAdd(lines); setOpen(false); setSearch(""); };

  return (
    <>
      <Button type="button" variant="outline" size="sm" onClick={() => setOpen(true)}><PackageOpen className="size-4" /> Add from catalogue</Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader><DialogTitle>Add from catalogue</DialogTitle><DialogDescription>Use saved prices, costs and GST rates. You can edit every line after adding it.</DialogDescription></DialogHeader>
          <div className="relative"><Search className="absolute left-3 top-3 size-4 text-muted-foreground" /><Input aria-label="Search catalogue" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search services or packages" className="pl-9" /></div>
          {visiblePackages.length > 0 && <section><h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Packages</h3><ul className="grid gap-2">{visiblePackages.map((pkg) => <li key={pkg.id} className="flex items-center gap-3 rounded-lg border p-3"><div className="min-w-0 flex-1"><p className="font-medium">{pkg.name}</p><p className="truncate text-xs text-muted-foreground">{pkg.items.length} services · {formatMoney(packagePrice(pkg), currency)} before GST</p></div><Button type="button" size="sm" variant="outline" aria-label={`Add package ${pkg.name}`} onClick={() => add(packageQuoteLines(pkg))}><Plus className="size-4" /> Add</Button></li>)}</ul></section>}
          {visibleItems.length > 0 && <section><h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Services</h3><ul className="grid gap-2">{visibleItems.map((item) => <li key={item.id} className="flex items-center gap-3 rounded-lg border p-3"><div className="min-w-0 flex-1"><p className="font-medium">{item.name}</p><p className="truncate text-xs text-muted-foreground">{item.category} · {formatMoney(item.unit_price, currency)} / {item.unit} · GST {item.gst_rate}%</p></div><Button type="button" size="sm" variant="outline" aria-label={`Add service ${item.name}`} onClick={() => add([itemQuoteLine(item)])}><Plus className="size-4" /> Add</Button></li>)}</ul></section>}
          {visibleItems.length === 0 && visiblePackages.length === 0 && <div className="py-8 text-center text-sm text-muted-foreground">{items.length === 0 && packages.length === 0 ? <>Your catalogue is empty. <Link to="/app/settings/catalogue" className="font-medium text-foreground underline">Add a service first</Link>.</> : "Nothing matches your search."}</div>}
        </DialogContent>
      </Dialog>
    </>
  );
}
