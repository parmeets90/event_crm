import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/app/ui";
import { Reservations } from "@/components/app/inventory/Reservations";

export const Route = createFileRoute("/_authenticated/app/reservations")({
  head: () => ({ meta: [
    { title: "Reservations · EventFlow" },
    { name: "description", content: "Inventory reserved for events, by date." },
    { property: "og:title", content: "Reservations · EventFlow" },
    { property: "og:description", content: "Date-based inventory reservations across events." },
  ] }),
  component: () => <><PageHeader title="Reservations" subtitle="Stock held for events. Overbooking is refused." /><Reservations /></>,
});
