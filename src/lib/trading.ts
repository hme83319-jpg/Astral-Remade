import { z } from "zod";

export const coinAmount = z.number().int().min(0).max(1_000_000_000);
export const tradeOffer = z.object({
  recipient: z.string().uuid(),
  giveItems: z.array(z.string()).max(20),
  getItems: z.array(z.string()).max(20),
  giveCoins: coinAmount,
  getCoins: coinAmount,
}).refine((offer) => offer.giveItems.length + offer.getItems.length + offer.giveCoins + offer.getCoins > 0, "Add items or coins to the offer.");

export function tradeActions(sender: string, recipient: string, me: string, status: string) {
  if (status !== "pending") return [];
  if (me === recipient) return ["accept", "decline"] as const;
  if (me === sender) return ["cancel"] as const;
  return [];
}