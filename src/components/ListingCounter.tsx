"use client";

import { useEffect } from "react";

/**
 * Counts that this listing was opened, and taps on its links marked data-count="call", "website" or "directions".
 * Only the listing and the kind are sent (cloudflare/listing-counts.ts keeps a total per day). Each kind counts
 * once per listing in a browser tab, so reloading or tapping twice does not add up.
 */
export function ListingCounter({ slug }: { slug: string }) {
  useEffect(() => {
    if (navigator.webdriver) return;
    const count = (kind: string) => {
      const key = `wty_c_${slug}_${kind}`;
      try {
        if (sessionStorage.getItem(key)) return;
        sessionStorage.setItem(key, "1");
      } catch {
        /* storage is off: count it */
      }
      const data = JSON.stringify({ slug, kind });
      // A beacon still goes out when the tap opens another site or the phone app.
      if (navigator.sendBeacon?.("/api/listing-event", new Blob([data], { type: "application/json" }))) return;
      fetch("/api/listing-event", { method: "POST", body: data, headers: { "Content-Type": "application/json" }, keepalive: true }).catch(() => {});
    };
    const onTap = (e: MouseEvent) => {
      if (e.type === "auxclick" && e.button !== 1) return; // right click opens a menu, not the link
      const kind = (e.target as Element | null)?.closest?.("a[data-count]")?.getAttribute("data-count");
      if (kind) count(kind);
    };
    // A quick bounce or a page opened in a background tab is not a view.
    let timer: ReturnType<typeof setTimeout> | undefined;
    const start = () => {
      clearTimeout(timer);
      if (document.visibilityState === "visible") timer = setTimeout(() => count("view"), 1000);
    };
    start();
    document.addEventListener("visibilitychange", start);
    document.addEventListener("click", onTap);
    document.addEventListener("auxclick", onTap);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", start);
      document.removeEventListener("click", onTap);
      document.removeEventListener("auxclick", onTap);
    };
  }, [slug]);
  return null;
}
