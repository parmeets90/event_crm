import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";
import { Skeleton } from "@/components/ui/skeleton";
import { Card, Pill } from "@/components/app/ui";
import { formatDate, formatMoney } from "@/lib/format";
import { portalBalance } from "@/lib/portal";

const num = z.coerce.number();
const s = z.string().nullable().optional();
const Portal = z.object({
  kind: z.enum(["client", "vendor"]),
  business: z.object({ name: z.string(), email: s, phone: s, city: s }).nullable(),
  event: z.object({ name: z.string(), start_date: s, end_date: s, venue: s, location: s, status: z.string() }),
  functions: z.array(z.object({ name: z.string(), date: s, start_time: s, end_time: s, venue: s })),
  client: s,
  quotations: z.array(z.object({ number: num, version: num, title: s, status: z.string(), issue_date: s, total: num })).optional(),
  invoices: z.array(z.object({ number: num, title: z.string().nullable(), issue_date: z.string().nullable(), due_date: z.string().nullable(), total: num, paid: num })).optional(),
  milestones: z.array(z.object({ title: z.string(), due_date: s, amount: num })).optional(),
  payments: z.array(z.object({ date: s, amount: num, method: s })).optional(),
  booking: z.object({ vendor: z.string(), service: z.string(), start_date: s, end_date: s, amount: num, status: z.string() }).nullable().optional(),
});

