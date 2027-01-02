import Script from "next/script";
import { clarityScript } from "@/lib/clarity";
import { SITE } from "@/lib/site";

const AHREFS_KEY = "LLLgJUIaV9xOIcWEWMGJTA";

/**
 * Analytics tags. GA4 runs when NEXT_PUBLIC_GA_ID is set.
 * Microsoft Clarity runs when SITE.clarityId is set (see lib/clarity.ts).
 * Ahrefs Analytics runs on every production request.
 * GA4 (gtag.js is ~170 KB) loads with lazyOnload, i.e. once the page has finished loading and the
 * browser is idle, so it no longer competes with the page itself on phones. It still sends the
 * page_view from the config call, as before.
 */
export function Analytics() {
  if (process.env.NEXT_PUBLIC_TEST_COPY) return null; // the Cloudflare test copy must not count visits
  const gaId = process.env.NEXT_PUBLIC_GA_ID;
  return (
    <>
      {gaId && (
        <>
          <Script
            src={`https://www.googletagmanager.com/gtag/js?id=${gaId}`}
            strategy="lazyOnload"
          />
          <Script id="ga4-init" strategy="lazyOnload">
            {`window.dataLayer = window.dataLayer || [];
function gtag(){dataLayer.push(arguments);}
gtag('js', new Date());
gtag('config', '${gaId}', { anonymize_ip: true });`}
          </Script>
        </>
      )}
      {SITE.clarityId && <script dangerouslySetInnerHTML={{ __html: clarityScript(SITE.clarityId) }} />}
      <Script
        src="https://analytics.ahrefs.com/analytics.js"
        data-key={AHREFS_KEY}
        strategy="afterInteractive"
      />
    </>
  );
}
