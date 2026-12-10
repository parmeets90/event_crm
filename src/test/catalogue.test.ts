import { describe, expect, it } from "vitest";
import { itemQuoteLine, packagePrice, packageQuoteLines, type CatalogItem, type CatalogPackage } from "@/lib/catalogue";

const service = (id: string, name: string, price: number, cost: number, gst: number): CatalogItem => ({
  id, organization_id: "org-1", name, category: "Décor", description: null, unit: "unit", sac_code: "998596",
  unit_price: price, unit_cost: cost, gst_rate: gst, is_active: true, created_by: null,
  created_at: "2026-01-01", updated_at: "2026-01-01",
});

describe("catalogue quotation lines", () => {
  it("uses a service's saved price, cost, SAC and GST rate", () => {
    expect(itemQuoteLine(service("1", "Stage décor", 5000, 3000, 18))).toEqual({
      description: "Stage décor", sac_code: "998596", quantity: 1, unit_price: 5000,
      unit_cost: 3000, discount_percent: 0, gst_rate: 18, is_optional: false,
    });
  });

  it("expands a package with each component quantity and pricing intact", () => {
    const stage = service("1", "Stage décor", 5000, 3000, 18);
    const lights = service("2", "Ambient lights", 200, 80, 12);
    // Deactivating a service must not silently remove it from an existing package.
    stage.is_active = false;
    const pkg = {
      id: "p1", organization_id: "org-1", name: "Classic décor", description: null, is_active: true,
      created_by: null, created_at: "2026-01-01", updated_at: "2026-01-01",
      items: [
        { id: "a", catalog_item_id: stage.id, quantity: 2, item: stage },
        { id: "b", catalog_item_id: lights.id, quantity: 10, item: lights },
      ],
    } satisfies CatalogPackage;
    const lines = packageQuoteLines(pkg);
    expect(lines).toHaveLength(2);
    expect(lines[0]).toMatchObject({ description: "Classic décor · Stage décor", quantity: 2, unit_price: 5000, unit_cost: 3000, gst_rate: 18 });
    expect(lines[1]).toMatchObject({ description: "Classic décor · Ambient lights", quantity: 10, unit_price: 200, unit_cost: 80, gst_rate: 12 });
    expect(packagePrice(pkg)).toBe(12000);
  });
});
