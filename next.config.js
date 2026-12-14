const listingRedirects = require("./redirects.json");
// Subcategory + town pages that listed nearly the same places as their category + town page
// (2026-12-23). src/lib/areas.ts reads the same list, so nothing on the site links to them.
const foldedHubs = require("./folded-hubs.json").map((source) => {
  const [, category, , area] = source.split("/");
  return { source, destination: `/${category}/${area}`, statusCode: 301 };
});

/** @type {import('next').NextConfig} */
// Baseline security headers on every response. No CSP yet (it needs a Report-Only trial first).
const securityHeaders = [
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), payment=(), usb=()" },
];

const redirects = [
  {
    // Old neighborhood slug kept its period; new URLs drop it.
    source: "/neighborhoods/st.-albert",
    destination: "/neighborhoods/st-albert",
    permanent: true,
  },
  {
    source: "/halal-restaurants/:slug",
    destination: "/restaurants/:slug",
    permanent: true,
  },
  ...foldedHubs,
  ...listingRedirects,
];

const nextConfig = {
  reactStrictMode: false,
  poweredByHeader: false,
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
  images: {
    formats: ["image/webp"],
    deviceSizes: [640, 828, 1080, 1200],
    imageSizes: [128, 256, 384],
  },
  async redirects() {
    return redirects;
  },
};

// Static copy for Cloudflare (scripts/cloudflare/build.mjs): no server, so Cloudflare applies the
// headers and redirects, and photos without a small copy load as plain files.
module.exports = process.env.STATIC_EXPORT
  ? { reactStrictMode: false, output: "export", images: { unoptimized: true } }
  : nextConfig;
Object.defineProperty(module.exports, "cloudflare", { value: { redirects, securityHeaders }, enumerable: false });
