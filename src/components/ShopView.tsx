import { useEffect, useState } from "react";
import { Coins, Flame, Check } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { ITEMS, cursorCss, type Slot } from "@/lib/shop";
import type { Tables } from "@/integrations/supabase/types";
import { TradingPanel } from "@/components/TradingPanel";

type Wallet = Tables<"wallets">;
export const applyCursor = (id?: string | null) => { document.documentElement.style.cursor = cursorCss(id); };

/** Loads the signed-in user's equipped cursor once on app start. */
export function useEquippedCursor() {
  useEffect(() => {
    supabase.auth.getSession().then(async ({ data }) => {
      if (!data.session) return;
      const { data: w } = await supabase.rpc("ensure_wallet");
      applyCursor((w as Wallet | null)?.cursor_fx);
    });
  }, []);
}

const today = () => new Date().toISOString().slice(0, 10);
const SECTIONS: [Slot, string][] = [["name", "Name effects"], ["frame", "Avatar frames"], ["cursor", "Cursors"]];

export function ShopView() {
  const [w, setW] = useState<Wallet | null>(null);
  const [owned, setOwned] = useState<string[]>([]);
  const [signedIn, setSignedIn] = useState<boolean | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [left, setLeft] = useState("");
  const [me, setMe] = useState("");
  const [owner, setOwner] = useState(false);

  const load = async () => {
    const { data: s } = await supabase.auth.getSession();
    setSignedIn(!!s.session); if (!s.session) return;
    setMe(s.session.user.id);
    const role = await supabase.rpc("has_role", { _user_id: s.session.user.id, _role: "admin" });
    setOwner(role.data === true);
    const { data, error } = await supabase.rpc("ensure_wallet");
    if (error) { setMsg(error.message); return; }
    setW(data as Wallet);
    const { data: inv } = await supabase.from("inventory").select("item_id").eq("user_id", s.session.user.id);
    setOwned((inv ?? []).map((x) => x.item_id));
  };
  useEffect(() => { load(); }, []);
  useEffect(() => {
    const t = () => { const n = new Date(); const m = new Date(Date.UTC(n.getUTCFullYear(), n.getUTCMonth(), n.getUTCDate() + 1)).getTime() - n.getTime();
      setLeft(`${Math.floor(m / 3.6e6)}h ${Math.floor((m % 3.6e6) / 6e4)}m`); };
    t(); const i = setInterval(t, 30000); return () => clearInterval(i);
  }, []);

  const run = async (p: PromiseLike<{ data: unknown; error: { message: string } | null }>, ok: string) => {
    const { data, error } = await p;
    if (error) { setMsg(error.message); return; }
    setW(data as Wallet); setMsg(ok); applyCursor((data as Wallet).cursor_fx); load();
  };

  if (signedIn === null) return null;
  if (!signedIn) return <div className="glass-strong mx-auto mt-10 w-full max-w-xl rounded-2xl p-10 text-center text-sm text-muted-foreground">Sign in on the Chat tab to use the Shop.</div>;
  if (!w) return msg ? <p className="mt-10 text-center text-sm text-destructive">{msg}</p> : null;
  const claimed = w.last_claim === today();
  const equipped = { name: w.name_fx, frame: w.frame_fx, cursor: w.cursor_fx };

  return (
    <div className="mx-auto w-full max-w-3xl space-y-4 pb-10">
      <section className="glass-strong grid gap-3 rounded-2xl p-5 sm:grid-cols-3">
        <div className="flex items-center gap-3"><Coins className="h-8 w-8" /><div><p className="text-2xl font-bold">{w.coins}</p><p className="text-xs text-muted-foreground">coins</p></div></div>
        <div className="flex items-center gap-3"><Flame className="h-8 w-8" /><div><p className="text-2xl font-bold">{w.streak} day{w.streak === 1 ? "" : "s"}</p><p className="text-xs text-muted-foreground">daily streak</p></div></div>
        <button disabled={claimed} onClick={() => run(supabase.rpc("claim_daily"), "+50 coins!")}
          className="rounded-xl bg-foreground px-4 py-3 text-sm font-semibold text-background disabled:opacity-40">
          {claimed ? `Next reward in ${left}` : "Claim +50 coins"}
        </button>
      </section>
      {msg && <p className="text-center text-sm text-muted-foreground">{msg}</p>}
      <TradingPanel me={me} owned={owned} balance={w.coins} owner={owner} refresh={() => { void load(); }} />
      {SECTIONS.map(([slot, title]) => (
        <section key={slot} className="glass-strong rounded-2xl p-5">
          <h3 className="mb-3 font-semibold">{title}</h3>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {ITEMS.filter((i) => i.slot === slot).map((i) => {
              const has = owned.includes(i.id), on = equipped[slot] === i.id;
              return (
                <div key={i.id} className="flex flex-col items-center gap-2 rounded-xl border border-glass-border bg-glass p-3 text-center">
                  <div className="flex h-12 items-center justify-center">
                    {slot === "name" ? <span className={`font-bold ${i.cls}`}>Astral</span>
                      : slot === "frame" ? <div className={`h-10 w-10 rounded-full bg-accent ${i.cls}`} />
                      : <span className="text-3xl">{i.emoji}</span>}
                  </div>
                  <p className="text-xs font-semibold">{i.label}</p>
                  {!has ? (
                    <button onClick={() => run(supabase.rpc("buy_item", { _item: i.id }), `Bought ${i.label}!`)} disabled={w.coins < i.price}
                      className="flex items-center gap-1 rounded-lg bg-accent px-3 py-1 text-xs disabled:opacity-40"><Coins className="h-3 w-3" />{i.price}</button>
                  ) : (
                    <button onClick={() => run(supabase.rpc("equip_item", { _slot: slot, _item: (on ? null : i.id) as string }), on ? "Unequipped" : "Equipped!")}
                      className={`flex items-center gap-1 rounded-lg px-3 py-1 text-xs ${on ? "bg-foreground text-background" : "bg-accent"}`}>{on ? <><Check className="h-3 w-3" />Equipped</> : "Equip"}</button>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );
}
