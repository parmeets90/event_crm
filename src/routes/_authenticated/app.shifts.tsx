import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/app/ui";
import { ShiftTable } from "@/components/app/staff/ShiftTable";

export const Route = createFileRoute("/_authenticated/app/shifts")({
  head: () => ({ meta: [
    { title: "Shifts · EventFlow" },
    { name: "description", content: "Plan who works when, week by week." },
    { property: "og:title", content: "Shifts · EventFlow" },
    { property: "og:description", content: "Plan who works when, week by week." },
  ] }),
  component: () => <><PageHeader title="Shifts" subtitle="Plan who works when, week by week." /><ShiftTable mode="shifts" /></>,
});
