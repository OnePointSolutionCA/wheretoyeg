import type { Metadata } from "next";
import Link from "@/components/Link";
import { BusinessCard } from "@/components/BusinessCard";
import { getBusinesses, getCategories } from "@/lib/content";
import { OCCASIONS, OCCASIONS_PATH, occasionPicks } from "@/lib/occasions";
import { breadcrumbSchema, itemListSchema, JsonLd } from "@/lib/schema-extra";
import { pageMeta } from "@/lib/seo";
import { toCard } from "@/lib/slim";

// Content only changes on deploy, same as the other collection pages.
export const revalidate = 86400;

const TITLE = "Edmonton Restaurants by Occasion | Date Night, Family, Groups";
const DESCRIPTION =
  "Find an Edmonton restaurant for the occasion: date night, dinner with kids, big groups, weekend brunch, halal, quick lunch, late night, meat free or dessert.";

export const metadata: Metadata = {
  title: { absolute: TITLE },
  description: DESCRIPTION,
  ...pageMeta({ path: OCCASIONS_PATH, title: TITLE, description: DESCRIPTION, image: "/photos/_hero/restaurants.jpg" }),
};

export default function RestaurantsByOccasionPage() {
  const all = getBusinesses();
  const catNames = Object.fromEntries(getCategories().map((c) => [c.slug, c.name]));
  const groups = OCCASIONS.map((o) => ({ o, picks: occasionPicks(o, all) }));
  const listed = groups.flatMap((g) => g.picks);

  return (
    <>
      <JsonLd data={breadcrumbSchema([{ name: "Home", href: "/" }, { name: "Collections", href: "/collections" }, { name: "Restaurants by Occasion" }])} />
      <JsonLd data={itemListSchema("Edmonton restaurants by occasion", OCCASIONS_PATH, listed.map((b) => ({ name: b.name, href: `/${b.category}/${b.slug}` })))} />

      <section className="border-b border-line bg-mist">
        <div className="container-page py-12">
          <nav className="text-xs text-teal-500" aria-label="Breadcrumb">
            <Link href="/" className="hover:text-coral">Home</Link> <span className="px-1">›</span>{" "}
            <Link href="/collections" className="hover:text-coral">Collections</Link> <span className="px-1">›</span>{" "}
            <span className="font-semibold text-teal">Restaurants by Occasion</span>
          </nav>
          <h1 className="mt-3 font-display text-4xl font-extrabold tracking-tight text-teal sm:text-5xl">Edmonton Restaurants by Occasion</h1>
          <p className="mt-3 max-w-2xl text-teal-500 sm:text-lg">
            Start with the plan, not the cuisine. Pick the occasion below and you get three places to look at first, plus the full list or guide
            if you want more choice.
          </p>
          <div className="mt-6 flex flex-wrap gap-2">
            {groups.map(({ o }) => (
              <a key={o.id} href={`#${o.id}`} className="chip">{o.label}</a>
            ))}
          </div>
        </div>
      </section>

      {groups.map(({ o, picks }) => (
        <section key={o.id} id={o.id} className="container-page mt-14 scroll-mt-28">
          <h2 className="section-title">{o.heading}</h2>
          <p className="mt-3 max-w-3xl text-teal-500">{o.text}</p>
          <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {picks.map((b) => (
              <BusinessCard key={b.slug} business={toCard(b)} categoryName={catNames[b.category]} />
            ))}
          </div>
          <div className="mt-5 flex flex-wrap gap-2">
            {o.links.map((l) => (
              <Link key={l.href} href={l.href} className="chip">{l.label} <span aria-hidden>→</span></Link>
            ))}
          </div>
        </section>
      ))}

      <section className="container-page mb-16 mt-16">
        <div className="rounded-2xl border border-line bg-mist p-6">
          <p className="eyebrow">Still deciding?</p>
          <p className="mt-2 max-w-3xl text-teal-500">
            Browse all <Link href="/restaurants" className="font-semibold text-teal underline hover:text-coral">restaurants in Edmonton</Link> by
            cuisine and area, or see every <Link href="/collections" className="font-semibold text-teal underline hover:text-coral">collection</Link>.
            Ratings come from Google. Check hours with the restaurant before a special trip.
          </p>
        </div>
      </section>
    </>
  );
}
