import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: string; actions?: ReactNode }) {
  return (
    <div className="mb-6 grid gap-4 sm:flex sm:items-end sm:justify-between">
      <div className="min-w-0">
        <h1 className="truncate text-2xl font-semibold tracking-tight">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-muted-foreground">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function EmptyState({ icon: Icon, title, body, action }: { icon: LucideIcon; title: string; body: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed bg-card px-6 py-14 text-center">
      <div className="flex size-11 items-center justify-center rounded-full bg-champagne-soft text-champagne-foreground"><Icon className="size-5" /></div>
      <h3 className="mt-4 text-base font-semibold">{title}</h3>
      <p className="mt-1 max-w-sm text-sm text-muted-foreground">{body}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

const TONES = {
  neutral: "bg-muted text-muted-foreground",
  gold: "bg-champagne-soft text-champagne-foreground",
  success: "bg-success-soft text-success",
  warning: "bg-warning-soft text-warning",
  danger: "bg-destructive-soft text-destructive",
  dark: "bg-primary text-primary-foreground",
} as const;
export type Tone = keyof typeof TONES;

export function Pill({ tone = "neutral", children, className }: { tone?: Tone; children: ReactNode; className?: string }) {
  return <span className={cn("inline-flex items-center whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium", TONES[tone], className)}>{children}</span>;
}

export function stageTone(stage: string): Tone {
  if (stage === "won") return "success";
  if (stage === "lost") return "danger";
  if (stage === "on_hold") return "neutral";
  if (stage === "negotiation" || stage === "proposal_sent") return "gold";
  return "neutral";
}
export function eventTone(s: string): Tone {
  if (s === "completed") return "success";
  if (s === "cancelled") return "danger";
  if (s === "confirmed" || s === "ready") return "gold";
  if (s === "in_progress") return "dark";
  if (s === "on_hold" || s === "awaiting_approval") return "warning";
  return "neutral";
}
export function priorityTone(p: string): Tone {
  return p === "urgent" ? "danger" : p === "high" ? "warning" : "neutral";
}

export function Card({ title, action, children, className }: { title?: string; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={cn("rounded-xl border bg-card", className)}>
      {title && (
        <header className="flex items-center justify-between gap-3 border-b px-5 py-3.5">
          <h2 className="text-sm font-semibold">{title}</h2>
          {action}
        </header>
      )}
      <div className="p-5">{children}</div>
    </section>
  );
}

export function ErrorNote({ error }: { error: unknown }) {
  return (
    <div className="rounded-lg border border-destructive/30 bg-destructive-soft px-4 py-3 text-sm text-destructive">
      {error instanceof Error ? error.message : "Couldn't load this data."}
    </div>
  );
}
export function quoteTone(s: string): Tone {
  return s === "accepted" ? "success" : s === "rejected" ? "danger" : s === "sent" ? "gold" : "neutral";
}
