// node scripts/thumbs/make.cjs <output folder>   (see README.md)
const fs = require("fs");
const path = require("path");
const sharp = require(path.join(process.env.SHARP_FROM || process.env.HOME + "/onepoint-site/node_modules", "sharp"));
const { photos, LIST } = require("./lib.cjs");
const out = process.argv[2];
if (!out) throw new Error("give the output folder");
const old = fs.existsSync(LIST) ? JSON.parse(fs.readFileSync(LIST, "utf8")) : {};
const list = photos();
const done = {};
const fail = [];
let i = 0;
for (const d of ["t256", "t640", "t1200"]) for (const s of ["", "_areas", "_stock", "_logos", "_ads"]) fs.mkdirSync(path.join(d === "t1200" ? out + "-large" : out, d, s), { recursive: true });
async function worker() {
  while (i < list.length) {
    const p = list[i++];
    try {
      for (const [dir, w, q] of [["t256", 256, 62], ["t640", 640, 70], ["t1200", 1200, 72]]) {
        const o = path.join(dir === "t1200" ? out + "-large" : out, dir, p.name + ".webp");
        // Skip copies we already have, unless the photo was replaced under the same name.
        if (fs.existsSync(o) && (old[p.src] === undefined || old[p.src] === p.size)) continue;
        await sharp(p.file).rotate().resize({ width: w, withoutEnlargement: true }).webp({ quality: q }).toFile(o);
      }
      done[p.src] = p.size;
    } catch (e) {
      fail.push(p.src + ": " + e.message);
    }
  }
}
Promise.all(Array.from({ length: 8 }, worker)).then(() => {
  const keep = new Set(Object.keys(done).map((s) => list.find((p) => p.src === s).name));
  const sorted = Object.fromEntries(Object.keys(done).sort().map((k) => [k, done[k]]));
  fs.writeFileSync(LIST, JSON.stringify(sorted, null, 0).replace(/,"/g, ',\n"') + "\n");
  console.log("copies for", keep.size, "photos, files", keep.size * 2, "(limit 20000), failed", fail.length);
  fail.forEach((f) => console.log(f));
});
