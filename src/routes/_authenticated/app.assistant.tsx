import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { z } from "zod";
import { Sparkles } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Card, PageHeader } from "@/components/app/ui";
import { useOrg } from "@/lib/org";
import { askAssistant } from "@/lib/assistant.functions";
import { trimHistory, type ChatMessage } from "@/lib/assistant";

export const Route = createFileRoute("/_authenticated/app/assistant")({
  validateSearch: z.object({ event: z.string().optional() }),
  head: () => ({ meta: [
    { title: "AI Assistant · EventFlow" },
    { name: "description", content: "Ask questions about your events, tasks and leads, and draft messages and checklists." },
  ] }),
  component: AssistantPage,
});

const SUGGESTIONS = [
  "What needs my attention this week?",
  "Summarise the focus event and what's still open.",
  "Draft a WhatsApp reminder to the client about the next payment.",
];

function AssistantPage() {
  const { orgId } = useOrg();
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState("");
  const ask = useServerFn(askAssistant);
  const events = useQuery({
    queryKey: ["events", orgId, "assistant-picker"],
    queryFn: async () => {
      const r = await supabase.from("events").select("id, name, start_date").eq("organization_id", orgId).order("start_date", { ascending: false }).limit(100);
      if (r.error) throw r.error; return r.data ?? [];
    },
  });
  const m = useMutation({
    mutationFn: (history: ChatMessage[]) => ask({ data: { orgId, eventId: search.event, messages: trimHistory(history) } }),
    onSuccess: (r) => { if (r.text) setMessages((prev) => [...prev, { role: "assistant", content: r.text }]); },
  });

  function send(text: string) {
    const q = text.trim();
    if (!q || m.isPending) return;
    const next: ChatMessage[] = [...messages, { role: "user", content: q.slice(0, 4000) }];
    setMessages(next); setDraft(""); m.mutate(next);
  }
  const failure = m.data?.error ?? (m.isError ? "The assistant couldn't answer just now. Please try again." : null);

  return (
    <div className="space-y-6">
      <PageHeader title="AI Assistant" subtitle="Answers from your workspace records. It drafts — it never sends messages or changes data." />
      <Card>
        <div className="grid gap-2 sm:max-w-sm">
          <Label htmlFor="focus-event">Focus event (optional)</Label>
          <select id="focus-event" className="h-9 rounded-md border bg-background px-2 text-sm" value={search.event ?? ""}
            onChange={(e) => { void navigate({ to: ".", search: e.target.value ? { event: e.target.value } : {} }); }}>
            <option value="">Whole workspace</option>
            {(events.data ?? []).map((ev) => <option key={ev.id} value={ev.id}>{ev.name} · {ev.start_date}</option>)}
          </select>
        </div>
      </Card>
      <Card>
        <div className="space-y-4" aria-live="polite">
          {messages.length === 0 && (
            <div className="space-y-3">
              <p className="flex items-center gap-2 text-sm text-muted-foreground"><Sparkles className="h-4 w-4 shrink-0" />Try one of these:</p>
              <div className="flex flex-wrap gap-2">
                {SUGGESTIONS.map((s) => <Button key={s} variant="outline" size="sm" onClick={() => send(s)}>{s}</Button>)}
              </div>
            </div>
          )}
          {messages.map((msg, i) => (
            <div key={i} className={msg.role === "user" ? "ml-auto max-w-[85%] rounded-lg bg-primary px-3 py-2 text-sm text-primary-foreground" : "max-w-[85%] whitespace-pre-wrap rounded-lg border bg-muted/40 px-3 py-2 text-sm"}>
              <span className="sr-only">{msg.role === "user" ? "You: " : "Assistant: "}</span>{msg.content}
            </div>
          ))}
          {m.isPending && <p className="text-sm text-muted-foreground">Thinking…</p>}
          {failure && <p role="alert" className="text-sm text-destructive">{failure}</p>}
        </div>
        <form className="mt-4 grid gap-2" onSubmit={(e) => { e.preventDefault(); send(draft); }}>
          <Label htmlFor="assistant-q" className="sr-only">Your question</Label>
          <Textarea id="assistant-q" rows={3} maxLength={4000} placeholder="Ask about your events, tasks or leads…" value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(draft); } }} />
          <div className="flex justify-between gap-2">
            <Button type="button" variant="ghost" size="sm" disabled={messages.length === 0 || m.isPending} onClick={() => { setMessages([]); m.reset(); }}>New chat</Button>
            <Button type="submit" disabled={!draft.trim() || m.isPending}>Ask</Button>
          </div>
        </form>
      </Card>
      <p className="text-xs text-muted-foreground">Chats aren't saved. Check important figures against the records before acting on them.</p>
    </div>
  );
}
