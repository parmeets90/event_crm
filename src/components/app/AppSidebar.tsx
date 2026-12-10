import { Link, useRouterState } from "@tanstack/react-router";
import { Check, ChevronsUpDown, Plus } from "lucide-react";
import {
  Sidebar, SidebarContent, SidebarGroup, SidebarGroupContent, SidebarGroupLabel, SidebarHeader,
  SidebarMenu, SidebarMenuButton, SidebarMenuItem, SidebarFooter, SidebarRail, useSidebar,
} from "@/components/ui/sidebar";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { ChevronRight } from "lucide-react";
import { useOrg } from "@/lib/org";
import { LogoMark } from "./Logo";
import { NAV } from "./nav";
import { initials } from "@/lib/format";
import { labelOf, ROLES } from "@/lib/constants";

export function AppSidebar() {
  const { memberships, orgId, orgName, role, switchOrg } = useOrg();
  const { isMobile, setOpenMobile } = useSidebar();
  const loc = useRouterState({ select: (s) => ({ path: s.location.pathname, view: (s.location.search as Record<string, unknown>)["view"] }) });

  const isActive = (to: string, search?: Record<string, string>) => {
    if (to === "/app") return loc.path === "/app" || loc.path === "/app/";
    if (search?.["view"]) return loc.path === to && (loc.view ?? "list") === search["view"];
    return loc.path.startsWith(to);
  };

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader className="pt-3">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <SidebarMenuButton size="lg" className="data-[state=open]:bg-sidebar-accent">
              <LogoMark className="[&>rect]:fill-sidebar-accent" />
              <span className="grid min-w-0 flex-1 text-left leading-tight">
                <span className="truncate text-sm font-semibold text-sidebar-accent-foreground">{orgName}</span>
                <span className="truncate text-xs text-sidebar-foreground/70">{labelOf(ROLES, role)}</span>
              </span>
              <ChevronsUpDown className="ml-auto size-4 opacity-60" />
            </SidebarMenuButton>
          </DropdownMenuTrigger>
          <DropdownMenuContent className="w-64" align="start">
            <DropdownMenuLabel className="text-xs text-muted-foreground">Workspaces</DropdownMenuLabel>
            {memberships.map((m) => (
              <DropdownMenuItem key={m.organization_id} onClick={() => switchOrg(m.organization_id)}>
                <span className="flex size-6 items-center justify-center rounded-md bg-muted text-[10px] font-semibold">{initials(m.org_name)}</span>
                <span className="truncate">{m.org_name}</span>
                {m.organization_id === orgId && <Check className="ml-auto size-4" />}
              </DropdownMenuItem>
            ))}
            <DropdownMenuSeparator />
            <DropdownMenuItem asChild>
              <Link to="/onboarding"><Plus className="size-4" /> Create workspace</Link>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </SidebarHeader>
      <SidebarContent className="pb-4">
        {NAV.map((group, gi) => (
          <Collapsible key={group.label} defaultOpen={gi < 3 || group.items.some((i) => i.to && isActive(i.to, i.search))} className="group/collapsible">
            <SidebarGroup className="py-1">
              <SidebarGroupLabel asChild className="text-[11px] uppercase tracking-[0.12em] text-sidebar-foreground/50">
                <CollapsibleTrigger>
                  {group.label}
                  <ChevronRight className="ml-auto size-3.5 transition-transform group-data-[state=open]/collapsible:rotate-90" />
                </CollapsibleTrigger>
              </SidebarGroupLabel>
              <CollapsibleContent>
                <SidebarGroupContent>
                  <SidebarMenu>
                    {group.items.map((item) => (
                      <SidebarMenuItem key={item.label}>
                        {item.to ? (
                          <SidebarMenuButton asChild tooltip={item.label} isActive={isActive(item.to, item.search)}
                            className="data-[active=true]:bg-sidebar-accent data-[active=true]:text-sidebar-accent-foreground data-[active=true]:[&>svg]:text-champagne">
                            <Link to={item.to} {...(item.search ? { search: item.search } : {})} onClick={() => { if (isMobile) setOpenMobile(false); }}>
                              <item.icon />
                              <span>{item.label}</span>
                            </Link>
                          </SidebarMenuButton>
                        ) : (
                          <SidebarMenuButton aria-disabled="true" tooltip={`${item.label} — coming soon`} className="cursor-default opacity-45 hover:bg-transparent hover:text-sidebar-foreground">
                            <item.icon />
                            <span>{item.label}</span>
                            <span className="ml-auto rounded-sm border border-sidebar-border px-1.5 text-[10px] uppercase tracking-wide">Soon</span>
                          </SidebarMenuButton>
                        )}
                      </SidebarMenuItem>
                    ))}
                  </SidebarMenu>
                </SidebarGroupContent>
              </CollapsibleContent>
            </SidebarGroup>
          </Collapsible>
        ))}
      </SidebarContent>
      <SidebarFooter />
      <SidebarRail />
    </Sidebar>
  );
}
