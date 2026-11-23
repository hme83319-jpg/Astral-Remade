import { useMediaUrl } from "@/lib/profile-media";

export function Avatar({ path, name, className = "h-8 w-8 text-xs" }: { path?: string | null | undefined; name: string; className?: string }) {
  const url = useMediaUrl(path);
  return url
    ? <img src={url} alt="" className={`shrink-0 rounded-full object-cover ${className}`} />
    : <div className={`flex shrink-0 items-center justify-center rounded-full bg-accent font-semibold uppercase ${className}`}>{name[0] ?? "?"}</div>;
}
