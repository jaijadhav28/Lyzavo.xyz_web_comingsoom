# lyzavo.xyz: marketing website

Static site deployed on Vercel. No build step runs on Vercel: the HTML in the root is generated locally and committed.

## Edit and rebuild

```
_src/layout.html        shared head, header, mobile menu, footer
_src/pages/*.html       one file per page, legal pages included (first line: <!--meta {...}--> with title / description)
_src/data.mjs           template lists, links, icons
assets/css/site.css     all styles (light + dark, matches the app palette)
assets/js/site.js       theme, menu, animations, FAQ, sign-in popup, live content from the admin
_src/auth/entry.mjs     sign-in code (Firebase), bundled into assets/js/auth.js
scripts/build.mjs       builds the pages into the root + sitemap.xml
scripts/build-auth.mjs  bundles _src/auth into assets/js/auth.js
```

After any change in `_src/`, run:

```
node scripts/build.mjs
```

The build also bakes in the current reviews and FAQ, so search engines see real content. The page then refreshes them live.

## Managed from the admin

Admin → **Website Manager** (`/dashboard/website`) has two tabs.

**Home & numbers**
- hero text and the announcement bar
- the live numbers, in one of two styles:
  - `180+` (default): rounded down, so the plus is always true. 181 → 180+, 1,349 → 1.3K+.
  - `Nearly 200`: rounded up.
- reviews, the ATS name strip and the FAQ
- Play Store, email and social links

**Pages & content**
- **Text:** any heading, paragraph, list item, button or link label on any page, including the header, mobile menu, footer and sign-in popup.
- **Buttons and links:** show or hide any of them, or change where it points (a site path, an `#anchor`, `mailto:` or an `https://` link). Play Store, social and sign-in links keep their fixed targets.
- **Sections:** show or hide any section or block. The header and the sign-in popup always stay on.
- **Pages:**
  - Switch a page off. Every link to it disappears, and the page shows a "coming back soon" note.
  - Change any page's browser title and search description.
  - Home, legal and 404 pages are always online.
- **Footer:** the signature ("Made with ♥ by Lyzavo in India"), the copyright line (`{year}` becomes the current year) and the big footer word.

Content is stored in Firestore at `app_config/website`. Changes appear on the site within about 10 minutes (browser cache), with no redeploy.

**App feature switches.** Feature cards, sections and video guides follow the same switches as the app: Admin → **Config** (and the new Admin → **New Features** page), stored in `app_config/system.activeFeatures`. Switch a feature off and every element marked `data-feature="<key>"` disappears from the site (an element with two keys hides if either is off; a block marked `data-feature-group` hides when everything in it is hidden). A missing key means on, and if the switches can't be loaded everything stays visible. Like other content, changes show within about 10 minutes, with no redeploy.

### How Pages & content works

The build (`scripts/cms-tag.mjs`) tags every editable piece of every page:
- `data-sec` marks a section.
- `data-t` marks a piece of text.
- `data-l` marks a link.

The build writes the list to `assets/cms-schema.json` and to `../resume-builder-admin/lib/website-schema.json`, which is what the admin editor shows. Each key is a hash of the section plus the original text, so an edit only ever lands on the text it was made for. If you change a sentence in the code, its old edit stops applying (it is never put on another line).

**After changing site text in `_src`:** rebuild, then redeploy the admin so its list matches.

`site.js` writes every edit as plain text (never HTML) and validates links. `theme-init.js` hides switched-off sections, links and pages before the first paint for returning visitors.

## Sign in and sign up

Every "Sign in", "Get started", "Create my resume" and template link opens the popup on the site. It never jumps to another page first. The popup matches the web app's login screen:
- **Sign in:** email and password, or Google, plus a password reset.
- **Sign up:** full name, mobile, email, password, confirm password and an optional referral code, or Google. It uses the same checks as the app: a 10-digit mobile, a recognised email provider, at least 8 characters, and a referral code that exists.

## The web app lives at /web

The web app is served by this site at **https://www.lyzavo.xyz/web** (it used to be web.lyzavo.xyz):
- `vercel.json` here proxies `/web` and `/web/*` to the app's Vercel project (`https://lyzavo-app.vercel.app/web/*`). Visitors only ever see www.lyzavo.xyz.
- The app project builds with `LYZAVO_WEB_BASE_URL=/web` (see its `app.config.js` and `vercel.json`) and serves everything under `/web`.
- Anything outside `/web` on the app project, including every web.lyzavo.xyz URL, redirects to the same path under `https://www.lyzavo.xyz/web/`, so old links and installed copies keep working.
- This site's security headers skip `/web`; the app's own headers apply there.
- `ads.txt` and `app-ads.txt` are at this site's root, because the app's AdSense now runs on www.lyzavo.xyz.
- `/login`, `/signin`, `/signup`, `/register` and `/app` redirect into `/web`.

If the app's Vercel project gets a different production address, change the two `/web` rewrites in `vercel.json`.

## One sign-in for the website and the web app

