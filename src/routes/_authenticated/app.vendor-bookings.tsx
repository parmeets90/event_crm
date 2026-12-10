import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/app/ui";
import { VendorBookings } from "@/components/app/vendors/VendorBookings";

export const Route = createFileRoute("/_authenticated/app/vendor-bookings")({
  head: () => ({ meta: [
    { title: "Vendor Bookings · EventFlow" },
    { name: "description", content: "Vendors booked across your events, with dates, amounts and clashes." },
    { property: "og:title", content: "Vendor Bookings · EventFlow" },
    { property: "og:description", content: "Track vendor bookings across events." },
  ] }),
  component: () => <><PageHeader title="Vendor Bookings" subtitle="What each vendor is booked for, and when." /><VendorBookings /></>,
});
