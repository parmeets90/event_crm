import { describe, expect, it } from "vitest";
import { followUpAlerts, paymentAlerts, repairAlerts, taskAlerts } from "@/lib/alerts";
const T = "2026-12-10";
describe("alerts", () => {
  it("tasks due today or earlier, unless finished", () => {
    const a = taskAlerts([{ id: "1", title: "a", status: "todo", due_date: "2026-12-09" }, { id: "2", title: "b", status: "completed", due_date: "2026-12-01" }, { id: "3", title: "c", status: "todo", due_date: T }, { id: "4", title: "d", status: "todo", due_date: "2026-12-11" }], T);
    expect(a.map((x) => [x.id, x.overdue])).toEqual([["1", true], ["3", false]]);
  });
  it("follow-ups skip won and lost leads", () => {
    expect(followUpAlerts([{ id: "1", contact_name: "A", stage: "won", next_follow_up_at: "2026-12-01T10:00:00Z" }, { id: "2", contact_name: "B", stage: "new", next_follow_up_at: "2026-12-10T10:00:00Z" }], T).map((x) => x.id)).toEqual(["2"]);
  });
  it("payment overdue only with a balance left", () => {
    expect(paymentAlerts([{ id: "1", title: "Advance", amount: 1000, due_date: "2026-12-01", paid: 1000 }, { id: "2", title: "Final", amount: 1000, due_date: "2026-12-01", paid: 400 }], T).map((x) => x.id)).toEqual(["2"]);
  });
  it("repairs past expected return", () => {
    expect(repairAlerts([{ id: "1", issue: "x", status: "in_repair", expected_back: "2026-12-05" }, { id: "2", issue: "y", status: "returned", expected_back: "2026-12-05" }], T).map((x) => x.id)).toEqual(["1"]);
  });
});
