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
- Listing counts: `src/components/ListingCounter.tsx` sends one listing and one kind (view, call, website, directions)
  to `/api/listing-event`, and D1 table `listing_counts` keeps a total per listing and Edmonton day. No personal data.
  Read them with `/api/listing-stats?from=YYYY-MM-DD&to=YYYY-MM-DD` (add `&slug=` for one listing day by day), same
  login as `/api/ad-stats`.
- An email that cannot be sent: the visitor sees an error with our email address, and the submission is kept in the D1
  table `failed_forms`. `/api/ad-stats` shows the number waiting as `failedForms`. Read them with
  `npx wrangler d1 execute wheretoyeg-ads --env live --remote --command "SELECT * FROM failed_forms"`.
  On Vercel they are kept in the private Blob store, under `failed-forms/`.
- Per visitor limits, keyed on cf-connecting-ip: 5 valid form submissions a minute (`FORM_LIMIT`), 20 ad view requests
  a minute (`AD_LIMIT`) and 5 ad clicks a minute (`FORM_LIMIT`). Mistakes in a form do not count. Cloudflare counts
  these per location, not worldwide, so they stop floods but are not an exact quota. Each Worker instance also keeps
  the old 5 per 10 minutes for forms.
- File limit: 20,000 files per deploy on the free plan (100,000 on Workers Paid). On 25 Dec 2026 we had 18,226: 4,810
  pages, 4,814 .txt files and about 8,600 photos, logos and scripts. A new listing adds about 4 files (2 plus its
  photos), so about 440 more listings fit, around 10 months at the pace of December (41 in 30 days). The build prints
  the count. At about 19,500, drop the .txt twins of the pages: that frees 4,800 files and no page goes away
  (clicks then load the full page).
- Older scripts: a deploy removes the files of the build before it, while open tabs and Google can still ask for them. So
  every build takes the older `/_next/static` files from the live site and serves them for 30 more days
  (`scripts/cloudflare/keep-old.mjs`, list in `/_next/kept.json`). When the total nears 19,800 files, the oldest go first.
  `KEEP_FROM=<address>` takes them from another place. Old `/_next/image?url=` links go to the plain photo (worker.ts).
- The page after a form sent without JavaScript (`/get-listed/result?status=`) needs a server in Next, so build.mjs makes
  one plain page per result and worker.ts picks the right one.
- Sponsor ads, daily picks and past events change with the build, so between midnight and the 4 AM refresh the page
  files still show the day before. On Vercel most pages were up to a day behind, so this is the same or better. The
  events list corrects itself in the browser.
- Photos still come from wheretoyeg-thumbs and wheretoyeg-photos (see scripts/thumbs/README.md). A photo without
  a small copy loads as the original file.

## Daily refresh

`.github/workflows/deploy-cloudflare.yml` builds and deploys after every push to main and after the 4 AM listing
refresh. It does nothing until the repository variable `CLOUDFLARE_DEPLOY` is `on`.

## Checks

```bash
python3 -m venv /tmp/v && /tmp/v/bin/pip install aiohttp lxml
/tmp/v/bin/python scripts/cloudflare/compare.py <address A> <address B>          # every sitemap page
/tmp/v/bin/python scripts/cloudflare/check-redirects.py <address A> <address B>  # every redirect
```

Last full run, 25 Dec 2026, test copy against live: 4,306 sitemap pages, all 200 on both. Titles, metas, canonicals and
H1s the same on all of them. 642 pages the same in full, 3,664 different only in the sponsor ad, the daily picks and one
event that ended the day before. A build with the clock set to 24 Dec matched live on all 3,664.

## Switch plan (Moe said yes on 25 Dec 2026: Sunday 27 Dec 2026, 9:30 PM)

Best time: a Sunday, Monday or Tuesday at 9:30 PM, Edmonton time. Clients are done for the day, the 9 PM portal queue run
has started and can be checked, there are over 2 hours before the ads and picks change at midnight, and the first automatic
build (after the 4 AM refresh) is checked the next morning. Not on a Wednesday: the weekly events refresh publishes on
Thursday at 5 AM. No other session may push to main that evening. Date: Sunday 27 Dec 2026, fallback Tuesday
29 Dec 2026, at the latest Monday 18 Jan 2027 (Vercel prices change on 21 Jan). Steps 1 to 7 are done that afternoon; Moe is
needed for step 4 (about 15 minutes) and should be reachable from 9:30 to 10:30 PM.

Before, on the same day, nothing visitors can see:

1. Rebase, run `npm test` and `npm run build` (the normal Vercel build), build and compare the test copy once more. Then merge branch `cloudflare-static` into main.
   Vercel keeps building from main as today: wait until that deploy is green and wheretoyeg.ca still works.
2. Done on 25 Dec 2026: database `wheretoyeg-ads` made, its id is in `wrangler.jsonc` (env live). Safe to repeat:
   `npx wrangler d1 execute wheretoyeg-ads --env live --remote --file cloudflare/schema.sql`.
3. Build with `--live`, deploy with `--env live`. Live Worker address: https://wheretoyeg.onepointsolutions-alberta.workers.dev
   It has no noindex, so do steps 3 to 10 on the same day; step 9 turns that address off.
