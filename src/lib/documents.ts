export const DOCUMENT_CATEGORIES = [
  { value: "contract", label: "Contract" },
  { value: "invoice", label: "Invoice / bill" },
  { value: "quotation", label: "Quotation" },
  { value: "design", label: "Design / layout" },
  { value: "permit", label: "Permit / licence" },
  { value: "id", label: "ID / KYC" },
  { value: "photo", label: "Photo" },
  { value: "other", label: "Other" },
] as const;

export const MAX_DOCUMENT_BYTES = 20 * 1024 * 1024;

/** Storage path inside the workspace's own folder; the name is made safe for URLs. */
export function documentPath(orgId: string, id: string, fileName: string): string {
  const safe = fileName.normalize("NFKD").replace(/[^\w.-]+/g, "-").replace(/-+/g, "-").replace(/^-|-$/g, "").slice(-80) || "file";
  return `${orgId}/${id}/${safe}`;
}

export function formatBytes(n: number): string {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / 1024 / 1024).toFixed(1)} MB`;
}

export function documentFileError(file: { size: number } | null): string | null {
  if (!file || file.size === 0) return "Choose a file to upload.";
  if (file.size > MAX_DOCUMENT_BYTES) return "Files can be at most 20 MB.";
  return null;
}
