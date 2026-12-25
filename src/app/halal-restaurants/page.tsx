import { ChipGroup } from "@/components/ChipGroup";
import type { Metadata } from "next";
import { ThumbImage } from "@/components/ThumbImage";
import Link from "@/components/Link";
import { notFound } from "next/navigation";
import { getBusinesses, getBusinessesByCategory, getCategoryBySlug } from "@/lib/content";
import { getBlogPosts } from "@/lib/blog";
import { FilterableList } from "@/components/FilterBar";
import { BusinessCard } from "@/components/BusinessCard";
import { FaqSection, type FaqEntry } from "@/components/FaqSection";
import { RelatedGuides } from "@/components/RelatedGuides";
import { ListingIndex } from "@/components/ListingIndex";
import { breadcrumbSchema, itemListSchema, JsonLd } from "@/lib/schema-extra";
import { byRank, hubCount, hubHref } from "@/lib/areas";
import { fitTitle, listJoin, metaDescription, nf, pageMeta } from "@/lib/seo";
import { toCard, toListItem } from "@/lib/slim";
import { SITE } from "@/lib/site";
import { displayDayHours } from "@/lib/openNow";

/** One indexable page for the site's biggest niche: every restaurant marked halal. */

// Content only changes on deploy (every push and the daily refresh job rebuild everything),
// so a once a day safety refresh is enough and keeps Vercel cache writes low.
export const revalidate = 86400;

const PATH = "/halal-restaurants";
/** Last time the halal list itself was checked and extended. Change both when the list is reviewed again. */
const UPDATED = "December 2026";
const UPDATED_ISO = "2026-12";

function halalRestaurants() {
  return getBusinessesByCategory("restaurants")
    .filter((b) => b.amenities?.includes("Halal"))
    .sort(byRank);
}

/** One pick per brand so chain branches don't fill the list. */
function distinct<T extends { name: string }>(list: T[], n: number) {
  const seen = new Set<string>();
  const out: T[] = [];
  for (const b of list) {
    const brand = b.name.toLowerCase().replace(/[^a-z0-9 ]/g, "").split(/\s+/).slice(0, 2).join(" ");
    if (seen.has(brand)) continue;
    seen.add(brand);
    out.push(b);
    if (out.length >= n) break;
  }
  return out;
}

export function generateMetadata(): Metadata {
  const list = halalRestaurants();
  const n = list.length;
  const title = fitTitle([
    `Halal Restaurants in Edmonton | ${n} Spots Ranked | WhereToYEG`,
    `Halal Restaurants in Edmonton | ${n} Spots Ranked by Reviews`,
    `Halal Restaurants in Edmonton | ${n} Spots Ranked`,
  ]);
  const description = metaDescription(
    [
      `Find halal restaurants in Edmonton: shawarma, Pakistani, Afghan, burgers, pizza and more. Compare ${n} spots by Google rating, with hours and directions.`,
    ],
    ["Free to browse.", "Updated as new reviews come in."],
  );
  return {
    title: { absolute: title },
    description,
    ...pageMeta({ path: PATH, title, description, image: "/photos/_hero/restaurants.jpg" }),
  };
}

