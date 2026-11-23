import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import type { Session } from "@supabase/supabase-js";
import { Hash, LogOut, Trash2, Shield, Send } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable/index";
import { Avatar } from "@/components/Avatar";

type Role = "admin" | "moderator" | "user";
type Channel = { id: string; name: string; admin_only_post: boolean };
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

function RoleBadge({ role }: { role: Role | undefined }) {
  if (role === "admin") return <span className="rounded bg-badge-admin px-1.5 py-0.5 text-[10px] font-semibold text-badge-admin-foreground">Admin</span>;
  if (role === "moderator") return <span className="rounded bg-badge-mod px-1.5 py-0.5 text-[10px] font-semibold text-badge-mod-foreground">Mod</span>;
  return null;
}

function Workspace({ session }: { session: Session }) {
  const me = session.user.id;
  const [channels, setChannels] = useState<Channel[]>([]);
  const [active, setActive] = useState<string | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [names, setNames] = useState<Record<string, string>>({});
  const [avatars, setAvatars] = useState<Record<string, string | null>>({});
  const [roles, setRoles] = useState<Record<string, Role>>({});
  const [online, setOnline] = useState<string[]>([]);
  const [text, setText] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement>(null);

  const loadPeople = async () => {
    const [{ data: p }, { data: r }] = await Promise.all([
      supabase.from("profiles").select("id, username, display_name, avatar_url"),
      supabase.from("user_roles").select("user_id, role"),
    ]);
    setNames(Object.fromEntries((p ?? []).map((x) => [x.id, x.display_name || x.username])));
    setAvatars(Object.fromEntries((p ?? []).map((x) => [x.id, x.avatar_url])));
    const rank: Record<Role, number> = { admin: 3, moderator: 2, user: 1 };
    const map: Record<string, Role> = {};
    (r ?? []).forEach((x) => { const cur = map[x.user_id]; if (!cur || rank[x.role] > rank[cur]) map[x.user_id] = x.role; });
    setRoles(map);
  };

  useEffect(() => {
    supabase.from("channels").select("*").order("created_at").then(({ data }) => {
      setChannels(data ?? []);
      if (data?.[0]) setActive(data[0].id);
    });
    loadPeople();
  }, []);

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

  const myRole = roles[me];
  const isAdmin = myRole === "admin";
  const canModerate = isAdmin || myRole === "moderator";
  const channel = channels.find((c) => c.id === active);
  const canPost = channel && (!channel.admin_only_post || isAdmin);

  const send = async (e: FormEvent) => {
    e.preventDefault();
    const content = text.trim();
    if (!content || !active) return;
    setText(""); setErr(null);
    const { data, error } = await supabase.from("messages").insert({ channel_id: active, user_id: me, content }).select().single();
    if (error) return setErr(error.message);
    setMessages((prev) => (prev.some((x) => x.id === data.id) ? prev : [...prev, data]));
  };
  const remove = async (id: string) => {
    const { error } = await supabase.from("messages").delete().eq("id", id);
    if (error) setErr(error.message); else setMessages((p) => p.filter((m) => m.id !== id));
  };
  const toggleMod = async (uid: string) => {
    const { error } = roles[uid] === "moderator"
      ? await supabase.from("user_roles").delete().eq("user_id", uid).eq("role", "moderator")
      : await supabase.from("user_roles").insert({ user_id: uid, role: "moderator" });
    if (error) setErr(error.message); else loadPeople();
  };

  const people = useMemo(() => Object.keys(names).sort((a, b) => Number(online.includes(b)) - Number(online.includes(a))), [names, online]);

  return (
    <div className="glass-strong flex h-[calc(100vh-6rem)] overflow-hidden rounded-2xl">
      <aside className="flex w-48 flex-col border-r border-glass-border p-3">
        <p className="mb-2 px-2 text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">Channels</p>
        {channels.map((c) => (
          <button key={c.id} onClick={() => setActive(c.id)}
            className={`flex items-center gap-2 rounded-lg px-2 py-1.5 text-sm transition-colors ${active === c.id ? "bg-accent" : "text-muted-foreground hover:bg-accent hover:text-foreground"}`}>
            <Hash className="h-3.5 w-3.5" />{c.name}
          </button>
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
          {messages.map((m) => (
            <div key={m.id} className="group flex gap-3">
              <Avatar path={avatars[m.user_id]} name={names[m.user_id] ?? "?"} />
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 text-xs">
                  <span className="font-semibold">{names[m.user_id] ?? "unknown"}</span>
                  <RoleBadge role={roles[m.user_id]} />
                  <span className="text-muted-foreground">{new Date(m.created_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</span>
                </div>
                <p className="whitespace-pre-wrap break-words text-sm">{m.content}</p>
              </div>
              {(m.user_id === me || canModerate) && (
                <button title="Delete message" onClick={() => remove(m.id)} className="opacity-0 transition-opacity group-hover:opacity-100 text-muted-foreground hover:text-destructive">
                  <Trash2 className="h-4 w-4" />
                </button>
              )}
            </div>
          ))}
          <div ref={endRef} />
        </div>
        {err && <p className="px-4 text-xs text-destructive">{err}</p>}
        <form onSubmit={send} className="m-3 flex items-center gap-2 rounded-xl border border-glass-border bg-glass-strong px-3 py-2">
          <input disabled={!canPost} value={text} onChange={(e) => setText(e.target.value)} maxLength={2000}
            placeholder={canPost ? `Message #${channel?.name ?? ""}` : "Only admins can post here"}
            className="flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground disabled:cursor-not-allowed" />
          <button disabled={!canPost} className="text-muted-foreground hover:text-foreground disabled:opacity-40"><Send className="h-4 w-4" /></button>
        </form>
      </section>

      <aside className="w-52 border-l border-glass-border p-3">
        <p className="mb-2 px-2 text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">Members — {online.length} online</p>
        {people.map((uid) => (
          <div key={uid} className="flex items-center gap-2 rounded-lg px-2 py-1.5 text-sm">
            <span className={`h-2 w-2 rounded-full ${online.includes(uid) ? "bg-status-online" : "bg-muted"}`} />
            <Avatar path={avatars[uid]} name={names[uid] ?? "?"} className="h-6 w-6 text-[10px]" />
            <span className={`truncate ${online.includes(uid) ? "" : "text-muted-foreground"}`}>{names[uid]}</span>
            <RoleBadge role={roles[uid]} />
            {isAdmin && uid !== me && roles[uid] !== "admin" && (
              <button title={roles[uid] === "moderator" ? "Remove moderator" : "Make moderator"} onClick={() => toggleMod(uid)} className="ml-auto text-muted-foreground hover:text-foreground">
                <Shield className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        ))}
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
