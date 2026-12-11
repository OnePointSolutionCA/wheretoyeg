"use client";

import NextLink from "next/link";
import { useRouter } from "next/navigation";
import { useRef, type ComponentProps } from "react";

/**
 * Use this instead of next/link. next/link prefetches every link that scrolls into view, which was
 * more than half of all requests on the list pages (Dec 2026). Here nothing is prefetched on its own:
 * a page is fetched only when the mouse rests on its link (Next 14 skips even that with
 * prefetch={false}), so clicks stay quick. Renders the same plain <a href>.
 */
export default function Link({ onMouseEnter, onMouseLeave, ...props }: ComponentProps<typeof NextLink>) {
  const router = useRouter();
  const timer = useRef<ReturnType<typeof setTimeout>>();
  const { href } = props;
  return (
    <NextLink
      {...props}
      prefetch={false}
      onMouseEnter={(e) => {
        onMouseEnter?.(e);
        // Same-site pages only, and not while the mouse is just passing over.
        if (typeof href !== "string" || !href.startsWith("/") || href.startsWith("//")) return;
        clearTimeout(timer.current);
        timer.current = setTimeout(() => router.prefetch(href), 120);
      }}
      onMouseLeave={(e) => {
        onMouseLeave?.(e);
        clearTimeout(timer.current);
      }}
    />
  );
}
