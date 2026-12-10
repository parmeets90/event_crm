import { createContext, useContext, useState, type ReactNode } from "react";
import { useNavigate } from "@tanstack/react-router";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { LeadForm } from "./forms/LeadForm";
import { ClientForm } from "./forms/ClientForm";
import { EventForm } from "./forms/EventForm";
import { TaskForm } from "./forms/TaskForm";

export type QuickKind = "lead" | "client" | "event" | "task";
const Ctx = createContext<(k: QuickKind) => void>(() => undefined);
export const useQuickCreate = () => useContext(Ctx);

const META: Record<QuickKind, [string, string]> = {
  lead: ["New lead", "Capture an enquiry and start tracking it through the pipeline."],
  client: ["New client", "Add a client profile to your CRM."],
  event: ["New event", "Create an event or project."],
  task: ["New task", "Assign work to your team."],
};

export function QuickCreateProvider({ children }: { children: ReactNode }) {
  const [kind, setKind] = useState<QuickKind | null>(null);
  const navigate = useNavigate();
  const close = () => setKind(null);
  return (
    <Ctx.Provider value={setKind}>
      {children}
      <Sheet open={kind !== null} onOpenChange={(o) => !o && close()}>
        <SheetContent className="w-full overflow-y-auto sm:max-w-xl">
          {kind && (
            <>
              <SheetHeader className="px-6 pt-6">
                <SheetTitle className="font-display text-lg">{META[kind][0]}</SheetTitle>
                <SheetDescription>{META[kind][1]}</SheetDescription>
              </SheetHeader>
              <div className="px-6 pb-8">
                {kind === "lead" && <LeadForm onDone={(id) => { close(); void navigate({ to: "/app/leads/$leadId", params: { leadId: id } }); }} />}
                {kind === "client" && <ClientForm onDone={(id) => { close(); void navigate({ to: "/app/clients/$clientId", params: { clientId: id } }); }} />}
                {kind === "event" && <EventForm onDone={(id) => { close(); void navigate({ to: "/app/events/$eventId", params: { eventId: id } }); }} />}
                {kind === "task" && <TaskForm onDone={close} />}
              </div>
            </>
          )}
        </SheetContent>
      </Sheet>
    </Ctx.Provider>
  );
}
