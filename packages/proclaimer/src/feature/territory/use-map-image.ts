import { useEffect, useState } from "react";
import { getSupabase } from "../../database/supabase/context.ts";

const MAP_IMAGE_PREFIX = "storage://map/";

export function useMapImage(url: string): { src: string | null; error: boolean } {
  const [image, setImage] = useState<{ url: string; src: string | null; error: boolean } | null>(
    null,
  );
  const stored = url.startsWith(MAP_IMAGE_PREFIX);

  useEffect(() => {
    if (!stored) return;
    setImage(null);
    let active = true;
    const controller = new AbortController();
    let objectUrl: string | undefined;

    async function load() {
      try {
        const { data } = getSupabase()
          .storage.from("map")
          .getPublicUrl(url.slice(MAP_IMAGE_PREFIX.length));
        const response = await fetch(data.publicUrl, {
          credentials: "omit",
          signal: controller.signal,
        });
        if (!response.ok) throw new Error("Map image unavailable");
        const blob = await response.blob();
        if (!active) return;
        objectUrl = URL.createObjectURL(blob);
        setImage({ url, src: objectUrl, error: false });
      } catch {
        if (active) setImage({ url, src: null, error: true });
      }
    }

    void load();
    return () => {
      active = false;
      controller.abort();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [url, stored]);

  if (!stored) return { src: url, error: false };
  return image?.url === url ? image : { src: null, error: false };
}
