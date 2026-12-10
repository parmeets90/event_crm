/** Read a text field from FormData; files and missing fields read as "". */
export function fdText(fd: FormData, key: string): string {
  const v = fd.get(key);
  return typeof v === "string" ? v.trim() : "";
}
