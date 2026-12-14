# WhereToYEG on Cloudflare

The whole site is built into plain files and served by Cloudflare Workers static assets (requests to files are
free and unlimited). `worker.ts` only runs for the two forms, the sponsor ad counts and the 404 page.

Why not OpenNext: it no longer supports Next 14, and a server for every page view would cost money that plain
files do not.

## Commands

```bash
node scripts/cloudflare/build.mjs            # test copy: noindex, no analytics
npx wrangler deploy --env=""                 # https://wheretoyeg-test.onepointsolutions-alberta.workers.dev
node scripts/cloudflare/build.mjs --live     # the real site
npx wrangler deploy --env live               # needs the switch steps below first
```

Run `--live` and `--env live` together, and the test pair together. Mixing them puts noindex on the real site
or analytics on the test copy.

- Forms: `FORMS_MODE` is "test" on the test copy: the form is checked and says thank you, but no email is sent.
- Ad counts: D1 table `ad_counts`. `/api/ad-stats` has the same address, login and answer as on Vercel.
- Limits: 20,000 files per deploy on the free plan (100,000 on Workers Paid). On 14 Dec 2026 we had about 18,400.
  A new listing adds 2 files plus its photos. The .txt twins of the pages can be dropped if we ever get close
  (clicks then load the full page).
- Photos still come from wheretoyeg-thumbs and wheretoyeg-photos (see scripts/thumbs/README.md). A photo without
  a small copy loads as the original file.

## Daily refresh

`.github/workflows/deploy-cloudflare.yml` builds and deploys after every push to main and after the 4 AM listing
refresh. It does nothing until the repository variable `CLOUDFLARE_DEPLOY` is `on`.

## Switch plan (only after Moe says yes)

Before, nothing visitors can see:

1. Merge branch `cloudflare-static` into main. Vercel keeps building from main as today.
2. `npx wrangler d1 create wheretoyeg-ads`, put its id in `wrangler.jsonc` (env live), then
   `npx wrangler d1 execute wheretoyeg-ads --env live --remote --file cloudflare/schema.sql`.
3. Build with `--live`, deploy with `--env live`. Live Worker address: https://wheretoyeg.onepointsolutions-alberta.workers.dev
   It has no noindex, so do steps 3 to 10 on the same day; step 9 turns that address off.
4. Moe enters two secrets on the Worker `wheretoyeg` (Cloudflare dashboard, Settings, Variables and Secrets):
   `RESEND_API_KEY` (a send only key from Resend) and `AD_STATS_TOKEN` (same value as today, so the daily report
   keeps working).
5. Moe makes a Cloudflare API token (template "Edit Cloudflare Workers", only the onepointsolutions.alberta account
   and the wheretoyeg.ca zone)
   and saves it in GitHub as the repository secret `CLOUDFLARE_API_TOKEN`.
6. `node scripts/cloudflare/import-ad-history.mjs --db wheretoyeg-ads`.
7. Check on the Worker address: pages answer 200 with no noindex header, `/llms.txt` and `/robots.txt` have no
   noindex, `/about.txt` has it, one real test of each form lands in the info@ inbox, `/api/ad-stats` matches Vercel.

The switch, about 10 minutes, on a quiet morning, with no gap for visitors (the zone already has its certificate):

8. wheretoyeg.ca zone settings: Email Address Obfuscation off (it would rewrite the email links in our pages).
   Keep the managed robots.txt and every AI bot block off. Keep SSL on Full.
9. In `wrangler.jsonc`, env live: `"workers_dev": false` and `"routes": [{ "pattern": "wheretoyeg.ca/*", "zone_name":
   "wheretoyeg.ca" }]`, deploy, commit to main. It has to be in this file, not only in the dashboard, or a later deploy
   can bring the extra address back. Visitors notice nothing yet, the record is DNS only.
10. Turn the proxy on (orange cloud) for the existing `A wheretoyeg.ca 76.76.21.21`. This is the switch. The Vercel
    address stays in the record. Then turn Always Use HTTPS on.
11. www: turn the proxy on for the CNAME and add a free Redirect Rule, `www.wheretoyeg.ca/*` to `https://wheretoyeg.ca/*`,
    308, keep the query. Leave the TXT record (Google verification) alone.
12. Set the GitHub variable `CLOUDFLARE_DEPLOY` to `on`, run the workflow once by hand.
13. Run the ad import again, with `--source` set to the Vercel project's own vercel.app address: it picks up the last
    clicks counted on Vercel and can be repeated safely.
14. Check live: the sitemap comparison, both forms, ad stats, http to https, www, robots.txt, Search Console
    "Test live URL" on 2 pages. Check Vercel usage the next day.

Keep the Vercel project for 14 days, as the undo. Then disconnect it from GitHub so its daily builds stop. Delete nothing
in the Blob store until the history has been compared.

## Undo

Turn the proxy off (grey cloud) on the two records and set `CLOUDFLARE_DEPLOY` to `off`. Vercel still has the newest
site, so visitors are back there within about 5 minutes (the record's cache time). Then remove the route. For one bad
deploy: `npx wrangler rollback --env live`.

## Cost

US$0 a month on the free plan: file requests are free, and forms, ad counts and 404 pages stay far below the
100,000 Worker requests and 100,000 D1 rows a day that are free (shared by every Worker in the account, which
together used about 12,000 on 13 Dec 2026). If more is ever needed, Workers Paid is US$5 a month.
