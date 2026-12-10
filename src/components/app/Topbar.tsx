import { useEffect, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Bell, CircleHelp, LogOut, Plus, Search, User } from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { supabase } from "@/integrations/supabase/client";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useOrg } from "@/lib/org";
import { initials } from "@/lib/format";
import { useQuickCreate } from "./quick-create";
import { GlobalSearch } from "./GlobalSearch";

export function Topbar() {
  const { orgId, userId, email, can } = useOrg();
  const quick = useQuickCreate();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [searchOpen, setSearchOpen] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") { e.preventDefault(); setSearchOpen((o) => !o); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const profile = useQuery({
    queryKey: ["profile", userId],
    queryFn: async () => (await supabase.from("profiles").select("full_name").eq("id", userId).maybeSingle()).data,
  });
  const activity = useQuery({
    queryKey: ["activity", orgId, "bell"],
    queryFn: async () => (await supabase.from("activity_logs").select("id, summary, created_at").eq("organization_id", orgId).order("created_at", { ascending: false }).limit(8)).data ?? [],
  });

  async function signOut() {
    await qc.cancelQueries();
    qc.clear();
    await supabase.auth.signOut();
    void navigate({ to: "/auth", replace: true });
  }

  const name = profile.data?.full_name ?? email;
  return (
    <header className="sticky top-0 z-20 flex h-14 items-center gap-2 border-b bg-background/85 px-3 backdrop-blur-md sm:px-5">
      <SidebarTrigger className="-ml-1" />
      <button type="button" onClick={() => setSearchOpen(true)}
        className="ml-1 flex h-9 min-w-0 flex-1 items-center gap-2 rounded-md border bg-card px-3 text-sm text-muted-foreground transition-colors hover:border-ring/60 sm:max-w-md">
        <Search className="size-4 shrink-0" />
        <span className="truncate">Search leads, clients, events…</span>
        <kbd className="ml-auto hidden rounded border bg-muted px-1.5 text-[10px] font-medium sm:inline">⌘K</kbd>
      </button>
      <div className="ml-auto flex items-center gap-1">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button size="sm" className="gap-1.5"><Plus className="size-4" /><span className="hidden sm:inline">Create</span></Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-48">
            <DropdownMenuLabel className="text-xs text-muted-foreground">Quick create</DropdownMenuLabel>
            {can("leads", "create") && <DropdownMenuItem onClick={() => quick("lead")}>New lead</DropdownMenuItem>}
            {can("clients", "create") && <DropdownMenuItem onClick={() => quick("client")}>New client</DropdownMenuItem>}
            {can("events", "create") && <DropdownMenuItem onClick={() => quick("event")}>New event</DropdownMenuItem>}
            {can("tasks", "create") && <DropdownMenuItem onClick={() => quick("task")}>New task</DropdownMenuItem>}
          </DropdownMenuContent>
        </DropdownMenu>
        <Popover>
          <PopoverTrigger asChild>
            <Button variant="ghost" size="icon" aria-label="Notifications" className="relative">
              <Bell className="size-4" />
              {(activity.data?.length ?? 0) > 0 && <span className="absolute right-2 top-2 size-1.5 rounded-full bg-champagne" />}
            </Button>
          </PopoverTrigger>
          <PopoverContent align="end" className="w-80 p-0">
            <p className="border-b px-4 py-3 text-sm font-semibold">Recent activity</p>
            <ul className="max-h-80 overflow-y-auto">
              {(activity.data ?? []).length === 0 && <li className="px-4 py-6 text-center text-sm text-muted-foreground">Nothing yet.</li>}
              {activity.data?.map((a) => (
                <li key={a.id} className="border-b px-4 py-2.5 last:border-0">
                  <p className="text-sm">{a.summary}</p>
                  <p className="text-xs text-muted-foreground">{formatDistanceToNow(new Date(a.created_at), { addSuffix: true })}</p>
                </li>
              ))}
            </ul>
          </PopoverContent>
        </Popover>
        <Popover>
          <PopoverTrigger asChild>
            <Button variant="ghost" size="icon" aria-label="Help"><CircleHelp className="size-4" /></Button>
          </PopoverTrigger>
          <PopoverContent align="end" className="w-72 text-sm">
            <p className="font-semibold">Shortcuts</p>
            <ul className="mt-2 grid gap-1.5 text-muted-foreground">
              <li className="flex justify-between"><span>Search</span><kbd>⌘ K</kbd></li>
              <li className="flex justify-between"><span>Toggle sidebar</span><kbd>⌘ B</kbd></li>
            </ul>
          </PopoverContent>
        </Popover>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button type="button" aria-label="Account menu" className="ml-1 flex size-8 items-center justify-center rounded-full bg-primary text-xs font-semibold text-primary-foreground">
              {initials(name)}
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56">
            <DropdownMenuLabel>
              <p className="truncate text-sm">{name}</p>
              <p className="truncate text-xs font-normal text-muted-foreground">{email}</p>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={() => void navigate({ to: "/app/profile" })}><User className="size-4" /> Profile</DropdownMenuItem>
            <DropdownMenuItem onClick={() => void signOut()}><LogOut className="size-4" /> Sign out</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
      <GlobalSearch open={searchOpen} onOpenChange={setSearchOpen} />
    </header>
  );
}
