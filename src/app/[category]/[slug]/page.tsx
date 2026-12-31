import type { Metadata } from "next";
import Link from "@/components/Link";
import { ThumbImage } from "@/components/ThumbImage";
import { notFound } from "next/navigation";
import {
  getBusinesses,
  getBusiness,
  getCategories,
  getCategoryBySlug,
  getBusinessesByCategory,
  getBusinessesBySubcategory,
  getSubcategory,
  countBySubcategory,
} from "@/lib/content";
import { StarRating } from "@/components/StarRating";
import { OpenNowBadge } from "@/components/OpenNowBadge";
import { BusinessGallery } from "@/components/BusinessGallery";
import { BusinessHours } from "@/components/BusinessHours";
import { QuickActions, MobileActionBar } from "@/components/QuickActions";
import { OnePointAd } from "@/components/OnePointAd";
import { pickAdvertiser, relevantAdvertiser } from "@/lib/advertisers";
import { CheckIcon, ClockIcon, GlobeIcon, InfoIcon, MailIcon, NavIcon, PhoneIcon, PinIcon } from "@/components/icons";
import { ReviewCard } from "@/components/ReviewCard";
import { BusinessCard } from "@/components/BusinessCard";
import { RelatedGuides } from "@/components/RelatedGuides";
import { relatedPostsFor } from "@/lib/related";
import { categoryFaq, subLabel, subNoun } from "@/lib/faq";
import { FaqSection, type FaqEntry } from "@/components/FaqSection";
import { displayDayHours } from "@/lib/openNow";
import type { Business, Subcategory } from "@/lib/types";
import { FilterableList } from "@/components/FilterBar";
import { SubcategoryPills } from "@/components/SubcategoryPills";
import { ChipGroup } from "@/components/ChipGroup";
import { businessSchema } from "@/lib/schema";
import { breadcrumbSchema, JsonLd } from "@/lib/schema-extra";
import { deliveryLinks } from "@/lib/delivery";
import { SITE } from "@/lib/site";
import { areaSlug, isOutOfProvince, placeLabel } from "@/lib/place";
import { toListItem } from "@/lib/slim";
import { ListingIndex } from "@/components/ListingIndex";
import { AtAGlance } from "@/components/AtAGlance";
import { AreaHub, areaHubMetadata } from "@/components/AreaHub";
import { itemListSchema } from "@/lib/schema-extra";
import {
  HUB_MIN,
  SUB_INDEX,
  isThinListing,
  allHubs,
  areaFromSlug,
  byRank,
  duplicateCanonicals,
  hubCount,
  hubHref,
  hubsForCategory,
  namePlaceCount,
} from "@/lib/areas";
import { CATEGORY_HEADING, CATEGORY_PLURAL, TITLE_MAX, businessType, fitTitle, metaDescription, nf, pageMeta, titleCase } from "@/lib/seo";
import { clip, plainDashes } from "@/lib/text";
import { IntroText } from "@/components/LinkedText";
import { WhereToStart } from "@/components/WhereToStart";
import { BadgeSnippet } from "@/components/BadgeSnippet";
import { ListingCounter } from "@/components/ListingCounter";

const FOOD_CATEGORIES = new Set(["restaurants", "cafes-coffee-shops", "bakeries", "catering", "grocery-markets"]);

/**
 * The [category]/[slug] route serves two things:
 *   1. Subcategory listing pages, e.g. /medical/pharmacies or /restaurants/burgers
 *   2. Premium business detail pages, e.g. /barbers/fades-by-mike
 *
 * We check the subcategory first; if no match, we look for a business by slug.
 */

// Content only changes on deploy (every push and the daily refresh job rebuild everything),
// so a once a day safety refresh is enough and keeps Vercel cache writes low.
export const revalidate = 86400;

export async function generateStaticParams() {
  const params: { category: string; slug: string }[] = [];
  // Subcategory URLs
  for (const c of getCategories()) {
    for (const s of c.subcategories ?? []) {
      params.push({ category: c.slug, slug: s.slug });
    }
  }
  // Category hubs per area, e.g. /restaurants/sherwood-park
  for (const h of allHubs()) {
    if (!h.sub) params.push({ category: h.category, slug: areaSlug(h.area) });
  }
  // Business detail URLs (every business, not just premium)
  for (const b of getBusinesses()) {
    params.push({ category: b.category, slug: b.slug });
  }
  return params;
}

/** A category's listings in one named area, when there are enough for a hub page. */
function areaHub(categorySlug: string, slug: string) {
  const area = areaFromSlug(slug);
  if (!area) return null;
  const businesses = getBusinessesByCategory(categorySlug).filter((b) => b.neighborhood === area);
  return businesses.length >= HUB_MIN ? { area, businesses } : null;
}

