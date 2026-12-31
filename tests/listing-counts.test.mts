// The listing counter's checks (cloudflare/listing-counts.ts). Run with `npm test`.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { addOne, fromOurPage, isListing, readCounts, readEvent, underDayCap } from "../cloudflare/listing-counts.ts";

const db = new DatabaseSync(":memory:");
db.exec(fs.readFileSync(new URL("../cloudflare/schema.sql", import.meta.url), "utf8"));
// The small part of D1 the counter uses, on SQLite.
const d1: any = {
  prepare: (sql: string) => ({ bind: (...v: any[]) => ({ run: () => db.prepare(sql).run(...v), all: async () => ({ results: db.prepare(sql).all(...v).map((r) => ({ ...r })) }) }) }),
  batch: async (list: any[]) => list.map((s) => s.run()),
};

test("only a real kind and a clean slug are read", () => {
  assert.deepEqual(readEvent({ slug: "pizza-palace", kind: "call", ip: "1.2.3.4" }), { slug: "pizza-palace", kind: "call" });
  assert.equal(readEvent({ slug: "MATRIX-SALON-BARBER", kind: "view" })?.slug, "MATRIX-SALON-BARBER");
  for (const bad of [null, 5, [], {}, { slug: "x", kind: "buy" }, { slug: "../x", kind: "view" }, { slug: "A b", kind: "view" }, { slug: "a".repeat(200), kind: "view" }, { slug: ["x"], kind: "view" }]) {
    assert.equal(readEvent(bad), null);
  }
});

test("every listing's own address is accepted", () => {
  const dir = new URL("../content/businesses/", import.meta.url);
  const slugs = fs.readdirSync(dir).filter((f) => f.endsWith(".md")).map((f) => /^slug:\s*["']?([^"'\s]+)/m.exec(fs.readFileSync(new URL(f, dir), "utf8"))![1]);
  assert.deepEqual(slugs.filter((slug) => !readEvent({ slug, kind: "view" })), []);
});

test("only our own pages count", () => {
  const req = (origin?: string) => new Request("https://wheretoyeg.ca/api/listing-event", { method: "POST", headers: origin ? { origin } : {} });
  assert.equal(fromOurPage(req("https://wheretoyeg.ca")), true);
  assert.equal(fromOurPage(req("https://example.com")), false);
  assert.equal(fromOurPage(req()), false);
});

test("a failed list is asked for again, then kept", async () => {
  let calls = 0;
  const assets = { fetch: async () => (++calls === 1 ? new Response("", { status: 500 }) : new Response("a-cafe\nb-shop")) };
  await assert.rejects(isListing("a-cafe", assets, "https://x.test/"));
  assert.equal(await isListing("a-cafe", assets, "https://x.test/"), true);
  assert.equal(await isListing("nope", assets, "https://x.test/"), false);
  assert.equal(calls, 2);
});

test("one address counts at most five times a day per listing and kind", () => {
  const go = (day: string, ip: string, slug: string, kind: any) => Array.from({ length: 8 }, () => underDayCap(day, ip, slug, kind)).filter(Boolean).length;
  assert.equal(go("2027-01-01", "1.1.1.1", "a-cafe", "view"), 5);
  assert.equal(go("2027-01-01", "1.1.1.1", "a-cafe", "call"), 5);
  assert.equal(go("2027-01-01", "1.1.1.1", "b-shop", "view"), 5);
  assert.equal(go("2027-01-01", "2.2.2.2", "a-cafe", "view"), 5);
  assert.equal(go("2027-01-01", "1.1.1.1", "a-cafe", "view"), 0);
  assert.equal(go("2027-01-02", "1.1.1.1", "a-cafe", "view"), 5);
});

test("counts add up per day, and nothing else is stored", async () => {
  await addOne(d1, "2027-01-01", "a-cafe", "view");
  await addOne(d1, "2027-01-01", "a-cafe", "view");
  await addOne(d1, "2027-01-02", "a-cafe", "view");
  await addOne(d1, "2027-01-02", "b-shop", "call");
  assert.deepEqual(await readCounts(d1, "2027-01-01", "2027-01-31", "a-cafe"), [
    { slug: "a-cafe", day: "2027-01-01", kind: "view", n: 2 },
    { slug: "a-cafe", day: "2027-01-02", kind: "view", n: 1 },
  ]);
  assert.deepEqual(await readCounts(d1, "2027-01-01", "2027-01-31"), [
    { slug: "a-cafe", day: "", kind: "view", n: 3 },
    { slug: "b-shop", day: "", kind: "call", n: 1 },
  ]);
  assert.deepEqual(db.prepare("SELECT name FROM pragma_table_info('listing_counts')").all().map((c) => c.name), ["slug", "day", "kind", "n"]);
});
