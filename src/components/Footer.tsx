import Link from "@/components/Link";
import { SITE } from "@/lib/site";
import { areaSlug } from "@/lib/place";
import { getCategories } from "@/lib/content";

// On phones each list is a drop down row; from md up it is a plain column.
// The list sits next to <details>, not inside it, so CSS alone can show it on desktop: no script, all links always in the HTML.
function FooterList({ label, children }: { label: string; children: React.ReactNode }) {
  const labelClass = "text-xs font-bold uppercase tracking-wider text-coral";
  return (
    <div className="border-t border-line md:border-0">
      <details className="group peer md:hidden">
        <summary className={`${labelClass} flex min-h-[44px] cursor-pointer list-none items-center justify-between [&::-webkit-details-marker]:hidden`}>
          {label}
          <svg width="14" height="14" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true" className="transition-transform group-open:rotate-180 motion-reduce:transition-none">
            <path d="M4 7l6 6 6-6" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </summary>
      </details>
      <div className={`${labelClass} hidden md:block`}>{label}</div>
      <ul className="hidden grid-cols-2 gap-x-4 pb-3 text-sm peer-open:grid md:mt-3 md:block md:peer-open:block md:space-y-2 md:pb-0 [&_a]:flex [&_a]:min-h-[44px] [&_a]:items-center md:[&_a]:inline md:[&_a]:min-h-0">
        {children}
      </ul>
    </div>
  );
}

export function Footer() {
  const cats = getCategories();
  return (
    <footer className="mt-24 border-t border-line bg-mist">
      <div className="container-page grid pt-8 md:grid-cols-4 md:gap-10 md:py-14">
        <div className="pb-5 md:pb-0">
          <div className="font-display text-xl font-extrabold text-teal">WhereToYEG</div>
          <p className="mt-2 max-w-xs text-sm text-teal-500">{SITE.description}</p>
          <a href={`mailto:${SITE.deliveryEmail}`} className="mt-1 inline-flex min-h-[44px] items-center text-sm font-semibold md:mt-4 md:inline-block md:min-h-0 text-teal hover:text-coral">
            {SITE.email}
          </a>
        </div>
        <FooterList label="Explore">
          {cats.slice(0, 8).map((c) => (
            <li key={c.slug}>
              <Link href={`/${c.slug}`} className="text-teal hover:text-coral">
                {c.name}
              </Link>
            </li>
          ))}
          <li>
            <Link href="/halal-restaurants" className="text-teal hover:text-coral">
              Halal Restaurants
            </Link>
          </li>
          <li>
            <Link href="/categories" className="text-teal hover:text-coral">
              All Categories
            </Link>
          </li>
        </FooterList>
        <FooterList label="Neighbourhoods">
          {SITE.neighborhoods.slice(0, 8).map((n) => (
            <li key={n}>
              <Link
                href={`/neighborhoods/${areaSlug(n)}`}
                className="text-teal hover:text-coral"
              >
                {n}
              </Link>
            </li>
          ))}
        </FooterList>
        <FooterList label="Company">
          <li><Link href="/about" className="text-teal hover:text-coral">About</Link></li>
          <li><Link href="/blog" className="text-teal hover:text-coral">Blog</Link></li>
          <li><Link href="/contact" className="text-teal hover:text-coral">Contact</Link></li>
          <li><Link href="/get-listed" className="text-teal hover:text-coral">Get Listed</Link></li>
          <li><Link href="/privacy" className="text-teal hover:text-coral">Privacy</Link></li>
          <li><Link href="/terms" className="text-teal hover:text-coral">Terms</Link></li>
        </FooterList>
      </div>
      <div className="border-t border-line">
        <div className="container-page flex flex-col items-center justify-between gap-1 py-4 text-xs text-teal-500 sm:flex-row sm:gap-3 sm:py-5">
          <span>© {new Date().getFullYear()} WhereToYEG · Edmonton, AB</span>
          <a
            href="https://onepointsolution.ca"
            target="_blank"
            rel="nofollow noopener noreferrer"
            className="inline-flex items-center gap-1.5 font-semibold text-teal-500 transition hover:text-coral"
          >
            Powered by <span className="text-teal">OnePoint Solutions Marketing Agency</span>
            <span aria-hidden>↗</span>
          </a>
        </div>
      </div>
    </footer>
  );
}