export async function generateMetadata({ params }: { params: { category: string; slug: string } }): Promise<Metadata> {
  const cat = getCategoryBySlug(params.category);
  if (!cat) return {};
  const sub = getSubcategory(params.category, params.slug);
  if (sub) {
    const label = subLabel(cat.slug, sub.name, sub.slug);
    const noun = subNoun(cat.slug, sub.name, sub.slug);
    const list = getBusinessesBySubcategory(cat.slug, sub.slug);
    const count = list.length;
    const spots = count === 1 ? "Spot" : "Spots";
    const title = fitTitle([
      `Best ${label} in Edmonton | ${count} ${spots} Near Me | WhereToYEG`,
      `Best ${label} in Edmonton | ${count} ${spots} Near Me`,
      `Best ${label} in Edmonton (${count} ${spots})`,
      `Best ${label} in Edmonton`,
      `${label} in Edmonton`,
    ]);
    const top = [...list].filter((b) => b.rating > 0 && b.review_count >= 10).sort(byRank).slice(0, 2);
    const desc = metaDescription(
      [
        `Looking for ${noun} near me in Edmonton? Compare ${count} local ${count === 1 ? "spot" : "spots"} ranked by Google rating, with hours, photos and directions.`,
        top.length === 2 ? `Top rated: ${top[0].name} and ${top[1].name}.` : "",
      ],
      ["Filter by price, rating or open now.", "Filter by rating or open now.", "Filter by open now.", "Free to browse.", "No sign up."],
    );
    return {
      title: { absolute: title },
      description: desc,
      keywords: [
        `best ${sub.name.toLowerCase()} Edmonton`,
        `${sub.name.toLowerCase()} near me Edmonton`,
        `${sub.name.toLowerCase()} YEG`,
        `top ${sub.name.toLowerCase()} Edmonton`,
      ],
      ...pageMeta({ path: `/${cat.slug}/${sub.slug}`, title, description: desc, image: `/photos/_hero/${cat.slug}.jpg` }),
      // Pages with only a few listings are too thin to index until more are added.
      ...(count < SUB_INDEX ? { robots: { index: false, follow: true } } : {}),
    };
  }
  const hub = areaHub(cat.slug, params.slug);
  if (hub) return areaHubMetadata({ category: cat, area: hub.area, businesses: hub.businesses });
  const b = getBusiness(params.slug);
  if (!b) return {};
  const subObj = b.subcategory ? cat.subcategories?.find((s) => s.slug === b.subcategory) : undefined;
  const subName = subObj?.name;
  const service = subName || cat.name;
  const type = businessType(cat.slug, subObj);
  const place = placeLabel(b.neighborhood);
  // Two branches with the same name in the same area get their street in the title.
  const streetLine = (b.address ?? "").split(",")[0].trim();
  const branch = namePlaceCount(b) > 1 && streetLine ? streetLine : "";
  const Type = titleCase(type);
  // A name that already holds its area (e.g. "Treehouse Indoor Playground-South Edmonton") must not repeat it.
  const norm = (s: string) => ` ${s.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim()} `;
  const areaCore = (b.neighborhood ?? "").trim();
  const nameHasArea = place === "Edmonton" ? norm(b.name).includes(" edmonton ") : !!areaCore && norm(b.name).includes(norm(areaCore));
  // A listing with no Google rating must not promise reviews, and one without real hours must not promise hours.
  const rated = b.rating > 0 && b.review_count > 0;
  const hasHours = Object.values(b.hours ?? {}).some((h) => /\d/.test(h ?? ""));
  const suffix = rated ? "Reviews & Hours" : hasHours ? "Hours & Contact" : "Contact Details";
  const title = fitTitle(
    [
      ...(b.seo_title ? [b.seo_title] : []),
      ...(nameHasArea && !branch
      ? [
          // Edmonton neighbourhoods keep the city (e.g. "Downtown Dental: Dentist in Edmonton").
          ...(place === `${areaCore}, Edmonton` && !norm(b.name).includes(" edmonton ")
            ? [`${b.name}: ${Type} in Edmonton | ${suffix}`, `${b.name}, Edmonton | ${suffix}`, ...(rated ? [`${b.name} | Edmonton Reviews`] : [])]
            : []),
          `${b.name}: ${Type} | ${suffix}`,
          `${b.name} | ${suffix}`,
          ...(rated ? [`${b.name} Reviews`] : []),
          b.name,
        ]
      : branch
      ? [
          `${b.name}, ${branch}, ${place} | ${suffix}`,
          `${b.name}, ${branch} | ${suffix}`,
          // Long names keep the word Reviews (people search "<name> reviews") before dropping it.
          ...(rated ? [`${b.name} | ${branch} Reviews`] : []),
          `${b.name} | ${branch}, ${place}`,
          `${b.name} | ${branch}`,
          `${b.name}, ${branch}`,
          // Very long names: shorten the name, not the street, so each branch keeps a unique title.
          `${clip(b.name, TITLE_MAX - branch.length - 2)}, ${branch}`,
        ]
      : [
          `${b.name}: ${Type} in ${place} | ${suffix}`,
          `${b.name}, ${place} | ${suffix}`,
          // Long names keep the word Reviews (people search "<name> reviews") before dropping it.
          ...(rated ? [`${b.name} | ${place} Reviews`] : []),
          `${b.name}: ${Type} in ${place}`,
          `${b.name} | ${place}`,
          `${b.name} | ${suffix}`,
          b.name,
          // Very long names: shorten the name, not the area, so the title stays specific.
          `${clip(b.name, TITLE_MAX - place.length - 2)}, ${place}`,
        ]),
    ],
  );
  const article = /^[aeiou]/i.test(type) ? "an" : "a";
  const written = !b.generatedDescription && b.description ? b.description : "";
  const rating = rated
      ? `Rated ${Number(b.rating).toFixed(1)} stars from ${nf(b.review_count)} Google review${b.review_count === 1 ? "" : "s"}.`
      : "";
  const sevenDays = b.hours && Object.values(b.hours).length === 7 && Object.values(b.hours).every((h) => h && /\d/.test(h) && !/closed/i.test(h));
  const desc = b.seo_description ? metaDescription([b.seo_description]) : metaDescription(
    [
      written || `${b.name} is ${article} ${type} in ${place}.`,
      rating,
      streetLine && !written ? `Find it at ${streetLine}.` : "",
      sevenDays ? "Open 7 days a week." : "",
    ],
    rated
      ? [
          "See hours, photos, reviews and directions.",
          "See photos, reviews and directions.",
          "See photos and Google reviews.",
          "See photos and reviews.",
          "Get directions.",
          "Call ahead.",
        ]
      : [hasHours ? "See hours, location and contact details." : "See location and contact details.", "Get directions.", "Call ahead."],
  );
  const canonicalPath = duplicateCanonicals().get(b.slug) ?? `/${b.category}/${b.slug}`;
  return {
    title: { absolute: title },
    description: desc,
    keywords: [
      `${b.name} Edmonton`,
      `${service} Edmonton`,
      `${service} near me`,
      `best ${service.toLowerCase()} Edmonton`,
      `${placeLabel(b.neighborhood)} ${service.toLowerCase()}`,
    ],
    ...pageMeta({ path: canonicalPath, title, description: desc, image: b.photos?.[0] || b.logo || undefined }),
    // Near empty listings stay live for visitors but out of Google until they get real details.
    ...(isThinListing(b) ? { robots: { index: false, follow: true } } : {}),
  };
}

