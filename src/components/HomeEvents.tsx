import Link from "@/components/Link";
import data from "@/data/events.json";
import { EVENTS_PATH, dayNum, edmontonToday, monthShort, pickEvents, weekday, type YegEvent } from "@/lib/events";

/** The next few dated events, on the home page. */
export function HomeEvents() {
  const next = pickEvents(data as YegEvent[], edmontonToday(), "all", "any").dated.slice(0, 4);
  if (next.length < 2) return null;
  return (
    <section className="container-page mt-16 sm:mt-24" data-reveal="up" aria-labelledby="home-events">
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
        <h2 id="home-events" className="section-title">Coming up in Edmonton</h2>
        <Link href={EVENTS_PATH} className="inline-flex min-h-[40px] items-center gap-1.5 font-semibold text-coral-600 hover:text-teal">
          All Edmonton events <span aria-hidden>→</span>
        </Link>
      </div>
      <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {next.map(({ e, d }) => (
          <li key={e.slug}>
            <Link href={`${EVENTS_PATH}#${e.slug}`} className="flex h-full gap-4 rounded-2xl border border-line bg-white p-4 shadow-card transition hover:border-teal-300">
              <span className="flex h-fit w-14 shrink-0 flex-col items-center rounded-xl bg-teal px-1 py-2 text-white">
                <span className="text-[11px] font-semibold text-white/80">{weekday(d).slice(0, 3)}</span>
                <span className="font-display text-xl font-extrabold leading-tight">{dayNum(d)}</span>
                <span className="text-xs font-semibold">{monthShort(d)}</span>
              </span>
              <span className="min-w-0">
                <span className="block font-display font-bold leading-snug text-teal">{e.name}</span>
                <span className="mt-1 block text-sm text-teal-500">{e.venue}</span>
                {e.free && <span className="mt-2 inline-block rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-bold text-emerald-700">Free</span>}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
