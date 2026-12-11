import type { CSSProperties } from "react";
import Image from "next/image";
import heroImages from "@/lib/heroImages.json";
import { thumbUrls } from "@/lib/thumbs";
import { HeroPicture } from "./HeroPicture";

/**
 * A photo that fills its (relative) parent, like next/image with `fill`, from the pre-made webp copies
 * (no /_next/image requests). Card size by default; `large` adds the 1200 px copy for galleries and page
 * heroes. Photos without a copy yet go through next/image.
 */
export function ThumbImage({
  src,
  alt,
  sizes,
  className = "",
  style,
  large = false,
  priority = false,
  eager = priority,
}: {
  src: string;
  alt: string;
  sizes: string;
  className?: string;
  style?: CSSProperties;
  large?: boolean;
  priority?: boolean;
  eager?: boolean;
}) {
  const fill = "absolute inset-0 h-full w-full " + className;
  if (src.replace(/\.jpg$/, "") in heroImages) return <HeroPicture src={src} alt={alt} sizes={sizes} className={fill} priority={priority} />;
  const t = thumbUrls(src);
  if (!t) return <Image src={src} alt={alt} fill sizes={sizes} className={className} style={style} priority={priority} loading={!priority && eager ? "eager" : undefined} />;
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={large ? t.t1200 : t.t640}
      srcSet={`${t.t256} 256w, ${t.t640} 640w${large ? `, ${t.t1200} 1200w` : ""}`}
      sizes={sizes}
      alt={alt}
      className={fill}
      style={style}
      loading={eager ? "eager" : "lazy"}
      fetchPriority={priority ? "high" : undefined}
      decoding="async"
    />
  );
}
