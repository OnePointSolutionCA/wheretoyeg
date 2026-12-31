import { Suspense } from "react";
import type { Metadata } from "next";
import { SearchClient } from "./SearchClient";
import { SITE } from "@/lib/site";
import { pageMeta } from "@/lib/seo";
import { getBusinesses, getCategories } from "@/lib/content";
import { pinnedFirst } from "@/lib/pin";
import { toSearchItem } from "@/lib/slim";
import { SPONSORED_LISTINGS } from "@/lib/advertisers";
import { thumbUrls } from "@/lib/thumbs";
import { CARD_SIZES } from "@/components/BusinessCard";
import { LIST_URL, PAGE } from "./config";

const TITLE = "Search Edmonton businesses";
const DESCRIPTION =
  `Search every business listed on ${SITE.name} by name, cuisine, service, or neighbourhood.`;

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  ...pageMeta({ path: "/search", title: `${TITLE} | ${SITE.name}`, description: DESCRIPTION }),
  robots: { index: false, follow: true },
};

// Categories for the picker, each with the services that actually have listings.
function searchCategories() {
  const filled = new Set(getBusinesses().map((b) => `${b.category}/${b.subcategory}`));
  return getCategories().map((c) => ({
    name: c.name,
    slug: c.slug,
    subs: (c.subcategories ?? []).filter((s) => filled.has(`${c.slug}/${s.slug}`)).map((s) => ({ name: s.name, slug: s.slug })),
  }));
}

/**
 * Asks at once, instead of after the scripts, for what the visitor waits for: the full list when they arrive
 * with a search or filter, otherwise the photo on the first card.
 */
function earlyLoad(photo?: string) {
  const t = photo ? thumbUrls(photo) : null;
  const image = t && { as: "image", imageSrcset: `${t.t256} 256w, ${t.t640} 640w`, imageSizes: CARD_SIZES, fetchPriority: "high" };
  const list = { as: "fetch", crossOrigin: "anonymous", href: LIST_URL };
  return `(function(){var o=/[?&](q|neighborhood|category)=[^&]/.test(location.search)?${JSON.stringify(list)}:${JSON.stringify(image)};if(o)document.head.appendChild(Object.assign(document.createElement("link"),{rel:"preload"},o))})()`;
}

export default function SearchPage() {
  const all = getBusinesses();
  // The list an empty search opens with, in the page itself, so it shows without waiting for every listing to load.
  const first = pinnedFirst([...all].sort((a, b) => (b.review_count ?? 0) - (a.review_count ?? 0)))
    .slice(0, PAGE)
    .map((b) => toSearchItem(b, SPONSORED_LISTINGS.get(b.slug)));
  return (
    <section className="container-page py-10 sm:py-14">
      <script dangerouslySetInnerHTML={{ __html: earlyLoad(first[0]?.photo) }} />
      <Suspense fallback={<div className="min-h-screen text-teal-500">Loading search…</div>}>
        <SearchClient neighborhoods={SITE.neighborhoods} categories={searchCategories()} first={first} total={all.length} />
      </Suspense>
    </section>
  );
}
