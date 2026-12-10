import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/app/ui";
import { ShiftTable } from "@/components/app/staff/ShiftTable";

export const Route = createFileRoute("/_authenticated/app/attendance")({
  head: () => ({ meta: [
    { title: "Attendance · EventFlow" },
    { name: "description", content: "Mark who turned up, and when they checked in and out." },
    { property: "og:title", content: "Attendance · EventFlow" },
    { property: "og:description", content: "Mark who turned up, and when they checked in and out." },
  ] }),
  component: () => <><PageHeader title="Attendance" subtitle="Mark who turned up, and when they checked in and out." /><ShiftTable mode="attendance" /></>,
});
