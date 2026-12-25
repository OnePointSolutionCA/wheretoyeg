// Copies the sponsor ad counts from the Vercel site into D1. Reads Vercel, deletes nothing.
// Safe to run again: it overwrites the "imported" column and never touches what D1 counted itself.
//   node scripts/cloudflare/import-ad-history.mjs --db wheretoyeg-ads-test --source https://wheretoyeg.vercel.app [--from 2026-11-23] [--to YYYY-MM-DD]
// The source is always the vercel.app address. After the switch wheretoyeg.ca answers from D1 itself, and
// importing that would count everything twice, so any other address is refused.
// The token is read from ~/.config/wheretoyeg/ad-stats-token and is never printed.
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const arg = (name, fallback) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 ? process.argv[i + 1] : fallback;
};
const db = arg("db");
if (!db) throw new Error("Say which database: --db <name>");
const source = arg("source");
if (!source || !new URL(source).hostname.endsWith(".vercel.app")) throw new Error("Use --source https://wheretoyeg.vercel.app");
const from = arg("from", "2026-11-23"); // the day tracking started
const to = arg("to", new Date(Date.now() - 6 * 3_600_000).toISOString().slice(0, 10));
const token = fs.readFileSync(path.join(os.homedir(), ".config/wheretoyeg/ad-stats-token"), "utf8").trim();

const rows = [];
let views = 0;
let clicks = 0;
for (let t = Date.parse(from); t <= Date.parse(to); t += 86_400_000) {
  const day = new Date(t).toISOString().slice(0, 10);
  const res = await fetch(`${source}/api/ad-stats?day=${day}`, { headers: { Authorization: `Bearer ${token}` } });
  if (!res.ok) throw new Error(`${day}: the stats page answered ${res.status}`);
  const { bySponsorPlacement } = await res.json();
  for (const [sponsor, places] of Object.entries(bySponsorPlacement)) {
    for (const [placement, c] of Object.entries(places)) {
      if (!/^[a-z-]+$/.test(sponsor + placement)) throw new Error(`Odd name: ${sponsor} ${placement}`);
      if (c.views) rows.push(`('${day}','view','${sponsor}','${placement}',${Number(c.views)})`);
      if (c.clicks) rows.push(`('${day}','click','${sponsor}','${placement}',${Number(c.clicks)})`);
      views += c.views;
      clicks += c.clicks;
    }
  }
}
if (!rows.length) throw new Error("No counts found");

const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "ads-")), "import.sql");
const sql = [];
for (let i = 0; i < rows.length; i += 200) {
  sql.push(
    `INSERT INTO ad_counts (day, type, sponsor, placement, imported) VALUES\n${rows.slice(i, i + 200).join(",\n")}\nON CONFLICT DO UPDATE SET imported = excluded.imported;`,
  );
}
fs.writeFileSync(file, sql.join("\n"));
execFileSync("npx", ["wrangler", "d1", "execute", db, "--remote", "--yes", "--file", file], { stdio: ["ignore", "ignore", "inherit"] });
console.log(`${from} to ${to}: ${rows.length} rows, ${views} views, ${clicks} clicks copied into ${db}`);
