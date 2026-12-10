import { fdText } from "@/lib/form-data";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Check, Upload, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Logo } from "@/components/app/Logo";
import { NativeSelect } from "@/components/app/NativeSelect";
import { BUSINESS_CATEGORIES, ROLES, type OrgRole } from "@/lib/constants";
import { BRAND } from "@/lib/brand";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/onboarding")({
  head: () => ({
    meta: [
      { title: `Set up your workspace — ${BRAND.name}` },
      { name: "description", content: "Create your business workspace." },
      { property: "og:title", content: `Set up your workspace — ${BRAND.name}` },
      { property: "og:description", content: "Create your business workspace." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Onboarding,
});

const STEPS = ["Business", "Contact & logo", "Finance & tax", "Team", "Modules"];
const MODULES = [
  { id: "crm", label: "Leads & clients" },
  { id: "events", label: "Events & projects" },
  { id: "tasks", label: "Tasks & workflows" },
  { id: "quotations", label: "Quotations & contracts" },
  { id: "finance", label: "Invoices & payments" },
  { id: "inventory", label: "Inventory & warehouses" },
  { id: "vendors", label: "Vendors" },
  { id: "staff", label: "Staff & attendance" },
];
const MONTHS = ["January","February","March","April","May","June","July","August","September","October","November","December"];

function Onboarding() {
  const [step, setStep] = useState(0);
  const [orgId, setOrgId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [gst, setGst] = useState(false);
  const [invites, setInvites] = useState<{ email: string; role: OrgRole }[]>([]);
  const [modules, setModules] = useState<string[]>(["crm", "events", "tasks"]);
  const navigate = useNavigate();
  const qc = useQueryClient();

  const pending = useQuery({
    queryKey: ["my-invitations"],
    queryFn: async () => {
      const { data, error } = await supabase.from("invitations").select("id, role, organizations(name)").eq("status", "pending");
      if (error) throw error;
      return data ?? [];
    },
  });

  async function run(fn: () => Promise<void>) {
    setBusy(true);
    try { await fn(); } catch (e) { toast.error(e instanceof Error ? e.message : "Something went wrong"); } finally { setBusy(false); }
  }

  function finish() {
    // Drop the cached (possibly empty) membership list so the workspace loads fresh.
    qc.removeQueries({ queryKey: ["memberships"] });
    void navigate({ to: "/app" });
  }

  function onBusiness(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const name = fdText(fd, "name").trim();
    if (name.length < 2) return void toast.error("Enter your company name");
    void run(async () => {
      if (orgId) {
        const { error } = await supabase.from("organizations").update({ name, business_category: fdText(fd, "category") }).eq("id", orgId);
        if (error) throw error;
      } else {
        const { data, error } = await supabase.rpc("create_organization", { _name: name, _category: fdText(fd, "category") });
        if (error) throw error;
        setOrgId(data);
        window.localStorage.setItem("eventflow.currentOrg", data);
      }
      setStep(1);
    });
  }

  function onContact(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!orgId) return;
    const fd = new FormData(e.currentTarget);
    const logo = fd.get("logo");
    void run(async () => {
      let logo_path: string | undefined;
      if (logo instanceof File && logo.size > 0) {
        const ext = logo.name.split(".").pop() ?? "png";
        logo_path = `${orgId}/logo.${ext}`;
        const { error } = await supabase.storage.from("org-assets").upload(logo_path, logo, { upsert: true });
        if (error) throw error;
      }
      const { error } = await supabase.from("organizations").update({
        email: textOrNull(fd, "email"), phone: textOrNull(fd, "phone"), website: textOrNull(fd, "website"), address_line: textOrNull(fd, "address"), city: textOrNull(fd, "city"), state: textOrNull(fd, "state"), postal_code: textOrNull(fd, "postal"),
        ...(logo_path ? { logo_path } : {}),
      }).eq("id", orgId);
      if (error) throw error;
      setStep(2);
    });
  }

  function onFinance(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!orgId) return;
    const fd = new FormData(e.currentTarget);
    const gstin = fdText(fd, "gstin").trim().toUpperCase();
    if (gst && !/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test(gstin)) return void toast.error("Enter a valid 15-character GSTIN");
    void run(async () => {
      const { error } = await supabase.from("organization_settings").update({
        currency: fdText(fd, "currency"),
        financial_year_start_month: Number(fd.get("fy")),
        gst_registered: gst,
        gstin: gst ? gstin : null,
        state_code: gst ? gstin.slice(0, 2) : null,
      }).eq("organization_id", orgId);
      if (error) throw error;
      setStep(3);
    });
  }

  function onTeam() {
    if (!orgId) return;
    void run(async () => {
      const { data: u } = await supabase.auth.getUser();
      if (invites.length > 0 && u.user) {
        const { error } = await supabase.from("invitations").insert(
          invites.map((i) => ({ organization_id: orgId, email: i.email.toLowerCase(), role: i.role, invited_by: u.user.id })),
        );
        if (error) throw error;
      }
      setStep(4);
    });
  }

  function onModules() {
    if (!orgId) return;
    void run(async () => {
      const { error } = await supabase.from("organization_settings").update({ enabled_modules: modules, onboarding_completed: true }).eq("organization_id", orgId);
      if (error) throw error;
      toast.success("Your workspace is ready");
      finish();
    });
  }

  function accept(id: string) {
    void run(async () => {
      const { data, error } = await supabase.rpc("accept_invitation", { _invitation: id });
      if (error) throw error;
      window.localStorage.setItem("eventflow.currentOrg", data);
      finish();
    });
  }

  return (
    <div className="min-h-screen">
      <header className="flex items-center justify-between border-b bg-card px-6 py-4">
        <Logo />
        <Button variant="ghost" size="sm" onClick={() => void supabase.auth.signOut().then(() => navigate({ to: "/auth" }))}>Sign out</Button>
      </header>
      <main className="mx-auto max-w-2xl px-5 py-10 sm:py-14">
        {step === 0 && (pending.data?.length ?? 0) > 0 && (
          <div className="mb-8 rounded-xl border bg-champagne-soft/60 p-5">
            <p className="text-sm font-medium">You've been invited to join</p>
            <div className="mt-3 grid gap-2">
              {pending.data?.map((i) => (
                <div key={i.id} className="flex items-center justify-between gap-3 rounded-lg border bg-card px-4 py-3">
                  <div className="min-w-0">
                    <p className="truncate font-medium">{i.organizations?.name}</p>
                    <p className="text-xs text-muted-foreground">as {ROLES.find((r) => r.value === i.role)?.label}</p>
                  </div>
                  <Button size="sm" disabled={busy} onClick={() => accept(i.id)}>Join</Button>
                </div>
              ))}
            </div>
          </div>
        )}

        <ol className="mb-10 grid grid-cols-5 gap-2">
          {STEPS.map((s, i) => (
            <li key={s} className="grid gap-2">
              <span className={cn("h-1 rounded-full", i <= step ? "bg-primary" : "bg-border")} />
              <span className={cn("hidden text-xs sm:block", i === step ? "font-medium text-foreground" : "text-muted-foreground")}>{s}</span>
            </li>
          ))}
        </ol>

        <p className="text-xs font-medium uppercase tracking-[0.16em] text-muted-foreground">Step {step + 1} of {STEPS.length}</p>

        {step === 0 && (
          <form onSubmit={onBusiness} className="mt-2 grid gap-5">
            <h1 className="text-2xl font-semibold">Tell us about your business</h1>
            <Field label="Company name"><Input name="name" required placeholder="e.g. Saffron Celebrations" /></Field>
            <Field label="Business category">
              <NativeSelect name="category" defaultValue="event_management" options={BUSINESS_CATEGORIES} />
            </Field>
            <Footer busy={busy} />
          </form>
        )}
        {step === 1 && (
          <form onSubmit={onContact} className="mt-2 grid gap-5">
            <h1 className="text-2xl font-semibold">Contact details & logo</h1>
            <Field label="Company logo (optional)">
              <label className="flex cursor-pointer items-center gap-3 rounded-lg border border-dashed bg-card px-4 py-4 text-sm text-muted-foreground hover:bg-muted/50">
                <Upload className="size-4" /> Choose a PNG, JPG, WEBP or SVG up to 5 MB
                <input type="file" name="logo" accept="image/png,image/jpeg,image/webp,image/svg+xml" className="sr-only" />
              </label>
            </Field>
            <div className="grid gap-5 sm:grid-cols-2">
              <Field label="Business email"><Input name="email" type="email" /></Field>
              <Field label="Phone"><Input name="phone" type="tel" /></Field>
            </div>
            <Field label="Website"><Input name="website" placeholder="https://" /></Field>
            <Field label="Address"><Input name="address" /></Field>
            <div className="grid gap-5 sm:grid-cols-3">
              <Field label="City"><Input name="city" /></Field>
              <Field label="State"><Input name="state" /></Field>
              <Field label="PIN code"><Input name="postal" inputMode="numeric" /></Field>
            </div>
            <Footer busy={busy} onBack={() => setStep(0)} />
          </form>
        )}
        {step === 2 && (
          <form onSubmit={onFinance} className="mt-2 grid gap-5">
            <h1 className="text-2xl font-semibold">Finance & tax</h1>
            <div className="grid gap-5 sm:grid-cols-2">
              <Field label="Currency">
                <NativeSelect name="currency" defaultValue="INR" options={["INR","USD","AED","GBP","EUR","SGD"].map((c) => ({ value: c, label: c }))} />
              </Field>
              <Field label="Financial year starts in">
                <NativeSelect name="fy" defaultValue="4" options={MONTHS.map((m, i) => ({ value: String(i + 1), label: m }))} />
              </Field>
            </div>
            <div className="flex items-center justify-between rounded-lg border bg-card px-4 py-3.5">
              <div>
                <p className="text-sm font-medium">GST registered</p>
                <p className="text-xs text-muted-foreground">Enables GSTIN on quotations and invoices.</p>
              </div>
              <Switch checked={gst} onCheckedChange={setGst} aria-label="GST registered" />
            </div>
            {gst && <Field label="GSTIN"><Input name="gstin" maxLength={15} className="uppercase" placeholder="27ABCDE1234F1Z5" /></Field>}
            <Footer busy={busy} onBack={() => setStep(1)} />
          </form>
        )}
        {step === 3 && (
          <div className="mt-2 grid gap-5">
            <h1 className="text-2xl font-semibold">Invite your team</h1>
            <p className="-mt-3 text-sm text-muted-foreground">
              Teammates join by signing up with the invited email. Invitation emails are not sent automatically yet — share the sign-up link with them.
            </p>
            <InviteRow onAdd={(i) => setInvites((p) => (p.some((x) => x.email === i.email) ? p : [...p, i]))} />
            {invites.length > 0 && (
              <ul className="divide-y rounded-lg border bg-card">
                {invites.map((i) => (
                  <li key={i.email} className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm">
                    <span className="min-w-0 truncate">{i.email}</span>
                    <span className="flex shrink-0 items-center gap-3 text-muted-foreground">
                      {ROLES.find((r) => r.value === i.role)?.label}
                      <button type="button" aria-label={`Remove ${i.email}`} onClick={() => setInvites((p) => p.filter((x) => x.email !== i.email))}><X className="size-4" /></button>
                    </span>
                  </li>
                ))}
              </ul>
            )}
            <div className="flex justify-between pt-2">
              <Button variant="ghost" type="button" onClick={() => setStep(2)}>Back</Button>
              <Button disabled={busy} onClick={onTeam}>{invites.length ? "Save & continue" : "Skip for now"}</Button>
            </div>
          </div>
        )}
        {step === 4 && (
          <div className="mt-2 grid gap-5">
            <h1 className="text-2xl font-semibold">Choose your starting modules</h1>
            <div className="grid gap-2.5 sm:grid-cols-2">
              {MODULES.map((m) => {
                const on = modules.includes(m.id);
                return (
                  <button key={m.id} type="button" onClick={() => setModules((p) => (on ? p.filter((x) => x !== m.id) : [...p, m.id]))}
                    className={cn("flex items-center justify-between rounded-lg border bg-card px-4 py-3.5 text-left text-sm transition-colors", on ? "border-primary ring-1 ring-primary" : "hover:bg-muted/50")}>
                    {m.label}
                    <span className={cn("flex size-5 items-center justify-center rounded-full border", on && "border-primary bg-primary text-primary-foreground")}>{on && <Check className="size-3" />}</span>
                  </button>
                );
              })}
            </div>
            <div className="flex justify-between pt-2">
              <Button variant="ghost" type="button" onClick={() => setStep(3)}>Back</Button>
              <Button disabled={busy} onClick={onModules}>Enter workspace</Button>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

function textOrNull(fd: FormData, k: string): string | null {
  return fdText(fd, k) || null;
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return <div className="grid gap-1.5"><Label>{label}</Label>{children}</div>;
}

function Footer({ busy, onBack }: { busy: boolean; onBack?: () => void }) {
  return (
    <div className="flex justify-between pt-2">
      {onBack ? <Button variant="ghost" type="button" onClick={onBack}>Back</Button> : <span />}
      <Button type="submit" disabled={busy}>{busy ? "Saving…" : "Continue"}</Button>
    </div>
  );
}

function InviteRow({ onAdd }: { onAdd: (i: { email: string; role: OrgRole }) => void }) {
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<OrgRole>("event_manager");
  return (
    <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_200px_auto]">
      <Input type="email" placeholder="colleague@company.com" value={email} onChange={(e) => setEmail(e.target.value)} aria-label="Email" />
      <NativeSelect value={role} onChange={(e) => { const r = ROLES.find((x) => x.value === e.target.value); if (r) setRole(r.value); }} options={ROLES.filter((r) => r.value !== "owner")} aria-label="Role" />
      <Button type="button" variant="outline" onClick={() => { if (/^\S+@\S+\.\S+$/.test(email)) { onAdd({ email: email.trim().toLowerCase(), role }); setEmail(""); } else toast.error("Enter a valid email"); }}>Add</Button>
    </div>
  );
}
