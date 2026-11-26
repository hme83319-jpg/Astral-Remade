import { fxClass } from "@/lib/shop";
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import type { Session } from "@supabase/supabase-js";
import { Hash, LogOut, Trash2, Send, Plus, Pencil, Settings2, X, Lock } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable/index";
import { Avatar } from "@/components/Avatar";

type Channel = { id: string; name: string; admin_only_post: boolean };
type CRole = { id: string; name: string; color: string; perm_manage_channels: boolean; perm_delete_messages: boolean; perm_ban: boolean; perm_mute: boolean; perm_post_locked: boolean };
const PERMS = [["perm_manage_channels","Manage channels"],["perm_delete_messages","Delete messages"],["perm_ban","Ban members"],["perm_mute","Mute members"],["perm_post_locked","Post in locked channels"]] as const;
type Message = { id: string; channel_id: string; user_id: string; content: string; created_at: string };

function AuthCard() {
  const [mode, setMode] = useState<"in" | "up">("in");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [username, setUsername] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true); setMsg(null);
    const res = mode === "in"
      ? await supabase.auth.signInWithPassword({ email, password })
      : await supabase.auth.signUp({ email, password, options: { emailRedirectTo: window.location.origin, data: { username } } });
    setBusy(false);
    if (res.error) return setMsg(res.error.message);
    if (mode === "up" && !res.data.session) setMsg("Check your email to confirm your account.");
  };
  const google = async () => {
    const r = await lovable.auth.signInWithOAuth("google", { redirect_uri: window.location.origin });
    if (r.error) setMsg(r.error.message);
  };
  const input = "w-full rounded-lg border border-glass-border bg-glass-strong px-3 py-2 text-sm outline-none placeholder:text-muted-foreground";

  return (
    <div className="glass-strong mx-auto mt-10 w-full max-w-sm rounded-2xl p-6">
      <h2 className="text-xl font-semibold">{mode === "in" ? "Sign in to chat" : "Create an account"}</h2>
      <form onSubmit={submit} className="mt-4 space-y-3">
        {mode === "up" && <input required className={input} placeholder="Username" value={username} onChange={(e) => setUsername(e.target.value)} pattern="[a-zA-Z0-9_.\-]{2,32}" />}
        <input required type="email" className={input} placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} />
        <input required type="password" minLength={6} className={input} placeholder="Password" value={password} onChange={(e) => setPassword(e.target.value)} />
        <button disabled={busy} className="w-full rounded-lg bg-primary py-2 text-sm font-medium text-primary-foreground disabled:opacity-50">
          {mode === "in" ? "Sign in" : "Sign up"}
        </button>
      </form>
      <button onClick={google} className="mt-2 w-full rounded-lg border border-glass-border py-2 text-sm hover:bg-accent">Continue with Google</button>
      {msg && <p className="mt-3 text-xs text-muted-foreground">{msg}</p>}
      <button onClick={() => setMode(mode === "in" ? "up" : "in")} className="mt-4 text-xs text-muted-foreground hover:text-foreground">
        {mode === "in" ? "No account? Sign up" : "Have an account? Sign in"}
      </button>
    </div>
  );
}

function Tag({ label, color }: { label: string; color?: string }) {
  if (!color) return <span className="rounded bg-badge-admin px-1.5 py-0.5 text-[10px] font-semibold text-badge-admin-foreground">{label}</span>;
  return <span className="rounded border px-1.5 py-0.5 text-[10px] font-semibold" style={{ borderColor: color, color }}>{label}</span>;
}

