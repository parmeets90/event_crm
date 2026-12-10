import { describe, expect, it } from "vitest";
import { documentFileError, documentPath, formatBytes } from "@/lib/documents";

describe("documents", () => {
  it("keeps files inside the workspace folder with a safe name", () => {
    expect(documentPath("org1", "d1", "Venue plan (final) .pdf")).toBe("org1/d1/Venue-plan-final-.pdf");
    expect(documentPath("org1", "d1", "../../x")).toMatch(/^org1\/d1\/[^/]+$/);
  });
  it("refuses empty and oversized files", () => {
    expect(documentFileError(null)).not.toBeNull();
    expect(documentFileError({ size: 21 * 1024 * 1024 })).toBe("Files can be at most 20 MB.");
    expect(documentFileError({ size: 500 })).toBeNull();
  });
  it("formats sizes", () => { expect(formatBytes(2048)).toBe("2.0 KB"); });
});
