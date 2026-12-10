import { describe, expect, it } from "vitest";
import { canIssueContract, validSigningRecord } from "@/lib/contracts";

describe("contract issue and signing", () => {
  const complete = { status: "draft", title: "Reception agreement", client_name: "Test client", scope: "Stage decoration", terms: "Pay before event" };
  it("requires all commercial content before issue", () => {
    expect(canIssueContract(complete)).toBe(true);
    expect(canIssueContract({ ...complete, client_name: " " })).toBe(false);
    expect(canIssueContract({ ...complete, scope: "" })).toBe(false);
    expect(canIssueContract({ ...complete, terms: "" })).toBe(false);
  });
  it("does not reissue signed agreements", () => {
    expect(canIssueContract({ ...complete, status: "signed" })).toBe(false);
  });
  it("requires a signer, date and offline reference", () => {
    expect(validSigningRecord("Test signer", "2026-12-10", "Paper copy C-1")).toBe(true);
    expect(validSigningRecord("", "2026-12-10", "Paper copy C-1")).toBe(false);
    expect(validSigningRecord("Test signer", "", "Paper copy C-1")).toBe(false);
    expect(validSigningRecord("Test signer", "2026-12-10", " ")).toBe(false);
  });
});