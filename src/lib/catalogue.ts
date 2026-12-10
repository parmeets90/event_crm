import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";

export type CatalogItem = Database["public"]["Tables"]["catalog_items"]["Row"];
export type CatalogPackageRow = Database["public"]["Tables"]["catalog_packages"]["Row"];
export type CatalogPackageItemRow = Database["public"]["Tables"]["catalog_package_items"]["Row"];

export interface PackageComponent {
  id: string;
  catalog_item_id: string;
  quantity: number;
  item: CatalogItem;
}
export type CatalogPackage = CatalogPackageRow & { items: PackageComponent[] };

export interface CatalogQuoteLine {
  description: string;
  sac_code: string;
  quantity: number;
  unit_price: number;
  unit_cost: number;
  discount_percent: number;
  gst_rate: number;
  is_optional: boolean;
}

export function assemblePackages(packages: CatalogPackageRow[], links: CatalogPackageItemRow[], items: CatalogItem[]): CatalogPackage[] {
  const byId = new Map(items.map((item) => [item.id, item]));
  return packages.map((pkg) => ({
    ...pkg,
    items: links.filter((link) => link.package_id === pkg.id).flatMap((link) => {
      const item = byId.get(link.catalog_item_id);
      return item ? [{ id: link.id, catalog_item_id: link.catalog_item_id, quantity: link.quantity, item }] : [];
    }),
  }));
}

export function itemQuoteLine(item: CatalogItem): CatalogQuoteLine {
  return {
    description: item.name,
    sac_code: item.sac_code ?? "",
    quantity: 1,
    unit_price: item.unit_price,
    unit_cost: item.unit_cost,
    discount_percent: 0,
    gst_rate: item.gst_rate,
    is_optional: false,
  };
}

/** A package becomes separate lines so every service keeps its own price, cost and GST rate. */
export function packageQuoteLines(pkg: CatalogPackage): CatalogQuoteLine[] {
  return pkg.items.map(({ item, quantity }) => ({ ...itemQuoteLine(item), description: `${pkg.name} · ${item.name}`, quantity }));
}

export function packagePrice(pkg: CatalogPackage): number {
  return pkg.items.reduce((sum, line) => sum + line.quantity * line.item.unit_price, 0);
}

export async function fetchCatalogue(orgId: string, activeOnly = false) {
  const itemsQuery = supabase.from("catalog_items").select("*").eq("organization_id", orgId).order("name");
  let packagesQuery = supabase.from("catalog_packages").select("*").eq("organization_id", orgId).order("name");
  if (activeOnly) packagesQuery = packagesQuery.eq("is_active", true);
  const [items, packages, links] = await Promise.all([
    itemsQuery,
    packagesQuery,
    supabase.from("catalog_package_items").select("*").eq("organization_id", orgId).order("sort_order"),
  ]);
  if (items.error) throw items.error;
  if (packages.error) throw packages.error;
  if (links.error) throw links.error;
  const allItems = items.data ?? [];
  // Keep inactive components inside existing packages; only the standalone service choices are filtered.
  return { items: activeOnly ? allItems.filter((item) => item.is_active) : allItems, packages: assemblePackages(packages.data ?? [], links.data ?? [], allItems) };
}
