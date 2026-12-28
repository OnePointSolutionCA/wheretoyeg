import assert from "node:assert/strict";
import fs from "node:fs";
import http from "node:http";
import type { AddressInfo } from "node:net";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import { keepOld } from "../scripts/cloudflare/keep-old.mjs";

const now = new Date("2027-01-31T12:00:00Z");

async function run(files: Record<string, string>, room = 100, status = 404) {
  const server = http.createServer((req, res) => {
    const body = files[decodeURIComponent(new URL(req.url!, "http://x").pathname)];
    res.writeHead(body === undefined ? status : 200).end(body);
  });
  await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
  const out = fs.mkdtempSync(path.join(os.tmpdir(), "keep-"));
  fs.mkdirSync(path.join(out, "_next/static/chunks"), { recursive: true });
  fs.writeFileSync(path.join(out, "_next/static/chunks/new.js"), "new");
  const site = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  const count = await keepOld({ out, site, room, now });
  server.close();
  const list = JSON.parse(fs.readFileSync(path.join(out, "_next/kept.json"), "utf8"));
  const read = (f: string) => fs.readFileSync(path.join(out, "_next", f), "utf8");
  return { count, list, read };
}

const site = {
  "/_next/kept.json": JSON.stringify({
    current: ["static/chunks/new.js", "static/chunks/app/[slug]/page-1.js"],
    kept: { "static/chunks/a.js": "2027-01-10", "static/chunks/old.js": "2026-12-20", "static/../../x.js": "2027-01-30", "static/gone.js": "2027-01-30" },
  }),
  "/_next/static/chunks/new.js": "live copy",
  "/_next/static/chunks/app/[slug]/page-1.js": "page",
  "/_next/static/chunks/a.js": "a",
  "/_next/static/chunks/old.js": "old",
};

test("keeps the last build and files replaced under 30 days ago", async () => {
  const { count, list, read } = await run(site);
  assert.equal(count, 2);
  assert.deepEqual(list, {
    current: ["static/chunks/new.js"],
    kept: { "static/chunks/app/[slug]/page-1.js": "2027-01-31", "static/chunks/a.js": "2027-01-10" },
  });
  assert.equal(read("static/chunks/app/[slug]/page-1.js"), "page");
  assert.equal(read("static/chunks/new.js"), "new"); // the new build's own file wins
});

test("drops the oldest when there is no room", async () => {
  assert.deepEqual(Object.keys((await run(site, 1)).list.kept), ["static/chunks/app/[slug]/page-1.js"]);
  assert.equal((await run(site, -5)).count, 0);
});

test("a site without a list, or one that is down, does not stop the build", async () => {
  assert.equal((await run({})).count, 0);
  assert.equal((await run({}, 100, 500)).count, 0);
});

test("one file that fails does not cost the others", async () => {
  const { "/_next/static/chunks/app/[slug]/page-1.js": _gone, ...rest } = site;
  assert.deepEqual(Object.keys((await run(rest, 100, 500)).list.kept), ["static/chunks/a.js"]);
});
