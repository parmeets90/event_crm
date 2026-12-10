import { type FormEvent } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { NativeSelect } from "@/components/app/NativeSelect";
import { logActivity, useOrg } from "@/lib/org";
import { FormField, str } from "./FormField";

const GSTIN = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;
const PAN = /^[A-Z]{5}[0-9]{4}[A-Z]$/;

export function ClientForm({ client, onDone }: { client?: Tables<"clients">; onDone: (id: string) => void }) {
  const { orgId, userId } = useOrg();
  const qc = useQueryClient();
  const save = useMutation({
    mutationFn: async (fd: FormData) => {
      const full_name = str(fd, "full_name");
      if (!full_name || full_name.length < 2) throw new Error("Full name is required");
      const gstin = str(fd, "gstin")?.toUpperCase() ?? null;
      const pan = str(fd, "pan")?.toUpperCase() ?? null;
      if (gstin && !GSTIN.test(gstin)) throw new Error("GSTIN format is invalid");
      if (pan && !PAN.test(pan)) throw new Error("PAN format is invalid");
      const email = str(fd, "email");
      if (email && !/^\S+@\S+\.\S+$/.test(email)) throw new Error("Invalid email");
      const row = {
        full_name, email, gstin, pan,
        client_type: fd.get("client_type") === "company" ? "company" : "individual",
        company_name: str(fd, "company_name"), phone: str(fd, "phone"), whatsapp: str(fd, "whatsapp"),
        billing_address: str(fd, "billing_address"), category: str(fd, "category"),
        tags: (str(fd, "tags") ?? "").split(",").map((t) => t.trim()).filter(Boolean),
        is_vip: fd.get("is_vip") === "on", notes: str(fd, "notes"),
      };
      if (client) {
        const { error } = await supabase.from("clients").update(row).eq("id", client.id);
        if (error) throw error;
        return client.id;
      }
      const { data, error } = await supabase.from("clients").insert({ ...row, organization_id: orgId, created_by: userId, client_number: 0 }).select("id").single();
      if (error) throw error;
      await logActivity(orgId, userId, "client", data.id, "created", `New client: ${full_name}`);
      return data.id;
    },
    onSuccess: async (id) => {
      await qc.invalidateQueries({ queryKey: ["clients", orgId] });
      await qc.invalidateQueries({ queryKey: ["client", id] });
      toast.success(client ? "Client updated" : "Client created");
      onDone(id);
    },
    onError: (e) => toast.error(e.message),
  });
  const c = client;
  return (
    <form onSubmit={(e: FormEvent<HTMLFormElement>) => { e.preventDefault(); save.mutate(new FormData(e.currentTarget)); }} className="grid gap-4 sm:grid-cols-2">
      <FormField label="Type"><NativeSelect name="client_type" defaultValue={c?.client_type ?? "individual"} options={[{ value: "individual", label: "Individual" }, { value: "company", label: "Company" }]} /></FormField>
      <FormField label="Full name *"><Input name="full_name" defaultValue={c?.full_name ?? ""} required /></FormField>
      <FormField label="Company"><Input name="company_name" defaultValue={c?.company_name ?? ""} /></FormField>
      <FormField label="Category"><Input name="category" defaultValue={c?.category ?? ""} placeholder="e.g. Corporate, Wedding" /></FormField>
      <FormField label="Phone"><Input name="phone" type="tel" defaultValue={c?.phone ?? ""} /></FormField>
      <FormField label="WhatsApp"><Input name="whatsapp" type="tel" defaultValue={c?.whatsapp ?? ""} /></FormField>
      <FormField label="Email" className="sm:col-span-2"><Input name="email" type="email" defaultValue={c?.email ?? ""} /></FormField>
      <FormField label="Billing address" className="sm:col-span-2"><Textarea name="billing_address" rows={2} defaultValue={c?.billing_address ?? ""} /></FormField>
      <FormField label="GSTIN"><Input name="gstin" maxLength={15} className="uppercase" defaultValue={c?.gstin ?? ""} /></FormField>
      <FormField label="PAN" hint="Only when legally required."><Input name="pan" maxLength={10} className="uppercase" defaultValue={c?.pan ?? ""} /></FormField>
      <FormField label="Tags" className="sm:col-span-2" hint="Comma separated"><Input name="tags" defaultValue={c?.tags.join(", ") ?? ""} /></FormField>
      <FormField label="Internal notes" className="sm:col-span-2"><Textarea name="notes" rows={2} defaultValue={c?.notes ?? ""} /></FormField>
      <label className="flex items-center gap-3 text-sm sm:col-span-2"><Switch name="is_vip" defaultChecked={c?.is_vip ?? false} /> VIP client</label>
      <div className="flex justify-end border-t pt-4 sm:col-span-2">
        <Button type="submit" disabled={save.isPending}>{save.isPending ? "Saving…" : client ? "Save changes" : "Create client"}</Button>
      </div>
    </form>
  );
}
