import { fxClass } from "@/lib/shop";
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import type { Session } from "@supabase/supabase-js";
import { Hash, LogOut, Trash2, Send, Plus, Pencil, Settings2, X, Lock, Menu, Users, Volume2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable/index";
import { Avatar } from "@/components/Avatar";
import { RoleName } from "@/components/RoleName";
import { RoleAppearanceEditor } from "@/components/RoleAppearanceEditor";
import { resolveNameAppearance, type RoleAppearance } from "@/lib/role-appearance";
import { Button } from "@/components/ui/button";
import { groupChatMembers } from "@/lib/chat-members";
import { OwnerRoleEditor, type OwnerAppearance } from "@/components/OwnerRoleEditor";
import { VoiceChannel } from "@/components/VoiceChannel";

type Channel = { id: string; name: string; admin_only_post: boolean; kind: string };
type CRole = RoleAppearance & { id: string; name: string; perm_manage_channels: boolean; perm_delete_messages: boolean; perm_ban: boolean; perm_mute: boolean; perm_post_locked: boolean };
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

function RolesPanel({ roles, ownerRole, onClose, reload }: { roles: CRole[]; ownerRole: OwnerAppearance | null; onClose: () => void; reload: () => void }) {
  const [err, setErr] = useState<string | null>(null);
  const [name, setName] = useState("");
  const add = async () => {
    if (!name.trim()) return;
    const { error } = await supabase.from("custom_roles").insert({ name: name.trim() });
    if (error) setErr(error.message); else { setName(""); reload(); }
  };
  const patch = async (id: string, p: Partial<CRole>) => {
    const { error } = await supabase.from("custom_roles").update(p).eq("id", id);
    if (error) { setErr(error.message); return false; }
    setErr(null); reload(); return true;
  };
  const del = async (id: string) => { const { error } = await supabase.from("custom_roles").delete().eq("id", id); if (error) setErr(error.message); else reload(); };
  return (
    <div role="dialog" aria-label="Roles" className="absolute inset-0 z-40 overflow-y-auto bg-background/90 p-4 backdrop-blur sm:p-6">
      <div className="mx-auto max-w-xl space-y-3">
        <div className="flex items-center justify-between"><h3 className="text-lg font-semibold">Roles</h3><Button variant="ghost" size="icon" aria-label="Close roles" onClick={onClose}><X className="h-4 w-4" /></Button></div>
        {ownerRole && <OwnerRoleEditor role={ownerRole} reload={reload} />}
        <div className="flex gap-2">
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="New role name" maxLength={32} className="min-w-0 flex-1 rounded-lg border border-glass-border bg-glass-strong px-3 py-2 text-sm outline-none" />
          <Button onClick={add}>Create</Button>
        </div>
        {err && <p className="text-xs text-destructive">{err}</p>}
        {roles.map((r) => (
          <div key={r.id} className="space-y-2 rounded-lg border border-glass-border p-3">
            <div className="flex items-center gap-2">
              <input defaultValue={r.name} maxLength={32} onBlur={(e) => e.target.value.trim() && e.target.value !== r.name && patch(r.id, { name: e.target.value.trim() })}
                aria-label="Role name" className="min-w-0 flex-1 bg-transparent text-sm font-semibold outline-none" />
              <Button variant="ghost" size="icon" title="Delete role" aria-label={`Delete ${r.name} role`} onClick={() => del(r.id)} className="text-muted-foreground hover:text-destructive"><Trash2 className="h-4 w-4" /></Button>
            </div>
            <RoleAppearanceEditor role={r} save={(appearance) => patch(r.id, appearance)} />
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
  const [ownerRole, setOwnerRole] = useState<OwnerAppearance | null>(null);
  const [newChannel, setNewChannel] = useState(false);
  const [channelName, setChannelName] = useState("");
  const [channelKind, setChannelKind] = useState<"text" | "voice">("text");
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
  const [showCh, setShowCh] = useState(false);
  const [showMem, setShowMem] = useState(false);
  const [showBans, setShowBans] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);

  const loadPeople = async () => {
    const [{ data: p }, { data: r }, { data: cr }, { data: mr }, { data: mu }, { data: bn }, { data: wl }, { data: appearance }] = await Promise.all([
      supabase.from("profiles").select("id, username, display_name, avatar_url"),
      supabase.from("user_roles").select("user_id, role").eq("role", "admin"),
      supabase.from("custom_roles").select("*").order("created_at"),
      supabase.from("member_roles").select("user_id, role_id"),
      supabase.from("mutes").select("user_id, until"),
      supabase.from("bans").select("user_id"),
      supabase.from("wallets").select("user_id, name_fx, frame_fx"),
      supabase.from("owner_role_settings").select("*").eq("id", true).single(),
    ]);
    setOwnerRole(appearance);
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
    const refresh = () => { void loadPeople(); void loadChannels(); };
    const timer = window.setInterval(refresh, 15000);
    window.addEventListener("focus", refresh);
    return () => { window.clearInterval(timer); window.removeEventListener("focus", refresh); };
  }, [me]);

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
  const canPost = channel && channel.kind !== "voice" && !muted && (!channel.admin_only_post || can("perm_post_locked"));
  const topRole = (uid: string) => croles.find((r) => assign[uid]?.includes(r.id));
  const memberName = (uid: string, className = "") => {
    const role = topRole(uid);
    const appearance = resolveNameAppearance(role, owners.includes(uid), fx[uid]?.name_fx, ownerRole ?? undefined);
    return <RoleName appearance={appearance.role} title={owners.includes(uid) ? ownerRole?.name ?? "Owner" : role?.name} className={`${className} ${fxClass(appearance.shopEffect)}`}>{names[uid] ?? "unknown"}</RoleName>;
  };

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
  const addChannel = async (event: FormEvent) => {
    event.preventDefault();
    const name = channelName.trim().toLowerCase().replace(/\s+/g, "-");
    if (!name) return;
    const { data, error } = await supabase.from("channels").insert({ name, kind: channelKind }).select().single();
    if (error) setErr(error.message); else { setErr(null); setNewChannel(false); setChannelName(""); await loadChannels(); setActive(data.id); setShowCh(false); }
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

  const memberGroups = useMemo(() => groupChatMembers(names, bans, owners, croles, assign, online, ownerRole ?? undefined), [names, bans, owners, croles, assign, online, ownerRole]);
  const onlineCount = memberGroups.flatMap((group) => group.members).filter((id) => online.includes(id)).length;
  const anyMod = can("perm_ban") || can("perm_mute") || isOwner;

  if (banned) return <div className="glass-strong mx-auto mt-10 max-w-sm rounded-2xl p-6 text-center"><h2 className="text-lg font-semibold">You've been banned from chat.</h2>
    <button onClick={() => supabase.auth.signOut()} className="mt-4 text-xs text-muted-foreground">Sign out</button></div>;

  const smallBtn = "rounded border border-glass-border px-2 py-1 text-[11px] hover:bg-accent";

  const pick = (id: string) => { setActive(id); setShowCh(false); };
  const day = (d: string) => new Date(d).toDateString();
  const drawer = (on: boolean, side: "l" | "r") => `${on ? "translate-x-0" : side === "l" ? "-translate-x-full" : "translate-x-full"} absolute inset-y-0 ${side === "l" ? "left-0" : "right-0"} z-30 transition-transform duration-200 md:static md:translate-x-0`;

  return (
    <div className="glass-strong relative flex h-[calc(100dvh-7rem)] overflow-hidden rounded-2xl md:h-[calc(100vh-6rem)]">
      {panel && isOwner && <RolesPanel roles={croles} ownerRole={ownerRole} onClose={() => setPanel(false)} reload={loadPeople} />}
      {newChannel && can("perm_manage_channels") && <div role="dialog" aria-label="Create channel" className="absolute inset-0 z-40 flex items-start justify-center bg-background/90 p-4 pt-10 backdrop-blur"><form onSubmit={addChannel} className="w-full max-w-sm space-y-4 rounded-lg border border-glass-border bg-background p-4">
        <div className="flex items-center justify-between"><h3 className="font-semibold">Create channel</h3><Button type="button" variant="ghost" size="icon" aria-label="Close create channel" onClick={() => setNewChannel(false)}><X /></Button></div>
        <label className="block text-sm">Channel name<input required aria-label="Channel name" maxLength={64} value={channelName} onChange={(event) => setChannelName(event.target.value)} className="mt-1 w-full rounded-md border border-glass-border bg-muted px-3 py-2 outline-none" /></label>
        <fieldset className="flex flex-wrap gap-4 text-sm"><legend className="mb-2">Channel type</legend><label className="flex items-center gap-2"><input type="radio" name="kind" checked={channelKind === "text"} onChange={() => setChannelKind("text")} /><Hash className="h-4 w-4" />Text</label><label className="flex items-center gap-2"><input type="radio" name="kind" checked={channelKind === "voice"} onChange={() => setChannelKind("voice")} /><Volume2 className="h-4 w-4" />Voice</label></fieldset>
        {err && <p role="alert" className="text-xs text-destructive">{err}</p>}<Button type="submit" className="w-full">Create channel</Button>
      </form></div>}
      {(showCh || showMem) && <div className="absolute inset-0 z-20 bg-background/60 md:hidden" onClick={() => { setShowCh(false); setShowMem(false); }} />}
      <aside className={`${drawer(showCh, "l")} flex w-60 shrink-0 flex-col border-r border-glass-border bg-background/95 md:w-56 md:bg-background/30`}>
        <div className="flex h-12 items-center border-b border-glass-border px-4 font-semibold">Astral</div>
        <div className="flex-1 overflow-y-auto p-2">
          <div className="mb-1 mt-2 flex items-center justify-between px-2">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Text channels</p>
            <div className="flex gap-2 text-muted-foreground">
              {isOwner && <Button variant="ghost" size="icon" aria-label="Manage roles" title="Manage roles" onClick={() => setPanel(true)} className="h-7 w-7"><Settings2 className="h-4 w-4" /></Button>}
              {can("perm_manage_channels") && <Button variant="ghost" size="icon" aria-label="Add channel" title="Add channel" onClick={() => { setChannelKind("text"); setErr(null); setNewChannel(true); }} className="h-7 w-7"><Plus className="h-4 w-4" /></Button>}
            </div>
          </div>
          {(["text", "voice"] as const).map((kind) => <div key={kind}>
          {kind === "voice" && <p className="mb-1 mt-4 px-2 text-[11px] font-semibold uppercase text-muted-foreground">Voice channels</p>}
          {channels.filter((c) => c.kind === kind).map((c) => (
            <div key={c.id} className={`group flex items-center gap-2 rounded-md px-2 py-2 text-[15px] transition-colors md:py-1.5 md:text-sm ${active === c.id ? "bg-accent text-foreground" : "text-muted-foreground hover:bg-accent/60 hover:text-foreground"}`}>
              <button onClick={() => pick(c.id)} className="flex min-w-0 flex-1 items-center gap-2">
                {c.kind === "voice" ? <Volume2 className="h-4 w-4 shrink-0" /> : c.admin_only_post ? <Lock className="h-4 w-4 shrink-0" /> : <Hash className="h-4 w-4 shrink-0" />}<span className="truncate">{c.name}</span>
              </button>
              {can("perm_manage_channels") && <>
                {c.kind !== "voice" && <button title={c.admin_only_post ? "Unlock posting" : "Lock posting"} onClick={() => toggleLock(c)} className="md:opacity-0 md:group-hover:opacity-100"><Lock className="h-3.5 w-3.5" /></button>}
                <button title="Edit channel" onClick={() => editChannel(c)} className="md:opacity-0 md:group-hover:opacity-100"><Pencil className="h-3.5 w-3.5" /></button>
              </>}
            </div>
          ))}</div>)}
        </div>
        <div className="flex items-center gap-2 border-t border-glass-border bg-background/40 px-2 py-2">
          <div className={`relative h-8 w-8 shrink-0 ${fxClass(fx[me]?.frame_fx)}`}>
            <Avatar path={avatars[me]} name={names[me] ?? "?"} />
            <span className="absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-background bg-status-online" />
          </div>
          <div className="min-w-0 flex-1 leading-tight">
            <p className="truncate text-sm font-semibold">{memberName(me)}</p>
            <p className="text-[11px] text-muted-foreground">Online</p>
          </div>
          <button title="Sign out" onClick={() => supabase.auth.signOut()} className="p-1 text-muted-foreground hover:text-foreground"><LogOut className="h-4 w-4" /></button>
        </div>
      </aside>

      <section className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-12 shrink-0 items-center gap-2 border-b border-glass-border px-3 font-semibold">
          <button aria-label="Channels" onClick={() => setShowCh(true)} className="rounded-md p-1 text-muted-foreground hover:bg-accent md:hidden"><Menu className="h-5 w-5" /></button>
          {channel?.kind === "voice" ? <Volume2 className="h-5 w-5 text-muted-foreground" /> : <Hash className="h-5 w-5 text-muted-foreground" />}<span className="truncate">{channel?.name}</span>
          <button aria-label="Members" onClick={() => setShowMem(true)} className="ml-auto rounded-md p-1 text-muted-foreground hover:bg-accent lg:hidden"><Users className="h-5 w-5" /></button>
        </header>
        {channel?.kind === "voice" ? <VoiceChannel key={channel.id} channelId={channel.id} name={channel.name} names={names} blocked={muted} /> : <>
        <div className="flex-1 overflow-y-auto py-3">
          {channel && <div className="px-4 pb-4">
            <div className="flex h-14 w-14 items-center justify-center rounded-full bg-accent"><Hash className="h-8 w-8" /></div>
            <h3 className="mt-2 text-2xl font-bold">Welcome to #{channel.name}!</h3>
            <p className="text-sm text-muted-foreground">This is the start of the #{channel.name} channel.</p>
          </div>}
          {messages.map((m, i) => {
            const prev = messages[i - 1];
            const newDay = !prev || day(prev.created_at) !== day(m.created_at);
            const grouped = !newDay && prev?.user_id === m.user_id && new Date(m.created_at).getTime() - new Date(prev.created_at).getTime() < 5 * 60000;
            const time = new Date(m.created_at).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
            return (
              <div key={m.id}>
                {newDay && <div className="my-3 flex items-center gap-3 px-4 text-[11px] font-semibold text-muted-foreground"><div className="h-px flex-1 bg-glass-border" />{new Date(m.created_at).toLocaleDateString([], { month: "long", day: "numeric", year: "numeric" })}<div className="h-px flex-1 bg-glass-border" /></div>}
                <div className={`group relative flex gap-3 px-4 hover:bg-accent/40 ${grouped ? "py-0.5" : "mt-3 py-0.5"}`}>
                  {grouped
                    ? <span className="w-10 shrink-0 pt-1 text-right text-[10px] text-muted-foreground opacity-0 group-hover:opacity-100">{time}</span>
                    : <div className={`h-10 w-10 shrink-0 ${fxClass(fx[m.user_id]?.frame_fx)}`}><Avatar path={avatars[m.user_id]} name={names[m.user_id] ?? "?"} className="h-10 w-10" /></div>}
                  <div className="min-w-0 flex-1">
                    {!grouped && <div className="flex flex-wrap items-baseline gap-x-2">
                      {memberName(m.user_id, "min-w-0 break-words font-semibold")}
                      <span className="text-[11px] text-muted-foreground">{time}</span>
                    </div>}
                    <p className="whitespace-pre-wrap break-words text-[15px] leading-snug">{m.content}</p>
                  </div>
                  {(m.user_id === me || can("perm_delete_messages")) && (
                    <button title="Delete message" onClick={() => remove(m.id)} className="glass absolute -top-3 right-4 rounded-md p-1 text-muted-foreground opacity-0 transition-opacity hover:text-destructive group-hover:opacity-100">
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
          <div ref={endRef} />
        </div>
        {err && <p className="px-4 text-xs text-destructive">{err}</p>}
        <form onSubmit={send} className="m-3 mt-1 flex items-center gap-2 rounded-lg bg-muted/70 px-4 py-2.5">
          <input disabled={!canPost} value={text} onChange={(e) => setText(e.target.value)} maxLength={2000}
            placeholder={muted && mutes[me] ? `You're muted until ${new Date(mutes[me]).toLocaleTimeString()}` : canPost ? `Message #${channel?.name ?? ""}` : "This channel is locked"}
            className="min-w-0 flex-1 bg-transparent text-[15px] outline-none placeholder:text-muted-foreground disabled:cursor-not-allowed" />
          <button aria-label="Send" disabled={!canPost || !text.trim()} className="text-muted-foreground hover:text-foreground disabled:opacity-40"><Send className="h-5 w-5" /></button>
        </form></>}
      </section>

      <aside className={`${drawer(showMem, "r").replace("md:static md:translate-x-0", "lg:static lg:translate-x-0")} w-60 shrink-0 overflow-y-auto border-l border-glass-border bg-background/95 p-3 lg:bg-background/30`}>
        <div className="mb-2 flex items-center justify-between px-2">
          <p className="text-[11px] font-semibold uppercase text-muted-foreground">Members — {onlineCount} online</p>
          <Button variant="ghost" size="icon" aria-label="Close members" onClick={() => setShowMem(false)} className="h-7 w-7 lg:hidden"><X className="h-4 w-4" /></Button>
        </div>
        {memberGroups.map((group) => <section key={group.id} aria-label={`${group.name} members`} className="mb-4">
          <h3 className="mb-1 px-2 text-[11px] font-semibold uppercase"><RoleName appearance={group.appearance}>{group.name}</RoleName><span className="text-muted-foreground"> — {group.members.length}</span></h3>
        {group.members.map((uid) => {
          const target = uid !== me && !owners.includes(uid);
          return (
            <div key={uid} className="rounded-md px-2 py-1.5 text-sm hover:bg-accent/40">
              <Button variant="ghost" disabled={!anyMod || !target} onClick={() => setMenu(menu === uid ? null : uid)} className="flex h-auto w-full justify-start gap-2 p-0 text-left disabled:opacity-100">
                <span className={`h-2 w-2 shrink-0 rounded-full ${online.includes(uid) ? "bg-status-online" : "bg-muted"}`} />
                <div className={`h-6 w-6 shrink-0 ${fxClass(fx[uid]?.frame_fx)}`}><Avatar path={avatars[uid]} name={names[uid] ?? "?"} className="h-6 w-6 text-[10px]" /></div>
                {memberName(uid, `min-w-0 truncate ${online.includes(uid) ? "" : "text-muted-foreground"}`)}
              </Button>
              {menu === uid && (
                <div className="mt-2 space-y-2 rounded-lg bg-muted/50 p-2">
                  {isOwner && croles.length > 0 && <div className="space-y-1 text-xs">
                    {croles.map((cr) => {
                      const has = assign[uid]?.includes(cr.id);
                      return <label key={cr.id} className="flex items-center gap-2"><input type="checkbox" checked={!!has}
                        onChange={() => run(has ? supabase.from("member_roles").delete().eq("user_id", uid).eq("role_id", cr.id) : supabase.from("member_roles").insert({ user_id: uid, role_id: cr.id }))} />
                        <RoleName appearance={cr}>{cr.name}</RoleName></label>;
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
        })}</section>)}
        {can("perm_ban") && bans.length > 0 && <div className="border-t border-glass-border pt-2">
          <Button variant="ghost" size="sm" onClick={() => setShowBans(!showBans)} aria-expanded={showBans}>Manage bans ({bans.length})</Button>
          {showBans && <div aria-label="Banned members" className="mt-2 space-y-2">
            {bans.map((uid) => <div key={uid} className="flex items-center gap-2 px-2 text-xs"><span className="min-w-0 flex-1 truncate">{names[uid] ?? "Banned member"}</span><Button variant="outline" size="sm" onClick={() => run(supabase.from("bans").delete().eq("user_id", uid))}>Unban</Button></div>)}
          </div>}
        </div>}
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
