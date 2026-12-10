import { describe, expect, it } from "vitest";
import { assignmentDays, assignmentTotals, assignmentsClash, parseSkills } from "@/lib/staff";

const a = { staff_id: "s1", start_date: "2026-12-20", end_date: "2026-12-22", status: "confirmed" };
describe("staff", () => {
  it("counts days inclusively", () => { expect(assignmentDays("2026-12-20", "2026-12-22")).toBe(3); expect(assignmentDays("2026-12-22", "2026-12-20")).toBe(0); });
  it("splits committed and planned pay, ignoring cancelled", () => {
    expect(assignmentTotals([{ amount: 3000, status: "confirmed" }, { amount: 1000, status: "completed" }, { amount: 500, status: "planned" }, { amount: 9000, status: "cancelled" }])).toEqual({ committed: 4000, planned: 500 });
  });
  it("flags overlapping dates for the same person only", () => {
    expect(assignmentsClash(a, { ...a, start_date: "2026-12-22", end_date: "2026-12-23" })).toBe(true);
    expect(assignmentsClash(a, { ...a, start_date: "2026-12-23", end_date: "2026-12-24" })).toBe(false);
    expect(assignmentsClash(a, { ...a, staff_id: "s2" })).toBe(false);
    expect(assignmentsClash(a, { ...a, status: "cancelled" })).toBe(false);
  });
  it("parses skills", () => { expect(parseSkills(" anchor, sound ,anchor,")).toEqual(["anchor", "sound"]); });
});

import { formatHours, minutesBetween, workedMinutes } from "@/lib/staff";
describe("shifts", () => {
  it("measures shift length, including past midnight", () => { expect(minutesBetween("09:00", "17:30")).toBe(510); expect(minutesBetween("20:00:00", "02:00:00")).toBe(360); });
  it("counts worked time only when both check-in and check-out exist", () => {
    expect(workedMinutes({ check_in: "10:15:00", check_out: "18:00:00" })).toBe(465);
    expect(workedMinutes({ check_in: "10:15:00", check_out: null })).toBeNull();
    expect(formatHours(465)).toBe("7h 45m");
  });
});
