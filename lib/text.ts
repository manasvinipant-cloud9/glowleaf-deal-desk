/** Strip quoted history from a reply so only the creator's new words are classified. */
export function stripQuoted(raw: string): string {
  const lines = raw.replace(/\r\n/g, "\n").split("\n");
  const out: string[] = [];
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (/^\s*>/.test(line)) continue;
    // Gmail wraps "On <date>, <name> <email> wrote:" over up to three lines.
    const head = [line, lines[i + 1] ?? "", lines[i + 2] ?? ""].join(" ").replace(/\s+/g, " ");
    if (/^\s*On .{5,250}wrote:\s*$/i.test(head.slice(0, head.toLowerCase().indexOf("wrote:") + 6)) && /^\s*On /.test(line)) break;
    if (/^\s*-{2,}\s*(original message|forwarded message)\s*-{2,}\s*$/i.test(line)) break;
    if (/^\s*From:\s.+@.+/i.test(line) && out.length) break;
    out.push(line);
  }
  const s = out.join("\n").trim();
  return s || raw.trim();
}
export const firstName = (full: string) => (full.trim().split(/\s+/)[0] || "there");
export const tagOf = (inviteId: string) => `[${inviteId}]`;
