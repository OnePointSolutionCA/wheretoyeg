// Runs before every build: lists photos that are new or changed since the last thumbnail upload,
// so the site shows those through next/image instead of a missing or old copy.
const fs = require("fs");
const { photos, LIST, MISSING } = require("./lib.cjs");
const up = JSON.parse(fs.readFileSync(LIST, "utf8"));
const out = photos().filter((p) => up[p.src] !== p.size).map((p) => p.src);
fs.writeFileSync(MISSING, JSON.stringify(out, null, 1) + "\n");
console.log(`thumbs: ${out.length} photos without a small copy`);
