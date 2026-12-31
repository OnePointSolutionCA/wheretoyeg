// Builds the static copy of the site for Cloudflare into cloudflare/out.
//   node scripts/cloudflare/build.mjs            test copy: noindex, no analytics
//   node scripts/cloudflare/build.mjs --live     the real site
// Works in a side folder (.cf-build), because the API routes must be left out of a static export
// and a dev server in this folder must not lose its .next.
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { keepOld } from "./keep-old.mjs";

const require = createRequire(import.meta.url);
const ROOT = path.resolve(import.meta.dirname, "../..");
const WORK = path.join(ROOT, ".cf-build");
const OUT = path.join(ROOT, "cloudflare/out");
const live = process.argv.includes("--live");
const GA_ID = "G-46R0H6C8BF"; // public, it is in the page source

const run = (cmd, args, opts = {}) => execFileSync(cmd, args, { stdio: "inherit", cwd: ROOT, ...opts });

fs.rmSync(WORK, { recursive: true, force: true });
fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(path.join(WORK, "public"), { recursive: true });

run("node", ["scripts/thumbs/missing.cjs"]);
for (const f of ["src", "content", "redirects.json", "folded-hubs.json", "next.config.js", "package.json", "postcss.config.js", "tailwind.config.ts", "tsconfig.json"]) {
  fs.cpSync(path.join(ROOT, f), path.join(WORK, f), { recursive: true });
}
fs.rmSync(path.join(WORK, "src/app/api"), { recursive: true });
// The Get Listed result page (forms sent without JavaScript) reads ?status= on the server. A static copy has
// no server, so it becomes one plain page per result and worker.ts picks the right one.
const result = path.join(WORK, "src/app/get-listed/result");
fs.renameSync(path.join(result, "page.tsx"), path.join(result, "view.tsx"));
fs.mkdirSync(path.join(result, "[status]"));
fs.writeFileSync(
  path.join(result, "[status]/page.tsx"),
  `import Result from "../view";
export { metadata } from "../view";
export const dynamicParams = false;
export const generateStaticParams = () => ["sent", "outside", "failed", "busy", "error"].map((status) => ({ status }));
export default function Page({ params }: { params: { status: string } }) {
  return <Result searchParams={{ status: params.status }} />;
}
`,
);
fs.symlinkSync(path.join(ROOT, "node_modules"), path.join(WORK, "node_modules"));

run("node", ["node_modules/next/dist/bin/next", "build"], {
  cwd: WORK,
  env: {
    ...process.env,
    TZ: "UTC", // same clock as the Vercel builds, so dates come out the same
    NEXT_TELEMETRY_DISABLED: "1",
    STATIC_EXPORT: "1",
    ...(live ? { NEXT_PUBLIC_GA_ID: GA_ID } : { NEXT_PUBLIC_TEST_COPY: "1" }),
  },
});

fs.renameSync(path.join(WORK, "out"), OUT);
fs.cpSync(path.join(ROOT, "public"), OUT, { recursive: true, mode: fs.constants.COPYFILE_FICLONE });

// Redirects: the same lists next.config.js uses, plus the trailing slash rule Next applies by itself.
process.env.STATIC_EXPORT = "";
const { redirects, securityHeaders } = require(path.join(ROOT, "next.config.js")).cloudflare;
const lines = redirects.map((r) => [r.source, r.destination, r.statusCode ?? (r.permanent ? 308 : 307)]);
const dynamic = (l) => /[:*]/.test(l[0]);
// One rule per depth, not a "/*/" splat: that one would send "//other-site.com/" to other-site.com.
const slash = ["/:a", "/:a/:b", "/:a/:b/:c"].map((p) => [`${p}/`, p, 308]);
const rules = [...lines.filter((l) => !dynamic(l)), ...lines.filter(dynamic), ...slash];
const stat = rules.filter((l) => !dynamic(l)).length;
if (stat > 2000 || rules.length - stat > 100) throw new Error(`Too many redirects for Cloudflare: ${stat} static, ${rules.length - stat} dynamic`);
const bad = rules.find((l) => /\s/.test(l[0] + l[1]));
if (bad) throw new Error(`Redirect with a space: ${bad}`);
fs.writeFileSync(path.join(OUT, "_redirects"), rules.map((l) => l.join(" ")).join("\n") + "\n");

const head = (p, list) => `${p}\n${list.map((l) => `  ${l}`).join("\n")}\n`;
fs.writeFileSync(
  path.join(OUT, "_headers"),
  [
    head("/*", [
      ...securityHeaders.map((h) => `${h.key}: ${h.value}`),
      "Strict-Transport-Security: max-age=63072000",
      ...(live ? [] : ["X-Robots-Tag: noindex, nofollow"]),
    ]),
    head("/_next/static/*", ["Cache-Control: public, max-age=31536000, immutable"]),
    ...["/search-data.json", "/search-index.json"].map((p) => head(p, ["Access-Control-Allow-Origin: *"])),
    // Next keeps a .txt twin of every page for quick clicks between pages. Keep those out of Google.
    head("/*.txt", ["Content-Type: text/plain; charset=utf-8", ...(live ? ["X-Robots-Tag: noindex"] : [])]),
    ...(live ? ["/llms.txt", "/llms-full.txt", "/robots.txt"].map((p) => head(p, ["! X-Robots-Tag"])) : []),
  ].join("\n"),
);

// The listings the counter accepts (cloudflare/listing-counts.ts).
const matter = require("gray-matter");
const dir = path.join(ROOT, "content/businesses");
const listings = fs.readdirSync(dir).filter((f) => f.endsWith(".md")).map((f) => matter(fs.readFileSync(path.join(dir, f), "utf8")).data)
  .filter((b) => b.active !== false && fs.existsSync(path.join(OUT, b.category, `${b.slug}.html`)));
if (!listings.length) throw new Error("No listings found for listing-slugs.txt");
fs.writeFileSync(path.join(OUT, "listing-slugs.txt"), listings.map((b) => b.slug).sort().join("\n"));

fs.rmSync(WORK, { recursive: true, force: true });
const list = () => fs.readdirSync(OUT, { recursive: true, withFileTypes: true }).filter((e) => e.isFile());
const site = live ? "https://wheretoyeg.ca" : "https://wheretoyeg-test.onepointsolutions-alberta.workers.dev";
const kept = await keepOld({ out: OUT, site: process.env.KEEP_FROM || site, room: 19800 - list().length });
const files = list();
const count = (re) => files.filter((f) => re.test(f.name)).length;
console.log(`\nBuilt ${live ? "LIVE" : "TEST"} copy: ${files.length} files (${count(/\.html$/)} pages, ${count(/\.txt$/)} txt, ${kept} older scripts), ${rules.length} redirects`);
