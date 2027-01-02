"use client";

import Fuse from "fuse.js";
import Link from "@/components/Link";
import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { BusinessCard } from "@/components/BusinessCard";
import { useRemoteJson } from "@/components/useRemoteJson";
import { fromSearchItem, type SearchBusiness, type SearchItem } from "@/lib/slim";
import { pinnedFirst } from "@/lib/pin";
import { sponsorMatch } from "@/lib/sponsorMatch";
import { LIST_URL, PAGE } from "./config";

const SUGGESTIONS = ["Shawarma", "Halal", "Barber", "Coffee", "Lash", "Brunch", "Dentist", "Mechanic"];

type PickerCategory = { name: string; slug: string; subs: { name: string; slug: string }[] };

export function SearchClient({
  neighborhoods,
  categories,
  first,
  total,
}: {
  neighborhoods: string[];
  categories: PickerCategory[];
  /** The first listings of an empty search, and how many there are in all. */
  first: SearchItem[];
  total: number;
}) {
  const sp = useSearchParams();
  const [q, setQ] = useState(sp.get("q") ?? "");
  const [n, setN] = useState(sp.get("neighborhood") ?? "");
  const [cat, setCat] = useState(sp.get("category") ?? "");
  const [visible, setVisible] = useState(PAGE);
  // An empty search opens with `first`; the full list loads as soon as someone searches or filters, otherwise a little later.
  const empty = !q.trim() && !n && !cat;
  const [raw, load] = useRemoteJson<SearchItem[]>(LIST_URL, !empty);
  useEffect(() => {
    const t = setTimeout(load, 3000);
    return () => clearTimeout(t);
  }, [load]);
  const [data, opening] = useMemo(() => {
    const cats = new Map(categories.map((c) => [c.slug, c]));
    return [raw?.map((x) => fromSearchItem(x, cats)), first.map((x) => fromSearchItem(x, cats))];
  }, [raw, first, categories]);

  useEffect(() => {
    setQ(sp.get("q") ?? "");
    setN(sp.get("neighborhood") ?? "");
    setCat(sp.get("category") ?? "");
  }, [sp]);

  useEffect(() => setVisible(PAGE), [q, n, cat]);

  const fuse = useMemo(
    () =>
      new Fuse(data ?? [], {
        keys: [
          { name: "name", weight: 2 },
          { name: "subName", weight: 1.4 },
          { name: "catName", weight: 1 },
          { name: "keywords", weight: 1.2 },
          { name: "description", weight: 0.8 },
          { name: "amenities", weight: 0.6 },
          { name: "neighborhood", weight: 0.8 },
        ],
        threshold: 0.36,
        ignoreLocation: true,
        includeScore: true,
      }),
    [data],
  );

  const results = useMemo(() => {
    if (!data) return empty ? opening : [];
    const keep = (b: SearchBusiness) => (!cat || b.category === cat) && (!n || b.neighborhood === n);
    if (!q.trim()) {
      return pinnedFirst([...data].sort((a, b) => (b.review_count ?? 0) - (a.review_count ?? 0)).filter(keep));
    }
    // 1. Listings with a sponsor ad that the search clearly asks for.
    const sponsors = data.filter((b) => sponsorMatch(q, b.sponsorTerms));
    // 2. Other pinned listings, but only on a strong match. 3. Everything else in match order.
    const hits = fuse.search(q.trim()).filter((r) => !sponsors.includes(r.item));
    const strongPinned = hits.filter((r) => r.item.pinned && (r.score ?? 1) <= 0.2).map((r) => r.item);
    const rest = hits.map((r) => r.item).filter((b) => !strongPinned.includes(b));
    return [...sponsors, ...strongPinned, ...rest].filter(keep);
  }, [q, n, cat, fuse, data, empty, opening]);
  const ready = !!data || empty;
  const count = data ? results.length : total;

  const picked = categories.find((c) => c.slug === cat);
  const catName = picked?.name;

  return (
    <div>
      <p className="eyebrow">Search</p>
      <h1 className="mt-1 font-display text-4xl font-extrabold tracking-tight text-teal sm:text-5xl">
        Find it in Edmonton.
      </h1>
      <form
        data-clarity-mask="true"
        onSubmit={(e) => e.preventDefault()}
        className="mt-6 flex flex-col overflow-hidden rounded-2xl border border-line bg-white p-1.5 shadow-card focus-within:border-coral focus-within:ring-2 focus-within:ring-coral/20 sm:flex-row"
      >
        <label className="flex flex-1 items-center gap-3 px-4 py-3">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" className="shrink-0 text-teal-300" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
          <span className="sr-only">Search businesses</span>
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Try 'shawarma', 'lash tech', 'fade'…"
            className="w-full bg-transparent text-base text-teal placeholder:text-teal-300 focus:outline-none"
            autoFocus
          />
        </label>
        <div className="hidden w-px shrink-0 self-stretch bg-line sm:block" />
        <label className="flex items-center gap-3 border-t border-line px-4 py-3 sm:min-w-[200px] sm:border-t-0">
          <span className="sr-only">Category</span>
          <select
            value={cat}
            onChange={(e) => setCat(e.target.value)}
            className="w-full appearance-none bg-transparent text-base text-teal focus:outline-none"
          >
            <option value="">All categories</option>
            {categories.map((c) => (
              <option key={c.slug} value={c.slug}>{c.name}</option>
            ))}
          </select>
          <span aria-hidden className="text-xs text-teal-300">▾</span>
        </label>
        <div className="hidden w-px shrink-0 self-stretch bg-line sm:block" />
        <label className="flex items-center gap-3 border-t border-line px-4 py-3 sm:min-w-[200px] sm:border-t-0">
          <span className="sr-only">Neighbourhood</span>
          <select
            value={n}
            onChange={(e) => setN(e.target.value)}
            className="w-full appearance-none bg-transparent text-base text-teal focus:outline-none"
          >
            <option value="">All Edmonton</option>
            {neighborhoods.map((nn) => (
              <option key={nn} value={nn}>{nn}</option>
            ))}
          </select>
          <span aria-hidden className="text-xs text-teal-300">▾</span>
        </label>
      </form>

      {picked && picked.subs.length > 0 && (
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold uppercase tracking-wider text-teal-300">{picked.name}:</span>
          {picked.subs.map((s) => (
            <Link key={s.slug} href={`/${picked.slug}/${s.slug}`} className="chip min-h-[36px]">
              {s.name}
            </Link>
          ))}
        </div>
      )}

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <span className="text-xs font-semibold uppercase tracking-wider text-teal-300">Popular:</span>
        {SUGGESTIONS.map((s) => (
          <button key={s} type="button" onClick={() => setQ(s)} className={"chip min-h-[36px] " + (q.toLowerCase() === s.toLowerCase() ? "chip--active" : "")}>
            {s}
          </button>
        ))}
      </div>

      <p className="mt-6 text-sm text-teal-500" aria-live="polite">
        {!ready
          ? "Loading listings…"
          : `${count.toLocaleString("en-CA")} result${count === 1 ? "" : "s"}${q ? ` for “${q}”` : ""}${catName ? ` in ${catName}` : ""}${n ? ` in ${n}` : ""}`}
      </p>

      {!ready ? (
        <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3" aria-hidden="true">
          {Array.from({ length: 6 }, (_, i) => (
            <div key={i} className="h-80 animate-pulse rounded-2xl border border-line bg-mist" />
          ))}
        </div>
      ) : (
        <>
          <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {results.slice(0, visible).map((b) => (
              <BusinessCard key={`${b.category}/${b.slug}`} business={b} categoryName={b.catName} />
            ))}
          </div>
          {visible < count && (
            <div className="mt-8 flex justify-center">
              <button type="button" onClick={() => { load(); setVisible((v) => v + PAGE); }} className="btn-ghost min-h-[44px]">
                Show more ({(count - visible).toLocaleString("en-CA")} remaining)
              </button>
            </div>
          )}
          {results.length === 0 && (
            <div className="mt-10 rounded-2xl border border-dashed border-line bg-mist p-10 text-center">
              <p className="font-semibold text-teal">Nothing yet for “{q}”.</p>
              <p className="mt-1 text-sm text-teal-500">Try a broader term, or browse a category.</p>
              <div className="mt-4 flex justify-center gap-2">
                <Link href="/#categories" className="btn-primary min-h-[44px]">Browse categories</Link>
                <Link href="/get-listed" className="btn-ghost min-h-[44px]">Suggest a business</Link>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
