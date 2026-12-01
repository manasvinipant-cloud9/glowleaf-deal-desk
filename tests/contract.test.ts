import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

/**
 * TEST CONTRACT. Paste the official example input and format into tests/contract/example.json
 * when it arrives, e.g. { "upload": "path/to/file.xlsx", "replies": [...], "expect": {...} },
 * then fill in the replay below. It wins over anything else in the brief.
 */
const FILE = "tests/contract/example.json";
describe("official test contract", () => {
  if (!existsSync(FILE)) {
    it.skip("official example not received yet (add tests/contract/example.json)", () => {});
    return;
  }
  it("replays the official example", () => {
    const example = JSON.parse(readFileSync(FILE, "utf8"));
    expect(example).toBeTruthy();
    // TODO(contract): replay the example through the API and compare with example.expect
  });
});
