/**
 * Events on /events. The data is src/data/events.json, one entry per event, checked against the
 * organizer's own page. `npm run check:events` validates the file and lists what is stale.
 * Everything here is plain date maths on "YYYY-MM-DD" strings so it also runs in the browser.
 */
import { edmontonDate } from "./openNow";

export const EVENTS_PATH = "/events";

export type EventType = "hockey" | "music" | "theatre" | "family" | "holiday" | "festival" | "market";

/** One showing: date, start, optional end ("24:00" is midnight) and an optional label such as "vs. Stars". */
export type EventSession = { d: string; s: string; e?: string; l?: string };

export type YegEvent = {
  slug: string;
  name: string;
  types: EventType[];
  venue: string;
  address: string;
  area: string;
  /** The organizer's or venue's own page. */
  url: string;
  summary: string;
  price: string;
  free?: boolean;
  /** Our own listing for the venue, when there is one. */
  listing?: string;
  /** Exact showings. Events without them use from/to. */
  sessions?: EventSession[];
  from?: string;
  to?: string;
  /** Dates inside from/to when it is closed. */
  skip?: string[];
  /** Not on every day between from and to, so it never counts as "on today". */
  daysVary?: boolean;
  /** Hours in words, for long runs. */
  hours?: string;
  /** Long run, listed under "Running for longer" even when it has exact dates. */
  season?: boolean;
  /** Who runs it, only when the event's own page says so. performs: they are also the ones on stage or on the ice. */
  host?: { name: string; url: string; performs?: boolean };
  checked: string;
};

export type EventRange = { lo: string; hi: string };
export type EventWhen = "all" | "today" | "weekend" | "week";

export const WHEN_LABELS: { id: EventWhen; label: string }[] = [
  { id: "all", label: "All dates" },
  { id: "today", label: "Today" },
  { id: "weekend", label: "This weekend" },
  { id: "week", label: "Next 7 days" },
];

export type EventKind = EventType | "free" | "any";
export const KIND_LABELS: { id: EventKind; label: string }[] = [
  { id: "any", label: "Everything" },
  { id: "free", label: "Free" },
  { id: "family", label: "Family" },
  { id: "holiday", label: "Holiday" },
  { id: "hockey", label: "Hockey" },
  { id: "music", label: "Music" },
  { id: "theatre", label: "Theatre" },
  { id: "festival", label: "Festivals" },
  { id: "market", label: "Markets and shows" },
];

export const edmontonToday = () => edmontonDate();

const utc = (d: string) => new Date(`${d}T00:00:00Z`);
export const addDays = (d: string, n: number) => new Date(utc(d).getTime() + n * 86_400_000).toISOString().slice(0, 10);
const max = (a: string, b: string) => (a > b ? a : b);
const min = (a: string, b: string) => (a < b ? a : b);

/** Friday to Sunday. From Friday on, only the days that are left. */
export function weekendRange(today: string): EventRange {
  const dow = utc(today).getUTCDay();
  const sunday = addDays(today, (7 - dow) % 7);
  return { lo: max(today, addDays(sunday, -2)), hi: sunday };
}

export function rangeFor(when: EventWhen, today: string): EventRange {
  if (when === "today") return { lo: today, hi: today };
  if (when === "weekend") return weekendRange(today);
  if (when === "week") return { lo: today, hi: addDays(today, 6) };
  return { lo: today, hi: "9999-12-31" };
}

/** Runs longer than a week go under "Running for longer". */
export const isSeason = (e: YegEvent) => !!e.season || (!e.sessions && !!e.from && !!e.to && e.to > addDays(e.from, 7));

/** First date the event is on inside the range, or undefined. */
export function firstDate(e: YegEvent, r: EventRange): string | undefined {
  if (e.sessions) return e.sessions.find((s) => s.d >= r.lo && s.d <= r.hi)?.d;
  if (!e.from || !e.to) return undefined;
  const hi = min(e.to, r.hi);
  // We only know the run, not the show days, so a single day can never be promised.
  if (e.daysVary && r.lo === r.hi) return undefined;
  for (let d = max(e.from, r.lo); d <= hi; d = addDays(d, 1)) if (!e.skip?.includes(d)) return d;
  return undefined;
}

export const lastDate = (e: YegEvent) => (e.sessions ? e.sessions[e.sessions.length - 1].d : (e.to as string));
export const startDate = (e: YegEvent) => (e.sessions ? e.sessions[0].d : (e.from as string));

const DAY = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const MONTH = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

