import { useState } from "react";
import { BACKGROUNDS, CLOAKS, ENGINES, HUES, usePrefs } from "@/lib/prefs";

export function SettingsView() {
  const [prefs, update] = usePrefs();
  const [title, setTitle] = useState("");
  const [icon, setIcon] = useState("");
  const btn = (on: boolean) => `rounded-lg border border-glass-border px-3 py-2 text-sm transition-colors ${on ? "bg-accent" : "hover:bg-accent text-muted-foreground"}`;
  const input = "rounded-lg border border-glass-border bg-glass-strong px-3 py-2 text-sm outline-none placeholder:text-muted-foreground";
  return (
    <div className="mx-auto mt-6 w-full max-w-2xl space-y-4">
      <section className="glass-strong rounded-2xl p-6">
        <h2 className="text-lg font-semibold">Search engine</h2>
        <p className="text-xs text-muted-foreground">Used when you search from the Astral search bar.</p>
        <div className="mt-3 flex flex-wrap gap-2">
          {ENGINES.map((e) => <button key={e.id} className={btn(prefs.engine === e.id)} onClick={() => update({ engine: e.id })}>{e.label}</button>)}
        </div>
      </section>
      <section className="glass-strong rounded-2xl p-6">
        <h2 className="text-lg font-semibold">Tab cloak</h2>
        <p className="text-xs text-muted-foreground">Change the tab's title and icon.</p>
        <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3">
          {CLOAKS.map((c) => (
            <button key={c.label} className={btn(prefs.cloak?.title === c.title)}
              onClick={() => update({ cloak: { title: c.title, icon: `https://www.google.com/s2/favicons?domain=${c.host}&sz=64` } })}>
              {c.label}
            </button>
          ))}
          <button className={btn(!prefs.cloak)} onClick={() => update({ cloak: null })}>Off</button>
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          <input className={`${input} flex-1`} placeholder="Custom title" value={title} onChange={(e) => setTitle(e.target.value)} />
          <input className={`${input} flex-1`} placeholder="Icon URL (optional)" value={icon} onChange={(e) => setIcon(e.target.value)} />
          <button className={btn(false)} onClick={() => title.trim() && update({ cloak: { title: title.trim(), icon: icon.trim() } })}>Apply</button>
        </div>
      </section>
      <section className="glass-strong rounded-2xl p-6">
        <h2 className="text-lg font-semibold">Background</h2>
        <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3">
          {BACKGROUNDS.map((b) => (
            <button key={b.id} className={btn(prefs.bg === b.id)} onClick={() => update({ bg: b.id })}>{b.label}</button>
          ))}
        </div>
        <h3 className="mt-5 text-sm font-semibold">Glow color</h3>
        <div className="mt-2 flex flex-wrap items-center gap-2">
          {HUES.map((h) => (
            <button key={h.hue} title={h.label} aria-label={h.label} onClick={() => update({ hue: h.hue, bg: "glow" })}
              className={`h-8 w-8 rounded-full border-2 ${prefs.hue === h.hue ? "border-foreground" : "border-glass-border"}`}
              style={{ background: `oklch(0.55 0.16 ${h.hue})` }} />
          ))}
          <input type="range" min={0} max={360} value={prefs.hue} aria-label="Custom color"
            onChange={(e) => update({ hue: Number(e.target.value), bg: "glow" })} className="ml-2 flex-1" />
        </div>
      </section>
    </div>
  );
}
