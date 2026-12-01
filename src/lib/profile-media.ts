import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

const cache = new Map<string, { at: number; p: Promise<string | null> }>();
const TTL = 300; // short-lived links so access ends soon after a ban

/** Turns a stored file path in the private profile-media bucket into a viewable link. */
export function useMediaUrl(path: string | null | undefined) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    if (!path) { setUrl(null); return; }
    let hit = cache.get(path);
    if (!hit || Date.now() - hit.at > (TTL - 30) * 1000) {
      hit = { at: Date.now(), p: supabase.storage.from("profile-media").createSignedUrl(path, TTL).then(({ data }) => data?.signedUrl ?? null) };
      cache.set(path, hit);
    }
    const p = hit.p;
    let live = true;
    p.then((u) => { if (live) setUrl(u); });
    return () => { live = false; };
  }, [path]);
  return url;
}
