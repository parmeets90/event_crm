import { describe, expect, it } from "vitest";
import { trimHistory } from "@/lib/assistant";

describe("trimHistory", () => {
  it("keeps the latest turns and starts on a user message", () => {
    const msgs = Array.from({ length: 25 }, (_, i) => ({ role: i % 2 ? "assistant" as const : "user" as const, content: `m${i}` }));
    const out = trimHistory(msgs);
    expect(out.length).toBeLessThanOrEqual(20);
    expect(out[0]?.role).toBe("user");
    expect(out.at(-1)?.content).toBe("m24");
  });
});
