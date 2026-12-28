// A deploy on Cloudflare removes every file of the build before it. A tab that is still open, or Google
// rendering a page it read earlier, then asks for scripts that are gone. So each build takes the older
// /_next/static files from the site itself and serves them for 30 more days.
// /_next/kept.json, published with every build, lists the files: { current: [path], kept: { path: day it was replaced } }
import fs from "node:fs";
import path from "node:path";

const DAY = 24 * 60 * 60 * 1000;
const LIST = "_next/kept.json";
const SAFE = /^static\/(?!.*\.\.)[\w.\/\[\]~-]+$/;

async function get(url) {
  for (let tries = 1; ; tries++) {
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(20000) });
      if (res.status === 404) return null;
      if (!res.ok) throw new Error(`${res.status} from ${url}`);
      return Buffer.from(await res.arrayBuffer());
    } catch (err) {
      if (tries === 3) throw err;
      await new Promise((done) => setTimeout(done, tries * 1000));
    }
  }
}

/** Adds the older files of `site` to the build in `out`. At most `room` files, the newest first. */
export async function keepOld({ out, site, room, days = 30, now = new Date() }) {
  const dir = path.join(out, "_next");
  const current = fs
    .readdirSync(path.join(dir, "static"), { recursive: true, withFileTypes: true })
    .filter((e) => e.isFile())
    .map((e) => path.relative(dir, path.join(e.parentPath, e.name)).split(path.sep).join("/"))
    .sort();
  const mine = new Set(current);
  const kept = {};
  try {
    const list = await get(`${site}/${LIST}?t=${now.getTime()}`);
    const last = list ? JSON.parse(list) : { current: [], kept: {} };
    const today = now.toISOString().slice(0, 10);
    const old = [...last.current.map((f) => [f, today]), ...Object.entries(last.kept)]
      .filter(([f, day]) => SAFE.test(f) && !mine.has(f) && now - new Date(day) < days * DAY)
      .sort((a, b) => b[1].localeCompare(a[1]));
    if (old.length > room) console.log(`::warning::Room for ${Math.max(room, 0)} of ${old.length} older script files`);
    for (const [f, day] of old.slice(0, Math.max(room, 0))) {
      const body = await get(`${site}/_next/${f.split("/").map(encodeURIComponent).join("/")}`).catch(() => null);
      if (!body) {
        console.log(`::warning::Older file could not be kept: ${f}`);
        continue;
      }
      fs.mkdirSync(path.dirname(path.join(dir, f)), { recursive: true });
      fs.writeFileSync(path.join(dir, f), body);
      kept[f] = day;
    }
  } catch (err) {
    // A new version of the site matters more than the older files.
    console.log(`::warning::Older script files not kept: ${err.message}`);
  }
  fs.writeFileSync(path.join(out, LIST), JSON.stringify({ current, kept }));
  return Object.keys(kept).length;
}
