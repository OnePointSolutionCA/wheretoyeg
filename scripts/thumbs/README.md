# Small photo copies (thumbnails)

Photos on wheretoyeg.ca and in the app load webp copies from https://wheretoyeg-thumbs.pages.dev (256 and 640 px)
and https://wheretoyeg-photos.pages.dev (1200 px, galleries and page heroes). Two free Cloudflare Pages projects
(`wheretoyeg-thumbs` and `wheretoyeg-photos`, Moe's Cloudflare account), so they do
not use Vercel image transformations and the website repo stays small.

- `t256/<name>.webp`, `t640/<name>.webp`, `t1200/<name>.webp`, from `public/photos`, `public/images/businesses`, `public/logos` (`_logos/`), `_areas/`, `_stock/`, `public/ads` (`_ads/`).
- `uploaded.json` lists the photos that have copies, with their file size. `missing.cjs` runs before every build
  and writes `src/lib/thumbs-missing.json`: new or changed photos, which the site then shows through next/image.
  So nothing breaks when a listing is added before the copies are made.

## After adding or replacing photos

```bash
cd ~/Desktop/WheretoYEG
node scripts/thumbs/make.cjs ~/wheretoyeg-thumbs-out
CLOUDFLARE_ACCOUNT_ID=<Moe account id> npx wrangler pages deploy ~/wheretoyeg-thumbs-out --project-name wheretoyeg-thumbs --branch main --commit-dirty=true
CLOUDFLARE_ACCOUNT_ID=<Moe account id> npx wrangler pages deploy ~/wheretoyeg-thumbs-out-large --project-name wheretoyeg-photos --branch main --commit-dirty=true
```

Deploy the copies first, then commit `scripts/thumbs/uploaded.json`. Keep both output folders (`~/wheretoyeg-thumbs-out` and `~/wheretoyeg-thumbs-out-large`;
they also hold `_headers`, `robots.txt` and `404.html`). Pages allows 20,000 files per project; Dec 2026 the small
one has about 16,600.
Browsers keep a copy for 30 days, so give a replaced photo a new file name if it must change at once.
