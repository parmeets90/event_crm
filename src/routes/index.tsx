import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, CalendarCheck2, KanbanSquare, Lock, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Logo } from "@/components/app/Logo";
import { BRAND } from "@/lib/brand";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: `${BRAND.name} — The operating system for event businesses` },
      { name: "description", content: BRAND.tagline },
      { property: "og:title", content: `${BRAND.name} — The operating system for event businesses` },
      { property: "og:description", content: BRAND.tagline },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

const FEATURES = [
  { icon: KanbanSquare, title: "Leads to bookings", body: "Capture every enquiry, score it, follow up on time and convert it into a client and event in one click." },
  { icon: CalendarCheck2, title: "Events that run themselves", body: "Multi-day events, tasks, budgets and progress — every project in a single workspace." },
  { icon: Users, title: "Your whole team", body: "Owners, planners, accountants and crew each see exactly what their role allows." },
  { icon: Lock, title: "Private by design", body: "Every company's data is isolated at the database level. Nobody else can see your clients." },
];

function Index() {
  return (
    <div className="min-h-screen">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-6 py-5">
        <Logo />
        <div className="flex items-center gap-2">
          <Button asChild variant="ghost" size="sm"><Link to="/auth">Sign in</Link></Button>
          <Button asChild size="sm"><Link to="/auth" search={{ mode: "signup" }}>Get started</Link></Button>
        </div>
      </header>
      <main>
        <section className="mx-auto max-w-6xl px-6 pb-20 pt-16 sm:pt-24">
          <p className="text-xs font-medium uppercase tracking-[0.2em] text-champagne-foreground">Event Business Operating System</p>
          <h1 className="mt-5 max-w-3xl text-4xl font-semibold leading-[1.08] tracking-tight sm:text-6xl">
            Run your entire event business from one calm, connected place.
          </h1>
          <p className="mt-6 max-w-xl text-lg text-muted-foreground">
            {BRAND.name} replaces registers, spreadsheets and scattered WhatsApp threads for wedding planners, agencies and production companies across India.
          </p>
          <div className="mt-9 flex flex-wrap gap-3">
            <Button asChild size="lg"><Link to="/auth" search={{ mode: "signup" }}>Create your workspace <ArrowRight className="size-4" /></Link></Button>
            <Button asChild size="lg" variant="outline"><Link to="/auth">Sign in</Link></Button>
          </div>
        </section>
        <section className="border-t bg-card">
          <div className="mx-auto grid max-w-6xl gap-px bg-border sm:grid-cols-2 lg:grid-cols-4">
            {FEATURES.map((f) => (
              <div key={f.title} className="bg-card p-8">
                <f.icon className="size-5 text-champagne" />
                <h2 className="mt-5 text-base font-semibold">{f.title}</h2>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{f.body}</p>
              </div>
            ))}
          </div>
        </section>
      </main>
      <footer className="mx-auto max-w-6xl px-6 py-8 text-xs text-muted-foreground">© {BRAND.name}</footer>
    </div>
  );
}
