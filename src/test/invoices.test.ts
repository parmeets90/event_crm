import { describe, expect, it } from "vitest";
import { invoiceDisplayStatus, paidForInvoice } from "@/lib/invoices";

describe("invoice payment allocation", () => {
  const payments = [
    { invoice_id: "invoice-1", amount: 4000 },
    { invoice_id: "invoice-1", amount: 2000 },
    { invoice_id: "invoice-2", amount: 900 },
    { invoice_id: null, amount: 700 },
  ];
  it("counts only receipts linked to the requested invoice", () => {
    expect(paidForInvoice(payments, "invoice-1")).toBe(6000);
    expect(paidForInvoice(payments, "invoice-2")).toBe(900);
    expect(paidForInvoice(payments, "missing")).toBe(0);
  });
});

describe("invoice display status", () => {
  it("keeps draft and cancelled records distinct", () => {
    expect(invoiceDisplayStatus("draft", 1000, 0, "2026-12-01", "2026-12-10")).toBe("draft");
    expect(invoiceDisplayStatus("cancelled", 1000, 0, "2026-12-01", "2026-12-10")).toBe("cancelled");
  });
  it("marks fully and partly paid issued invoices", () => {
    expect(invoiceDisplayStatus("issued", 1000, 1000, "2026-12-01", "2026-12-10")).toBe("paid");
    expect(invoiceDisplayStatus("issued", 1000, 400, "2026-12-20", "2026-12-10")).toBe("partial");
  });
  it("marks an unpaid issued invoice overdue only after its due date", () => {
    expect(invoiceDisplayStatus("issued", 1000, 0, "2026-12-09", "2026-12-10")).toBe("overdue");
    expect(invoiceDisplayStatus("issued", 1000, 0, "2026-12-10", "2026-12-10")).toBe("issued");
    expect(invoiceDisplayStatus("issued", 1000, 0, null, "2026-12-10")).toBe("issued");
  });
});