export default function HalalRestaurantsPage() {
  const cat = getCategoryBySlug("restaurants");
  if (!cat) notFound();
  const list = halalRestaurants();
  const n = list.length;
  const all = getBusinesses();
  const subNames = new Map((cat.subcategories ?? []).map((s) => [s.slug, s.name]));

  const cuisines = [...list.reduce((m, b) => (b.subcategory ? m.set(b.subcategory, (m.get(b.subcategory) ?? 0) + 1) : m), new Map<string, number>())]
    .filter(([slug]) => subNames.has(slug))
    .sort((a, b) => b[1] - a[1]);
  const areas = [...list.reduce((m, b) => (SITE.neighborhoods.includes(b.neighborhood) ? m.set(b.neighborhood, (m.get(b.neighborhood) ?? 0) + 1) : m), new Map<string, number>())]
    .sort((a, b) => b[1] - a[1]);

  const rated = list.filter((b) => b.rating > 0 && b.review_count > 0);
  const avg = rated.length ? rated.reduce((s, b) => s + Number(b.rating), 0) / rated.length : 0;
  const reviews = rated.reduce((s, b) => s + Number(b.review_count), 0);
  const top = distinct(list.filter((b) => b.review_count >= 20), 3);
  const sunday = list.filter((b) => b.hours?.sunday && !/closed/i.test(b.hours.sunday));
  const halalMeat = all.filter((b) => b.category === "grocery-markets" && b.subcategory === "halal-meat");
  const halalBakeries = all.filter((b) => b.category === "bakeries" && b.amenities?.includes("Halal"));
  const amenities = Array.from(new Set(list.flatMap((b) => b.amenities ?? []))).sort();
  // Certified kosher kitchens, plus grocery stores that carry a kosher section.
  const kosher = all.filter((b) => b.amenities?.includes("Kosher")).sort(byRank);
  const kosherGroceries = all.filter((b) => b.amenities?.includes("Kosher Section")).sort(byRank);
  const catNames = new Map([...new Set(kosher.map((b) => b.category))].map((slug) => [slug, getCategoryBySlug(slug)?.name ?? slug]));
  const guides = getBlogPosts().filter((p) => p.slug.includes("halal") || p.tags?.includes("halal")).slice(0, 3);

  const faq: FaqEntry[] = [
    ...(top.length >= 2
      ? [{
          q: "What are the best halal restaurants in Edmonton?",
          a: `Ranked by Google rating and review volume, the top halal restaurants on WhereToYEG right now are ${listJoin(top.map((b) => `${b.name} (${Number(b.rating).toFixed(1)}★, ${nf(b.review_count)} reviews)`))}. Ratings refresh as new reviews come in.`,
          links: top.map((b) => ({ label: b.name, href: `/${b.category}/${b.slug}` })),
        }]
      : []),
    {
      q: "How many halal restaurants are in Edmonton?",
      a: `WhereToYEG lists ${nf(n)} restaurants marked halal across Edmonton and nearby towns${cuisines.length >= 3 ? `. The most common are ${listJoin(cuisines.slice(0, 3).map(([slug, c]) => `${subNames.get(slug)} (${c})`))}` : ""}.`,
      links: cuisines.slice(0, 4).map(([slug]) => ({ label: `Halal ${subNames.get(slug)}`, href: `/restaurants/${slug}?amenity=Halal` })),
    },
    ...(sunday.length >= 3
      ? [{
          q: "Which halal restaurants are open on Sunday?",
          a: `${nf(sunday.length)} of the halal restaurants listed here show Sunday hours, including ${listJoin(distinct(sunday, 3).map((b) => `${b.name} (${displayDayHours(b.hours.sunday)})`))}. Hours change, so check the listing or call ahead.`,
          links: distinct(sunday, 3).map((b) => ({ label: b.name, href: `/${b.category}/${b.slug}` })),
        }]
      : []),
    {
      q: "Is KFC halal in Edmonton?",
      a: "KFC Canada does not say on its website that its Edmonton restaurants serve halal chicken, so we do not list KFC as halal. Halal status at a chain can change from one location to the next, so ask the restaurant directly before you order. For fried chicken that is marked halal, see our halal chicken list.",
      links: [{ label: "Halal chicken in Edmonton", href: "/restaurants/halal-chicken" }],
    },
    {
      q: "Is Chick-fil-A halal in Edmonton?",
      a: "No. Chick-fil-A says on its own website that it does not have menu items that meet halal standards, and we have not seen a different statement for its Edmonton restaurants. For a halal chicken sandwich or burger, try the halal chicken and burger spots on this page.",
      links: [
        { label: "Halal chicken in Edmonton", href: "/restaurants/halal-chicken" },
        { label: "Halal burgers", href: "/restaurants/burgers?amenity=Halal" },
      ],
    },
    {
      q: "Is Tim Hortons halal in Edmonton?",
      a: "Tim Hortons does not say on its Canadian website or in its help centre that its food is halal, so we do not list it as halal. Its menu also includes bacon sandwiches. If you still want to go, check the ingredients of each item and ask the restaurant directly before you order. For coffee and a snack, see our halal cafés.",
      links: [{ label: "Halal cafés in Edmonton", href: "/cafes-coffee-shops?amenity=Halal" }],
    },
    {
      q: "Is Karahi Boys halal in Edmonton?",
      a: "Yes. Karahi Boys calls itself a halal Pakistani restaurant on its own website. The Edmonton restaurant is at 309 Parsons Rd SW. If you need to see a certificate, ask the restaurant directly.",
      links: [
        { label: "Karahi Boys in Edmonton", href: "/restaurants/karahi-boys" },
        { label: "Best Pakistani food in Edmonton", href: "/blog/best-pakistani-food-edmonton-2026" },
      ],
    },
    {
      q: "Is every restaurant on this page halal certified?",
      a: "Every restaurant here is marked halal on WhereToYEG. Halal status and suppliers can change, so if certification matters to you, confirm it with the restaurant directly before you go.",
    },
    ...(halalMeat.length >= 2
      ? [{
          q: "Where can I buy halal meat in Edmonton?",
          a: `We list ${nf(halalMeat.length)} halal butchers and meat shops in and around Edmonton. Our halal meat market guide covers what each one is known for.`,
          links: [
            { label: "Halal butchers", href: "/grocery-markets/halal-meat" },
            { label: "Halal meat market guide", href: "/blog/halal-meat-markets-edmonton" },
          ],
        }]
      : []),
    ...(kosher.length + kosherGroceries.length > 0
      ? [{
          q: "Where can I find kosher food in Edmonton?",
          a: `${listJoin([...kosher, ...kosherGroceries].map((b) => b.name))} ${kosher.length + kosherGroceries.length === 1 ? "is" : "are"} listed on WhereToYEG for kosher food. Kosher and halal are separate standards, so if either one matters to you, check the certification with the business before you buy.`,
          links: [...kosher, ...kosherGroceries].map((b) => ({ label: b.name, href: `/${b.category}/${b.slug}` })),
        }]
      : []),
  ];

  return (
    <>
      <JsonLd
        data={breadcrumbSchema([
          { name: "Home", href: "/" },
          { name: "Restaurants", href: "/restaurants" },
          { name: "Halal Restaurants" },
        ])}
      />
      <JsonLd data={itemListSchema("Halal restaurants in Edmonton", PATH, list.map((b) => ({ name: b.name, href: `/${b.category}/${b.slug}` })))} />

      <section className="relative overflow-hidden bg-teal text-white">
        <ThumbImage large src="/photos/_hero/restaurants.jpg" alt="" priority sizes="100vw" className="object-cover opacity-50" />
        <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/55 to-black/35" aria-hidden="true" />
        <div className="container-page relative py-14 sm:py-20" data-reveal="left">
          <nav className="flex flex-wrap items-center gap-x-1.5 text-xs text-white/70" aria-label="Breadcrumb">
            <Link href="/" className="hover:text-white">Home</Link>
            <span aria-hidden>›</span>
            <Link href="/restaurants" className="hover:text-white">Restaurants</Link>
            <span aria-hidden>›</span>
            <span className="font-semibold text-white">Halal</span>
          </nav>
          <h1 className="mt-3 font-display text-4xl font-extrabold leading-[1.05] tracking-tight drop-shadow-lg sm:text-6xl">
            Halal Restaurants
            <br className="hidden sm:block" /> <span className="text-coral">in Edmonton</span>
          </h1>
          <p className="mt-4 max-w-2xl text-white/85 sm:text-lg">
            Every restaurant on this page is marked halal on WhereToYEG. We rank them by Google rating and review volume, so the places
            people keep going back to sit at the top.
            {cuisines.length >= 3 &&
              ` The biggest groups here are ${listJoin(cuisines.slice(0, 3).map(([slug]) => subNames.get(slug) ?? slug))}.`}
          </p>
          <div className="mt-5 flex flex-wrap gap-2 text-xs font-bold uppercase tracking-wider">
            <span className="rounded-full bg-white/15 px-3 py-1.5 backdrop-blur">{n} spots</span>
            {avg > 0 && <span className="rounded-full bg-white/15 px-3 py-1.5 backdrop-blur">★ {avg.toFixed(1)} avg rating</span>}
            {reviews > 0 && <span className="rounded-full bg-white/15 px-3 py-1.5 backdrop-blur">{nf(reviews)} Google reviews</span>}
          </div>
          <p className="mt-4 text-sm font-semibold text-white/80">
            <time dateTime={UPDATED_ISO}>Updated {UPDATED}</time>
          </p>
        </div>
      </section>

      <section className="border-b border-line bg-mist">
        <div className="container-page space-y-4 py-5">
          <ChipGroup
            label="By cuisine"
            chips={cuisines.map(([slug, count]) => ({
              href: `/restaurants/${slug}?amenity=Halal`,
              label: subNames.get(slug) ?? slug,
              count,
            }))}
          />
          {areas.length > 0 && (
            <ChipGroup
              label="By area"
              chips={areas.map(([area, count]) => ({
                href:
                  hubCount("restaurants", area) >= 3
                    ? `${hubHref("restaurants", area)}?amenity=Halal`
                    : `/restaurants?amenity=Halal&neighborhood=${encodeURIComponent(area)}`,
                label: area,
                count,
              }))}
            />
          )}
        </div>
      </section>

      <section className="container-page py-10" data-reveal="right">
        <FilterableList
          items={list.map(toListItem)}
          categoryName="Restaurants"
          neighborhoods={Array.from(new Set(list.map((b) => b.neighborhood))).filter(Boolean).sort()}
          amenities={amenities}
        />
      </section>

      <ListingIndex businesses={list} title="Halal restaurants in Edmonton, A to Z" className="container-page" />

      <section className="container-page mt-12">
        <div className="rounded-2xl border border-line bg-mist p-6">
          <p className="eyebrow">More halal in Edmonton</p>
          <h2 className="mt-1 font-display text-xl font-bold text-teal">Butchers, bakeries, caterers and guides</h2>
          <div className="mt-4 flex flex-wrap gap-2">
            {halalMeat.length > 0 && <Link href="/grocery-markets/halal-meat" className="chip">Halal butchers <span className="text-teal-300">{halalMeat.length}</span></Link>}
            <Link href="/bakeries/halal-bakeries" className="chip">Halal bakeries</Link>
            {halalBakeries.length > 0 && <Link href="/bakeries?amenity=Halal" className="chip">All bakeries marked halal <span className="text-teal-300">{halalBakeries.length}</span></Link>}
            <Link href="/catering/halal-catering" className="chip">Halal catering</Link>
            <Link href="/collections/halal-foodie-tour" className="chip">Halal foodie tour</Link>
            <Link href="/restaurants/halal-chicken" className="chip">Halal chicken</Link>
            <Link href="/blog/halal-food-guide-edmonton-2026" className="chip">Halal food guide</Link>
            <Link href="/blog/halal-sushi-edmonton" className="chip">Halal sushi guide</Link>
            <Link href="/blog/edmonton-halal-smash-burgers" className="chip">Halal smash burger guide</Link>
            {kosher.length + kosherGroceries.length > 0 && <a href="#kosher" className="chip">Kosher spots <span className="text-teal-300">{kosher.length + kosherGroceries.length}</span></a>}
          </div>
        </div>
      </section>

      {kosher.length + kosherGroceries.length > 0 && (
        <section id="kosher" className="container-page mt-12 scroll-mt-28" data-reveal="up">
          <p className="eyebrow">Kosher in Edmonton</p>
          <h2 className="section-title mt-1">Kosher spots</h2>
          <p className="mt-3 max-w-3xl text-teal-500">
            Many halal diners also choose certified kosher spots, especially for baked goods and packaged food. Kosher and halal are
            separate religious standards with their own rules, so one is not a stand in for the other. If it matters to you, check the
            certification with the business before you buy.
          </p>
          {kosher.length > 0 && (
            <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {kosher.map((b) => (
                <BusinessCard key={b.slug} business={toCard(b)} categoryName={catNames.get(b.category)} />
              ))}
            </div>
          )}
          {kosherGroceries.length > 0 && (
            <div className="mt-6 rounded-2xl border border-line bg-mist p-5">
              <p className="text-sm font-bold text-teal">Grocery stores with a kosher section</p>
              <p className="mt-1 text-sm text-teal-500">These are regular supermarkets that stock kosher meat, dairy and baked goods. Look for the hechsher on each product.</p>
              <div className="mt-3 flex flex-wrap gap-2">
                {kosherGroceries.map((b) => (
                  <Link key={b.slug} href={`/${b.category}/${b.slug}`} className="chip">
                    {b.name} {b.neighborhood && <span className="text-teal-300">{b.neighborhood}</span>}
                  </Link>
                ))}
              </div>
            </div>
          )}
        </section>
      )}

      <div className="mt-12 bg-mist pb-14 pt-2 sm:pb-20">
        <RelatedGuides posts={guides} title="Halal guides for Edmonton" />
        <FaqSection title="Halal restaurants in Edmonton: FAQ" items={faq} />
      </div>
    </>
  );
}