function RolesPanel({ roles, onClose, reload }: { roles: CRole[]; onClose: () => void; reload: () => void }) {
  const [err, setErr] = useState<string | null>(null);
  const [name, setName] = useState("");
  const add = async () => {
    if (!name.trim()) return;
    const { error } = await supabase.from("custom_roles").insert({ name: name.trim() });
    if (error) setErr(error.message); else { setName(""); reload(); }
  };
  const patch = async (id: string, p: Partial<CRole>) => {
    const { error } = await supabase.from("custom_roles").update(p).eq("id", id);
    if (error) setErr(error.message); else reload();
  };
  const del = async (id: string) => { const { error } = await supabase.from("custom_roles").delete().eq("id", id); if (error) setErr(error.message); else reload(); };
  return (
    <div className="absolute inset-0 z-20 overflow-y-auto bg-background/90 p-6 backdrop-blur">
      <div className="mx-auto max-w-xl space-y-3">
        <div className="flex items-center justify-between"><h3 className="text-lg font-semibold">Roles</h3><button onClick={onClose}><X className="h-4 w-4" /></button></div>
        <div className="flex gap-2">
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="New role name" maxLength={32} className="flex-1 rounded-lg border border-glass-border bg-glass-strong px-3 py-2 text-sm outline-none" />
          <button onClick={add} className="rounded-lg bg-primary px-3 text-sm text-primary-foreground">Create</button>
        </div>
        {err && <p className="text-xs text-destructive">{err}</p>}
        {roles.map((r) => (
          <div key={r.id} className="glass-strong space-y-2 rounded-xl p-3">
            <div className="flex items-center gap-2">
              <input type="color" value={r.color} onChange={(e) => patch(r.id, { color: e.target.value })} className="h-6 w-6 bg-transparent" />
              <input defaultValue={r.name} maxLength={32} onBlur={(e) => e.target.value.trim() && e.target.value !== r.name && patch(r.id, { name: e.target.value.trim() })}
                className="flex-1 bg-transparent text-sm font-semibold outline-none" style={{ color: r.color }} />
              <button title="Delete role" onClick={() => del(r.id)} className="text-muted-foreground hover:text-destructive"><Trash2 className="h-4 w-4" /></button>
            </div>
            <div className="grid grid-cols-2 gap-1 text-xs">
              {PERMS.map(([k, label]) => (
                <label key={k} className="flex items-center gap-2"><input type="checkbox" checked={r[k]} onChange={(e) => patch(r.id, { [k]: e.target.checked })} />{label}</label>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function Workspace({ session }: { session: Session }) {
  const me = session.user.id;
  const [channels, setChannels] = useState<Channel[]>([]);
  const [active, setActive] = useState<string | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [names, setNames] = useState<Record<string, string>>({});
  const [avatars, setAvatars] = useState<Record<string, string | null>>({});
  const [fx, setFx] = useState<Record<string, { name_fx: string | null; frame_fx: string | null }>>({});
  const [owners, setOwners] = useState<string[]>([]);
  const [croles, setCroles] = useState<CRole[]>([]);
  const [assign, setAssign] = useState<Record<string, string[]>>({});
  const [mutes, setMutes] = useState<Record<string, string>>({});
  const [bans, setBans] = useState<string[]>([]);
  const [banned, setBanned] = useState(false);
  const [online, setOnline] = useState<string[]>([]);
  const [text, setText] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [panel, setPanel] = useState(false);
  const [menu, setMenu] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement>(null);

  const loadPeople = async () => {
    const [{ data: p }, { data: r }, { data: cr }, { data: mr }, { data: mu }, { data: bn }, { data: wl }] = await Promise.all([
      supabase.from("profiles").select("id, username, display_name, avatar_url"),
      supabase.from("user_roles").select("user_id, role").eq("role", "admin"),
      supabase.from("custom_roles").select("*").order("created_at"),
      supabase.from("member_roles").select("user_id, role_id"),
      supabase.from("mutes").select("user_id, until"),
      supabase.from("bans").select("user_id"),
      supabase.from("wallets").select("user_id, name_fx, frame_fx"),
    ]);
    setNames(Object.fromEntries((p ?? []).map((x) => [x.id, x.display_name || x.username])));
    setAvatars(Object.fromEntries((p ?? []).map((x) => [x.id, x.avatar_url])));
    setOwners((r ?? []).map((x) => x.user_id));
    setFx(Object.fromEntries(((wl ?? []) as { user_id: string; name_fx: string | null; frame_fx: string | null }[]).map((x) => [x.user_id, x])));
    setCroles(cr ?? []);
    const a: Record<string, string[]> = {};
    (mr ?? []).forEach((x) => { (a[x.user_id] ??= []).push(x.role_id); });
    setAssign(a);
    setMutes(Object.fromEntries((mu ?? []).filter((x) => new Date(x.until) > new Date()).map((x) => [x.user_id, x.until])));
    setBans((bn ?? []).map((x) => x.user_id));
    setBanned((bn ?? []).some((x) => x.user_id === me));
  };
  const loadChannels = async () => {
    const { data } = await supabase.from("channels").select("*").order("created_at");
    setChannels(data ?? []);
    setActive((cur) => (cur && data?.some((c) => c.id === cur) ? cur : data?.[0]?.id ?? null));
  };

  useEffect(() => { loadChannels(); loadPeople(); }, []);

  useEffect(() => {
    if (!active) return;
    supabase.from("messages").select("*").eq("channel_id", active).order("created_at").limit(200)
      .then(({ data }) => setMessages(data ?? []));
    const ch = supabase.channel(`msgs-${active}-${Math.random().toString(36).slice(2)}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "messages", filter: `channel_id=eq.${active}` }, (p) => {
        const m = p.new as Message;
        setMessages((prev) => (prev.some((x) => x.id === m.id) ? prev : [...prev, m]));
        setNames((n) => { if (!n[m.user_id]) loadPeople(); return n; });
      })
      .on("postgres_changes", { event: "DELETE", schema: "public", table: "messages" }, (p) => {
        setMessages((prev) => prev.filter((x) => x.id !== (p.old as Message).id));
      })
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [active]);

  useEffect(() => {
    const room = supabase.channel("astral-online", { config: { presence: { key: me } } });
    room.on("presence", { event: "sync" }, () => setOnline(Object.keys(room.presenceState())))
      .subscribe((s) => { if (s === "SUBSCRIBED") room.track({ at: Date.now() }); });
    return () => { supabase.removeChannel(room); };
  }, [me]);

  useEffect(() => { endRef.current?.scrollIntoView({ behavior: "smooth" }); }, [messages]);

  // UI-only checks; the database enforces the real rules.
  const isOwner = owners.includes(me);
  const myRoles = croles.filter((r) => assign[me]?.includes(r.id));
  const can = (k: (typeof PERMS)[number][0]) => isOwner || myRoles.some((r) => r[k]);
  const channel = channels.find((c) => c.id === active);
  const muted = !!mutes[me];
  const canPost = channel && !muted && (!channel.admin_only_post || can("perm_post_locked"));
  const topRole = (uid: string) => croles.find((r) => assign[uid]?.includes(r.id));

  const send = async (e: FormEvent) => {
    e.preventDefault();
    const content = text.trim();
    if (!content || !active) return;
    setText(""); setErr(null);
    const { data, error } = await supabase.from("messages").insert({ channel_id: active, user_id: me, content }).select().single();
    if (error) return setErr(error.message);
    setMessages((prev) => (prev.some((x) => x.id === data.id) ? prev : [...prev, data]));
  };
  const run = async (p: PromiseLike<{ error: { message: string } | null }>) => { const { error } = await p; if (error) setErr(error.message); else { setErr(null); loadPeople(); } };
  const remove = async (id: string) => {
    const { error } = await supabase.from("messages").delete().eq("id", id);
    if (error) setErr(error.message); else setMessages((p) => p.filter((m) => m.id !== id));
  };
  const addChannel = async () => {
    const name = prompt("Channel name")?.trim().toLowerCase().replace(/\s+/g, "-");
    if (!name) return;
    const { error } = await supabase.from("channels").insert({ name });
    if (error) setErr(error.message); else loadChannels();
  };
  const editChannel = async (c: Channel) => {
    const name = prompt("Rename channel (leave empty to delete)", c.name);
    if (name === null) return;
    const n = name.trim().toLowerCase().replace(/\s+/g, "-");
    const { error } = n
      ? await supabase.from("channels").update({ name: n }).eq("id", c.id)
      : confirm(`Delete #${c.name} and its messages?`) ? await supabase.from("channels").delete().eq("id", c.id) : { error: null };
    if (error) setErr(error.message); else loadChannels();
  };
  const toggleLock = async (c: Channel) => {
    const { error } = await supabase.from("channels").update({ admin_only_post: !c.admin_only_post }).eq("id", c.id);
    if (error) setErr(error.message); else loadChannels();
  };
  const mute = (uid: string, mins: number) => run(supabase.from("mutes").upsert({ user_id: uid, until: new Date(Date.now() + mins * 60000).toISOString(), muted_by: me }));

  const people = useMemo(() => Object.keys(names).sort((a, b) => Number(online.includes(b)) - Number(online.includes(a))), [names, online]);
  const anyMod = can("perm_ban") || can("perm_mute") || isOwner;

  if (banned) return <div className="glass-strong mx-auto mt-10 max-w-sm rounded-2xl p-6 text-center"><h2 className="text-lg font-semibold">You've been banned from chat.</h2>
    <button onClick={() => supabase.auth.signOut()} className="mt-4 text-xs text-muted-foreground">Sign out</button></div>;

  const smallBtn = "rounded border border-glass-border px-2 py-1 text-[11px] hover:bg-accent";

  return (
    <div className="glass-strong relative flex h-[calc(100vh-6rem)] overflow-hidden rounded-2xl">
      {panel && isOwner && <RolesPanel roles={croles} onClose={() => setPanel(false)} reload={loadPeople} />}
      <aside className="flex w-48 flex-col border-r border-glass-border p-3">
        <div className="mb-2 flex items-center justify-between px-2">
          <p className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">Channels</p>
          <div className="flex gap-1 text-muted-foreground">
            {isOwner && <button title="Manage roles" onClick={() => setPanel(true)} className="hover:text-foreground"><Settings2 className="h-3.5 w-3.5" /></button>}
            {can("perm_manage_channels") && <button title="Add channel" onClick={addChannel} className="hover:text-foreground"><Plus className="h-3.5 w-3.5" /></button>}
          </div>
        </div>
        {channels.map((c) => (
          <div key={c.id} className={`group flex items-center gap-2 rounded-lg px-2 py-1.5 text-sm transition-colors ${active === c.id ? "bg-accent" : "text-muted-foreground hover:bg-accent hover:text-foreground"}`}>
            <button onClick={() => setActive(c.id)} className="flex min-w-0 flex-1 items-center gap-2">
              {c.admin_only_post ? <Lock className="h-3.5 w-3.5" /> : <Hash className="h-3.5 w-3.5" />}<span className="truncate">{c.name}</span>
            </button>
            {can("perm_manage_channels") && <>
              <button title={c.admin_only_post ? "Unlock posting" : "Lock posting"} onClick={() => toggleLock(c)} className="opacity-0 group-hover:opacity-100"><Lock className="h-3 w-3" /></button>
              <button title="Edit channel" onClick={() => editChannel(c)} className="opacity-0 group-hover:opacity-100"><Pencil className="h-3 w-3" /></button>
            </>}
          </div>
        ))}
        <div className="mt-auto flex items-center justify-between rounded-lg bg-muted/50 px-2 py-2 text-xs">
          <span className="truncate">@{names[me] ?? "…"}</span>
          <button title="Sign out" onClick={() => supabase.auth.signOut()} className="text-muted-foreground hover:text-foreground"><LogOut className="h-3.5 w-3.5" /></button>
        </div>
      </aside>

      <section className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center gap-2 border-b border-glass-border px-4 py-3 text-sm font-semibold">
          <Hash className="h-4 w-4 text-muted-foreground" />{channel?.name}
        </header>
        <div className="flex-1 space-y-3 overflow-y-auto p-4">
          {messages.map((m) => {
            const r = topRole(m.user_id);
            return (
              <div key={m.id} className="group flex gap-3">
                <div className={`h-8 w-8 shrink-0 ${fxClass(fx[m.user_id]?.frame_fx)}`}><Avatar path={avatars[m.user_id]} name={names[m.user_id] ?? "?"} /></div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 text-xs">
                    <span className={`font-semibold ${fxClass(fx[m.user_id]?.name_fx)}`} style={r && !fx[m.user_id]?.name_fx ? { color: r.color } : undefined}>{names[m.user_id] ?? "unknown"}</span>
                    {owners.includes(m.user_id) ? <Tag label="Owner" /> : r && <Tag label={r.name} color={r.color} />}
                    <span className="text-muted-foreground">{new Date(m.created_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</span>
                  </div>
                  <p className="whitespace-pre-wrap break-words text-sm">{m.content}</p>
                </div>
                {(m.user_id === me || can("perm_delete_messages")) && (
                  <button title="Delete message" onClick={() => remove(m.id)} className="opacity-0 transition-opacity group-hover:opacity-100 text-muted-foreground hover:text-destructive">
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
              </div>
            );
          })}
          <div ref={endRef} />
        </div>
        {err && <p className="px-4 text-xs text-destructive">{err}</p>}
        <form onSubmit={send} className="m-3 flex items-center gap-2 rounded-xl border border-glass-border bg-glass-strong px-3 py-2">
          <input disabled={!canPost} value={text} onChange={(e) => setText(e.target.value)} maxLength={2000}
            placeholder={muted ? `You're muted until ${new Date(mutes[me]!).toLocaleTimeString()}` : canPost ? `Message #${channel?.name ?? ""}` : "This channel is locked"}
            className="flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground disabled:cursor-not-allowed" />
          <button disabled={!canPost} className="text-muted-foreground hover:text-foreground disabled:opacity-40"><Send className="h-4 w-4" /></button>
        </form>
      </section>

      <aside className="w-56 overflow-y-auto border-l border-glass-border p-3">
        <p className="mb-2 px-2 text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">Members — {online.length} online</p>
        {people.map((uid) => {
          const r = topRole(uid);
          const target = uid !== me && !owners.includes(uid);
          return (
            <div key={uid} className="rounded-lg px-2 py-1.5 text-sm">
              <button disabled={!anyMod || !target} onClick={() => setMenu(menu === uid ? null : uid)} className="flex w-full items-center gap-2 text-left">
                <span className={`h-2 w-2 shrink-0 rounded-full ${online.includes(uid) ? "bg-status-online" : "bg-muted"}`} />
                <div className={`h-6 w-6 shrink-0 ${fxClass(fx[uid]?.frame_fx)}`}><Avatar path={avatars[uid]} name={names[uid] ?? "?"} className="h-6 w-6 text-[10px]" /></div>
                <span className={`truncate ${online.includes(uid) ? "" : "text-muted-foreground"} ${bans.includes(uid) ? "line-through" : ""}`} style={r ? { color: r.color } : undefined}>{names[uid]}</span>
                {owners.includes(uid) ? <Tag label="Owner" /> : r && <Tag label={r.name} color={r.color} />}
              </button>
              {menu === uid && (
                <div className="mt-2 space-y-2 rounded-lg bg-muted/50 p-2">
                  {isOwner && croles.length > 0 && <div className="space-y-1 text-xs">
                    {croles.map((cr) => {
                      const has = assign[uid]?.includes(cr.id);
                      return <label key={cr.id} className="flex items-center gap-2"><input type="checkbox" checked={!!has}
                        onChange={() => run(has ? supabase.from("member_roles").delete().eq("user_id", uid).eq("role_id", cr.id) : supabase.from("member_roles").insert({ user_id: uid, role_id: cr.id }))} />
                        <span style={{ color: cr.color }}>{cr.name}</span></label>;
                    })}
                  </div>}
                  {can("perm_mute") && <div className="flex flex-wrap gap-1">
                    {mutes[uid] ? <button className={smallBtn} onClick={() => run(supabase.from("mutes").delete().eq("user_id", uid))}>Unmute</button>
                      : [[10, "10m"], [60, "1h"], [1440, "1d"]].map(([m, l]) => <button key={l} className={smallBtn} onClick={() => mute(uid, m as number)}>Mute {l}</button>)}
                  </div>}
                  {can("perm_ban") && (bans.includes(uid)
                    ? <button className={smallBtn} onClick={() => run(supabase.from("bans").delete().eq("user_id", uid))}>Unban</button>
                    : <button className={`${smallBtn} text-destructive`} onClick={() => confirm(`Ban ${names[uid]}?`) && run(supabase.from("bans").insert({ user_id: uid, banned_by: me }))}>Ban</button>)}
                </div>
              )}
            </div>
          );
        })}
      </aside>
    </div>
  );
}

export function ChatView() {
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    supabase.auth.getSession().then(({ data }) => { setSession(data.session); setReady(true); });
    return () => sub.subscription.unsubscribe();
  }, []);
  if (!ready) return null;
  return session ? <Workspace key={session.user.id} session={session} /> : <AuthCard />;
}