export const weekday = (d: string) => DAY[utc(d).getUTCDay()];
export const monthDay = (d: string) => `${MONTH[utc(d).getUTCMonth()]} ${utc(d).getUTCDate()}`;
export const monthShort = (d: string) => MONTH[utc(d).getUTCMonth()].slice(0, 3);
export const dayNum = (d: string) => String(utc(d).getUTCDate());
export const fullDate = (d: string) => `${monthDay(d)}, ${d.slice(0, 4)}`;

export function clock(t: string): string {
  if (t === "24:00") return "midnight";
  if (t === "12:00") return "noon";
  const [h, m] = t.split(":").map(Number);
  return `${h % 12 || 12}${m ? `:${String(m).padStart(2, "0")}` : ""} ${h < 12 ? "AM" : "PM"}`;
}

/** "7:30 PM" or "4 PM to 9 PM", with the label when there is one. */
export const sessionText = (s: EventSession) => `${clock(s.s)}${s.e ? ` to ${clock(s.e)}` : ""}${s.l ? ` ${s.l}` : ""}`;

/** Showings inside the range, grouped by day. */
export function sessionDays(e: YegEvent, r: EventRange): { d: string; items: EventSession[] }[] {
  const out: { d: string; items: EventSession[] }[] = [];
  for (const s of e.sessions ?? []) {
    if (s.d < r.lo || s.d > r.hi) continue;
    const last = out[out.length - 1];
    if (last?.d === s.d) last.items.push(s);
    else out.push({ d: s.d, items: [s] });
  }
  return out;
}

export const matchesKind = (e: YegEvent, k: EventKind) => k === "any" || (k === "free" ? !!e.free : e.types.includes(k));

export function pickEvents(events: YegEvent[], today: string, when: EventWhen, kind: EventKind) {
  const r = rangeFor(when, today);
  const hits = events
    .filter((e) => matchesKind(e, kind))
    .map((e) => ({ e, d: firstDate(e, r) }))
    .filter((x): x is { e: YegEvent; d: string } => !!x.d);
  return {
    range: r,
    dated: hits.filter((x) => !isSeason(x.e)).sort((a, b) => a.d.localeCompare(b.d)),
    season: hits.filter((x) => isSeason(x.e)).sort((a, b) => lastDate(a.e).localeCompare(lastDate(b.e))),
  };
}

const iso = (d: string, t: string) => (t === "24:00" ? `${addDays(d, 1)}T00:00:00-06:00` : `${d}T${t}:00-06:00`);

/** Event list for search engines and AI answers. Only dates that are still ahead. */
export function eventListSchema(events: YegEvent[], today: string, pageUrl: string) {
  const ahead = events.filter((e) => lastDate(e) >= today).sort((a, b) => (firstDate(a, rangeFor("all", today)) ?? "").localeCompare(firstDate(b, rangeFor("all", today)) ?? ""));
  return {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: "Events in Edmonton",
    url: pageUrl,
    numberOfItems: ahead.length,
    itemListElement: ahead.map((e, i) => {
      const next = e.season ? undefined : e.sessions?.find((s) => s.d >= today);
      const single = next && e.sessions?.length === 1;
      return {
        "@type": "ListItem",
        position: i + 1,
        item: {
          "@type": "Event",
          "@id": `${pageUrl}#${e.slug}`,
          name: e.name,
          description: e.summary,
          url: e.url,
          startDate: next ? iso(next.d, next.s) : startDate(e),
          // One day with no published end time: say nothing rather than a date that reads as earlier than the start.
          ...(single && next.e ? { endDate: iso(next.d, next.e) } : next && lastDate(e) <= next.d ? {} : { endDate: lastDate(e) }),
          eventStatus: "https://schema.org/EventScheduled",
          eventAttendanceMode: "https://schema.org/OfflineEventAttendanceMode",
          ...(e.free ? { isAccessibleForFree: true, offers: { "@type": "Offer", price: 0, priceCurrency: "CAD", url: e.url } } : {}),
          ...(e.host ? { organizer: { "@type": "Organization", name: e.host.name, url: e.host.url } } : {}),
          ...(e.host?.performs ? { performer: { "@type": e.types.includes("hockey") ? "SportsTeam" : "PerformingGroup", name: e.host.name, url: e.host.url } } : {}),
          location: {
            "@type": "Place",
            name: e.venue,
            address: {
              "@type": "PostalAddress",
              streetAddress: e.address.replace(/, (Edmonton|St\. Albert|Leduc County)$/, ""),
              addressLocality: /St\. Albert$/.test(e.address) ? "St. Albert" : /Sherwood Park$/.test(e.address) ? "Sherwood Park" : /Leduc County$/.test(e.address) ? "Leduc County" : "Edmonton",
              addressRegion: "AB",
              addressCountry: "CA",
            },
          },
        },
      };
    }),
  };
}
