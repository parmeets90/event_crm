import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { NativeSelect } from "@/components/app/NativeSelect";
import { CataloguePicker } from "@/components/app/quote/CataloguePicker";
import { GST_RATES } from "@/lib/constants";
import { formatMoney } from "@/lib/format";
import { lineNet } from "@/lib/quote-math";
import type { CatalogItem, CatalogPackage, CatalogQuoteLine } from "@/lib/catalogue";

export interface EditLine { key: string; description: string; sac_code: string; quantity: number; unit_price: number; unit_cost: number; discount_percent: number; gst_rate: number; is_optional: boolean }

export function blankLine(key: string): EditLine {
  return { key, description: "", sac_code: "998596", quantity: 1, unit_price: 0, unit_cost: 0, discount_percent: 0, gst_rate: 18, is_optional: false };
}

const num = (v: string) => { const n = Number(v); return Number.isFinite(n) && n >= 0 ? n : 0; };

export function LinesEditor({ lines, onChange, currency, readOnly, onAdd, catalogue, onAddCatalogue, allowOptional = true }: { lines: EditLine[]; onChange: (l: EditLine[]) => void; currency: string; readOnly: boolean; onAdd: () => void; catalogue: { items: CatalogItem[]; packages: CatalogPackage[] } | undefined; onAddCatalogue: ((lines: CatalogQuoteLine[]) => void) | undefined; allowOptional?: boolean }) {
  const set = (key: string, patch: Partial<EditLine>) => onChange(lines.map((l) => (l.key === key ? { ...l, ...patch } : l)));
  return (
    <div className="grid gap-3">
      {lines.length === 0 && <p className="py-6 text-center text-sm text-muted-foreground">No line items yet.</p>}
      {lines.map((l, i) => (
        <div key={l.key} className="grid gap-2 rounded-lg border p-3 sm:grid-cols-12">
          <div className="sm:col-span-6">
            <label className="text-xs text-muted-foreground" htmlFor={`d-${l.key}`}>Item {i + 1}</label>
            <Input id={`d-${l.key}`} aria-label={`Item ${i + 1} description`} value={l.description} disabled={readOnly} placeholder="e.g. Stage décor — floral backdrop" onChange={(e) => set(l.key, { description: e.target.value })} />
          </div>
          <Field label="SAC/HSN" className="sm:col-span-2"><Input value={l.sac_code} disabled={readOnly} onChange={(e) => set(l.key, { sac_code: e.target.value })} /></Field>
          <Field label="Qty" className="sm:col-span-2"><Input type="number" min={0} step="any" value={l.quantity} disabled={readOnly} onChange={(e) => set(l.key, { quantity: num(e.target.value) })} /></Field>
          <Field label="GST" className="sm:col-span-2"><NativeSelect value={String(l.gst_rate)} disabled={readOnly} options={GST_RATES} onChange={(e) => set(l.key, { gst_rate: num(e.target.value) })} /></Field>
          <Field label="Unit price" className="sm:col-span-3"><Input type="number" min={0} step="any" aria-label={`Item ${i + 1} unit price`} value={l.unit_price} disabled={readOnly} onChange={(e) => set(l.key, { unit_price: num(e.target.value) })} /></Field>
          <Field label="Internal cost / unit" className="sm:col-span-3"><Input type="number" min={0} step="any" value={l.unit_cost} disabled={readOnly} onChange={(e) => set(l.key, { unit_cost: num(e.target.value) })} /></Field>
          <Field label="Discount %" className="sm:col-span-2"><Input type="number" min={0} max={100} step="any" value={l.discount_percent} disabled={readOnly} onChange={(e) => set(l.key, { discount_percent: Math.min(100, num(e.target.value)) })} /></Field>
          <div className="flex items-end justify-between gap-2 sm:col-span-4">
            {allowOptional ? <label className="flex items-center gap-2 pb-2 text-xs"><Checkbox checked={l.is_optional} disabled={readOnly} onCheckedChange={(v) => set(l.key, { is_optional: v === true })} /> Optional</label> : <span />}
            <p className="pb-2 text-sm font-medium">{formatMoney(lineNet(l), currency)}</p>
            {!readOnly && <Button type="button" size="icon" variant="ghost" aria-label={`Remove item ${i + 1}`} onClick={() => onChange(lines.filter((x) => x.key !== l.key))}><Trash2 className="size-4" /></Button>}
          </div>
        </div>
      ))}
      {!readOnly && <div className="flex flex-wrap gap-2"><Button type="button" variant="outline" size="sm" onClick={onAdd}><Plus className="size-4" /> Add line</Button>{catalogue && onAddCatalogue && <CataloguePicker items={catalogue.items} packages={catalogue.packages} currency={currency} onAdd={onAddCatalogue} />}</div>}
    </div>
  );
}

function Field({ label, className, children }: { label: string; className?: string; children: React.ReactNode }) {
  return <div className={className}><p className="text-xs text-muted-foreground">{label}</p>{children}</div>;
}
