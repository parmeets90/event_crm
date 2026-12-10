import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/app/ui";
import { ExpenseLedger } from "@/components/app/finance/ExpenseLedger";

export const Route = createFileRoute("/_authenticated/app/expenses")({
  head: () => ({ meta: [
    { title: "Expenses · EventFlow" },
    { name: "description", content: "Record event costs, suppliers and paid or unpaid expenses across your workspace." },
    { property: "og:title", content: "Expenses · EventFlow" },
    { property: "og:description", content: "Track event costs and outstanding supplier expenses." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: ExpensesPage,
});

function ExpensesPage() {
  return <><PageHeader title="Expenses" subtitle="Event costs and supplier payment records." /><ExpenseLedger /></>;
}