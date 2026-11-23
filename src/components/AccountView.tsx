import { useEffect, useState, type ChangeEvent } from "react";
import type { Session } from "@supabase/supabase-js";
import { Camera, ImagePlus } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useMediaUrl } from "@/lib/profile-media";
import { Avatar } from "@/components/Avatar";
import { ChatView } from "@/components/ChatView";

type Profile = { username: string; display_name: string | null; bio: string | null; avatar_url: string | null; banner_url: string | null };

function Editor({ session }: { session: Session }) {
  const me = session.user.id;
  const [p, setP] = useState<Profile | null>(null);
  const [name, setName] = useState("");
  const [bio, setBio] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const banner = useMediaUrl(p?.banner_url);

  useEffect(() => {
    supabase.from("profiles").select("username, display_name, bio, avatar_url, banner_url").eq("id", me).single().then(({ data }) => {
      if (data) { setP(data); setName(data.display_name ?? ""); setBio(data.bio ?? ""); }
    });
  }, [me]);

  const upload = (field: "avatar_url" | "banner_url") => async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) return setMsg("Images must be under 5 MB.");
    setBusy(true); setMsg(null);
    const path = `${me}/${field === "avatar_url" ? "avatar" : "banner"}-${Date.now()}.${file.name.split(".").pop() ?? "png"}`;
    const up = await supabase.storage.from("profile-media").upload(path, file, { contentType: file.type });
    if (up.error) { setBusy(false); return setMsg(up.error.message); }
    const old = p?.[field];
    const { error } = await supabase.from("profiles").update(field === "avatar_url" ? { avatar_url: path } : { banner_url: path }).eq("id", me);
    setBusy(false);
    if (error) return setMsg(error.message);
    if (old) supabase.storage.from("profile-media").remove([old]);
    setP((x) => (x ? { ...x, [field]: path } : x));
  };

  const save = async () => {
    setBusy(true); setMsg(null);
    const { error } = await supabase.from("profiles").update({ display_name: name.trim() || null, bio: bio.trim() || null }).eq("id", me);
    setBusy(false);
    if (error) return setMsg(error.message);
    setP((x) => (x ? { ...x, display_name: name.trim() || null, bio: bio.trim() || null } : x));
    setMsg("Profile saved.");
  };

  if (!p) return null;
  const input = "w-full rounded-lg border border-glass-border bg-glass-strong px-3 py-2 text-sm outline-none placeholder:text-muted-foreground";
  return (
    <div className="mx-auto mt-6 w-full max-w-xl">
      <div className="glass-strong overflow-hidden rounded-2xl">
        <label className="group relative block h-36 cursor-pointer bg-accent">
          {banner && <img src={banner} alt="" className="h-full w-full object-cover" />}
          <span className="absolute inset-0 flex items-center justify-center gap-2 bg-background/50 text-xs opacity-0 transition-opacity group-hover:opacity-100">
            <ImagePlus className="h-4 w-4" />Change banner
          </span>
          <input type="file" accept="image/*" className="hidden" disabled={busy} onChange={upload("banner_url")} />
        </label>
        <div className="px-6 pb-6">
          <label className="group relative -mt-12 block w-fit cursor-pointer rounded-full border-4 border-background">
            <Avatar path={p.avatar_url} name={name || p.username} className="h-24 w-24 text-3xl" />
            <span className="absolute inset-0 flex items-center justify-center rounded-full bg-background/60 opacity-0 transition-opacity group-hover:opacity-100">
              <Camera className="h-5 w-5" />
            </span>
            <input type="file" accept="image/*" className="hidden" disabled={busy} onChange={upload("avatar_url")} />
          </label>
          <h2 className="mt-3 text-xl font-bold">{name || p.username}</h2>
          <p className="text-xs text-muted-foreground">@{p.username}</p>

          <div className="mt-5 space-y-3">
            <label className="block text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">Display name
              <input className={`${input} mt-1 normal-case tracking-normal`} maxLength={32} value={name} placeholder={p.username} onChange={(e) => setName(e.target.value)} />
            </label>
            <label className="block text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">About me
              <textarea className={`${input} mt-1 h-24 resize-none normal-case tracking-normal`} maxLength={190} value={bio} placeholder="Tell people about yourself" onChange={(e) => setBio(e.target.value)} />
              <span className="mt-1 block text-right normal-case tracking-normal">{bio.length}/190</span>
            </label>
            <button disabled={busy} onClick={save} className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground disabled:opacity-50">Save changes</button>
            {msg && <p className="text-xs text-muted-foreground">{msg}</p>}
          </div>
        </div>
      </div>
    </div>
  );
}

export function AccountView() {
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    supabase.auth.getSession().then(({ data }) => { setSession(data.session); setReady(true); });
    return () => sub.subscription.unsubscribe();
  }, []);
  if (!ready) return null;
  return session ? <Editor key={session.user.id} session={session} /> : <ChatView />;
}
