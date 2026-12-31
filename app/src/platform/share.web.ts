/** Returns what to tell the person. */
export async function shareText(text: string): Promise<string | null> {
  try { await navigator.clipboard.writeText(text); return "The link is copied."; } catch { return text; }
}
export async function saveFile(name: string, content: string) {
  // The mark at the start tells Excel that letters like "ë" are UTF-8.
  const address = URL.createObjectURL(new Blob(["\ufeff", content], { type: "text/csv" }));
  const link = Object.assign(document.createElement("a"), { href: address, download: name });
  link.click();
  setTimeout(() => URL.revokeObjectURL(address), 1000);
}
