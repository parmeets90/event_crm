import { describe, expect, it } from "vitest";
import { parseCsv, toCsv } from "@/lib/csv";

describe("csv", () => {
  it("round-trips quoted values with commas", () => {
    const csv = toCsv([{ contact_name: 'Ravi "R" Kumar', event_location: "Jaipur, RJ" }]);
    expect(parseCsv(csv)).toEqual([{ contact_name: 'Ravi "R" Kumar', event_location: "Jaipur, RJ" }]);
  });
});
