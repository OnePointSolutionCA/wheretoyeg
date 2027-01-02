"use client";

import { useRouter } from "next/navigation";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import Fuse from "fuse.js";
import { useRemoteJson } from "./useRemoteJson";
import { sponsorMatch } from "@/lib/sponsorMatch";

export type SearchIndexItem = {
  kind: "business" | "category" | "neighborhood";
  name: string;
  href: string;
  hint?: string;
  /** Search words of a listing with a sponsor ad; a clear match puts it first. */
  terms?: string;
};

export function HeroSearch({ neighborhoods, categories = [] }: { neighborhoods: string[]; categories?: { name: string; slug: string }[] }) {
  const [loaded, loadIndex] = useRemoteJson<SearchIndexItem[]>("/search-index.json");
  const index = useMemo(() => loaded ?? [], [loaded]);
  const router = useRouter();
  const [q, setQ] = useState("");
  const [n, setN] = useState("");
  const [cat, setCat] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const wrapRef = useRef<HTMLDivElement>(null);
  const listId = useId();

  const fuse = useMemo(
    () =>
      new Fuse(index, {
        keys: [{ name: "name", weight: 2 }, { name: "hint", weight: 0.6 }],
        threshold: 0.42,
        minMatchCharLength: 2,
        ignoreLocation: true,
        includeScore: true,
        distance: 100,
      }),
    [index],
  );

  const suggestions = useMemo(() => {
    const query = q.trim();
    if (!query) return [];
    // Fuzzy match, plus a boost for items whose name contains any query word as a substring.
    const words = query.toLowerCase().split(/\s+/).filter(Boolean);
    const scored = fuse.search(query).map((r) => {
      const nameLc = r.item.name.toLowerCase();
      const nameWords = nameLc.split(/\W+/).filter(Boolean);
      const strongMatch = words.some((w) =>
        nameLc.includes(w) ||
        w.includes(nameLc) ||
        nameWords.some((nw) => nw.startsWith(w.slice(0, 4)) || w.startsWith(nw.slice(0, 4))),
      );
      return { item: r.item, score: (r.score ?? 1) + (strongMatch ? -0.3 : 0) };
    });
    // Listings with a sponsor ad that the search clearly asks for go first.
    const inCat = (i: SearchIndexItem) => !cat || i.href.startsWith(`/${cat}`);
    const sponsors = index.filter((i) => i.terms && inCat(i) && sponsorMatch(query, i.terms)).slice(0, 2);
    const rest = scored
      .filter((r) => inCat(r.item) && !sponsors.includes(r.item))
      .sort((a, b) => a.score - b.score)
      .filter((r) => r.score <= 0.55)
      .map((r) => r.item);
    return [...sponsors, ...rest].slice(0, 5);
  }, [q, fuse, cat, index]);

  useEffect(() => {
    function onDoc(e: MouseEvent) {
      if (!wrapRef.current?.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, []);

  function submit(all = false) {
    if (!all && open && suggestions[active]) {
      router.push(suggestions[active].href);
      return;
    }
    const params = new URLSearchParams();
    // A category with nothing typed goes straight to that category's page.
    if (cat && !q.trim()) {
      if (n) params.set("neighborhood", n);
      const qs = params.toString();
      router.push(`/${cat}${qs ? `?${qs}` : ""}`);
      return;
    }
    if (q) params.set("q", q);
    if (cat) params.set("category", cat);
    if (n) params.set("neighborhood", n);
    router.push(`/search?${params.toString()}`);
  }

  return (
    <form
      data-clarity-mask="true"
      onSubmit={(e) => { e.preventDefault(); submit(); }}
      className="mx-auto mt-8 flex w-full max-w-3xl flex-col overflow-visible rounded-2xl border border-line bg-white p-1.5 shadow-lift sm:flex-row"
    >
      <div ref={wrapRef} className="relative flex min-w-0 flex-1 items-center gap-3 px-4 py-3">
        <SearchIcon />
        <input
          value={q}
          onChange={(e) => { setQ(e.target.value); setOpen(true); setActive(0); }}
          onFocus={() => { setOpen(true); loadIndex(); }}
          onKeyDown={(e) => {
            if (!open || suggestions.length === 0) return;
            if (e.key === "ArrowDown") { e.preventDefault(); setActive((a) => Math.min(a + 1, suggestions.length - 1)); }
            if (e.key === "ArrowUp")   { e.preventDefault(); setActive((a) => Math.max(a - 1, 0)); }
            if (e.key === "Escape")    setOpen(false);
          }}
          placeholder="What are you looking for?"
          className="w-full bg-transparent text-teal placeholder:text-teal-300 focus:outline-none"
          aria-label="What are you looking for"
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={open && suggestions.length > 0}
          aria-controls={open && suggestions.length > 0 ? listId : undefined}
          aria-activedescendant={open && suggestions[active] ? `${listId}-${active}` : undefined}
        />
        {open && suggestions.length > 0 && (
          <div className="dropdown-anim absolute left-0 right-0 top-full z-50 mt-3 overflow-hidden rounded-2xl border border-line bg-white shadow-lift">
            <div className="px-4 py-2 text-[10px] font-bold uppercase tracking-wider text-teal-300">
              Suggestions
            </div>
            <ul id={listId} role="listbox" aria-label="Suggestions">
            {suggestions.map((s, i) => (
              <li key={s.href} role="presentation">
                <button
                  type="button"
                  role="option"
                  id={`${listId}-${i}`}
                  aria-selected={i === active}
                  onMouseEnter={() => setActive(i)}
                  onClick={() => { router.push(s.href); setOpen(false); }}
                  className={
                    "flex w-full items-center gap-3 px-4 py-2.5 text-left transition-colors " +
                    (i === active ? "bg-mist" : "hover:bg-mist")
                  }
                >
                  <SuggestionIcon kind={s.kind} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold text-teal">{s.name}</span>
                    {s.hint && <span className="block truncate text-xs text-teal-500">{s.hint}</span>}
                  </span>
                  <KindBadge kind={s.kind} />
                </button>
              </li>
            ))}
            </ul>
            <button
              type="button"
              onClick={() => { setOpen(false); submit(true); }}
              className="flex w-full items-center justify-center gap-2 border-t border-line bg-mist/50 px-4 py-3 text-sm font-semibold text-coral transition hover:bg-mist"
            >
              See all results for &ldquo;{q}&rdquo; <span aria-hidden>→</span>
            </button>
          </div>
        )}
      </div>
      {categories.length > 0 && (
        <>
          <div className="hidden w-px shrink-0 self-stretch bg-line sm:block" />
          <div className="flex items-center gap-2.5 border-t border-line px-4 py-3 sm:w-[172px] sm:shrink-0 sm:border-t-0 sm:px-3">
            <GridIcon />
            <select
              value={cat}
              onChange={(e) => setCat(e.target.value)}
              className="w-full appearance-none bg-transparent text-teal focus:outline-none"
              aria-label="Category"
            >
              <option value="">All categories</option>
              {categories.map((c) => (
                <option key={c.slug} value={c.slug}>{c.name}</option>
              ))}
            </select>
            <span aria-hidden className="text-xs text-teal-300">▾</span>
          </div>
        </>
      )}
      <div className="hidden w-px shrink-0 self-stretch bg-line sm:block" />
      <div className="flex items-center gap-2.5 border-t border-line px-4 py-3 sm:w-[172px] sm:shrink-0 sm:border-t-0 sm:px-3">
        <PinIcon />
        <select
          value={n}
          onChange={(e) => setN(e.target.value)}
          className="w-full appearance-none bg-transparent text-teal focus:outline-none"
          aria-label="Neighbourhood"
        >
          <option value="">All Edmonton</option>
          {neighborhoods.map((nh) => (
            <option key={nh} value={nh}>{nh}</option>
          ))}
        </select>
        <span aria-hidden className="text-xs text-teal-300">▾</span>
      </div>
      <button type="submit" className="btn-primary m-1.5 shrink-0 px-5 py-3">
        Search
      </button>
    </form>
  );
}

function KindBadge({ kind }: { kind: SearchIndexItem["kind"] }) {
  const label = kind === "business" ? "Business" : kind === "category" ? "Category" : "Area";
  const cls =
    kind === "business"
      ? "bg-coral/10 text-coral"
      : kind === "category"
      ? "bg-teal/10 text-teal"
      : "bg-emerald-50 text-emerald-700";
  return (
    <span className={"inline-flex shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider " + cls}>
      {label}
    </span>
  );
}
function SuggestionIcon({ kind }: { kind: SearchIndexItem["kind"] }) {
  const bg =
    kind === "business" ? "bg-coral/10 text-coral"
    : kind === "category" ? "bg-teal/10 text-teal"
    : "bg-emerald-50 text-emerald-700";
  const icon =
    kind === "business" ? (
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 21h18M5 21V7l7-4 7 4v14M9 9h.01M9 13h.01M9 17h.01M15 9h.01M15 13h.01M15 17h.01"/></svg>
    ) : kind === "category" ? (
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></svg>
    ) : (
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 21s-7-6.5-7-12a7 7 0 1 1 14 0c0 5.5-7 12-7 12z"/><circle cx="12" cy="9" r="2.5"/></svg>
    );
  return (
    <span className={"flex h-8 w-8 shrink-0 items-center justify-center rounded-lg " + bg}>
      {icon}
    </span>
  );
}
function GridIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="shrink-0 text-teal-300" aria-hidden="true">
      <rect x="3" y="3" width="7" height="7" rx="1.5" /><rect x="14" y="3" width="7" height="7" rx="1.5" /><rect x="3" y="14" width="7" height="7" rx="1.5" /><rect x="14" y="14" width="7" height="7" rx="1.5" />
    </svg>
  );
}
function SearchIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" className="text-teal-300">
      <circle cx="11" cy="11" r="7" strokeWidth="2" />
      <path d="m20 20-3.5-3.5" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}
function PinIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" className="text-teal-300">
      <path strokeWidth="2" d="M12 21s-7-6.5-7-12a7 7 0 1 1 14 0c0 5.5-7 12-7 12z" />
      <circle cx="12" cy="9" r="2.5" strokeWidth="2" />
    </svg>
  );
}
