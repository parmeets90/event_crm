import { describe, expect, it } from "vitest";
import { linkState, portalBalance } from "@/lib/portal";

describe("portal links", () => {
  it("is active until the end of its expiry date, and revoked wins", () => {
    expect(linkState({ revoked_at: null, expires_at: "2026-12-10" }, "2026-12-10")).toBe("active");
    expect(linkState({ revoked_at: null, expires_at: "2026-12-09" }, "2026-12-10")).toBe("expired");
    expect(linkState({ revoked_at: "2026-12-01T00:00:00Z", expires_at: null }, "2026-12-10")).toBe("revoked");
  });
  it("shows outstanding as billed minus received, never negative", () => {
    const inv = [{ number: 1, title: null, issue_date: null, due_date: null, total: 1180, paid: 400 }];
    expect(portalBalance(inv, [{ amount: 400 }])).toEqual({ billed: 1180, received: 400, outstanding: 780 });
    expect(portalBalance(inv, [{ amount: 2000 }]).outstanding).toBe(0);
  });
});
