import { useState } from "react";
import { Button } from "@/components/ui/button";
import { RoleName } from "@/components/RoleName";
import type { RoleAppearance } from "@/lib/role-appearance";

export function RoleAppearanceEditor({ role, save }: { role: RoleAppearance & { name: string }; save: (appearance: RoleAppearance) => Promise<boolean> }) {
  const [color, setColor] = useState(role.color);
  const [end, setEnd] = useState(role.color_end ?? role.color);
  const [gradient, setGradient] = useState(!!role.color_end);
  const [shine, setShine] = useState(role.shine ?? false);
  const [glow, setGlow] = useState(role.glow ?? false);
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const appearance = { color, color_end: gradient ? end : null, shine, glow };
  return <form className="space-y-3 border-y border-glass-border py-3" onChange={() => setSaved(false)} onSubmit={async (e) => { e.preventDefault(); setBusy(true); try { setSaved(await save(appearance)); } finally { setBusy(false); } }}>
    <div className="flex flex-wrap items-center gap-3 text-xs">
      <label className="flex items-center gap-2">Color<input aria-label={`${role.name} color`} type="color" value={color} onChange={(e) => setColor(e.target.value)} className="h-8 w-8 cursor-pointer bg-transparent" /></label>
      <label className="flex items-center gap-2"><input type="checkbox" checked={gradient} onChange={(e) => setGradient(e.target.checked)} />Gradient</label>
      {gradient && <label className="flex items-center gap-2">End color<input aria-label={`${role.name} end color`} type="color" value={end} onChange={(e) => setEnd(e.target.value)} className="h-8 w-8 cursor-pointer bg-transparent" /></label>}
      <label className="flex items-center gap-2"><input type="checkbox" checked={shine} onChange={(e) => setShine(e.target.checked)} />Shine</label>
      <label className="flex items-center gap-2"><input type="checkbox" checked={glow} onChange={(e) => setGlow(e.target.checked)} />Glow</label>
    </div>
    <div className="flex min-h-10 items-center justify-between gap-3">
      <RoleName appearance={appearance} className="min-w-0 break-words font-semibold">{role.name}</RoleName>
      <Button size="sm" type="submit" variant="outline" disabled={busy}>{busy ? "Saving…" : "Save appearance"}</Button>
    </div>
    {saved && <p role="status" className="text-xs text-muted-foreground">Appearance saved</p>}
  </form>;
}