4. Moe enters 3 secrets, himself, on these pages. Never in a chat, an email or a file in this repository.

   | Secret | Enter it here | Where the value comes from |
   |---|---|---|
   | `RESEND_API_KEY` (type Secret) | [Worker wheretoyeg, Settings, Variables and Secrets](https://dash.cloudflare.com/ec03cf0d594ed601bffc8e7b2cb20356/workers/services/view/wheretoyeg/production/settings), Add | A new key with "Sending access" only, from [Resend, API Keys](https://resend.com/api-keys) |
   | `AD_STATS_TOKEN` (type Secret) | The same page, Add | The same value as today, so the daily report keeps working. `tr -d '\n' < ~/.config/wheretoyeg/ad-stats-token \| pbcopy` puts it on the clipboard without showing it |
   | `CLOUDFLARE_API_TOKEN` | [GitHub, new repository secret](https://github.com/OnePointSolutionCA/wheretoyeg/settings/secrets/actions/new) | [Cloudflare, API Tokens](https://dash.cloudflare.com/profile/api-tokens), template "Edit Cloudflare Workers", plus the permission Account, D1, Edit if the list lacks it; only the onepointsolutions.alberta account and the wheretoyeg.ca zone |

   The Worker page exists only after step 3. Press Deploy after adding the two secrets.
5. Check that they are there, names only: `npx wrangler secret list --env live` and `gh secret list`.
6. `node scripts/cloudflare/import-ad-history.mjs --db wheretoyeg-ads --source https://wheretoyeg.vercel.app`.
7. Check on the Worker address: compare.py and check-redirects.py against wheretoyeg.ca, pages have no noindex header,
   `/llms.txt` and `/robots.txt` have no noindex, `/about.txt` has it, one real test of each form lands in the info@
   inbox, `/api/ad-stats` matches Vercel.

The switch, about 10 minutes, with no gap for visitors (the zone already has its certificate):

8. wheretoyeg.ca zone settings: Email Address Obfuscation off (it would rewrite the email links in our pages).
   Keep the managed robots.txt and every AI bot block off. Keep SSL on Full. Browser Cache TTL to "Respect Existing Headers" (now 4 hours, which can
   override the cache times of our files).
9. In `wrangler.jsonc`, env live: `"workers_dev": false` and `"routes": [{ "pattern": "wheretoyeg.ca/*", "zone_name":
   "wheretoyeg.ca" }]`, then `node scripts/cloudflare/build.mjs --live && npx wrangler@4.81.1 deploy --env live` (never deploy
   a test build here, it carries noindex). Commit to main, with the D1 id from step 2. It has to be in this file, not only in the dashboard, or a later deploy
   can bring the extra address back. Visitors notice nothing yet, the record is DNS only.
10. Turn the proxy on (orange cloud) for the existing `A wheretoyeg.ca 76.76.21.21` on the
    [DNS page](https://dash.cloudflare.com/ec03cf0d594ed601bffc8e7b2cb20356/wheretoyeg.ca/dns/records). This is the switch. The Vercel address stays in the record. Then turn
    Always Use HTTPS on.
11. www: first add a free Redirect Rule (wildcard): request URL `http*://www.wheretoyeg.ca/*`, target
    `https://wheretoyeg.ca/${2}`, 308, keep the query. Then turn the proxy on for the CNAME. Leave the TXT record (Google verification) alone.
12. Set the GitHub variable `CLOUDFLARE_DEPLOY` to `on`, run the workflow once by hand.
13. Run the import of step 6 again: it picks up the last
    clicks counted on Vercel and can be repeated safely. Look for `failed-forms/` in the Vercel Blob store too.

## Live checks right after the switch

Wait 5 minutes for the DNS cache. Undo at once if one of the first four fails.

1. `curl -sI https://wheretoyeg.ca/` says 200 and `server: cloudflare`, has no `x-robots-tag`, and still has
   strict-transport-security, x-frame-options, x-content-type-options, referrer-policy and permissions-policy.
2. `/`, `/restaurants`, one listing, one blog post, `/events`, `/search?q=pizza` and `/get-listed` open on a real phone, off Wi-Fi.
3. `/robots.txt`, `/sitemap.xml` (same number of addresses as before) and `/llms.txt` answer 200 with no noindex, and robots.txt has
   no block added by Cloudflare. Googlebot, GPTBot, ClaudeBot and PerplexityBot user agents all get 200.
4. One real test of each form lands in the info@ inbox.
5. compare.py and check-redirects.py: the vercel.app address against https://wheretoyeg.ca.
6. `http://wheretoyeg.ca/about` and `https://www.wheretoyeg.ca/about?x=1` end on https://wheretoyeg.ca/about, query kept.
7. `/api/ad-stats` answers with the token (401 without) and today's views go up after opening a page. `failedForms` is 0.
8. Google Analytics Realtime shows the visit. Search Console "Test live URL" passes on 2 pages.
9. The GitHub workflow run is green.

Next morning: the run after the 4 AM refresh is green, the date sensitive parts changed, the daily ad report arrived, Cloudflare
shows no Worker errors, and Vercel requests have dropped.

Keep the Vercel project for 14 days, as the undo. Then disconnect it from GitHub so its daily builds stop. Delete nothing
in the Blob store until the history has been compared.

## Undo

Turn the proxy off (grey cloud) on the two records, on the [DNS page](https://dash.cloudflare.com/ec03cf0d594ed601bffc8e7b2cb20356/wheretoyeg.ca/dns/records), and
set `CLOUDFLARE_DEPLOY` to `off`. Vercel still has the newest site, so visitors are back there within about 5 minutes (the record's cache time). Then remove the route. For one bad
deploy: `npx wrangler rollback --env live`.

## Cost

US$0 a month on the free plan: file requests are free, and forms, ad counts and 404 pages stay far below the
100,000 Worker requests and 100,000 D1 rows a day that are free (shared by every Worker in the account, which
together used about 12,000 on 13 Dec 2026). If more is ever needed, Workers Paid is US$5 a month.
