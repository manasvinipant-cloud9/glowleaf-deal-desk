import { describe, expect, it } from "vitest";
import { validateFile } from "../lib/validate";
import { badFiles, buildXlsx, goodRows } from "../lib/samples";

describe("validateFile", () => {
  it("accepts a good file", () => {
    const g = goodRows(14);
    const r = validateFile(buildXlsx(g.creators, g.invites));
    expect(r.errors).toEqual([]);
    expect(r.ok).toBe(true);
    expect(r.invites).toHaveLength(14);
  });
  for (const [code, { file, expect: codes }] of Object.entries(badFiles())) {
    it(`reports ${code}`, () => {
      const r = validateFile(file);
      expect(r.ok).toBe(false);
      for (const c of codes) expect(r.errors.map((e) => e.code)).toContain(c);
      expect(r.invites).toHaveLength(0);
    });
  }
  it("is tolerant: header case, spaces, blank rows, ₹ and commas, date serials", () => {
    const g = goodRows(2);
    g.creators[0][4] = "₹10,000"; g.creators[0][5] = "Rs. 14,000";
    g.invites[0][4] = 46371;
    const buf = buildXlsx([...g.creators, ["", "", "", "", "", ""]], g.invites, {
      creatorHeaders: [" Creator ID", "Name", "EMAIL", "niche", "Standard Fee", "max_fee "],
    });
    const r = validateFile(buf);
    expect(r.errors).toEqual([]);
    expect(r.invites[0].creator.standard_fee).toBe(10000);
    expect(r.invites[0].creator.max_fee).toBe(14000);
    expect(r.invites[0].post_deadline).toBe("2026-12-15");
  });
  it("reports all errors at once with Excel row numbers", () => {
    const g = goodRows(3);
    g.creators[0][2] = ""; g.invites[2][5] = "";
    const r = validateFile(buildXlsx(g.creators, g.invites));
    const byCode = Object.fromEntries(r.errors.map((e) => [e.code, e.row]));
    expect(byCode.CREATOR_NO_EMAIL).toBe(2);
    expect(byCode.NO_MANAGER_EMAIL).toBe(4);
  });
  it("flags a creator without email even when not invited (strict)", () => {
    const g = goodRows(3);
    g.creators[2][2] = "";
    const r = validateFile(buildXlsx(g.creators, g.invites.slice(0, 2)));
    expect(r.errors.map((e) => e.code)).toContain("CREATOR_NO_EMAIL");
  });
  it("never throws on garbage", () => {
    for (const b of [new Uint8Array(0), new Uint8Array([1, 2, 3]), Buffer.from("PK")]) {
      expect(validateFile(b).ok).toBe(false);
    }
  });
});
