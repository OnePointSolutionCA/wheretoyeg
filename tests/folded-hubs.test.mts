import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const folded: string[] = require("../folded-hubs.json");
const config = require("../next.config.js");

test("every folded hub redirects once, straight to its category + town page", async () => {
  const redirects: { source: string; destination: string }[] = await config.redirects();
  const sources = new Set(redirects.map((r) => r.source));
  assert.equal(new Set(folded).size, folded.length);
  for (const path of folded) {
    const [, category, sub, area, extra] = path.split("/");
    assert.ok(category && sub && area && !extra, path);
    const hits = redirects.filter((r) => r.source === path);
    assert.equal(hits.length, 1, path);
    assert.equal(hits[0].destination, `/${category}/${area}`);
    assert.ok(!sources.has(hits[0].destination), `${path} chains`);
    assert.ok(!redirects.some((r) => r.destination === path), `something still redirects to ${path}`);
  }
});
