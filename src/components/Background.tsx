import bg from "@/assets/astral-bg.jpg";
import type { BgId } from "@/lib/prefs";

export function Background({ id, hue = 350 }: { id: BgId; hue?: number }) {
  const base = "pointer-events-none fixed inset-0 h-full w-full";
  if (id === "glow") return (
    <div className={`${base} overflow-hidden bg-background`} style={{ ["--wave" as string]: `oklch(0.45 0.16 ${hue})` }}>
      {[0, 1, 2].map((i) => (
        <div key={i} className="animate-glow-wave absolute -left-1/2 h-[60vh] w-[200%] rounded-[50%] blur-3xl"
          style={{ top: `${50 + i * 12}%`, background: "radial-gradient(ellipse at center, var(--wave), transparent 70%)", opacity: 0.7 - i * 0.15, animationDelay: `${i * -4}s`, animationDuration: `${12 + i * 4}s` }} />
      ))}
    </div>
  );
  if (id === "aurora") return <div className={`${base} bg-aurora`} />;
  if (id === "stars") return <div className={`${base} bg-stars`} />;
  if (id === "blobs") return (
    <div className={`${base} overflow-hidden bg-background`}>
      {[0, 1, 2].map((i) => (
        <div key={i} className="animate-blob absolute h-[40vw] w-[40vw] rounded-full bg-accent opacity-60 blur-3xl"
          style={{ left: `${i * 30}%`, top: `${i * 15}%`, animationDelay: `${i * -6}s` }} />
      ))}
    </div>
  );
  if (id === "waves") return (
    <div className={`${base} overflow-hidden bg-background`}>
      {[0, 1, 2].map((i) => (
        <div key={i} className="animate-waves absolute -left-1/4 h-1/3 w-[150%] rounded-[50%] bg-muted opacity-50"
          style={{ top: `${45 + i * 15}%`, animationDelay: `${i * -3}s` }} />
      ))}
    </div>
  );
  return <img src={bg} alt="" width={1920} height={1088} className={`${base} object-cover opacity-80 ${id === "drift" ? "animate-drift" : ""}`} />;
}
