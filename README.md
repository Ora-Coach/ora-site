# Ora public website

Static public website for Ora at `oracoach.app`.

This repository contains only the public marketing and support website used for
GitHub Pages, TestFlight, and App Store Connect support/privacy URLs. Do not add
private app source code, backend functions, backend code, credentials,
environment files, internal notes, Flutter build output, or private business
documents.

The authenticated Ora app is a separate private deployment intended for
`https://app.oracoach.app`. This public repository should only link to that app
URL; it should not contain the app source, backend code, deployment secrets, or
compiled app artifacts. See `ARCHITECTURE.md` for the split-domain architecture.

## Site shape

- `/` - Ora marketing homepage: one plain HTML page with the 3D Orbi coach
  (`assets/home/orbi3d.js`) over an animated pixel night skyline (`assets/skyline.js`,
  `data-mode="home"`, which also draws the steel pole Orbi stands on and his blue light on the first screen; Team, Support, 404, the Wiki and the lifting tools use the
  calmer `data-mode="calm"`), full-page section navigation on desktop, and the
  beta waitlist (`assets/waitlist.js`). three.js and GSAP load from jsDelivr at
  pinned versions; every other asset is in `assets/home/`. Phones (under 861 px) don't run the 3D phone scenes: they show still pictures of the same 3D phones, `assets/home/cz3d/` (the Customize swipe row) and `assets/home/ph3d/` (the Food and Plans pairs), rendered from `phones3d.js`. Re-render them after changing the phone models or those screens.
- `/invite/?code=ORA-XXXXXX` - friend invite landing page (Bring a Friend links from the app): shows the code with Copy, Open in Ora (`ora://friend?code=`), App Store / Google Play buttons (the device's store first) and how to enter the code. `noindex`; the code never leaves the page.
- `/group/?code=CODE` - group invite landing page (group share links from the app): shows the code with Copy, an Open in Ora button (`ora://group?code=`), the store buttons and how to join with the code. `noindex`; the code never leaves the page.
- `/duel/?code=ORA-XXXXXX` - duel invite landing page (duel share links; the code is the sender's friend code): code with Copy, Open in Ora (`ora://duel?code=`), the store buttons and how to add the friend and duel. `noindex`; the code never leaves the page.
- `/privacy/` - privacy policy. `/terms/` - terms of use. `/health-data/` - Consumer
  Health Data Privacy Policy (Washington MHMDA, Nevada SB 370). `/accessibility/` -
  accessibility statement. `/support/` - support and FAQ. `/team/` - founder and
  company details (Google for Startups needs the team listed publicly). `404.html`. These share
  `assets/home/page.css`.
- `/wiki/` - the Ora Wiki (moved from `/xp/` on 2026-11-11; `/xp/` pages are redirects): a Main Page plus one page per article
  (`/wiki/session-score/`, `/wiki/leagues/` and so on). The pages share
  `assets/xp/wiki.css`; their art is in `assets/xp/wiki/` and the summary image
  is `assets/xp/ora-xp-summary.png`. Search is a small inline script.
- `/tools/`: free lifting tools, with a hub page at `/tools/` (linked from every footer as Lifting Tools). `/tools/1rm-calculator/` plus one page per lift
  (`bench-press/`, `squat/`, `deadlift/`, `overhead-press/`, `barbell-row/`),
  `/tools/rpe-chart/`, `/tools/plate-calculator/`, `/tools/volume-calculator/` and
  `/tools/dots-calculator/` (points formulas in `assets/tools/points.js`). Share images
  are in `assets/gen/og-tools/`. They share
  `assets/tools/tools.css`, `assets/tools/barbell.js` (plate math and the barbell
  drawing) and, for the six 1RM pages, `assets/tools/1rm.js`. The six 1RM pages
  share their calculator markup, so a change to it goes into all six.
- `/get/`: where the QR code lands. Phones go on to their own store; computers see both stores. Not in the sitemap.
- Download buttons: `assets/get/` holds the official App Store and Google Play badges, the QR code, `get.css` and `get.js`, shared by every page. Link `get.css` and load `get.js` in the head (not deferred), then use the `.badges` block, or `<a class="cta" href="/get/" data-get>` for a button that opens the QR pop-up on computers and the right store on phones. Keep the badges as Apple and Google drew them: App Store first, same height, never recolored. Change "Early access on Android" when the Play listing leaves open testing.
- `/exercises/`: exercise guides for popular lifts only (Eric, 2026-11-22: ~100 max, art checked by eye). Images come from app.oracoach.app/media/exercises/ (Ora repo `web_media/`), not this repo. Styles in `assets/tools/exercise.css`.
- `/compare/`: honest app comparisons, with a hub at `/compare/` (linked from every footer as Compare Apps): `/compare/ora-vs-hevy/`, `/compare/ora-vs-strong/`, `/compare/ora-vs-fitbod/` and `/compare/best-ai-workout-apps/`. Every fact about another app is footnoted to that app's own site, help center or store listing, with the date checked; a fact that can't be sourced is left out, never guessed. They share `assets/compare/compare.css` (on top of `page.css` and `tools.css`). Their CTA cards, like the tool pages', show the store badges.
- `/robots.txt` (AI-training crawlers may not collect `/assets/`; images for the exercise pages are served from app.oracoach.app/media/, which blocks them entirely) and `/sitemap.xml`.

The old SEO pages, guides and sponsor page were removed on 2026-10-08.

## Build and package manager

There is no framework, package manager, install step, or build command in this
repository. The site is plain static HTML/CSS/JS and public image assets.

The Ora Updates form (the beta waitlist until launch) posts to Ora's
`joinWaitlist` endpoint; if no endpoint is set it opens a prefilled email to
`support@oracoach.app`.

## GitHub Pages deployment

1. Open the repository on GitHub.
2. Go to **Settings** -> **Pages**.
3. Set **Source** to **Deploy from a branch**.
4. Set the branch to `main` and the folder to `/ (root)`.
5. Confirm the custom domain is `oracoach.app`.
6. Keep **Enforce HTTPS** enabled after GitHub provisions the certificate.

The included `CNAME` file must contain exactly:

```text
oracoach.app
```

## Local preview

Run a static server from the repository root:

```bash
python3 -m http.server 8000
```

Then open `http://localhost:8000/`.

## App subdomain deployment

Deploy the authenticated app from the private Ora app repo or a separate private
web app repo. Do not deploy it from `ora-site`.

For the current private Flutter web setup, the preferred app subdomain shape is
`https://app.oracoach.app/`, built with a root base href such as:

```bash
flutter build web --base-href /
```

Configure `app.oracoach.app` in the private hosting provider, add it to Firebase
Auth authorized domains if Firebase Auth is used, and add only the DNS records
shown by that provider. For Firebase Hosting, the custom-domain wizard may
require ownership TXT records and a subdomain CNAME. Use Firebase's displayed
records as the source of truth.

## Verification checklist

- `git diff --check`
- Confirm `CNAME` contains exactly `oracoach.app`.
- Confirm app-access links point to `https://app.oracoach.app`.
- Confirm `/`, `/privacy/`, `/support/`, `/robots.txt` and `/sitemap.xml`
  return HTTP 200 from a local static server.
- Confirm no private app code, backend functions, credentials, environment files,
  or backend config are present.
- Confirm `https://oracoach.app/`, `https://oracoach.app/privacy/`, and
  `https://oracoach.app/support/` load over HTTPS after deployment.

## Copyright

Copyright © 2026 Orbi Labs LLC. All rights reserved. The site is public so GitHub Pages can serve it; that is not a license to reuse it. See [NOTICE](NOTICE).
