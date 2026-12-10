import { describe, expect, it } from "vitest";
import { barPosition, ganttRange, isBlocked } from "@/lib/gantt";

describe("gantt", () => {
  it("spans inclusive days", () => {
    expect(ganttRange(["2026-12-05", "2026-12-01"])).toEqual({ start: "2026-12-01", end: "2026-12-05", span: 5 });
    expect(ganttRange([])).toBeNull();
  });
  it("positions bars", () => {
    expect(barPosition({ start: "2026-12-01", span: 10 }, "2026-12-03", "2026-12-04")).toEqual({ left: 20, width: 20 });
  });
  it("blocks on unfinished prerequisites only", () => {
    const deps = [{ task_id: "b", depends_on_id: "a" }];
    expect(isBlocked("b", deps, () => "todo")).toBe(true);
    expect(isBlocked("b", deps, () => "completed")).toBe(false);
    expect(isBlocked("a", deps, () => "todo")).toBe(false);
  });
});
