import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, Maximize, Minimize, Search, Star, Heart, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";

type Raw = { id: number; name: string; cover: string; url: string; author?: string; featured?: boolean };
type Game = Raw & { coverUrl: string; playUrl: string };

// jsDelivr is the requested source; it currently blocks gn-math, so fall back to GitHub raw.
const SOURCES = [
  { list: "https://cdn.jsdelivr.net/gh/gn-math/assets@latest/zones.json", covers: "https://cdn.jsdelivr.net/gh/gn-math/covers@main", html: "https://cdn.jsdelivr.net/gh/gn-math/html@main" },
  { list: "https://raw.githubusercontent.com/gn-math/assets/main/zones.json", covers: "https://raw.githubusercontent.com/gn-math/covers/main", html: "https://raw.githubusercontent.com/gn-math/html/main" },
];
const INTERNAL = ["https://cdn.jsdelivr.net/gh/gn-math/", "https://raw.githubusercontent.com/gn-math/"];

async function loadGames(): Promise<Game[]> {
  for (const s of SOURCES) {
    try {
      const r = await fetch(s.list);
      if (!r.ok) continue;
      const data = (await r.json()) as Raw[];
      return data
        .filter((g, i) => i !== 0 && g.id !== -1 && !/discord/i.test(g.name))
        .map((g) => ({ ...g, coverUrl: g.cover.replace("{COVER_URL}", s.covers), playUrl: g.url.replace("{HTML_URL}", s.html) }));
    } catch { /* try next source */ }
  }
  throw new Error("Couldn't load the games list.");
}

