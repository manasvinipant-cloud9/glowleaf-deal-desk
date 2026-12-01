/** Strip quoted history from a reply so only the creator's new words are classified. */
export function stripQuoted(raw: string): string {
  const lines = raw.replace(/\r\n/g, "\n").split("\n");
  const out: string[] = [];
  for (const line of lines) {
    if (/^\s*>/.test(line)) continue;
    if (/^\s*On .{5,200}wrote:\s*$/i.test(line)) break;
    if (/^\s*-{2,}\s*(original message|forwarded message)\s*-{2,}\s*$/i.test(line)) break;
    if (/^\s*From:\s.+@.+/i.test(line) && out.length) break;
    out.push(line);
  }
  const s = out.join("\n").trim();
  return s || raw.trim();
}
export const firstName = (full: string) => (full.trim().split(/\s+/)[0] || "there");
export const tagOf = (inviteId: string) => `[${inviteId}]`;
