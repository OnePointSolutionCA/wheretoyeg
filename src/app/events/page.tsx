import type { Metadata } from "next";
import Link from "@/components/Link";
import { EventsList } from "@/components/EventsList";
import { FaqSection, type FaqEntry } from "@/components/FaqSection";
import data from "@/data/events.json";
import { getBlogPosts } from "@/lib/blog";
import { EVENTS_PATH, edmontonToday, eventListSchema, fullDate, lastDate, type YegEvent } from "@/lib/events";
import { breadcrumbSchema, JsonLd } from "@/lib/schema-extra";
import { pageMeta } from "@/lib/seo";
import { SITE } from "@/lib/site";

// Ended events drop off on the next hourly rebuild; the browser also checks the date itself.
export const revalidate = 3600;

const TITLE = "Edmonton Events: What's On Today and This Weekend";
const DESCRIPTION =
  "See Edmonton events today, this weekend and in the weeks ahead: hockey, concerts, theatre, festivals and free family things to do, with dates, times and links.";

export const metadata: Metadata = {
  title: { absolute: TITLE },
  description: DESCRIPTION,
  ...pageMeta({ path: EVENTS_PATH, title: TITLE, description: DESCRIPTION }),
};

const GUIDES: { slug: string; label: string }[] = [
  { slug: "new-years-eve-edmonton-2026", label: "New Year's Eve in Edmonton" },
  { slug: "christmas-lights-edmonton-2026", label: "Christmas lights" },
  { slug: "winter-things-to-do-edmonton-2026", label: "Winter things to do" },
  { slug: "things-to-do-with-kids-edmonton", label: "Things to do with kids" },
];

const list = (names: string[]) => (names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`);

export default function EventsPage() {
  const today = edmontonToday();
  const events = (data as YegEvent[]).filter((e) => lastDate(e) >= today);
  const checked = events.map((e) => e.checked).sort()[0];
  const live = new Set(getBlogPosts().map((p) => p.slug));
  const guides = GUIDES.filter((g) => live.has(g.slug));
  const free = events.filter((e) => e.free).map((e) => e.name);

  const faqs: FaqEntry[] = [
    ...(free.length
      ? [{
          q: "What free events are coming up in Edmonton?",
          a: `Free events on our list right now are ${list(free)}. Tap Free above the list to see their dates and times.`,
        }]
      : []),
    {
      q: "How do I find things to do in Edmonton today?",
      a: "Tap Today above the list and you only see events with a confirmed showing or opening on today's date. Tap This weekend for Friday to Sunday.",
    },
    {
      q: "Where do these event dates come from?",
      a: "From the organizer, the venue or the city's own event calendar. Every event links to its official page. Times and prices can change after we check, so open that page before you leave home.",
    },
    {
      q: "How do I get my Edmonton event on this page?",
      a: "Send us the name, date, time, place and a link to the official page through our contact form. We add public, family friendly events in Edmonton and nearby towns once we can confirm the details.",
      links: [{ label: "Contact us", href: "/contact" }],
    },
  ];

  return (
    <>
      <JsonLd data={breadcrumbSchema([{ name: "Home", href: "/" }, { name: "Events" }])} />
      {events.length > 0 && <JsonLd data={eventListSchema(events, today, `${SITE.url}${EVENTS_PATH}`)} />}

      <section className="border-b border-line bg-mist">
        <div className="container-page py-12">
          <nav className="text-xs text-teal-500" aria-label="Breadcrumb">
            <Link href="/" className="hover:text-coral">Home</Link> <span className="px-1">›</span>{" "}
            <span className="font-semibold text-teal">Events</span>
          </nav>
          <h1 className="mt-3 font-display text-4xl font-extrabold tracking-tight text-teal sm:text-5xl">Edmonton Events</h1>
          <p className="mt-3 max-w-2xl text-teal-500 sm:text-lg">
            What's happening in Edmonton today, this weekend and over the next few weeks, with the time, the place and a link to the official page for each one.
          </p>
          {checked && <p className="mt-3 text-sm text-teal-500">Dates checked with the organizers, venues and city calendar on {fullDate(checked)}.</p>}
        </div>
      </section>

      <EventsList events={events} today={today} />

      {guides.length > 0 && (
        <section className="container-page mt-16">
          <h2 className="section-title">Make a day of it</h2>
          <p className="mt-3 max-w-3xl text-teal-500">
            Our guides go into more detail, and there is plenty open on any day of the year.
          </p>
          <div className="mt-5 flex flex-wrap gap-2">
            {guides.map((g) => <Link key={g.slug} href={`/blog/${g.slug}`} className="chip">{g.label} <span aria-hidden>→</span></Link>)}
            <Link href="/activities-fun" className="chip">Things to do in Edmonton <span aria-hidden>→</span></Link>
            <Link href="/collections/restaurants-by-occasion" className="chip">Dinner before or after <span aria-hidden>→</span></Link>
          </div>
        </section>
      )}

      <FaqSection title="Edmonton events, answered" items={faqs} className="mb-16 mt-16" />
    </>
  );
}