export default function CategoryOrBusinessPage({ params }: { params: { category: string; slug: string } }) {
  const cat = getCategoryBySlug(params.category);
  if (!cat) notFound();

  // Subcategory view?
  const sub = getSubcategory(params.category, params.slug);
  if (sub) return <SubcategoryView category={cat} sub={sub} />;

  // Category hub for one area, e.g. /restaurants/sherwood-park
  const hub = areaHub(cat.slug, params.slug);
  if (hub) return <AreaHub category={cat} area={hub.area} businesses={hub.businesses} />;

  // Business detail view?
  const b = getBusiness(params.slug);
  if (b && b.category === params.category) return <BusinessView business={b} category={cat} />;

  notFound();
}

// ---------------- Subcategory view ----------------

function SubcategoryView({ category: c, sub }: { category: ReturnType<typeof getCategoryBySlug> & {}; sub: Subcategory }) {
  const businesses = getBusinessesBySubcategory(c.slug, sub.slug);
  const subCounts = countBySubcategory(c.slug);
  const neighborhoods = Array.from(new Set(businesses.map((b) => b.neighborhood))).filter(Boolean).sort();
  const amenities = Array.from(new Set(businesses.flatMap((b) => b.amenities ?? []))).sort();
  const label = subLabel(c.slug, sub.name, sub.slug);
  const noun = subNoun(c.slug, sub.name, sub.slug);
  const rated = businesses.filter((b) => b.rating > 0 && b.review_count > 0);
  const avg = rated.length ? rated.reduce((s, b) => s + Number(b.rating), 0) / rated.length : 0;
  const reviews = rated.reduce((s, b) => s + Number(b.review_count), 0);
  const halal = businesses.filter((b) => b.amenities?.includes("Halal")).length;
  const areaHubs = hubsForCategory(c.slug, sub.slug);

  return (
    <>
      <JsonLd data={breadcrumbSchema([
        { name: "Home", href: "/" },
        { name: c.name, href: `/${c.slug}` },
        { name: sub.name },
      ])} />
      {businesses.length > 0 && (
        <JsonLd
          data={itemListSchema(
            `Best ${label} in Edmonton`,
            `/${c.slug}/${sub.slug}`,
            [...businesses].sort(byRank).map((b) => ({ name: b.name, href: `/${b.category}/${b.slug}` })),
          )}
        />
      )}
      <section className="relative overflow-hidden bg-teal text-white">
        <ThumbImage large src={`/photos/_hero/${c.slug}.jpg`} alt="" priority sizes="100vw" className="object-cover opacity-50" />
        <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/55 to-black/35" aria-hidden="true" />
        <div className="container-page relative py-14 sm:py-20" data-reveal="left">
          <nav className="flex flex-wrap items-center gap-x-1.5 text-xs text-white/70" aria-label="Breadcrumb">
            <Link href="/" className="hover:text-white">Home</Link>
            <span aria-hidden>›</span>
            <Link href={`/${c.slug}`} className="hover:text-white">{c.name}</Link>
            <span aria-hidden>›</span>
            <span className="font-semibold text-white">{sub.name}</span>
          </nav>
          <h1 className="mt-3 font-display text-4xl font-extrabold leading-[1.05] tracking-tight drop-shadow-lg sm:text-6xl">
            Best {label}<br className="hidden sm:block" /> <span className="text-coral">in Edmonton</span>
          </h1>
          <p className="mt-4 max-w-2xl text-white/85 sm:text-lg">
            {businesses.length
              ? `${businesses.length} ${noun} across Edmonton and nearby communities, ranked by Google rating and review volume.`
              : `We're adding ${noun} to the map right now.`}
          </p>
          {businesses.length > 0 && (
            <div className="mt-5 flex flex-wrap gap-2 text-xs font-bold uppercase tracking-wider">
              <span className="rounded-full bg-white/15 px-3 py-1.5 backdrop-blur">{businesses.length} {businesses.length === 1 ? "spot" : "spots"}</span>
              {avg > 0 && <span className="rounded-full bg-white/15 px-3 py-1.5 backdrop-blur">★ {avg.toFixed(1)} avg rating</span>}
              {reviews > 0 && <span className="rounded-full bg-white/15 px-3 py-1.5 backdrop-blur">{reviews.toLocaleString("en-CA")} Google reviews</span>}
              {halal > 0 && <span className="rounded-full bg-coral/90 px-3 py-1.5">{halal} halal</span>}
            </div>
          )}
        </div>
      </section>

      {c.subcategories && (
        <section className="border-b border-line bg-mist">
          <div className="container-page py-5">
            {sub.intro && <IntroText text={sub.intro} />}
            <SubcategoryPills
              categorySlug={c.slug}
              subcategories={c.subcategories}
              activeSlug={sub.slug}
              counts={subCounts}
            />
            {sub.guides && sub.guides.length > 0 && (
              <ChipGroup className="mt-4" label="Guides" chips={sub.guides.map((g) => ({ href: g.href, label: g.label }))} />
            )}
            {areaHubs.length > 0 && (
              <ChipGroup className="mt-4" label="By area" chips={areaHubs.map((x) => ({ href: x.href, label: x.area, count: x.count }))} />
            )}
          </div>
        </section>
      )}

      <section className="container-page mt-8 empty:hidden">
        <WhereToStart businesses={businesses} noun={noun} />
      </section>

      <section className="container-page py-10">
        {businesses.length > 0 ? (
          <FilterableList
            items={businesses.map(toListItem)}
            categoryName={c.name}
            neighborhoods={neighborhoods}
            amenities={amenities}
          />
        ) : (
          <div className="rounded-2xl border border-dashed border-line bg-mist p-12 text-center">
            <p className="font-display text-2xl font-bold text-teal">
              No {noun} listed yet.
            </p>
            <p className="mt-2 text-teal-500">Know one worth adding? Send it our way.</p>
            <div className="mt-5 flex justify-center gap-3">
              <Link href="/get-listed" className="btn-primary">Get listed</Link>
              <Link href={`/${c.slug}`} className="btn-ghost">See all {c.name}</Link>
            </div>
          </div>
        )}
      </section>

      {/* A subcategory holding most of its category (movers) would otherwise repeat the category page. */}
      {businesses.length >= SUB_INDEX && businesses.length <= 40 && businesses.length > 0.7 * getBusinessesByCategory(c.slug).length && (
        <AtAGlance
          businesses={[...businesses].sort(byRank)}
          title={`${label} in Edmonton at a glance`}
          where="Edmonton"
          groupNoun={CATEGORY_PLURAL[c.slug] ?? c.name.toLowerCase()}
          groupCount={getBusinessesByCategory(c.slug).length}
        />
      )}

      <ListingIndex businesses={businesses} title={`${label} in Edmonton, A to Z`} className="container-page" />

      <div className="mt-10 bg-mist pb-14 pt-2 sm:pb-20">
        <RelatedGuides posts={relatedPostsFor(c.slug, { sub: sub.slug })} title="Related Edmonton guides" />
        <FaqSection
          title={`${label} in Edmonton: FAQ`}
          items={categoryFaq(c, businesses, {
            noun,
            basePath: `/${c.slug}/${sub.slug}`,
            areaHref: (n) => (hubCount(c.slug, n, sub.slug) >= HUB_MIN ? hubHref(c.slug, n, sub.slug) : undefined),
            extra: sub.faq,
          })}
        />
      </div>
    </>
  );
}

