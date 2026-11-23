import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

const cache = new Map<string, Promise<string | null>>();

/** Turns a stored file path in the private profile-media bucket into a viewable link. */
export function useMediaUrl(path: string | null | undefined) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    if (!path) { setUrl(null); return; }
    let p = cache.get(path);
    if (!p) {
      p = supabase.storage.from("profile-media").createSignedUrl(path, 3600).then(({ data }) => data?.signedUrl ?? null);
      cache.set(path, p);
    }
    let live = true;
    p.then((u) => { if (live) setUrl(u); });
    return () => { live = false; };
  }, [path]);
  return url;
}