After sign-in or sign-up the visitor is signed in on the website **and** the web app, in this browser:
1. The website keeps its own Firebase session (Firebase app name `lyzavo-site`). The header shows **Open app** and an account menu with the visitor's initial, name, email, "Open my dashboard" and "Sign out".
   - `theme-init.js` reads a small hint (`lz-user`: first name, initial, and whether the session is shared with the app; no email) so this shows from the first paint.
2. The site stores the same session as the web app's, through a hidden frame: `/web/auth-bridge` (in the app repo: `public/auth-bridge.html` and `.js`).
   - The frame is on this same origin, so it writes to the web app's own storage, where the Firebase SDK keeps the signed-in user (`[DEFAULT]` app).
3. It opens `/web/handoff#via=site`, with `&ref=CODE` after a sign-up that used a referral code.
   - The web app confirms the session with Firebase, then runs the same steps as its login screen: ban check, profile, welcome and onboarding for a new account, referral.
   - A returning account goes straight to the dashboard.

The web app's session is the source of truth. On every page load (when idle) the site asks the bridge who is signed in there:
- **Signed in on the app:** the website shows that account, even if they never signed in on the website.
- **Signed out on the app** after sharing a session: the website signs out too.
- **"Sign out" on the website** signs out both.

**Bridge security**
- Only https://lyzavo.xyz and https://www.lyzavo.xyz can frame the bridge (`frame-ancestors` in the app's `vercel.json`).
- It only answers messages from that parent window at those origins.
- It only stores a well-formed Firebase user record, copying known fields only.
- It never sends tokens back: "who" returns uid, name and email.

**Fallback:** if the bridge can't load, the site asks the Cloud Function `createWebHandoff` for a one-time code (60 seconds, single use; only its hash is stored) and opens `/web/handoff#code=…`. The function refuses:
- a sign-in older than 30 days
- an ID token that wasn't refreshed in the last 5 minutes
- disabled accounts
- sessions started before a password change or a revoke

If neither works, the popup offers "Open the web app" or "Stay on the website".

Website sign-ups write the same `users/{uid}` profile as the app (Firestore REST, allowed by the existing `users` rule).

**To deploy:**
1. Deploy the web app (`Lyzavo.in_v2.0`) first: it now builds under `/web` and redirects web.lyzavo.xyz to www.lyzavo.xyz/web.
2. Deploy this website: it adds the `/web` proxy, the new sign-in links and `ads.txt`.
3. Firebase Auth → Settings → **Authorized domains** must include `lyzavo.xyz` and `www.lyzavo.xyz` (Google sign-in on the website and in the web app now both run there).
4. Optional, for the fallback only: `firebase deploy --only functions` from `Lyzavo.in_v2.0`, and give the functions' service account the **Service Account Token Creator** role.
5. Keep the web.lyzavo.xyz domain on the app project for a while so its redirect catches old links; remove it whenever you're ready.

Rebuild `assets/js/auth.js` only when `_src/auth/entry.mjs` or the Firebase non-secret config changes (and generate local `assets/js/fb-key.js`, which is git-ignored so no API key strings live on GitHub; Vercel generates it at build time via `node scripts/write-fb-key.mjs` using `FB_API_KEY`):

```
node scripts/write-fb-key.mjs
ESBUILD=<path to esbuild package> node scripts/build-auth.mjs
```

## Not editable here, by design

Security headers (CSP, HSTS, frame blocking) live in `vercel.json`. `/pricing` is a real page (`_src/pages/pricing.html`, linked only from the footer); `/plans` and `/premium` redirect to it.

## Recent Additions (Smart QR, Auth Action & Workshop Presentation)

1. **Smart QR Redirects (`/get` and `/qr` in `vercel.json`):**
   - Devices with an `Android` `user-agent` redirect (`307`) straight to the Google Play listing (`com.jcompany.resumebuilder`) with `referrer=utm_source%3Dlyzavo_qr%26utm_medium%3Doffline`.
   - Non-Android devices (iPhone, iPad, PC) redirect (`307`) to `/` (`https://www.lyzavo.xyz/`).
2. **Workshop Presentation Deck (`/presentation`):**
   - Standalone 6-slide interactive deck in `presentation.html` (`noindex, follow`) backed by `assets/presentation/` (`deck.css`, `deck.js`, `fonts/`, and `img/` including phone screens and QR card).
   - Covers: *Welcome*, *Why Lyzavo*, *Build in 5 steps*, *Check it before you apply*, *More than a resume*, and *Get Lyzavo now*.
3. **Custom Auth Action Page (`/auth-action`):**
   - `_src/pages/auth-action.html` → `auth-action.html` (`noindex, follow`) paired with `assets/js/auth-action.js` and matching `.aa-*` styles in `assets/css/site.css`.
   - Handles Firebase `resetPassword`, `verifyEmail`, `verifyAndChangeEmail`, and `recoverEmail` links via `https://identitytoolkit.googleapis.com/v1/accounts:` under strict CSP.

## Regenerating template thumbnails

`assets/img/templates/*.webp` are rendered from the app's own resume generator with a fictional sample profile. Re-render them if a template's design changes.