export const Route = createFileRoute("/portal/$token")({
  head: () => ({ meta: [{ title: "Event portal" }, { name: "description", content: "Read-only event details shared with you." }, { name: "robots", content: "noindex, nofollow" }, { property: "og:title", content: "Event portal" }, { property: "og:description", content: "Read-only event details shared with you." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: PortalPage,
});

const range = (a?: string | null, b?: string | null) => (a ? `${formatDate(a)}${b && b !== a ? ` – ${formatDate(b)}` : ""}` : "Dates to be confirmed");
const time = (t?: string | null) => (t ? t.slice(0, 5) : "");

function PortalPage() {
  const { token } = Route.useParams();
  const q = useQuery({
    queryKey: ["portal", token],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("get_portal", { _token: token });
      if (error) throw error;
      return data ? Portal.parse(data) : null;
    },
    retry: false,
  });
  if (q.isPending) return <main className="mx-auto max-w-3xl p-6"><Skeleton className="h-64" /></main>;
  if (q.isError || !q.data) return <main className="mx-auto grid min-h-dvh max-w-md place-content-center p-6 text-center"><h1 className="text-xl font-semibold">This link isn't available</h1><p className="mt-2 text-sm text-muted-foreground">It may have expired or been turned off. Ask the event team for a new link.</p></main>;
  const p = q.data;
  const bal = portalBalance(p.invoices ?? [], p.payments ?? []);
  return <main className="mx-auto grid max-w-3xl gap-4 p-4 sm:p-8">
    <header>
      <p className="text-xs uppercase tracking-wide text-muted-foreground">{p.business?.name}{p.kind === "vendor" ? " · Vendor brief" : p.client ? ` · For ${p.client}` : ""}</p>
      <h1 className="mt-1 text-2xl font-semibold">{p.event.name}</h1>
      <p className="text-sm text-muted-foreground">{range(p.event.start_date, p.event.end_date)}{p.event.venue ? ` · ${p.event.venue}` : ""}{p.event.location ? `, ${p.event.location}` : ""}</p>
    </header>
    {p.booking && <Card title="Your booking"><dl className="grid gap-2 text-sm sm:grid-cols-2"><div><dt className="text-muted-foreground">Service</dt><dd className="font-medium">{p.booking.service}</dd></div><div><dt className="text-muted-foreground">Status</dt><dd><Pill className="capitalize">{p.booking.status}</Pill></dd></div><div><dt className="text-muted-foreground">Dates</dt><dd>{range(p.booking.start_date, p.booking.end_date)}</dd></div><div><dt className="text-muted-foreground">Agreed amount</dt><dd className="font-medium">{formatMoney(p.booking.amount)}</dd></div></dl></Card>}
    <Card title="Schedule">{p.functions.length === 0 ? <p className="text-sm text-muted-foreground">The schedule hasn't been shared yet.</p> : <ul className="divide-y text-sm">{p.functions.map((f, i) => <li key={i} className="grid grid-cols-[minmax(0,1fr)_auto] gap-3 py-2"><div className="min-w-0"><p className="font-medium">{f.name}</p>{f.venue && <p className="text-xs text-muted-foreground">{f.venue}</p>}</div><p className="text-right text-muted-foreground">{f.date ? formatDate(f.date) : "TBC"}{f.start_time ? ` · ${time(f.start_time)}${f.end_time ? `–${time(f.end_time)}` : ""}` : ""}</p></li>)}</ul>}</Card>
    {p.kind === "client" && <>
      <div className="grid gap-3 sm:grid-cols-3">{[["Invoiced", bal.billed], ["Received", bal.received], ["Outstanding", bal.outstanding]].map(([l, v]) => <div key={String(l)} className="rounded-lg border p-4"><p className="text-xs text-muted-foreground">{l}</p><p className="text-lg font-semibold">{formatMoney(Number(v))}</p></div>)}</div>
      {(p.quotations ?? []).length > 0 && <Card title="Quotations"><ul className="divide-y text-sm">{(p.quotations ?? []).map((x) => <li key={`${x.number}-${x.version}`} className="flex justify-between gap-3 py-2"><span>Q-{x.number} v{x.version} {x.title ? `· ${x.title}` : ""} <Pill className="ml-1 capitalize" tone={x.status === "accepted" ? "success" : "neutral"}>{x.status}</Pill></span><span className="font-medium">{formatMoney(x.total)}</span></li>)}</ul></Card>}
      <Card title="Invoices">{(p.invoices ?? []).length === 0 ? <p className="text-sm text-muted-foreground">No invoices issued yet.</p> : <ul className="divide-y text-sm">{(p.invoices ?? []).map((x) => <li key={x.number} className="flex justify-between gap-3 py-2"><span>INV-{x.number}{x.title ? ` · ${x.title}` : ""}<span className="block text-xs text-muted-foreground">{x.due_date ? `Due ${formatDate(x.due_date)}` : x.issue_date ? `Issued ${formatDate(x.issue_date)}` : ""}</span></span><span className="text-right font-medium">{formatMoney(x.total)}<span className="block text-xs font-normal text-muted-foreground">{formatMoney(x.paid)} received</span></span></li>)}</ul>}</Card>
      {(p.milestones ?? []).length > 0 && <Card title="Payment schedule"><ul className="divide-y text-sm">{(p.milestones ?? []).map((m, i) => <li key={i} className="flex justify-between gap-3 py-2"><span>{m.title}<span className="block text-xs text-muted-foreground">{m.due_date ? `Due ${formatDate(m.due_date)}` : ""}</span></span><span className="font-medium">{formatMoney(m.amount)}</span></li>)}</ul></Card>}
      {(p.payments ?? []).length > 0 && <Card title="Payments received"><ul className="divide-y text-sm">{(p.payments ?? []).map((m, i) => <li key={i} className="flex justify-between gap-3 py-2"><span>{m.date ? formatDate(m.date) : ""}<span className="ml-2 capitalize text-muted-foreground">{m.method?.replace(/_/g, " ")}</span></span><span className="font-medium">{formatMoney(m.amount)}</span></li>)}</ul></Card>}
      <p className="text-xs text-muted-foreground">Payments are recorded by the event team; this page does not take payments.</p>
    </>}
    {(p.business?.email || p.business?.phone) && <p className="text-sm text-muted-foreground">Questions? Contact {p.business.name}{p.business.phone ? ` · ${p.business.phone}` : ""}{p.business.email ? ` · ${p.business.email}` : ""}</p>}
  </main>;
}
