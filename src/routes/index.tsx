import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import {
  Home, BookOpen, Sparkles, Music, Crown, MessageSquare, User, Clapperboard, Settings,
  Search, ChevronLeft, ChevronRight, RotateCw, Gauge, ShoppingBag, Menu,
} from "lucide-react";
import { Background } from "@/components/Background";
import { SettingsView } from "@/components/SettingsView";
import { ENGINES, usePrefs } from "@/lib/prefs";
import { ChatView } from "@/components/ChatView";
import { AccountView } from "@/components/AccountView";
import { AIView } from "@/components/AIView";
import { GamesView } from "@/components/GamesView";
import { ShopView, useEquippedCursor } from "@/components/ShopView";
import { CreditsView } from "@/components/CreditsView";
import { MoviesView } from "@/components/MoviesView";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Astral — Start Page" },
      { name: "description", content: "Astral: a frosted-glass start page with quick links to your favorite tools." },
      { property: "og:title", content: "Astral — Start Page" },
      { property: "og:description", content: "A frosted-glass start page with quick links to your favorite tools." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

const NAV = [
  { id: "Home", icon: Home }, { id: "Books", icon: BookOpen }, { id: "AI", icon: Sparkles },
  { id: "Music", icon: Music }, { id: "Credits", icon: Crown }, { id: "Chat", icon: MessageSquare },
  { id: "Account", icon: User }, { id: "Shop", icon: ShoppingBag }, { id: "Movies", icon: Clapperboard }, { id: "Settings", icon: Settings },
];
const MAIN = ["Home", "Chat", "AI", "Shop"];
const MODES = ["VanillaPXY", "UV", "SJ"];
const APPS = [
  ["Google", "google.com"], ["Wikipedia", "wikipedia.org"], ["Google Docs", "docs.google.com"],
  ["Google Drive", "drive.google.com"], ["Google Sheets", "sheets.google.com"], ["Google Slides", "slides.google.com"],
  ["Desmos", "desmos.com"], ["GeoGebra", "geogebra.org"], ["Wolfram Alpha", "wolframalpha.com"], ["GitHub", "github.com"],
];
const ICONS: Record<string, string> = {
  "docs.google.com": "https://ssl.gstatic.com/docs/doclist/images/mediatype/icon_1_document_x64.png",
  "sheets.google.com": "https://ssl.gstatic.com/docs/doclist/images/mediatype/icon_1_spreadsheet_x64.png",
  "drive.google.com": "https://ssl.gstatic.com/images/branding/product/2x/drive_2020q4_48dp.png",
  "geogebra.org": "https://upload.wikimedia.org/wikipedia/commons/5/57/Geogebra.svg",
  "slides.google.com": "https://ssl.gstatic.com/docs/doclist/images/mediatype/icon_1_presentation_x64.png",
};
const TIPS = ["Tip: Join the discord server!", "Tip: Press Enter in the search bar to go.", "Tip: Pin your favorite apps."];

function toUrl(q: string, engine: string) {
  const t = q.trim();
  if (!t) return null;
  const e = ENGINES.find((x) => x.id === engine) ?? ENGINES[0]!;
  return /^https?:\/\//.test(t) ? t : /\.[a-z]{2,}/i.test(t) && !t.includes(" ") ? `https://${t}` : e.url(t);
}

function Index() {
  const [tab, setTab] = useState("Home");
  const [mode, setMode] = useState("VanillaPXY");
  const [q, setQ] = useState("");
  const [tip, setTip] = useState(0);
  const [prefs] = usePrefs();
  const [open, setOpen] = useState(false);
  useEquippedCursor();
  useEffect(() => {
    const i = setInterval(() => setTip((t) => (t + 1) % TIPS.length), 5000);
    return () => clearInterval(i);
  }, []);
  const [page, setPage] = useState<string | null>(null);
  const submit = (e: FormEvent) => { e.preventDefault(); const u = toUrl(q, prefs.engine); if (u) { setPage(u); setTab("Home"); } };

  const Modes = ({ small }: { small?: boolean }) => (
    <div className={`flex max-w-full flex-wrap justify-center gap-1 self-center rounded-lg bg-muted/60 p-1 ${small ? "text-[10px]" : "text-xs"}`}>
      {MODES.map((m) => (
        <button key={m} type="button" onClick={() => setMode(m)}
          className={`rounded-md px-2.5 py-1 transition-colors ${mode === m ? "bg-accent text-foreground" : "text-muted-foreground hover:text-foreground"}`}>
          {m}
        </button>
      ))}
    </div>
  );

  return (
    <div className="relative min-h-screen overflow-hidden bg-background font-sans text-foreground">
      <Background id={prefs.bg} hue={prefs.hue} />
      <div className="relative flex min-h-screen gap-2 p-2 pb-28 md:pb-2">
        <aside className="glass sticky top-2 hidden h-[calc(100vh-1rem)] w-48 shrink-0 flex-col rounded-xl p-3 md:flex">
          <h1 className="mb-4 px-2 text-lg font-semibold">Astral</h1>
          <nav className="flex flex-col gap-0.5">
            {NAV.map(({ id, icon: Icon }) => (
              <button key={id} onClick={() => setTab(id)}
                className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors duration-200 ${tab === id ? "bg-accent text-foreground" : "text-muted-foreground hover:bg-accent hover:text-foreground"}`}>
                <Icon className="h-4 w-4" />{id}
              </button>
            ))}
          </nav>
          <div className="mt-auto flex flex-col gap-1"><span className="px-1 text-[10px] uppercase tracking-wider text-muted-foreground">Connection mode</span><Modes small /></div>
        </aside>

        <main className="flex min-w-0 flex-1 flex-col gap-3 md:gap-6">
          <form onSubmit={submit} className="glass hidden items-center md:flex gap-3 rounded-xl px-4 py-2 text-muted-foreground">
            <Search className="h-4 w-4" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search or enter address"
              className="flex-1 bg-transparent text-sm text-foreground outline-none placeholder:text-muted-foreground" />
            <span className="text-[10px] font-semibold tracking-widest text-foreground">{mode.toUpperCase().replace("PXY", "|PXY")}</span>
            <button type="button" onClick={() => { setTab("Home"); setPage(null); }} className="hover:text-foreground"><Home className="h-4 w-4" /></button>
            <ChevronLeft className="h-4 w-4" /><ChevronRight className="h-4 w-4" />
            <button type="button" onClick={() => location.reload()} className="hover:text-foreground"><RotateCw className="h-4 w-4" /></button>
            <Gauge className="h-4 w-4" />
          </form>

          {page && tab === "Home" ? (
            <div className="glass-strong flex h-[calc(100dvh-8.5rem)] flex-col overflow-hidden rounded-2xl md:h-[calc(100vh-5.5rem)]">
              <div className="flex items-center gap-2 border-b border-glass-border px-3 py-2 text-xs">
                <button onClick={() => setPage(null)} className="flex items-center gap-1 rounded-lg px-2 py-1 hover:bg-accent"><ChevronLeft className="h-4 w-4" />Back</button>
                <span className="min-w-0 flex-1 truncate text-muted-foreground">{page}</span>
                <a href={page} target="_blank" rel="noreferrer" className="shrink-0 rounded-lg px-2 py-1 hover:bg-accent">Open in new tab</a>
              </div>
              <iframe title="Search results" src={page} className="w-full flex-1 bg-white" />
            </div>
          ) : tab === "Home" ? (
            <div className="mx-auto mt-10 w-full max-w-2xl space-y-3">
              <section className="glass-strong rounded-2xl px-6 py-8 text-center">
                <h2 className="text-3xl font-bold">Astral</h2>
                <p className="mt-1 text-xs text-muted-foreground">Made by @hme83319-jpg</p>
                <form onSubmit={submit} className="mt-6 flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-3 rounded-xl border border-glass-border bg-glass-strong px-4 py-2">
                  <div className="flex min-w-0 flex-1 items-center gap-3">
                    <Search className="h-4 w-4 shrink-0 text-muted-foreground" />
                    <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search or enter address"
                      className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground" />
                  </div>
                  <div className="flex flex-col items-center gap-1"><span className="text-[10px] uppercase tracking-wider text-muted-foreground">Connection mode</span><Modes /></div>
                </form>
              </section>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
                {APPS.map(([name, host]) => (
                  <a key={name} href={`https://${host}`} 
                    className="glass-strong hover-glow flex flex-col items-center gap-2 rounded-xl p-4 transition-transform duration-200 hover:scale-105">
                    <img src={(host && ICONS[host]) || `https://www.google.com/s2/favicons?domain=${host}&sz=128`} alt="" className="h-8 w-8 rounded-md" loading="lazy" />
                    <span className="text-xs font-semibold">{name}</span>
                    <span className="text-[10px] text-muted-foreground">{host}</span>
                  </a>
                ))}
              </div>
              <div className="glass rounded-lg py-2 text-center text-xs text-muted-foreground">{TIPS[tip]}</div>
            </div>
          ) : tab === "Chat" ? (
            <ChatView />
          ) : tab === "AI" ? (
            <AIView />
          ) : tab === "Shop" ? (
            <ShopView />
          ) : tab === "Books" ? (
            <GamesView />
          ) : tab === "Movies" ? (
            <MoviesView />
          ) : tab === "Credits" ? (
            <CreditsView />
          ) : tab === "Settings" ? (
            <SettingsView />
          ) : tab === "Account" ? (
            <AccountView />
          ) : (
            <div className="glass-strong mx-auto mt-10 w-full max-w-xl rounded-2xl p-10 text-center">
              <h2 className="text-2xl font-semibold">{tab}</h2>
              <p className="mt-2 text-sm text-muted-foreground">This section is coming soon.</p>
            </div>
          )}
        </main>
      </div>
      {open && (
        <div className="fixed inset-0 z-40 bg-background/60 md:hidden" onClick={() => setOpen(false)}>
          <div className="glass-strong absolute inset-x-2 bottom-20 rounded-2xl p-4" onClick={(e) => e.stopPropagation()}>
            <div className="grid grid-cols-3 gap-2">
              {NAV.filter((n) => !MAIN.includes(n.id)).map(({ id, icon: Icon }) => (
                <button key={id} onClick={() => { setTab(id); setOpen(false); }}
                  className={`flex flex-col items-center gap-1.5 rounded-xl py-3 text-xs ${tab === id ? "bg-accent text-foreground" : "text-muted-foreground"}`}>
                  <Icon className="h-5 w-5" />{id}
                </button>
              ))}
            </div>
            <div className="mt-3 flex flex-col items-center gap-1"><span className="text-[10px] uppercase tracking-wider text-muted-foreground">Connection mode</span><Modes small /></div>
          </div>
        </div>
      )}
      <nav aria-label="Tabs" className="glass-strong fixed inset-x-2 bottom-2 z-50 grid grid-cols-5 rounded-2xl px-1 py-1.5 md:hidden">
        {[...NAV.filter((n) => MAIN.includes(n.id)), { id: "More", icon: Menu }].map(({ id, icon: Icon }) => {
          const on = id === "More" ? open || !MAIN.includes(tab) : tab === id && !open;
          return (
            <button key={id} onClick={() => id === "More" ? setOpen(!open) : (setTab(id), setOpen(false))}
              className={`flex flex-col items-center gap-0.5 rounded-xl py-1.5 text-[10px] font-medium ${on ? "bg-accent text-foreground" : "text-muted-foreground"}`}>
              <Icon className="h-5 w-5" />{id}
            </button>
          );
        })}
      </nav>
    </div>
  );
}
