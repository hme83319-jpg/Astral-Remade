import { useEffect, useState } from "react";

export type BgId = "drift" | "aurora" | "stars" | "blobs" | "waves" | "glow" | "static";
export const BACKGROUNDS: { id: BgId; label: string }[] = [
  { id: "glow", label: "Glow waves" }, { id: "drift", label: "Marble drift" }, { id: "aurora", label: "Aurora" }, { id: "stars", label: "Starfield" },
  { id: "blobs", label: "Lava blobs" }, { id: "waves", label: "Waves" }, { id: "static", label: "Still" },
];
export type Cloak = { title: string; icon: string };
export const CLOAKS: { label: string; title: string; host: string }[] = [
  { label: "Google Classroom", title: "Home", host: "classroom.google.com" },
  { label: "Google Docs", title: "Google Docs", host: "docs.google.com" },
  { label: "Google Drive", title: "My Drive - Google Drive", host: "drive.google.com" },
  { label: "Desmos", title: "Desmos | Graphing Calculator", host: "desmos.com" },
];
export type EngineId = "google" | "bing" | "duckduckgo" | "brave";
export const ENGINES: { id: EngineId; label: string; url: (q: string) => string }[] = [
  { id: "google", label: "Google", url: (q) => `https://www.google.com/search?igu=1&q=${encodeURIComponent(q)}` },
  { id: "bing", label: "Bing", url: (q) => `https://www.bing.com/search?q=${encodeURIComponent(q)}` },
  { id: "duckduckgo", label: "DuckDuckGo", url: (q) => `https://duckduckgo.com/?q=${encodeURIComponent(q)}` },
  { id: "brave", label: "Brave", url: (q) => `https://search.brave.com/search?q=${encodeURIComponent(q)}` },
];
const KEY = "astral-prefs";
type Prefs = { bg: BgId; cloak: Cloak | null; hue: number; engine: EngineId };
export const HUES = [{ label: "Wine", hue: 350 }, { label: "Purple", hue: 300 }, { label: "Blue", hue: 255 }, { label: "Teal", hue: 190 }, { label: "Green", hue: 145 }, { label: "Orange", hue: 50 }];
const read = (): Prefs => { try { return { bg: "glow", cloak: null, hue: 350, engine: "google", ...JSON.parse(localStorage.getItem(KEY) || "{}") }; } catch { return { bg: "glow", cloak: null, hue: 350, engine: "google" }; } };

export function applyCloak(c: Cloak | null) {
  document.title = c?.title || "Astral";
  let link = document.querySelector<HTMLLinkElement>("link[rel='icon']");
  if (!link) { link = document.createElement("link"); link.rel = "icon"; document.head.appendChild(link); }
  link.href = c?.icon || "/favicon.ico";
}

export function usePrefs() {
  const [prefs, setPrefs] = useState<Prefs>({ bg: "glow", cloak: null, hue: 350, engine: "google" });
  useEffect(() => {
    try { // one-time reset so everyone starts on Glow waves
      if (localStorage.getItem("astral-bg-v2") !== "1") { const o = JSON.parse(localStorage.getItem(KEY) || "{}"); localStorage.setItem(KEY, JSON.stringify({ ...o, bg: "glow" })); localStorage.setItem("astral-bg-v2", "1"); }
    } catch { /* ignore */ }
    const sync = () => { const p = read(); setPrefs(p); applyCloak(p.cloak); };
    sync(); window.addEventListener("astral-prefs", sync);
    return () => window.removeEventListener("astral-prefs", sync);
  }, []);
  const update = (patch: Partial<Prefs>) => {
    localStorage.setItem(KEY, JSON.stringify({ ...read(), ...patch }));
    window.dispatchEvent(new Event("astral-prefs"));
  };
  return [prefs, update] as const;
}
