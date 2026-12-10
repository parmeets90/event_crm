<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Linting

The `lint` script runs Oxlint with the rules in `oxlint.config.ts`.
Run it after changing code and fix each finding in the code: do not disable a
rule, add an ignore or add a cast. Fix type errors first.

Common findings:

- Unhandled promise: `await` it, return it or give it a `.catch()`. Use `void`
  only when a failure needs no handling.
- `as` cast: check the value instead.
- `sort()` or `reverse()`: use `toSorted()` or `toReversed()`.
- Impure render: read the clock, random values and refs in an effect or a
  handler.
- Component defined inside a component: move it to module level.
- File over 600 lines: move a component, hook or helper into its own file.

## Architecture (EventFlow)

- Multi-tenant: every tenant table has `organization_id`; RLS uses `is_org_member` / `has_org_permission(org, module, action)` security-definer helpers. Why: isolation must hold even if the UI is bypassed.
- Permissions: `role_permissions` rows with `organization_id IS NULL` are defaults; an org's own rows for a role fully replace the defaults for that role. Owner/admin always pass. `useOrg().can()` is a UI hint only.
- Multi-step writes (create workspace, accept invite, convert lead) are Postgres RPCs so they run in one transaction.
- Per-org sequential numbers (lead/client/event) come from the `assign_number` trigger; inserts pass `0` as a placeholder.
- Current workspace is held in `OrgProvider` (src/lib/org.tsx); every query key starts with the entity and includes `orgId`.
- Signed-in pages live under `src/routes/_authenticated/app.*`; the sidebar nav (src/components/app/nav.ts) lists only built modules. Why: unbuilt "Soon" entries cluttered navigation; no dead links.
- Branding comes from `src/lib/brand.ts` so the product can be renamed in one place.
- Read form text with `fdText` (src/lib/form-data.ts); read "today" in render with `useToday` (src/lib/use-today.ts). Why: lint rules on stringification and render purity.
- Company files go in the private `org-assets` bucket under `<org_id>/…`, read via signed URLs.

- Event child tables (event_functions, run_of_show_items, event_milestones) are guarded by `check_event_child_org` trigger so a row can't point at another workspace's event; write access uses the `events.edit` permission. Why: RLS checks only the row's own organization_id.
- Task dependencies: `check_task_dependency` trigger refuses cross-workspace links and loops; event readiness/closure items live in `event_checklist_items` (phase column). Why: integrity holds even if the UI is bypassed.
- Quotation totals are stored by `recalc_quotation` (called from the `save_quotation` / `new_quotation_version` RPCs); `src/lib/quote-math.ts` mirrors it for live preview — change both together. Why: the database figure is authoritative.
- Client-facing documents render under `src/routes/_authenticated/print.*` outside the app shell and never show internal cost. Why: print/PDF without app chrome.
- Catalogue packages save through `save_catalog_package`; adding one to a quote expands into editable lines via `src/lib/catalogue.ts`, retaining inactive components already in the package. Why: preserve bundle contents and line-level GST/cost.
- Payment milestones and manual receipts belong to events; paid/outstanding figures are derived in `src/lib/payments.ts`, and payments never imply online collection. Why: no fake payment processing.
- Expense records belong to events and use finance permissions; derive recorded-cost totals separately from manually entered event actual expenses. Why: preserve existing figures without double counting or silently replacing them.
- Contracts use document permissions and snapshot event/business details; issued terms and signed/cancelled records are database-locked, while signing is an offline record only. Why: no fake e-signatures.
- Invoices use finance permissions; `save_invoice` / `recalc_invoice` store authoritative GST totals and `invoice_from_quotation` copies only accepted, billable quote lines. Issued invoices are locked, payments optionally allocate to one invoice, and paid/outstanding figures derive from those receipts in `src/lib/invoices.ts`.
- Inventory reservations use the `inventory` permission area; `check_inventory_reservation` refuses overbooking per day (reserved + dispatched count), and `availableFor` in `src/lib/inventory.ts` mirrors it for display — change both together. Why: stock can't be double-booked even if the UI is bypassed.
- Stock movements are an insert-only ledger; `apply_stock_movement` trigger updates item quantity/warehouse (transfer moves the whole item) and `stockAfter` in `src/lib/inventory.ts` mirrors it. Why: auditable stock history that stays consistent with reservations.
- Maintenance records drive stock through `apply_maintenance`, which writes stock movements (out on send, in on return); closed records are locked. Why: one stock ledger, and reservations still guard availability.
- Document Center files live in the private `org-documents` bucket at `<org_id>/<document_id>/<safe name>` (see `documentPath` in src/lib/documents.ts); the `documents` table and storage policies both use the `documents` permission area. Why: files stay private to the workspace and role.
- Vendors/bookings (`vendors` area) and staff/assignments/shifts (`staff` area; staff aren't app logins) are guarded by same-workspace triggers; records with bookings/assignments can't be deleted (mark inactive); clash warnings are advisory, in `src/lib/vendors.ts` / `src/lib/staff.ts`. Why: double-booking is sometimes intentional.
- Attendance lives on `staff_shifts` rows; end before start = ends next day (`minutesBetween`). Why: attendance is marked against a planned shift.
- Portals: `portal_links` tokens read only via anon-callable `get_portal` RPC (client-safe fields, no internal cost); revoke, never delete. Why: outside viewers need no login.
- AI Assistant context uses the caller's own client (RLS limits what the model sees); it drafts, never writes.
- Task templates apply via `planTasks` (src/lib/task-templates.ts): due = event start + offset; existing titles skipped.
