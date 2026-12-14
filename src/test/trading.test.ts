import { describe, expect, it } from "vitest";
import { coinAmount, tradeActions, tradeOffer } from "@/lib/trading";

describe("Trading controls", () => {
  it("only the recipient is offered acceptance and decline", () => {
    expect(tradeActions("sender", "recipient", "recipient", "pending")).toEqual(["accept", "decline"]);
    expect(tradeActions("sender", "recipient", "sender", "pending")).toEqual(["cancel"]);
    expect(tradeActions("sender", "recipient", "outsider", "pending")).toEqual([]);
  });
  it("resolved trades cannot be acted on twice", () => {
    expect(tradeActions("sender", "recipient", "recipient", "accepted")).toEqual([]);
  });
  it("coins must be nonnegative whole numbers in range", () => {
    for (const value of [-1, 1.5, NaN, Infinity, 1_000_000_001]) expect(coinAmount.safeParse(value).success).toBe(false);
    expect(coinAmount.parse(0)).toBe(0);
    expect(coinAmount.parse(1_000_000_000)).toBe(1_000_000_000);
  });
  it("offers require items or coins", () => {
    const offer = { recipient: "ef254a33-3628-4957-b199-d652af0c792b", giveItems: [], getItems: [], giveCoins: 0, getCoins: 0 };
    expect(tradeOffer.safeParse(offer).success).toBe(false);
    expect(tradeOffer.safeParse({ ...offer, giveCoins: 1 }).success).toBe(true);
    expect(tradeOffer.safeParse({ ...offer, giveItems: ["frame_gold"] }).success).toBe(true);
  });
});