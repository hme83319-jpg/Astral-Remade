export type Slot = "name" | "frame" | "cursor";
export type Item = { id: string; slot: Slot; label: string; price: number; cls?: string; emoji?: string };
export const ITEMS: Item[] = [
  { id: "name_glow_cyan", slot: "name", label: "Cyan glow", price: 200, cls: "fx-name-cyan" },
  { id: "name_glow_gold", slot: "name", label: "Gold glow", price: 250, cls: "fx-name-gold" },
  { id: "name_sunset", slot: "name", label: "Sunset gradient", price: 300, cls: "fx-name-sunset" },
  { id: "name_aurora", slot: "name", label: "Aurora gradient", price: 400, cls: "fx-name-aurora" },
  { id: "name_rainbow", slot: "name", label: "Rainbow", price: 500, cls: "fx-name-rainbow" },
  { id: "frame_silver", slot: "frame", label: "Silver frame", price: 200, cls: "fx-frame-silver" },
  { id: "frame_gold", slot: "frame", label: "Gold frame", price: 350, cls: "fx-frame-gold" },
  { id: "frame_neon", slot: "frame", label: "Neon frame", price: 450, cls: "fx-frame-neon" },
  { id: "frame_fire", slot: "frame", label: "Fire frame", price: 500, cls: "fx-frame-fire" },
  { id: "cursor_star", slot: "cursor", label: "Star cursor", price: 200, emoji: "⭐" },
  { id: "cursor_heart", slot: "cursor", label: "Heart cursor", price: 250, emoji: "💖" },
  { id: "cursor_sword", slot: "cursor", label: "Sword cursor", price: 300, emoji: "🗡️" },
  { id: "cursor_rocket", slot: "cursor", label: "Rocket cursor", price: 400, emoji: "🚀" },
];
export const fxClass = (id?: string | null) => ITEMS.find((i) => i.id === id)?.cls ?? "";
export function cursorCss(id?: string | null) {
  const e = ITEMS.find((i) => i.id === id)?.emoji;
  if (!e) return "";
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='32' height='32'><text y='24' font-size='24'>${e}</text></svg>`;
  return `url("data:image/svg+xml;utf8,${encodeURIComponent(svg)}") 4 4, auto`;
}
