import { describe, expect, it } from "vitest";
import { parseItems, planTasks, shiftDate } from "@/lib/task-templates";

describe("task templates", () => {
  it("due dates count from the event start, crossing months", () => {
    expect(shiftDate("2026-03-05", -7)).toBe("2026-02-26");
    expect(shiftDate("2026-03-05", 2)).toBe("2026-03-07");
  });
  it("skips tasks the event already has, ignoring case", () => {
    const items = parseItems([{ title: "Book florist", offset_days: -10, priority: "high" }, { title: "Send thank-you", offset_days: 1, priority: "low" }]);
    const p = planTasks(items, "2026-03-05", ["book FLORIST "]);
    expect(p.skipped).toEqual(["Book florist"]);
    expect(p.create).toEqual([{ title: "Send thank-you", due_date: "2026-03-06", priority: "low" }]);
  });
  it("drops malformed stored items", () => {
    expect(parseItems([{ title: "", offset_days: 0 }, { title: "Ok", offset_days: 1.5 }, "x"])).toEqual([]);
  });
});
