import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/app/ui";
import { DocumentLibrary } from "@/components/app/documents/DocumentLibrary";

export const Route = createFileRoute("/_authenticated/app/documents")({
  head: () => ({ meta: [
    { title: "Document Center · EventFlow" },
    { name: "description", content: "Private files for your events and clients." },
    { property: "og:title", content: "Document Center · EventFlow" },
    { property: "og:description", content: "Keep permits, layouts and signed papers in one place." },
  ] }),
  component: () => <><PageHeader title="Document Center" subtitle="Private files for your events and clients." /><DocumentLibrary /></>,
});
