"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "@/components/Link";
import {
  KIND_LABELS, WHEN_LABELS, dayNum, edmontonToday, isSeason, lastDate, matchesKind, monthDay, monthShort, pickEvents,
  rangeFor, sessionDays, sessionText, weekday, weekendRange, type EventKind, type EventRange, type EventWhen, type YegEvent,
} from "@/lib/events";

const SHOWN_DAYS = 3;

/** `today` is the Edmonton date when the page was built. The browser swaps in the real one, so a cached page is never a day behind. */
export function EventsList({ events, today: builtOn }: { events: YegEvent[]; today: string }) {
  const [today, setToday] = useState(builtOn);
  const [when, setWhen] = useState<EventWhen>("all");
  const [kind, setKind] = useState<EventKind>("any");

  useEffect(() => {
    const tick = () => setToday(edmontonToday());
    tick();
    const hash = window.location.hash.slice(1);
    if (hash === "today" || hash === "weekend" || hash === "week") setWhen(hash);
    const id = setInterval(tick, 60_000);
    return () => clearInterval(id);
  }, []);

  const { range, dated, season } = useMemo(() => pickEvents(events, today, when, kind), [events, today, when, kind]);
  const weekend = weekendRange(today);
  const weekendPicks = useMemo(() => pickEvents(events, today, "weekend", "any"), [events, today]);
  const kinds = KIND_LABELS.filter((k) => events.some((e) => lastDate(e) >= today && matchesKind(e, k.id)));
  const total = dated.length + season.length;
  const weekendText = weekend.lo === weekend.hi ? `${weekday(weekend.lo)}, ${monthDay(weekend.lo)}` : `${weekday(weekend.lo)}, ${monthDay(weekend.lo)} to ${weekday(weekend.hi)}, ${monthDay(weekend.hi)}`;

  return (
    <>
      {weekendPicks.dated.length > 0 && (
        <section className="container-page mt-10" aria-labelledby="this-weekend">
          <div className="rounded-2xl border border-line bg-white p-5 shadow-card sm:p-6">
            <h2 id="this-weekend" className="font-display text-xl font-extrabold text-teal sm:text-2xl">This weekend in Edmonton</h2>
            <p className="mt-2 text-teal-500">{weekendText}. Pick one to see times and tickets.</p>
            <ul className="mt-4 grid gap-x-8 gap-y-2 sm:grid-cols-2">
              {weekendPicks.dated.map(({ e, d }) => (
                <li key={e.slug} className="flex gap-3 text-sm sm:text-base">
                  <span className="w-9 shrink-0 font-bold text-coral-600">{weekday(d).slice(0, 3)}</span>
                  <a href={`#${e.slug}`} onClick={() => { setWhen("weekend"); setKind("any"); }} className="font-semibold text-teal underline decoration-line underline-offset-4 hover:text-coral-600">
                    {e.name}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}

      <section className="container-page mt-12" aria-labelledby="all-events">
        <h2 id="all-events" className="section-title">What's on in Edmonton</h2>
        <div className="mt-5 space-y-3">
          <div className="flex flex-wrap gap-2" role="group" aria-label="When">
            {WHEN_LABELS.map((w) => (
              <button key={w.id} type="button" aria-pressed={when === w.id} onClick={() => setWhen(w.id)} className={"chip min-h-[40px] " + (when === w.id ? "chip--active" : "")}>{w.label}</button>
            ))}
          </div>
          <div className="flex flex-wrap gap-2" role="group" aria-label="Type of event">
            {kinds.map((k) => (
              <button key={k.id} type="button" aria-pressed={kind === k.id} onClick={() => setKind(k.id)} className={"chip min-h-[40px] " + (kind === k.id ? "chip--active" : "")}>{k.label}</button>
            ))}
          </div>
        </div>
        <p className="mt-4 text-sm text-teal-500" aria-live="polite">{total === 1 ? "1 event" : `${total} events`}</p>

        {total === 0 && (
          <div className="mt-4 rounded-2xl border border-line bg-mist p-6 text-teal-500">
            Nothing on our list matches that yet.{" "}
            <button type="button" className="font-semibold text-teal underline hover:text-coral-600" onClick={() => { setWhen("all"); setKind("any"); }}>Show every event</button>
          </div>
        )}

        {dated.length > 0 && (
          <ol className="mt-4 grid gap-4 lg:grid-cols-2">
            {dated.map(({ e, d }) => <EventCard key={e.slug} e={e} d={d} range={range} today={today} />)}
          </ol>
        )}
      </section>

      {season.length > 0 && (
        <section className="container-page mt-14" aria-labelledby="season-events">
          <h2 id="season-events" className="section-title">Running for longer</h2>
          <p className="mt-2 max-w-3xl text-teal-500">Shows and light displays you can fit around your own plans.</p>
          <ol className="mt-6 grid gap-4 lg:grid-cols-2">
            {season.map(({ e, d }) => <EventCard key={e.slug} e={e} d={d} range={range} today={today} />)}
          </ol>
        </section>
      )}
    </>
  );
}

function EventCard({ e, d, range, today }: { e: YegEvent; d: string; range: EventRange; today: string }) {
  const long = isSeason(e) || !e.sessions;
  const ends = lastDate(e);
  const started = long && d <= today;
  const days = long ? [] : sessionDays(e, range);
  const later = long ? [] : sessionDays(e, rangeFor("all", today));
  const shown = days.slice(0, SHOWN_DAYS);
  const tile = started ? ends : d;
  return (
    <li id={e.slug} className="flex scroll-mt-28 gap-4 rounded-2xl border border-line bg-white p-4 shadow-card sm:gap-5 sm:p-5">
      <div className="flex h-fit w-16 shrink-0 flex-col items-center rounded-xl bg-teal px-1 py-2 text-center text-white">
        <span className="text-[11px] font-semibold text-white/80">{started ? "Until" : weekday(tile).slice(0, 3)}</span>
        <span className="font-display text-2xl font-extrabold leading-tight">{dayNum(tile)}</span>
        <span className="text-xs font-semibold">{monthShort(tile)}</span>
      </div>
      <div className="min-w-0 flex-1">
        <h3 className="font-display text-lg font-bold leading-snug text-teal">{e.name}</h3>
        <p className="mt-0.5 text-sm text-teal-500">
          {e.listing ? <Link href={e.listing} className="font-semibold text-teal underline decoration-line underline-offset-4 hover:text-coral-600">{e.venue}</Link> : <span className="font-semibold text-teal">{e.venue}</span>}
          , {e.address}
        </p>
        <p className="mt-2 text-teal-500">{e.summary}</p>
        {long ? (
          <p className="mt-2 text-sm font-semibold text-teal">
            {started ? `Until ${monthDay(ends)}` : `${monthDay(d)} to ${monthDay(ends)}`}. {e.hours}.
            {e.season && ` Next night: ${weekday(d)}, ${monthDay(d)}.`}
          </p>
        ) : (
          <>
            <ul className="mt-2 space-y-1 text-sm text-teal">
              {shown.map((day) => <DayRow key={day.d} day={day} />)}
            </ul>
            {later.length > shown.length && (
              <details className="mt-1 text-sm text-teal">
                <summary className="inline-flex min-h-[32px] cursor-pointer items-center font-semibold text-coral-600">All {later.length} dates</summary>
                <ul className="mt-1 space-y-1">{later.map((day) => <DayRow key={day.d} day={day} />)}</ul>
              </details>
            )}
          </>
        )}
        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
          <span className={e.free ? "rounded-full bg-emerald-50 px-2.5 py-1 font-bold text-emerald-700" : "text-teal-500"}>{e.price}</span>
          <a href={e.url} target="_blank" rel="noopener" className="inline-flex min-h-[32px] items-center font-semibold text-coral-600 underline underline-offset-4 hover:text-teal">
            Official page<span className="sr-only"> for {e.name} (opens in a new tab)</span>
          </a>
        </div>
      </div>
    </li>
  );
}

function DayRow({ day }: { day: ReturnType<typeof sessionDays>[number] }) {
  return (
    <li>
      <span className="font-semibold">{weekday(day.d).slice(0, 3)}, {monthShort(day.d)} {dayNum(day.d)}:</span> {day.items.map(sessionText).join(", ")}
    </li>
  );
}
