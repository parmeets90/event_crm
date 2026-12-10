import { describe, expect, it } from "vitest";
import { dayCues, openTasks } from "@/lib/control-room";

describe("control room", () => {
  it("shows only the selected day's cues and picks the first unfinished cue", () => {
    const result = dayCues([
      { cue_date: "2026-12-10", cue_time: "20:00", is_done: false },
      { cue_date: "2026-12-11", cue_time: "08:00", is_done: false },
      { cue_date: "2026-12-10", cue_time: "18:00", is_done: true },
      { cue_date: "2026-12-10", cue_time: "19:00", is_done: false },
    ], "2026-12-10");
    expect(result.cues.map((r) => r.cue_time)).toEqual(["18:00", "19:00", "20:00"]);
    expect(result.next?.cue_time).toBe("19:00");
    expect(result.done).toBe(1);
  });
  it("excludes closed tasks, prioritizes blocked tasks and treats only earlier dates as overdue", () => {
    const rows = openTasks([
      { id: "closed", title: "Closed", status: "completed", due_date: "2026-12-01", priority: "high" },
      { id: "cancelled", title: "Cancelled", status: "cancelled", due_date: null, priority: "low" },
      { id: "today", title: "Today", status: "todo", due_date: "2026-12-10", priority: "high" },
      { id: "late", title: "Late", status: "todo", due_date: "2026-12-09", priority: "medium" },
      { id: "blocked", title: "Blocked", status: "blocked", due_date: null, priority: "low" },
    ], "2026-12-10");
    expect(rows.map((r) => r.id)).toEqual(["blocked", "late", "today"]);
    expect(rows.map((r) => r.overdue)).toEqual([false, true, false]);
  });
});
