import {
  LayoutDashboard, CalendarDays, Bell, Target, KanbanSquare, Users, FileText, PhoneCall,
  PartyPopper, ListChecks, Radio, UserRound, MapPin, Package, Warehouse, ArrowLeftRight, CalendarClock,
  Wrench, Store, Handshake, IdCard, Clock, CalendarRange, Wallet, Receipt, CreditCard, FileSignature,
  FolderOpen, BarChart3, LineChart, Sparkles, Workflow, Building2, GitBranch, UserCog, Shield, Tags, Percent, Gem, type LucideIcon,
} from "lucide-react";

export interface NavItem {
  label: string;
  icon: LucideIcon;
  /** Present only for modules that are built; others render as "Soon". */
  to?: string;
  search?: Record<string, string>;
}
export interface NavGroup { label: string; items: NavItem[] }

export const NAV: NavGroup[] = [
  { label: "Overview", items: [
    { label: "Dashboard", icon: LayoutDashboard, to: "/app" },
    { label: "Calendar", icon: CalendarDays, to: "/app/calendar" },
    { label: "Notifications", icon: Bell, to: "/app/notifications" },
  ] },
  { label: "CRM & Sales", items: [
    { label: "Leads", icon: Target, to: "/app/leads", search: { view: "list" } },
    { label: "Lead Pipeline", icon: KanbanSquare, to: "/app/leads", search: { view: "board" } },
    { label: "Clients", icon: Users, to: "/app/clients" },
    { label: "Quotations", icon: FileText, to: "/app/quotations" },
    { label: "Follow-ups", icon: PhoneCall, to: "/app/follow-ups" },
  ] },
  { label: "Event Operations", items: [
    { label: "Events & Projects", icon: PartyPopper, to: "/app/events" },
    { label: "Tasks & Workflows", icon: ListChecks, to: "/app/tasks" },
    { label: "Control Room", icon: Radio, to: "/app/control-room" },
    { label: "Guests", icon: UserRound, to: "/app/guests" },
    { label: "Venues", icon: MapPin, to: "/app/venues" },
  ] },
  { label: "Resources", items: [
    { label: "Inventory", icon: Package, to: "/app/inventory" },
    { label: "Warehouses", icon: Warehouse, to: "/app/warehouses" },
    { label: "Stock Movements", icon: ArrowLeftRight, to: "/app/stock-movements" },
    { label: "Reservations", icon: CalendarClock, to: "/app/reservations" },
    { label: "Maintenance", icon: Wrench, to: "/app/maintenance" },
    { label: "Vendors", icon: Store, to: "/app/vendors" },
    { label: "Vendor Bookings", icon: Handshake, to: "/app/vendor-bookings" },
    { label: "Staff & Teams", icon: IdCard, to: "/app/staff" },
    { label: "Attendance", icon: Clock, to: "/app/attendance" },
    { label: "Shifts", icon: CalendarRange, to: "/app/shifts" },
  ] },
  { label: "Finance", items: [
    { label: "Invoices", icon: Receipt, to: "/app/invoices" },
    { label: "Payments", icon: CreditCard, to: "/app/payments" },
    { label: "Expenses", icon: Wallet, to: "/app/expenses" },
  ] },
  { label: "Documents", items: [
    { label: "Document Center", icon: FolderOpen, to: "/app/documents" },
    { label: "Contracts", icon: FileSignature, to: "/app/contracts" },
  ] },
  { label: "Intelligence", items: [
    { label: "Reports", icon: BarChart3, to: "/app/reports" },
    { label: "Analytics", icon: LineChart, to: "/app/analytics" },
    { label: "AI Assistant", icon: Sparkles, to: "/app/assistant" },
    { label: "Automation Center", icon: Workflow, to: "/app/automation" },
  ] },
  { label: "Settings", items: [
    { label: "Business Profile", icon: Building2, to: "/app/settings/business" },
    { label: "Branches", icon: GitBranch, to: "/app/settings/branches" },
    { label: "Team Members", icon: UserCog, to: "/app/settings/team" },
    { label: "Roles & Permissions", icon: Shield, to: "/app/settings/roles" },
    { label: "Service Catalogue", icon: Tags, to: "/app/settings/catalogue" },
    { label: "Tax Settings", icon: Percent, to: "/app/settings/business" },
    { label: "Subscription & Billing", icon: Gem, to: "/app/settings/billing" },
  ] },
];
