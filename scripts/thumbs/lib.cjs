// Which photos get small copies, and what each copy is called. Keep in step with src/lib/thumbs.ts.
const fs = require("fs");
const path = require("path");
const ROOT = path.join(__dirname, "../..");
const FOLDERS = [
  ["/photos/", ""],
  ["/images/businesses/", ""],
  ["/photos/_areas/", "_areas/"],
  ["/photos/_stock/", "_stock/"],
  ["/logos/", "_logos/"],
  ["/ads/", "_ads/"],
];
/** [{ src: "/photos/x.jpg", file: "<abs path>", name: "x", size: bytes }] */
exports.photos = () =>
  FOLDERS.flatMap(([from, to]) => {
    const dir = path.join(ROOT, "public", from);
    return fs
      .readdirSync(dir)
      .filter((f) => /\.(jpe?g|png|webp)$/i.test(f))
      .sort()
      .map((f) => ({ src: from + f, file: path.join(dir, f), name: to + f.replace(/\.[a-z0-9]+$/i, ""), size: fs.statSync(path.join(dir, f)).size }));
  });
exports.LIST = path.join(__dirname, "uploaded.json");
exports.MISSING = path.join(ROOT, "src/lib/thumbs-missing.json");