// ---------------- Business detail view ----------------

const card = "rounded-2xl border border-line bg-white shadow-card";

function BusinessView({ business: b, category: cat }: { business: ReturnType<typeof getBusiness> & {}; category: ReturnType<typeof getCategoryBySlug> & {} }) {
  const subName = b.subcategory
    ? cat.subcategories?.find((s) => s.slug === b.subcategory)?.name
    : undefined;
  const subObj = b.subcategory ? cat.subcategories?.find((s) => s.slug === b.subcategory) : undefined;
  const others = getBusinessesByCategory(cat.slug).filter((x) => x.slug !== b.slug && x.name !== b.name);
  const sameSub = (x: typeof b) => !!b.subcategory && x.subcategory === b.subcategory;
  const sameArea = (x: typeof b) => x.neighborhood === b.neighborhood;
  const ordered = [
    ...others.filter((x) => sameSub(x) && sameArea(x)),
    ...others.filter((x) => sameSub(x)),
    ...others.filter((x) => sameArea(x)),
    ...others,
  ].filter((x, i, arr) => arr.findIndex((y) => y.slug === x.slug) === i);
  const similar = ordered.slice(0, 3);
  // Plain links to more nearby listings, so every listing is a click or two from its neighbours.
  const nearby = ordered.slice(3, 11);
  const place = placeLabel(b.neighborhood);
  const type = businessType(cat.slug, subObj);
  const namedArea = SITE.neighborhoods.includes(b.neighborhood) ? b.neighborhood : undefined;
  const exploreLinks = [
    ...(namedArea && subObj && hubCount(cat.slug, namedArea, subObj.slug) >= HUB_MIN
      ? [{ label: `${subLabel(cat.slug, subObj.name, subObj.slug)} in ${namedArea}`, href: hubHref(cat.slug, namedArea, subObj.slug) }]
      : []),
    ...(namedArea && hubCount(cat.slug, namedArea) >= HUB_MIN
      ? [{ label: `${CATEGORY_HEADING[cat.slug] ?? cat.name} in ${namedArea}`, href: hubHref(cat.slug, namedArea) }]
      : []),
    ...(namedArea ? [{ label: `Everything in ${namedArea}`, href: `/neighborhoods/${areaSlug(namedArea)}` }] : []),
    ...(subObj ? [{ label: `All ${subLabel(cat.slug, subObj.name, subObj.slug)} in Edmonton`, href: `/${cat.slug}/${subObj.slug}` }] : []),
    { label: `All ${cat.name} in Edmonton`, href: `/${cat.slug}` },
  ];
  const delivery = deliveryLinks(b);
  const socials = [
    b.instagram && { label: "Instagram", href: b.instagram },
    b.facebook && { label: "Facebook", href: b.facebook },
    b.tiktok && { label: "TikTok", href: b.tiktok },
  ].filter(Boolean) as { label: string; href: string }[];

  const breadcrumbLinks = [
    { name: "Home", href: "/" },
    { name: cat.name, href: `/${b.category}` },
    ...(subName && b.subcategory ? [{ name: subName, href: `/${b.category}/${b.subcategory}` }] : []),
    { name: b.name },
  ];

  return (
    <>
      <JsonLd data={businessSchema(b)} />
      <ListingCounter slug={b.slug} />
      <JsonLd data={breadcrumbSchema(breadcrumbLinks)} />

      {/* HEADER */}
      <section className="relative overflow-hidden border-b border-line bg-gradient-to-b from-mist to-white">
        <div className="pointer-events-none absolute -right-24 -top-32 h-80 w-80 rounded-full bg-coral/10 blur-3xl" aria-hidden="true" />
        <div className="container-page relative pb-8 pt-6 sm:pb-10 sm:pt-8">
          <nav className="flex flex-wrap items-center gap-x-1.5 text-xs text-teal-300" aria-label="Breadcrumb">
            <Link href="/" className="hover:text-coral">Home</Link>
            <span aria-hidden>›</span>
            <Link href={`/${b.category}`} className="hover:text-coral">{cat.name}</Link>
            {subName && b.subcategory && (
              <>
                <span aria-hidden>›</span>
                <Link href={`/${b.category}/${b.subcategory}`} className="hover:text-coral">{subName}</Link>
              </>
            )}
            <span aria-hidden>›</span>
            <span className="font-semibold text-teal">{b.name}</span>
          </nav>

          <div className="mt-5 flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
            <div className="flex min-w-0 items-start gap-4 sm:gap-5">
              {b.logo && (
                <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded-2xl border border-line bg-white shadow-card sm:h-24 sm:w-24">
                  <ThumbImage src={b.logo} alt="" sizes="96px" className="object-contain p-2" />
                </div>
              )}
              <div className="min-w-0">
                <p className="eyebrow flex flex-wrap items-center gap-2">
                  {subName ?? cat.name}
                  {b.tier === "premium" && <span className="badge-premium">Premium</span>}
                </p>
                <h1 className="mt-1.5 font-display text-3xl font-extrabold leading-tight tracking-tight text-teal sm:text-5xl">
                  {b.name}
                </h1>
                <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
                  {b.rating > 0 && b.review_count > 0 ? (
                    <a href="#reviews" className="inline-flex min-h-[32px] items-center gap-1.5 rounded-full border border-line bg-white px-3 shadow-sm transition hover:border-teal-300">
                      <StarRating value={b.rating} count={b.review_count} compact />
                      <span className="font-bold text-teal">{b.rating.toFixed(1)}</span>
                      <span className="text-teal-300">({b.review_count.toLocaleString("en-CA")})</span>
                    </a>
                  ) : (
                    <StarRating value={0} />
                  )}
                  {b.price_range && (
                    <span className="inline-flex min-h-[32px] items-center rounded-full border border-line bg-white px-3 font-semibold text-teal shadow-sm">{b.price_range}</span>
                  )}
                  <span className="inline-flex min-h-[32px] items-center gap-1.5 rounded-full border border-line bg-white px-3 text-teal shadow-sm">
                    <PinIcon size={14} className="text-coral" /> {place}
                  </span>
                  {/* The open status fills in after load and its text length varies, so it gets
                      its own line on phones and a fixed width above that. Otherwise the chip row
                      rewraps after load and pushes the page down (layout shift). */}
                  <div className="w-full sm:w-auto">
                    <span className="inline-flex min-h-[32px] items-center rounded-full border border-line bg-white px-3 shadow-sm sm:min-w-[13.75rem] sm:justify-center">
                      <OpenNowBadge hours={b.hours} season={b.season} />
                    </span>
                  </div>
                </div>
              </div>
            </div>
            <div className="shrink-0">
              <QuickActions b={b} />
            </div>
          </div>
        </div>
      </section>

      {/* GALLERY */}
      <section className="container-page mt-6 sm:mt-8">
        <BusinessGallery photos={b.photos} name={b.name} logo={b.logo} categoryName={cat.name} category={b.category} altBase={`${b.name}, ${type} in ${place}`} alts={b.photo_alts} />
      </section>

      {/* BODY */}
      <section className="container-page mt-8 grid gap-8 lg:mt-10 lg:grid-cols-[minmax(0,1fr)_360px] lg:gap-10">
        <div className="min-w-0 space-y-8">
          <div className={card + " p-6 sm:p-8"}>
            <h2 className="font-display text-2xl font-bold text-teal">About {b.name}</h2>
            <p className="mt-3 whitespace-pre-line leading-relaxed text-teal-500">{plainDashes(b.description)}</p>

            {b.amenities?.length > 0 && (
              <div className="mt-6">
                <h3 className="text-xs font-bold uppercase tracking-[0.14em] text-teal-300">Amenities & features</h3>
                <ul className="mt-3 flex flex-wrap gap-2">
                  {b.amenities.map((a) => (
                    <li key={a} className="inline-flex items-center gap-1.5 rounded-full bg-mist px-3 py-1.5 text-sm font-medium text-teal">
                      <CheckIcon className="text-coral" />
                      {a}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {b.tags?.length > 0 && (
              <div className="mt-5 flex flex-wrap gap-1.5">
                {b.tags.map((t) => (
                  <span key={t} className="text-xs text-teal-300">#{t}</span>
                ))}
              </div>
            )}

            {FOOD_CATEGORIES.has(b.category) && (
              <p className="mt-6 flex gap-2.5 border-t border-line pt-5 text-sm text-teal-500">
                <InfoIcon className="mt-0.5 shrink-0 text-teal-300" />
                <span>Have dietary needs or allergies? Call ahead to confirm ingredients and preparation. Menus can change without notice.</span>
              </p>
            )}
          </div>

          <div id="reviews" className="scroll-mt-28">
            <div className={card + " flex flex-col gap-5 p-6 sm:flex-row sm:items-center sm:justify-between sm:p-8"}>
              <div className="flex items-center gap-5">
                <div className="font-display text-6xl font-extrabold leading-none tracking-tight text-teal">
                  {b.rating > 0 ? b.rating.toFixed(1) : "No rating"}
                </div>
                <div>
                  {b.rating > 0 && b.review_count > 0 && <StarRating value={b.rating} count={b.review_count} size={18} compact />}
                  <div className="mt-1.5 font-semibold text-teal">
                    {b.review_count > 0 ? `${b.review_count.toLocaleString("en-CA")} Google review${b.review_count === 1 ? "" : "s"}` : "No Google reviews shown here"}
                  </div>
                  {b.rating > 0 && b.review_count > 0 && <div className="mt-0.5 text-xs text-teal-300">Ratings from Google Maps</div>}
                </div>
              </div>
              {b.google_maps_url && (
                <div className="flex flex-wrap gap-2">
                  <a href={b.google_maps_url} target="_blank" rel="noreferrer" className="btn-primary min-h-[44px] text-sm">
                    Read all reviews
                  </a>
                  <a href={b.google_maps_url} target="_blank" rel="noreferrer" className="btn-ghost min-h-[44px] text-sm">
                    Write a review
                  </a>
                </div>
              )}
            </div>

            {b.reviews?.length ? (
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                {b.reviews.map((r, i) => (
                  <ReviewCard key={i} review={r} />
                ))}
              </div>
            ) : null}
          </div>
        </div>

        <aside className="min-w-0">
          <div className="space-y-4 lg:sticky lg:top-28">
            <div className={card + " divide-y divide-line"}>
              <div className="p-5">
                <div className="flex items-center justify-between gap-3">
                  <h2 className="flex items-center gap-2 font-display text-lg font-bold text-teal">
                    <ClockIcon className="text-coral" /> Hours
                  </h2>
                  <OpenNowBadge hours={b.hours} season={b.season} />
                </div>
                <div className="mt-3">
                  <BusinessHours hours={b.hours} season={b.season} />
                </div>
              </div>

              <div className="p-5">
                <h2 className="flex items-center gap-2 font-display text-lg font-bold text-teal">
                  <PinIcon className="text-coral" /> Location
                </h2>
                <p className="mt-2 text-sm text-teal-500">{b.address}</p>
                {isOutOfProvince(b.address) ? (
                  <p className="text-sm text-teal-500">Ships to Edmonton. No Edmonton storefront.</p>
                ) : (
                  !/,\s*(AB|Alberta)\b/i.test(b.address ?? "") && <p className="text-sm text-teal-500">Edmonton, AB</p>
                )}
                {b.latitude && b.longitude && (
                  <div className="mt-3 overflow-hidden rounded-xl border border-line">
                    <iframe
                      title={`${b.name} map`}
                      className="h-44 w-full"
                      loading="lazy"
                      src={`https://www.openstreetmap.org/export/embed.html?bbox=${b.longitude - 0.005},${b.latitude - 0.003},${b.longitude + 0.005},${b.latitude + 0.003}&layer=mapnik&marker=${b.latitude},${b.longitude}`}
                    />
                  </div>
                )}
                {b.google_maps_url && (
                  <a href={b.google_maps_url} data-count="directions" target="_blank" rel="noreferrer" className="btn-ghost mt-3 min-h-[44px] w-full gap-2 text-sm">
                    <NavIcon /> Get directions
                  </a>
                )}
              </div>

              {(b.phone || b.email || b.website || socials.length > 0) && (
                <div className="p-5">
                  <h2 className="font-display text-lg font-bold text-teal">Contact</h2>
                  <ul className="mt-2 space-y-1 text-sm">
                    {b.phone && (
                      <li>
                        <a href={`tel:${b.phone}`} data-count="call" className="flex min-h-[40px] items-center gap-2.5 font-semibold text-teal hover:text-coral">
                          <PhoneIcon className="text-teal-300" /> {b.phone}
                        </a>
                      </li>
                    )}
                    {b.email && (
                      <li>
                        <a href={`mailto:${b.email}`} className="flex min-h-[40px] items-center gap-2.5 break-all text-teal hover:text-coral">
                          <MailIcon className="shrink-0 text-teal-300" /> {b.email}
                        </a>
                      </li>
                    )}
                    {b.website && (
                      <li>
                        <a href={b.website} data-count="website" target="_blank" rel={b.website.includes("onepointsolution.ca") ? "nofollow noopener noreferrer" : "noreferrer"} className="flex min-h-[40px] items-center gap-2.5 text-teal hover:text-coral">
                          <GlobeIcon className="text-teal-300" /> {displayUrl(b.website)}
                        </a>
                      </li>
                    )}
                  </ul>
                  {socials.length > 0 && (
                    <div className="mt-3 flex flex-wrap gap-2">
                      {socials.map((s) => (
                        <a key={s.label} href={s.href} target="_blank" rel="noreferrer" className="chip min-h-[36px]">
                          {s.label} <span aria-hidden>↗</span>
                        </a>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            {delivery.length > 0 && (
              <div className={card + " p-5"}>
                <h2 className="font-display text-lg font-bold text-teal">Order delivery</h2>
                <div className="mt-3 flex flex-col gap-2">
                  {delivery.map((d) => (
                    <a
                      key={d.label}
                      href={d.href}
                      target="_blank"
                      rel="noreferrer"
                      className={"flex min-h-[44px] items-center justify-between rounded-xl px-4 text-sm font-bold transition " + d.brandClass}
                    >
                      {d.label}
                      <span aria-hidden>→</span>
                    </a>
                  ))}
                </div>
                <p className="mt-2 text-xs text-teal-300">Opens a search on the delivery app. Availability varies.</p>
              </div>
            )}
            <OnePointAd placement="business-sidebar" variant="sidebar" advertiser={pickAdvertiser({ category: b.category, subcategory: b.subcategory, tags: b.tags, slug: b.slug })} rotate={!relevantAdvertiser({ category: b.category, subcategory: b.subcategory, tags: b.tags, slug: b.slug })} />
          </div>
        </aside>
      </section>

      <section className="container-page mt-10">
        <div className="max-w-2xl">
          <BadgeSnippet listingUrl={`${SITE.url}${duplicateCanonicals().get(b.slug) ?? `/${b.category}/${b.slug}`}`} />
        </div>
      </section>

      {similar.length > 0 && (
        <section className="container-page mt-16 sm:mt-20" data-reveal="up">
          <p className="eyebrow">Keep exploring</p>
          <h2 className="section-title mt-1">More like {b.name}</h2>
          <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {similar.map((s) => (
              <BusinessCard key={s.slug} business={s} categoryName={cat.name} />
            ))}
          </div>
        </section>
      )}

      <section className="container-page mt-10" data-reveal="up">
        <div className="grid gap-6 lg:grid-cols-2">
          {nearby.length > 0 && (
            <div className="rounded-2xl border border-line bg-mist p-6">
              <h2 className="font-display text-xl font-bold text-teal">
                Other {subObj ? subNoun(cat.slug, subObj.name, subObj.slug) : CATEGORY_PLURAL[cat.slug] ?? cat.name.toLowerCase()} to check out
              </h2>
              <ul className="mt-3 grid gap-x-6 gap-y-1.5 text-sm sm:grid-cols-2">
                {nearby.map((x) => (
                  <li key={x.slug}>
                    <Link href={`/${x.category}/${x.slug}`} className="font-medium text-teal hover:text-coral">{x.name}</Link>
                    <span className="text-teal-300"> · {x.neighborhood}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
          <div className="rounded-2xl border border-line bg-mist p-6">
            <h2 className="font-display text-xl font-bold text-teal">Explore more like this</h2>
            <div className="mt-3 flex flex-wrap gap-2">
              {exploreLinks.map((l) => (
                <Link key={l.href} href={l.href} className="chip">{l.label}</Link>
              ))}
            </div>
          </div>
        </div>
      </section>

      {b.faq && b.faq.length > 0 && <FaqSection title={`${b.short_name ?? b.name}: FAQ`} items={listingFaq(b)} />}

      <RelatedGuides posts={relatedPostsFor(b.category, { sub: b.subcategory, listingPath: `/${b.category}/${b.slug}` })} title="Related Edmonton guides" />

      <MobileActionBar b={b} />
    </>
  );
}

const DAYS = ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"] as const;
const cap = (d: string) => d.charAt(0).toUpperCase() + d.slice(1);

/** "Monday to Thursday, 10:00 AM to 9:00 PM. Friday and Saturday, 10:00 AM to 10:00 PM." from the listing's hours. */
function hoursSentence(hours?: Business["hours"]): string {
  if (!hours) return "";
  const runs: { from: (typeof DAYS)[number]; to: (typeof DAYS)[number]; value: string }[] = [];
  for (const d of DAYS) {
    const raw = hours[d];
    if (!raw) return "";
    const value = /closed/i.test(raw) ? "closed" : displayDayHours(raw).replace(/\s+-\s+/g, " to ");
    const last = runs[runs.length - 1];
    if (last && last.value === value) last.to = d;
    else runs.push({ from: d, to: d, value });
  }
  if (runs.length === 1) return `Open every day, ${runs[0].value}.`;
  return runs
    .map((r) => {
      const days = r.from === r.to ? cap(r.from) : DAYS.indexOf(r.to) - DAYS.indexOf(r.from) === 1 ? `${cap(r.from)} and ${cap(r.to)}` : `${cap(r.from)} to ${cap(r.to)}`;
      return `${days}, ${r.value}.`;
    })
    .join(" ");
}

/** Hand written listing questions, then hours and location built from the listing data so they never go stale. */
function listingFaq(b: Business): FaqEntry[] {
  const items: FaqEntry[] = (b.faq ?? []).map(({ q, a }) => ({ q, a }));
  const name = b.short_name ?? b.name;
  const hours = hoursSentence(b.hours);
  if (hours) {
    items.push({
      q: `What are the hours at ${name}?`,
      a: b.season
        ? `${b.season.note} During the season: ${hours}`
        : `${hours} Hours can change on holidays${b.phone ? `, so call ${b.phone} to check` : ""}.`,
    });
  }
  // Service area listings ("Edmonton, AB", no street) get no "where is" answer.
  if (b.address && /\d/.test(b.address)) {
    const directions = b.google_maps_url ? " Tap Get directions on this page for a map" : "";
    const takeout = b.amenities?.includes("Takeout") ? (directions ? ", or call ahead for takeout" : " Call ahead for takeout") : "";
    items.push({
      q: `Where is ${name} in ${b.address.match(/,\s*([A-Za-z. ]+),\s*AB\b/)?.[1]?.trim() ?? "Edmonton"}?`,
      a: `${name} is at ${b.address}.${directions}${takeout}${directions || takeout ? "." : ""}`,
    });
  }
  return items;
}

function displayUrl(url: string) {
  try {
    const u = new URL(url);
    const host = u.hostname.replace(/^www\./, "");
    if (/instagram\.com$/.test(host)) return `Instagram ${u.pathname.replace(/\/$/, "").replace(/^\//, "@")}`;
    if (/facebook\.com$/.test(host)) return "Facebook page";
    const path = u.pathname === "/" ? "" : u.pathname.replace(/\/$/, "");
    const s = host + path;
    return s.length > 34 ? `${s.slice(0, 33)}…` : s;
  } catch {
    return "Website";
  }
}
