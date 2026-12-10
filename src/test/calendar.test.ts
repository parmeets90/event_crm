import { describe, expect, it } from "vitest";
import { coversDay, monthGrid, sortCues } from "@/lib/calendar";

describe("calendar", () => {
  it("builds a Monday-first grid of whole weeks", () => {
    const g = monthGrid("2026-12");
    expect(g[0]).toBe("2026-11-30");
    expect(g.at(-1)).toBe("2027-01-03");
    expect(g.length % 7).toBe(0);
  });
  it("shows multi-day events on every day they span", () => {
    expect(coversDay("2026-12-18", "2026-12-20", "2026-12-20")).toBe(true);
    expect(coversDay("2026-12-18", "2026-12-20", "2026-12-21")).toBe(false);
  });
  it("orders run-of-show cues by day then time", () => {
    const r = sortCues([{ cue_date: "2026-12-21", cue_time: "09:00" }, { cue_date: "2026-12-20", cue_time: "19:30" }, { cue_date: "2026-12-20", cue_time: "18:00" }]);
    expect(r.map((x) => x.cue_time)).toEqual(["18:00", "19:30", "09:00"]);
  });
});