export function GamesView() {
  const [games, setGames] = useState<Game[] | null>(null);
  const [err, setErr] = useState("");
  const [q, setQ] = useState("");
  const [featured, setFeatured] = useState(false);
  const [favorites, setFavorites] = useState<number[]>([]);
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [playing, setPlaying] = useState<{ game: Game; src: string } | null>(null);
  const [loadingId, setLoadingId] = useState<number | null>(null);
  const [full, setFull] = useState(false);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => { loadGames().then(setGames).catch((e: Error) => setErr(e.message)); }, []);
  useEffect(() => {
    try {
      const saved: unknown = JSON.parse(localStorage.getItem("astral-books-favorites") ?? "[]");
      if (Array.isArray(saved)) setFavorites(saved.filter((id): id is number => typeof id === "number" && Number.isInteger(id)));
    } catch { /* keep an empty list if storage is unavailable */ }
  }, []);
  function toggleFavorite(id: number) {
    const next = favorites.includes(id) ? favorites.filter((value) => value !== id) : [...favorites, id];
    setFavorites(next);
    try { localStorage.setItem("astral-books-favorites", JSON.stringify(next)); }
    catch { /* favorites remain available for this visit */ }
  }
  useEffect(() => {
    const h = () => setFull(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", h);
    return () => document.removeEventListener("fullscreenchange", h);
  }, []);
  useEffect(() => () => { if (playing) URL.revokeObjectURL(playing.src); }, [playing]);

  const list = useMemo(() => (games ?? []).filter((g) =>
    (!featured || g.featured === true) && (!favoritesOnly || favorites.includes(g.id)) && g.name.toLowerCase().includes(q.trim().toLowerCase()))
    .sort((a, b) => Number(favorites.includes(b.id)) - Number(favorites.includes(a.id))), [games, q, featured, favorites, favoritesOnly]);

  async function launch(g: Game) {
    const internal = INTERNAL.some((p) => g.playUrl.startsWith(p));
    if (!internal && /^https?:\/\//.test(g.playUrl)) { window.open(g.playUrl, "_blank", "noopener,noreferrer"); return; }
    setLoadingId(g.id);
    try {
      const r = await fetch(g.playUrl);
      if (!r.ok) throw new Error();
      const html = await r.text();
      setPlaying({ game: g, src: URL.createObjectURL(new Blob([html], { type: "text/html" })) });
    } catch { setErr(`Couldn't start ${g.name}. Try again.`); }
    finally { setLoadingId(null); }
  }
  function back() {
    if (document.fullscreenElement) void document.exitFullscreen();
    setFull(false);
    setPlaying(null); // cleanup effect revokes the object URL
  }
  function toggleFull() {
    if (document.fullscreenElement) { void document.exitFullscreen(); return; }
    if (full) { setFull(false); return; }
    // iPhones can't fullscreen an element, so fall back to filling the screen.
    const el = box.current;
    if (el?.requestFullscreen) el.requestFullscreen().catch(() => setFull(true));
    else setFull(true);
  }

  if (playing) return (
    <div className="flex h-[calc(100dvh-8.5rem)] flex-col gap-2 md:h-[calc(100vh-5rem)]">
      <div className="glass-strong grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2 rounded-xl p-2">
        <button onClick={back} className="flex items-center gap-1 rounded-lg px-3 py-1.5 text-sm hover:bg-accent"><ArrowLeft className="h-4 w-4" />Back</button>
        <span className="truncate text-center text-sm font-semibold">{playing.game.name}</span>
        <button onClick={toggleFull} className="flex items-center gap-1 rounded-lg px-3 py-1.5 text-sm hover:bg-accent">
          {full ? <Minimize className="h-4 w-4" /> : <Maximize className="h-4 w-4" />}{full ? "Exit fullscreen" : "Fullscreen"}
        </button>
      </div>
      <div ref={box} className={full && !document.fullscreenElement ? "fixed inset-0 z-[70] bg-black" : "min-h-0 flex-1 overflow-hidden rounded-xl bg-black"}>
        {full && !document.fullscreenElement && <button onClick={toggleFull} className="absolute right-2 top-2 z-10 flex items-center gap-1 rounded-lg bg-background/80 px-3 py-1.5 text-sm"><Minimize className="h-4 w-4" />Exit fullscreen</button>}
        <iframe title={playing.game.name} src={playing.src} className="h-full w-full border-0" allow="fullscreen; autoplay; gamepad" allowFullScreen />
      </div>
    </div>
  );

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-4">
      <div className="glass-strong flex flex-col gap-2 rounded-2xl p-3 sm:flex-row sm:items-center">
        <div className="flex min-w-0 flex-1 items-center gap-2 rounded-xl bg-background/40 px-3 py-2">
          <Search className="h-4 w-4 shrink-0 text-muted-foreground" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search games" aria-label="Search games"
            className="min-w-0 flex-1 bg-transparent text-sm outline-hidden placeholder:text-muted-foreground" />
        </div>
        <Button variant="ghost" onClick={() => setFavoritesOnly(!favoritesOnly)} aria-pressed={favoritesOnly}
          className={`shrink-0 ${favoritesOnly ? "bg-primary text-primary-foreground" : "bg-accent"}`}>
          <Heart className={favoritesOnly ? "fill-current" : ""} />Favorites
        </Button>
        <button onClick={() => setFeatured(!featured)} aria-pressed={featured}
          className={`flex shrink-0 items-center justify-center gap-1.5 rounded-xl px-4 py-2 text-sm font-medium ${featured ? "bg-primary text-primary-foreground" : "bg-accent"}`}>
          <Star className="h-4 w-4" />Featured only
        </button>
      </div>
      {err && <p className="glass rounded-lg p-3 text-center text-sm text-destructive">{err}</p>}
      {!games && !err && <p className="flex items-center justify-center gap-2 py-10 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" />Loading games…</p>}
      {games && <p className="text-xs text-muted-foreground">{list.length} games</p>}
      {games && list.length === 0 && <p className="py-8 text-center text-sm text-muted-foreground">{favoritesOnly ? "No favorites match." : "No games match."}</p>}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
        {list.map((g) => (
          <div key={g.id} className="glass-strong hover-glow group relative min-w-0 overflow-hidden rounded-xl transition-transform duration-200 hover:scale-[1.03]">
          <Button variant="ghost" onClick={() => launch(g)} disabled={loadingId !== null} aria-label={`Play ${g.name}`}
            className="h-auto w-full flex-col items-stretch gap-0 overflow-hidden p-0 text-left">
            <div className="relative aspect-square w-full bg-background/40">
              <img src={g.coverUrl} alt="" loading="lazy" className="h-full w-full object-cover"
                onError={(e) => { e.currentTarget.style.visibility = "hidden"; }} />
              {loadingId === g.id && <div className="absolute inset-0 flex items-center justify-center bg-background/60"><Loader2 className="h-6 w-6 animate-spin" /></div>}
            </div>
            <div className="flex min-w-0 flex-col gap-1 p-2">
              <span className="truncate text-sm font-semibold">{g.name}</span>
              {g.author && <span className="w-fit max-w-full truncate rounded-full bg-accent px-2 py-0.5 text-[10px] text-muted-foreground">{g.author}</span>}
            </div>
          </Button>
          <Button variant="secondary" size="icon" onClick={() => toggleFavorite(g.id)} aria-pressed={favorites.includes(g.id)}
            aria-label={`${favorites.includes(g.id) ? "Remove" : "Add"} ${g.name} ${favorites.includes(g.id) ? "from" : "to"} favorites`}
            title={favorites.includes(g.id) ? "Remove favorite" : "Add favorite"}
            className="absolute right-2 top-2 h-10 w-10 bg-background/90 text-foreground">
            <Heart className={favorites.includes(g.id) ? "fill-current text-primary" : ""} />
          </Button>
          </div>
        ))}
      </div>
    </div>
  );
}
