import { code, formatDate, formatMoney } from "@/lib/format";
import type { Contract } from "@/lib/contracts";

export function ContractDocument({ contract, currency }: { contract: Contract; currency: string }) {
  return <article className="mx-auto max-w-3xl break-words bg-card p-5 text-card-foreground sm:p-10 print:p-0">
    <header className="flex flex-wrap justify-between gap-4 border-b pb-6">
      <div><p className="font-display text-xl font-semibold">{contract.provider_name}</p><p className="mt-1 text-sm text-muted-foreground">Event services agreement</p></div>
      <div><p className="font-medium">{code("C", contract.contract_number)} · {contract.status.toUpperCase()}</p><p className="text-xs text-muted-foreground">Issued {formatDate(contract.issue_date)}</p></div>
    </header>
    <h1 className="mt-6 text-2xl font-semibold">{contract.title}</h1>
    <dl className="my-6 grid gap-4 sm:grid-cols-2">
      <DocumentItem label="Service provider" value={contract.provider_name} />
      <DocumentItem label="Client / contracting party" value={contract.client_name || "—"} />
      <DocumentItem label="Event" value={contract.event_name} />
      <DocumentItem label="Event date" value={formatDate(contract.event_date)} />
      <DocumentItem label="Venue" value={contract.venue || "—"} />
      <DocumentItem label="Agreement value" value={formatMoney(contract.agreement_amount, currency)} />
    </dl>
    <section className="border-t pt-6"><h2 className="text-sm font-semibold">Scope of services</h2><p className="mt-2 whitespace-pre-wrap text-sm leading-6">{contract.scope || "—"}</p></section>
    <section className="mt-6"><h2 className="text-sm font-semibold">Terms & conditions</h2><p className="mt-2 whitespace-pre-wrap text-sm leading-6">{contract.terms || "—"}</p></section>
    {contract.status === "signed" ? <section className="mt-8 border-t pt-4"><h2 className="text-sm font-semibold">Offline signing record</h2><p className="mt-2 text-sm">Signed by {contract.signed_by} on {formatDate(contract.signed_on)}</p><p className="mt-1 text-sm">Reference: {contract.signature_reference}</p><p className="mt-2 text-xs text-muted-foreground">Recorded manually; this is not an electronic signature or verification of signing.</p></section> : <div className="mt-12 grid gap-10 sm:grid-cols-2"><p className="border-t pt-2 text-xs text-muted-foreground">For {contract.provider_name} · Signature / date</p><p className="border-t pt-2 text-xs text-muted-foreground">For {contract.client_name || "Client"} · Signature / date</p></div>}
  </article>;
}

function DocumentItem({ label, value }: { label: string; value: string }) {
  return <div><dt className="text-xs text-muted-foreground">{label}</dt><dd className="mt-1 text-sm font-medium">{value}</dd></div>;
}