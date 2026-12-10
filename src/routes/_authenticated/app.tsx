import { createFileRoute, Navigate, Outlet } from "@tanstack/react-router";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import { Skeleton } from "@/components/ui/skeleton";
import { AppSidebar } from "@/components/app/AppSidebar";
import { Topbar } from "@/components/app/Topbar";
import { QuickCreateProvider } from "@/components/app/quick-create";
import { ErrorNote } from "@/components/app/ui";
import { OrgProvider, useMembershipsQuery } from "@/lib/org";

export const Route = createFileRoute("/_authenticated/app")({
  component: AppLayout,
});

function AppLayout() {
  const q = useMembershipsQuery();
  if (q.isPending) {
    return (
      <div className="flex min-h-screen">
        <div className="hidden w-64 bg-sidebar md:block" />
        <div className="flex-1 space-y-4 p-8"><Skeleton className="h-8 w-64" /><Skeleton className="h-32 w-full" /><Skeleton className="h-64 w-full" /></div>
      </div>
    );
  }
  if (q.isError) return <div className="p-8"><ErrorNote error={q.error} /></div>;
  if (q.data.memberships.length === 0) return <Navigate to="/onboarding" replace />;
  return (
    <OrgProvider userId={q.data.userId} email={q.data.email} memberships={q.data.memberships}>
      <QuickCreateProvider>
        <SidebarProvider>
          <AppSidebar />
          <SidebarInset className="min-w-0">
            <Topbar />
            <main className="mx-auto w-full max-w-[1400px] min-w-0 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
              <Outlet />
            </main>
          </SidebarInset>
        </SidebarProvider>
      </QuickCreateProvider>
    </OrgProvider>
  );
}
