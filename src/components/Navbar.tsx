"use client";

import Link from "@/components/Link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { NavLogo } from "./NavLogo";
import { NavSearch } from "./NavSearch";
import { setNavMenuOpen } from "@/lib/navMenuState";

type NavCategory = { name: string; slug: string };

export function Navbar({ categories = [] }: { categories?: NavCategory[] }) {
  const pathname = usePathname();
  const [openMenu, setOpenMenu] = useState<"categories" | "mobile-categories" | null>(null);

  useEffect(() => {
    setOpenMenu(null);
  }, [pathname]);

  useEffect(() => {
    setNavMenuOpen(openMenu !== null);
    return () => setNavMenuOpen(false);
  }, [openMenu]);

  useEffect(() => {
    if (!openMenu) return;
    const close = (e: MouseEvent) => {
      if (!(e.target as HTMLElement).closest?.("[data-nav-menu]")) setOpenMenu(null);
    };
    document.addEventListener("click", close);
    return () => document.removeEventListener("click", close);
  }, [openMenu]);

  const navLink = "text-sm font-semibold text-white/75 transition hover:text-white";
  const sheetOpen = openMenu === "mobile-categories";

  return (
    // Floating header bar (Moe 2026-12-06, same look as onepointsolution.ca): a rounded dark pill
    // with a small gap from the top and sides. The page scrolls behind it.
    <header className="nav-header pointer-events-none sticky top-0 z-40 px-2 pt-2 sm:px-3 sm:pt-3">
      <div className="pointer-events-auto mx-auto grid h-14 max-w-page grid-cols-[auto_1fr_auto] items-center gap-3 rounded-full border border-white/10 bg-teal-800/90 pl-4 pr-2 shadow-[0_10px_30px_rgba(2,32,44,0.18)] backdrop-blur-md md:h-16 md:gap-6 md:pl-6 md:pr-3 lg:grid-cols-[1fr_auto_1fr]">
        <Link href="/" className="flex items-center justify-self-start" aria-label="WhereToYEG home">
          <NavLogo height={40} light />
        </Link>
        <nav className="hidden justify-self-center lg:flex lg:items-center lg:gap-5 xl:gap-6">
          {/* Categories dropdown */}
          {categories.length > 0 && (
            <div className="relative" data-nav-menu>
              <button
                type="button"
                onClick={(e) => { e.stopPropagation(); setOpenMenu(openMenu === "categories" ? null : "categories"); }}
                className={"flex items-center gap-1 text-sm font-semibold transition " + (openMenu === "categories" ? "text-white" : "text-white/75 hover:text-white")}
                aria-expanded={openMenu === "categories"}
              >
                Categories <span className="text-xs">▾</span>
              </button>
              {openMenu === "categories" && (
                <div className="dropdown-anim absolute left-1/2 top-full z-50 mt-5 w-[520px] -translate-x-1/2 overflow-hidden rounded-2xl border border-line bg-white shadow-lift">
                  <Link
                    href="/categories"
                    onClick={() => setOpenMenu(null)}
                    className="flex items-center justify-between border-b border-line bg-mist/60 px-4 py-3 text-sm font-bold text-coral transition hover:bg-mist"
                  >
                    <span>Every category and service</span>
                    <span aria-hidden>→</span>
                  </Link>
                  <div className="grid grid-cols-2 gap-1 p-3">
                    {categories.map((c) => (
                      <Link
                        key={c.slug}
                        href={`/${c.slug}`}
                        onClick={() => setOpenMenu(null)}
                        className="rounded-lg px-3 py-2 text-sm font-semibold text-teal transition hover:bg-mist hover:text-coral"
                      >
                        {c.name}
                      </Link>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
          <a
            href="/#categories"
            onClick={(e) => {
              if (pathname === "/") {
                e.preventDefault();
                document.getElementById("categories")?.scrollIntoView({ behavior: "smooth" });
              }
            }}
            className={navLink}
          >
            Browse
          </a>
          <Link href="/halal-restaurants" className={navLink}>Halal</Link>
          <Link href="/events" className={navLink}>Events</Link>
          <Link href="/collections" className={navLink}>Vibes</Link>
          <Link href="/neighborhoods" className={navLink}>Neighbourhoods</Link>
          <Link href="/blog" className={navLink}>Blog</Link>
          <Link href="/about" className={"hidden xl:inline " + navLink}>About</Link>
          <Link href="/contact" className={"hidden xl:inline " + navLink}>Contact</Link>
        </nav>
        <div className="flex items-center gap-1 justify-self-end md:gap-3">
          <NavSearch />
          {/* Frameless call to action, like onepointsolution.ca: white text, coral arrow, coral underline on hover */}
          <Link
            href="/get-listed"
            className="group inline-flex min-h-[44px] shrink-0 items-center gap-1.5 whitespace-nowrap px-2 text-sm font-semibold text-white"
          >
            <span className="underline decoration-transparent decoration-2 underline-offset-[6px] transition group-hover:decoration-coral group-focus-visible:decoration-coral">Get Listed</span>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" className="text-coral transition group-hover:translate-x-0.5" aria-hidden>
              <path d="M5 12h14M13 6l6 6-6 6" />
            </svg>
          </Link>
          <button
            type="button"
            data-nav-menu
            onClick={(e) => { e.stopPropagation(); setOpenMenu(sheetOpen ? null : "mobile-categories"); }}
            className="inline-flex h-11 w-11 items-center justify-center rounded-full text-white transition hover:bg-white/10 lg:hidden"
            aria-expanded={sheetOpen}
            aria-controls="mobile-menu"
            aria-label={sheetOpen ? "Close menu" : "Open menu"}
          >
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden>
              {sheetOpen ? <path d="M6 6l12 12M18 6 6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}
            </svg>
          </button>
        </div>
      </div>

      {/* Phone menu sheet: drops down under the bar. Always in the page (hidden when closed) so its links stay crawlable. */}
      <div
        id="mobile-menu"
        data-nav-menu
        hidden={!sheetOpen}
        className="dropdown-anim pointer-events-auto mx-auto mt-2 max-h-[75vh] max-w-page overflow-y-auto overscroll-contain rounded-3xl border border-line bg-white shadow-lift lg:hidden"
      >
        <nav className="flex flex-wrap gap-1.5 border-b border-line px-3 py-3" aria-label="Main">
          <Link href="/categories" className={mobilePill(pathname === "/categories")}>All categories</Link>
          <Link href="/halal-restaurants" className={mobilePill(pathname === "/halal-restaurants")}>Halal</Link>
          <Link href="/events" className={mobilePill(pathname === "/events")}>Events</Link>
          <Link href="/collections" className={mobilePill(pathname === "/collections")}>Vibes</Link>
          <Link href="/neighborhoods" className={mobilePill(pathname === "/neighborhoods")}>Areas</Link>
          <Link href="/blog" className={mobilePill(pathname === "/blog")}>Blog</Link>
          <Link href="/about" className={mobilePill(pathname === "/about")}>About</Link>
          <Link href="/contact" className={mobilePill(pathname === "/contact")}>Contact</Link>
        </nav>
        <div className="grid grid-cols-2 gap-1 px-3 py-3">
          {categories.map((c) => (
            <Link
              key={c.slug}
              href={`/${c.slug}`}
              onClick={() => setOpenMenu(null)}
              className={
                "flex min-h-[44px] items-center rounded-xl px-3 text-sm font-semibold transition " +
                (pathname === `/${c.slug}` || pathname.startsWith(`/${c.slug}/`) ? "bg-teal text-white" : "bg-mist/60 text-teal active:bg-mist")
              }
            >
              {c.name}
            </Link>
          ))}
        </div>
      </div>
    </header>
  );
}

function mobilePill(active: boolean) {
  return "inline-flex min-h-[40px] shrink-0 items-center whitespace-nowrap rounded-full px-3.5 text-sm font-semibold transition " +
    (active ? "bg-teal text-white" : "bg-mist text-teal hover:bg-teal-100");
}
