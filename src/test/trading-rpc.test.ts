import { describe, expect, it } from "vitest";

const url = process.env["TRADE_TEST_URL"];
const key = process.env["TRADE_TEST_KEY"];
const senderToken = process.env["TRADE_TEST_SENDER_TOKEN"];
const recipientToken = process.env["TRADE_TEST_RECIPIENT_TOKEN"];
const recipientId = process.env["TRADE_TEST_RECIPIENT_ID"];
const enabled = !!(url && key && senderToken && recipientToken && recipientId);

async function rpc(token: string, name: string, data: Record<string, unknown>) {
  const response = await fetch(`${url}/rest/v1/rpc/${name}`, {
    method: "POST",
    headers: { apikey: key!, Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  return { ok: response.ok, data: await response.json() };
}

describe.skipIf(!enabled)("Live trade permission regression (temporary accounts only)", () => {
  it("another active member may receive an offer and only that recipient accepts it", async () => {
    const offer = await rpc(senderToken!, "create_trade", { _recipient: recipientId, _sender_items: [], _recipient_items: [], _sender_coins: 1, _recipient_coins: 1 });
    expect(offer.ok).toBe(true);
    const invalid = await rpc(senderToken!, "resolve_trade", { _trade: offer.data.id, _action: "accept" });
    expect(invalid.ok).toBe(false);
    const accepted = await rpc(recipientToken!, "resolve_trade", { _trade: offer.data.id, _action: "accept" });
    expect(accepted.ok).toBe(true);
    expect(accepted.data.status).toBe("accepted");
    const repeated = await rpc(recipientToken!, "resolve_trade", { _trade: offer.data.id, _action: "accept" });
    expect(repeated.ok).toBe(false);
  });
  it("ordinary members cannot set their own coins", async () => {
    const result = await rpc(senderToken!, "owner_set_coins", { _coins: 1000 });
    expect(result.ok).toBe(false);
  });
});