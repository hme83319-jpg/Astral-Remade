import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeftRight } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { ITEMS } from "@/lib/shop";
import { coinAmount, tradeActions, tradeOffer } from "@/lib/trading";

const itemName = (id: string) => ITEMS.find((item) => item.id === id)?.label ?? id;
const input = "w-full min-w-0 rounded-md border border-glass-border bg-background px-3 py-2 text-sm";

export function TradingPanel({ me, owned, balance, owner, refresh }: { me: string; owned: string[]; balance: number; owner: boolean; refresh: () => void }) {
  const client = useQueryClient();
  const [search, setSearch] = useState("");
  const [recipient, setRecipient] = useState("");
  const [giveItems, setGiveItems] = useState<string[]>([]);
  const [getItems, setGetItems] = useState<string[]>([]);
  const [giveCoins, setGiveCoins] = useState("0");
  const [getCoins, setGetCoins] = useState("0");
  const [coins, setCoins] = useState(String(balance));
  const [notice, setNotice] = useState("");
  const members = useQuery({ queryKey: ["trade-members", me, search], queryFn: async () => {
    const { data, error } = await supabase.from("profiles").select("id,username,display_name").neq("id", me).ilike("username", `%${search.replace(/[%_]/g, "")}%`).order("username").order("id").limit(20);
    if (error) throw error;
    return data;
  }});
  const inventory = useQuery({ queryKey: ["trade-inventory", me, recipient], enabled: !!recipient, queryFn: async () => {
    if (!recipient) return [];
    const { data, error } = await supabase.from("inventory").select("item_id").eq("user_id", recipient);
    if (error) throw error;
    return (data ?? []).map((row) => row.item_id);
  }});
  const trades = useQuery({ queryKey: ["trades", me], refetchInterval: 15000, queryFn: async () => {
    const { data, error } = await supabase.from("trades").select("*").order("created_at", { ascending: false }).order("id").limit(30);
    if (error) throw error;
    const ids = [...new Set((data ?? []).flatMap((row) => [row.sender_id, row.recipient_id]))];
    const profiles = ids.length ? await supabase.from("profiles").select("id,username,display_name").in("id", ids) : { data: [], error: null };
    if (profiles.error) throw profiles.error;
    return { offers: data ?? [], names: Object.fromEntries((profiles.data ?? []).map((p) => [p.id, p.display_name || p.username])) };
  }});
  const mutation = useMutation({ mutationFn: async (action: { type: "coins" } | { type: "offer" } | { type: "resolve"; id: string; action: string }) => {
    if (action.type === "coins") {
      const parsed = coinAmount.safeParse(Number(coins));
      if (!coins.trim() || !parsed.success) throw new Error("Enter a whole coin amount from 0 to 1,000,000,000.");
      const { error } = await supabase.rpc("owner_set_coins", { _coins: parsed.data });
      if (error) throw error;
      return "Your coin balance is saved.";
    }
    if (action.type === "offer") {
      const parsed = tradeOffer.safeParse({ recipient, giveItems, getItems, giveCoins: Number(giveCoins), getCoins: Number(getCoins) });
      if (!giveCoins.trim() || !getCoins.trim() || !parsed.success) throw new Error("Choose a member and add items or whole coins to your offer.");
      const { error } = await supabase.rpc("create_trade", { _recipient: recipient, _sender_items: giveItems, _recipient_items: getItems, _sender_coins: parsed.data.giveCoins, _recipient_coins: parsed.data.getCoins });
      if (error) throw error;
      setGiveItems([]); setGetItems([]); setGiveCoins("0"); setGetCoins("0");
      return "Offer sent. Waiting for the recipient to accept.";
    }
    const { error } = await supabase.rpc("resolve_trade", { _trade: action.id, _action: action.action });
    if (error) throw error;
    return action.action === "accept" ? "Trade completed. Items and coins exchanged." : "Trade closed. Nothing was exchanged.";
  }, onSuccess: (message) => {
    setNotice(message); refresh();
    void client.invalidateQueries({ queryKey: ["trades", me] });
    void client.invalidateQueries({ queryKey: ["trade-inventory", me] });
  }, onError: () => setNotice("") });
  const toggle = (id: string, list: string[], set: (items: string[]) => void) => set(list.includes(id) ? list.filter((item) => item !== id) : [...list, id]);
  const selection = (title: string, ids: string[], selected: string[], set: (items: string[]) => void) => <fieldset className="space-y-2"><legend className="mb-2 text-sm font-medium">{title}</legend>{ids.length ? ids.map((id) => <label key={id} className="flex items-center gap-2 text-sm"><input type="checkbox" checked={selected.includes(id)} onChange={() => toggle(id, selected, set)} />{itemName(id)}</label>) : <p className="text-xs text-muted-foreground">No available items</p>}</fieldset>;
  return <section className="glass-strong space-y-5 rounded-2xl p-5">
    <h3 className="flex items-center gap-2 font-semibold"><ArrowLeftRight className="h-5 w-5" />Trading</h3>
    {owner && <form className="space-y-2 rounded-xl border border-glass-border p-3" onSubmit={(e) => { e.preventDefault(); mutation.mutate({ type: "coins" }); }}>
      <p className="text-sm font-semibold">Owner coin control</p><p className="text-xs text-muted-foreground">Only you can set your own balance.</p>
      <label className="block text-sm">My coin balance<input className={`${input} mt-1`} type="number" min="0" max="1000000000" step="1" required value={coins} onChange={(e) => setCoins(e.target.value)} /></label>
      <Button disabled={mutation.isPending} type="submit">Set my coins</Button>
    </form>}
    <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); mutation.mutate({ type: "offer" }); }}>
      <label className="block text-sm">Find member by username<input className={`${input} mt-1`} value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search members" /></label>
      <label className="block text-sm">Trade with<select className={`${input} mt-1`} required value={recipient} onChange={(e) => { setRecipient(e.target.value); setGiveItems([]); setGetItems([]); }}><option value="">Choose a member</option>{(members.data ?? []).map((member) => <option key={member.id} value={member.id}>{member.display_name || member.username} (@{member.username})</option>)}</select></label>
      {recipient && <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-3 rounded-xl border border-glass-border p-3">{selection("You give", owned.filter((id) => !(inventory.data ?? []).includes(id)), giveItems, setGiveItems)}<label className="block text-sm">Coins you give<input className={`${input} mt-1`} type="number" min="0" max="1000000000" step="1" required value={giveCoins} onChange={(e) => setGiveCoins(e.target.value)} /></label></div>
        <div className="space-y-3 rounded-xl border border-glass-border p-3">{selection("You request", (inventory.data ?? []).filter((id) => !owned.includes(id)), getItems, setGetItems)}<label className="block text-sm">Coins you request<input className={`${input} mt-1`} type="number" min="0" max="1000000000" step="1" required value={getCoins} onChange={(e) => setGetCoins(e.target.value)} /></label></div>
      </div>}
      <p className="text-xs text-muted-foreground">Offers do not reserve items or coins. Both sides are checked again on acceptance. Giving away an equipped item removes its effect.</p>
      <Button type="submit" disabled={mutation.isPending || !recipient || inventory.isFetching}>Send trade offer</Button>
    </form>
    {notice && <p role="status" className="text-sm">{notice}</p>}
    {(mutation.error || members.error || inventory.error || trades.error) && <p role="alert" className="text-sm text-destructive">{(mutation.error || members.error || inventory.error || trades.error)?.message}</p>}
    <div className="space-y-3"><div className="flex items-center justify-between gap-2"><h4 className="font-semibold">Recent trades</h4><Button variant="ghost" size="sm" onClick={() => { void trades.refetch(); if (recipient) void inventory.refetch(); refresh(); }}>Refresh trades</Button></div>
      {trades.isPending ? <p className="text-sm text-muted-foreground">Loading trades…</p> : !trades.data?.offers.length ? <p className="text-sm text-muted-foreground">No trades yet.</p> : trades.data.offers.map((trade) => <article key={trade.id} aria-label={`Trade ${trade.id}`} className="space-y-2 rounded-xl border border-glass-border p-3">
        <p className="break-words text-sm font-semibold">{trades.data.names[trade.sender_id] ?? "Member"} → {trades.data.names[trade.recipient_id] ?? "Member"}</p>
        <p className="text-xs capitalize text-muted-foreground">{trade.status}</p>
        <p className="break-words text-sm">Sender gives: {trade.sender_coins} coins{trade.sender_items.length ? ` + ${trade.sender_items.map(itemName).join(", ")}` : ""}</p>
        <p className="break-words text-sm">Recipient gives: {trade.recipient_coins} coins{trade.recipient_items.length ? ` + ${trade.recipient_items.map(itemName).join(", ")}` : ""}</p>
        {trade.status === "pending" && trade.recipient_id === me && <p className="text-xs text-muted-foreground">Review both sides carefully. Accepting exchanges everything immediately.</p>}
        <div className="flex flex-wrap gap-2">{tradeActions(trade.sender_id, trade.recipient_id, me, trade.status).map((action) => <Button key={action} size="sm" variant={action === "accept" ? "default" : "outline"} disabled={mutation.isPending} onClick={() => mutation.mutate({ type: "resolve", id: trade.id, action })}>{action === "accept" ? "Accept trade" : action === "decline" ? "Decline trade" : "Cancel trade"}</Button>)}</div>
      </article>)}
      <p className="text-xs text-muted-foreground">Showing your latest 30 offers. Updates every 15 seconds or when you return.</p>
    </div>
  </section>;
}