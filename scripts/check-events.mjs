// Checks src/data/events.json: npm run check:events   (add --links to also open every official page)
import { readFileSync } from "node:fs";
const events = JSON.parse(readFileSync(new URL("../src/data/events.json", import.meta.url), "utf8"));
const today = new Date(Date.now() - 6 * 3_600_000).toISOString().slice(0, 10); // Alberta is UTC-6 all year
const errors = [], notes = [], slugs = new Set();
const TYPES = new Set(["hockey", "music", "theatre", "family", "holiday", "festival", "market"]);
const okDate = (d) => /^\d{4}-\d{2}-\d{2}$/.test(d ?? "") && new Date(`${d}T00:00:00Z`).toISOString().startsWith(d);
for (const e of events) {
  const bad = (m) => errors.push(`${e.slug}: ${m}`);
  if (slugs.has(e.slug)) bad("slug used twice");
  slugs.add(e.slug);
  for (const k of ["slug", "name", "venue", "address", "area", "url", "summary", "price", "checked"]) if (!e[k]) bad(`missing ${k}`);
  if (!e.types?.length || e.types.some((t) => !TYPES.has(t))) bad("unknown type");
  if (!/^https:\/\//.test(e.url ?? "")) bad("url must be https");
  if (/[–—]| - | -- /.test([e.name, e.summary, e.price, e.hours, e.venue, e.address].join(" "))) bad("dash in visitor text");
  if (!!e.free !== (e.price === "Free")) bad('free and price "Free" must go together');
  if (e.host && (!e.host.name || !/^https:\/\//.test(e.host.url ?? ""))) bad("host needs a name and an https url");
  if (!okDate(e.checked) || e.checked > today) bad("checked date");
  if (e.sessions) {
    if (!e.sessions.length) bad("empty sessions");
    let prev = "";
    for (const s of e.sessions) {
      if (!okDate(s.d) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(s.s) || (s.e && (!/^([01]\d|2[0-4]):[0-5]\d$/.test(s.e) || s.e <= s.s))) bad(`bad session ${JSON.stringify(s)}`);
      if (`${s.d}${s.s}` <= prev) bad(`sessions out of order at ${s.d} ${s.s}`);
      prev = `${s.d}${s.s}`;
    }
    if (e.season && !e.hours) bad("season needs hours");
  } else if (!okDate(e.from) || !okDate(e.to) || e.from > e.to || !e.hours) bad("needs sessions, or from, to and hours");
  const last = e.sessions ? e.sessions.at(-1)?.d : e.to;
  if (last < today) notes.push(`ended ${last}: ${e.slug}`);
  else if (Date.parse(today) - Date.parse(e.checked) > 8 * 86_400_000) notes.push(`not checked since ${e.checked}: ${e.slug}`);
}
if (process.argv.includes("--links"))
  for (const url of new Set(events.map((e) => e.url))) {
    const r = await fetch(url, { headers: { "user-agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Chrome/130 Safari/537.36" }, signal: AbortSignal.timeout(25_000) }).catch((x) => ({ status: x.name }));
    if (r.status !== 200) notes.push(`open by hand, got ${r.status}: ${url}`);
  }
console.log([...errors.map((x) => `ERROR ${x}`), ...notes.map((x) => `note  ${x}`), `${events.length} events, ${errors.length} errors, ${notes.length} notes`].join("\n"));
process.exit(errors.length ? 1 : 0);
