import { describe, expect, it } from "vitest";
import { decide, type Classification, type InviteView } from "../lib/rules";

const inv = (o: Partial<InviteView> = {}): InviteView => ({ state: "INVITED", current_offer: 10000, standard_fee: 10000, max_fee: 14000, rounds: 0, clarify_count: 0, max_offered: false, mid_counter_used: false, ...o });
const cls = (o: Partial<Classification> = {}): Classification => ({ clarity: "CLEAR", price_stance: "ACCEPTS_OFFER", proposed_fee_inr: null, opt_out: false, out_of_brief: [], justification_quote: "", ...o });
const ask = (x: number) => cls({ price_stance: "PROPOSES_FEE", proposed_fee_inr: x });
const O = { mode: "close_fast" as const, keen: false, maxRounds: 3 };

describe("decide", () => {
  it("terminal invites are ignored", () => expect(decide(inv({ state: "CONFIRMED" }), ask(99999), O).rule).toBe("NOOP"));
  it("R1 opt-out sends nothing", () => { const d = decide(inv(), cls({ opt_out: true }), O); expect(d).toMatchObject({ rule: "R1", newState: "DECLINED", email: null, reason: "OPTED_OUT" }); });
  it("R2 out-of-brief beats acceptance", () => expect(decide(inv(), cls({ out_of_brief: ["USAGE_RIGHTS_ADS"] }), O)).toMatchObject({ rule: "R2", newState: "ESCALATED", email: "ESCALATION" }));
  it("R3 then R4 for unclear", () => {
    expect(decide(inv(), cls({ clarity: "UNCLEAR", price_stance: "NO_PRICE_SIGNAL" }), O)).toMatchObject({ rule: "R3", newState: "CLARIFYING" });
    expect(decide(inv({ clarify_count: 1 }), cls({ clarity: "UNCLEAR", price_stance: "NO_PRICE_SIGNAL" }), O)).toMatchObject({ rule: "R4", reason: "UNCLEAR_TWICE" });
  });
  it("R5 decline, R6 accept", () => {
    expect(decide(inv(), cls({ price_stance: "DECLINES" }), O).rule).toBe("R5");
    expect(decide(inv(), cls(), O)).toMatchObject({ rule: "R6", fee: 10000 });
  });
  it("R7 asks no more than the offer", () => expect(decide(inv(), ask(9000), O)).toMatchObject({ rule: "R7", fee: 9000 }));
  it("R8 within max confirms in close_fast", () => expect(decide(inv(), ask(12000), O)).toMatchObject({ rule: "R8", fee: 12000 }));
  it("R9 save_money + keen counters in between once", () => {
    const o = { ...O, mode: "save_money" as const, keen: true };
    const d = decide(inv(), ask(12000), o);
    expect(d).toMatchObject({ rule: "R9", fee: 11000, newState: "NEGOTIATING" });
    expect(decide(inv({ mid_counter_used: true, current_offer: 11000, rounds: 1 }), ask(12000), o)).toMatchObject({ rule: "R8", fee: 12000 });
  });
  it("R9 not for slow repliers or close_fast", () => {
    expect(decide(inv(), ask(12000), { ...O, mode: "save_money", keen: false }).rule).toBe("R8");
    expect(decide(inv(), ask(12000), { ...O, mode: "close_fast", keen: true }).rule).toBe("R8");
  });
  it("R10 above max: offer max once; R11 then no", () => {
    expect(decide(inv(), ask(18000), O)).toMatchObject({ rule: "R10", fee: 14000, patch: { max_offered: true } });
    expect(decide(inv({ max_offered: true, current_offer: 14000, rounds: 1 }), ask(16000), O)).toMatchObject({ rule: "R11", reason: "ABOVE_MAX" });
  });
  it("R12 round limit (G22)", () => expect(decide(inv({ rounds: 3 }), ask(18000), O)).toMatchObject({ rule: "R12", newState: "DECLINED", reason: "ROUND_LIMIT" }));
  it("never produces a fee above max", () => {
    for (const x of [14001, 20000, 50000, 120000, 1e9]) {
      const d = decide(inv(), ask(x), O);
      expect(d.fee ?? 0).toBeLessThanOrEqual(14000);
    }
  });
  it("PROPOSES_FEE without a number is treated as no price signal", () => expect(decide(inv(), cls({ price_stance: "PROPOSES_FEE" }), O).rule).toBe("R3"));
});
