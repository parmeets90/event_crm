import { fdText } from "@/lib/form-data";
import { createFileRoute } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Upload } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Skeleton } from "@/components/ui/skeleton";
import { Card, ErrorNote, PageHeader } from "@/components/app/ui";
import { NativeSelect } from "@/components/app/NativeSelect";
import { FormField, str } from "@/components/app/forms/FormField";
import { useOrg } from "@/lib/org";
import { BUSINESS_CATEGORIES } from "@/lib/constants";

export const Route = createFileRoute("/_authenticated/app/settings/business")({
  component: BusinessSettings,
});
const MONTHS = ["January","February","March","April","May","June","July","August","September","October","November","December"];

function BusinessSettings() {
  const { orgId, can } = useOrg();
  const qc = useQueryClient();
  const editable = can("settings", "manage");
  const q = useQuery({
    queryKey: ["org-profile", orgId],
    queryFn: async () => {
      const [o, s] = await Promise.all([
        supabase.from("organizations").select("*").eq("id", orgId).single(),
        supabase.from("organization_settings").select("*").eq("organization_id", orgId).single(),
      ]);
      if (o.error) throw o.error;
      if (s.error) throw s.error;
      let logoUrl: string | null = null;
      if (o.data.logo_path) logoUrl = (await supabase.storage.from("org-assets").createSignedUrl(o.data.logo_path, 3600)).data?.signedUrl ?? null;
      return { org: o.data, settings: s.data, logoUrl };
    },
  });
  const [gst, setGst] = useState<boolean | null>(null);

  const save = useMutation({
    mutationFn: async (fd: FormData) => {
      const name = str(fd, "name");
      if (!name || name.length < 2) throw new Error("Company name is required");
      const gstOn = gst ?? q.data?.settings.gst_registered ?? false;
      const gstin = str(fd, "gstin")?.toUpperCase() ?? null;
      if (gstOn && (!gstin || !/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test(gstin))) throw new Error("Enter a valid GSTIN");
      const logo = fd.get("logo");
      let logo_path: string | undefined;
      if (logo instanceof File && logo.size > 0) {
        logo_path = `${orgId}/logo-${Date.now()}.${logo.name.split(".").pop() ?? "png"}`;
        const up = await supabase.storage.from("org-assets").upload(logo_path, logo, { upsert: true });
        if (up.error) throw up.error;
      }
      const o = await supabase.from("organizations").update({
        name, business_category: fdText(fd, "business_category"), email: str(fd, "email"), phone: str(fd, "phone"), website: str(fd, "website"),
        address_line: str(fd, "address_line"), city: str(fd, "city"), state: str(fd, "state"), postal_code: str(fd, "postal_code"),
        ...(logo_path ? { logo_path } : {}),
      }).eq("id", orgId);
      if (o.error) throw o.error;
      const s = await supabase.from("organization_settings").update({
        currency: fdText(fd, "currency"), financial_year_start_month: Number(fd.get("fy")), timezone: fdText(fd, "timezone"),
        gst_registered: gstOn, gstin: gstOn ? gstin : null, state_code: gstOn && gstin ? gstin.slice(0, 2) : null,
        invoice_prefix: str(fd, "invoice_prefix") ?? "INV", quotation_prefix: str(fd, "quotation_prefix") ?? "QT",
      }).eq("organization_id", orgId);
      if (s.error) throw s.error;
    },
    onSuccess: async () => {
      await Promise.all([qc.invalidateQueries({ queryKey: ["org-profile", orgId] }), qc.invalidateQueries({ queryKey: ["memberships"] }), qc.invalidateQueries({ queryKey: ["org-settings", orgId] })]);
      toast.success("Settings saved");
    },
    onError: (e) => toast.error(e.message),
  });

  if (q.isError) return <ErrorNote error={q.error} />;
  if (q.isPending) return <Skeleton className="h-[600px]" />;
  const { org, settings, logoUrl } = q.data;
  const gstOn = gst ?? settings.gst_registered;
  return (
    <>
      <PageHeader title="Business profile" subtitle="Company details, finance and tax configuration." />
      <form onSubmit={(e: FormEvent<HTMLFormElement>) => { e.preventDefault(); save.mutate(new FormData(e.currentTarget)); }}>
        <fieldset disabled={!editable} className="grid gap-4">
          <Card title="Company">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="flex items-center gap-4 sm:col-span-2">
                <div className="flex size-16 items-center justify-center overflow-hidden rounded-xl border bg-muted">
                  {logoUrl ? <img src={logoUrl} alt={`${org.name} logo`} className="size-full object-contain" /> : <span className="text-xs text-muted-foreground">No logo</span>}
                </div>
                <label className="inline-flex cursor-pointer items-center gap-2 rounded-md border bg-card px-3 py-2 text-sm hover:bg-muted"><Upload className="size-4" /> Upload logo<input type="file" name="logo" accept="image/png,image/jpeg,image/webp,image/svg+xml" className="sr-only" /></label>
              </div>
              <FormField label="Company name"><Input name="name" defaultValue={org.name} required /></FormField>
              <FormField label="Business category"><NativeSelect name="business_category" defaultValue={org.business_category} options={BUSINESS_CATEGORIES} /></FormField>
              <FormField label="Email"><Input name="email" type="email" defaultValue={org.email ?? ""} /></FormField>
              <FormField label="Phone"><Input name="phone" defaultValue={org.phone ?? ""} /></FormField>
              <FormField label="Website" className="sm:col-span-2"><Input name="website" defaultValue={org.website ?? ""} /></FormField>
              <FormField label="Address" className="sm:col-span-2"><Input name="address_line" defaultValue={org.address_line ?? ""} /></FormField>
              <FormField label="City"><Input name="city" defaultValue={org.city ?? ""} /></FormField>
              <div className="grid grid-cols-2 gap-3">
                <FormField label="State"><Input name="state" defaultValue={org.state ?? ""} /></FormField>
                <FormField label="PIN code"><Input name="postal_code" defaultValue={org.postal_code ?? ""} /></FormField>
              </div>
            </div>
          </Card>
          <Card title="Finance & tax">
            <div className="grid gap-4 sm:grid-cols-3">
              <FormField label="Currency"><NativeSelect name="currency" defaultValue={settings.currency} options={["INR","USD","AED","GBP","EUR","SGD"].map((c) => ({ value: c, label: c }))} /></FormField>
              <FormField label="Financial year starts"><NativeSelect name="fy" defaultValue={String(settings.financial_year_start_month)} options={MONTHS.map((m, i) => ({ value: String(i + 1), label: m }))} /></FormField>
              <FormField label="Time zone"><NativeSelect name="timezone" defaultValue={settings.timezone} options={["Asia/Kolkata","Asia/Dubai","Asia/Singapore","Europe/London","America/New_York"].map((t) => ({ value: t, label: t }))} /></FormField>
              <FormField label="Invoice prefix"><Input name="invoice_prefix" defaultValue={settings.invoice_prefix} maxLength={8} /></FormField>
              <FormField label="Quotation prefix"><Input name="quotation_prefix" defaultValue={settings.quotation_prefix} maxLength={8} /></FormField>
              <div />
              <label className="flex items-center justify-between gap-3 rounded-lg border px-4 py-3 text-sm sm:col-span-3">
                <span><span className="font-medium">GST registered</span><span className="block text-xs text-muted-foreground">Your state code is taken from the GSTIN to decide CGST/SGST vs IGST.</span></span>
                <Switch checked={gstOn} onCheckedChange={setGst} aria-label="GST registered" />
              </label>
              {gstOn && <FormField label="GSTIN" className="sm:col-span-2"><Input name="gstin" defaultValue={settings.gstin ?? ""} maxLength={15} className="uppercase" /></FormField>}
            </div>
          </Card>
          {editable ? <div className="flex justify-end"><Button type="submit" disabled={save.isPending}>{save.isPending ? "Saving…" : "Save changes"}</Button></div>
            : <p className="text-sm text-muted-foreground">Only owners and admins can change these settings.</p>}
        </fieldset>
      </form>
    </>
  );
}
