import Link from "@/components/Link";
import type { Business, Hours } from "@/lib/types";
import { displayDayHours, weekIntervals } from "@/lib/openNow";
import { listJoin, nf } from "@/lib/seo";

const WEEKDAYS = [1, 2, 3, 4, 5];
const EVENING = 18 * 60;

const street = (b: Business) => (b.address ?? "").split(/,\s*(?:Edmonton|Sherwood Park|St\.? Albert|Spruce Grove|Stony Plain|Beaumont|Leduc|Fort Saskatchewan)\b/)[0].trim();
const day = (hours: Hours | undefined, d: keyof Hours) => displayDayHours(hours?.[d]);

/** "All 12 open on Sunday." "Only A opens on Sunday." "A and B open on Sunday." "7 of the 12 open on Sunday, including A, B and C." */
function fact(list: Business[], total: number, one: string, many: string) {
  const names = listJoin(list.slice(0, 3).map((b) => b.name));
  if (list.length === 0) return `None of the ${nf(total)} ${many.replace("at least one", "any")}.`;
  if (list.length === total) return `All ${nf(total)} ${many}.`;
  if (list.length === 1) return `Only ${names} ${one}.`;
  if (list.length <= 3) return `${names} ${many}.`;
  return `${nf(list.length)} of the ${nf(total)} ${many}, including ${names}.`;
}

/**
 * What a list page can say that its parent page cannot: who is open evenings and weekends,
 * and each place's street and weekend hours. Everything comes from the listings themselves.
 */
export function AtAGlance({
  businesses,
  title,
  where,
  groupNoun,
  groupCount,
}: {
  businesses: Business[];
  title: string;
  where: string;
  /** The wider category ("clinics and health services") and how many listings it has here. */
  groupNoun: string;
  groupCount: number;
}) {
  // Seasonal places keep their own dates, so weekly hours say nothing about them.
  const timed = businesses
    .filter((b) => !b.season)
    .map((b) => ({ b, week: weekIntervals(b.hours) }))
    .filter((x) => x.week.some((d) => d?.length));
  const opens = (d: number) => timed.filter((x) => x.week[d]?.length).map((x) => x.b);
  const evening = timed.filter((x) => WEEKDAYS.some((d) => x.week[d]?.some(([, close]) => close > EVENING))).map((x) => x.b);
  const saturday = opens(6);
  const sunday = opens(0);
  // A seasonal place, or one marked closed all week, has hours but no regular open days. A count
  // that leaves it out would mislead, so the hours summary is skipped and the list speaks for itself.
  const irregular = businesses.some(
    (b) => b.season || (Object.values(b.hours ?? {}).some(Boolean) && !weekIntervals(b.hours).some((d) => d?.length)),
  );
  const total = irregular ? 0 : timed.length;

  const facts = [
    // Says nothing when the page holds the whole category here.
    businesses.length < groupCount ? `This page covers ${nf(businesses.length)} of the ${nf(groupCount)} ${groupNoun} we list in ${where}.` : "",
    ...(total >= 3
      ? [
          total < businesses.length ? `Hours are posted for ${nf(total)} of these ${nf(businesses.length)}.` : "",
          fact(evening, total, "stays open past 6 PM on at least one weekday", "stay open past 6 PM on at least one weekday"),
          fact(saturday, total, "opens on Saturday", "open on Saturday"),
          fact(sunday, total, "opens on Sunday", "open on Sunday"),
          "This goes by posted hours, and holidays can differ, so call ahead.",
        ]
      : []),
  ]
    .filter(Boolean)
    .join(" ")
    .replace(/\.\.(?=\s|$)/g, "."); // "... Wellness Inc.." when a name ends the sentence

  return (
    <section className="container-page mb-10">
      <h2 className="font-display text-2xl font-bold text-teal">{title}</h2>
      {facts && <p className="mt-3 max-w-3xl text-teal-500">{facts}</p>}
      <ul className="mt-5 divide-y divide-line rounded-2xl border border-line bg-white px-5 text-sm shadow-card">
        {businesses.slice(0, 40).map((b) => (
          <li key={b.slug} className="grid gap-x-6 gap-y-1 py-3 sm:grid-cols-2">
            <div className="min-w-0">
              <Link href={`/${b.category}/${b.slug}`} className="font-semibold text-teal hover:text-coral">{b.name}</Link>
              {street(b) && <p className="text-teal-500">{street(b)}</p>}
            </div>
            <p className="min-w-0 text-teal-500">
              {b.season ? b.season.note : `Saturday: ${day(b.hours, "saturday")}. Sunday: ${day(b.hours, "sunday")}.`}
            </p>
          </li>
        ))}
      </ul>
    </section>
  );
}
