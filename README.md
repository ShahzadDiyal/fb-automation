# FB Page Poster (Graph API)

Batch posting software for **Facebook Pages** using the official Meta Graph API.
No browser automation, no extensions. Connect up to ~10 Facebook IDs, sync all
their Pages, build a batch (posts per Page, images per post, captions, rotating
locations, CTA), preview everything, press **Run** once — a background queue
posts automatically with spacing between posts on each Page.

> **Keys kahan se milengi?** Exact step-by-step guide (Roman Urdu):
> [SETUP-KEYS.md](SETUP-KEYS.md). The app runs fully without keys; only
> connecting IDs/posting needs your own Meta App ID + App Secret, which you
> insert locally (Settings page or `.env.local`).

Stack: Next.js (App Router, TypeScript) + Tailwind. Persistence is a local JSON
file (`data/store.json`, gitignored) and local image files (`uploads/`,
gitignored) — no external database for the MVP. Tokens and the App Secret are
encrypted with AES-256-GCM before saving. Passwords are never stored.

## Run it

```bash
cd ~/workspace/fb-page-poster-api
npm install
cp .env.example .env.local   # then fill ENCRYPTION_KEY (see below)
npm run dev                  # http://localhost:3000
```

Production: `npm run build && npm start` (put it behind HTTPS on a VPS/domain
for real use — the queue worker runs inside the Node process, so the server
must stay running while batches post).

Generate an encryption key:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Put it in `.env.local` as `ENCRYPTION_KEY=...`. If it is missing the app still
runs locally with a dev-only key and shows a red warning — never use that for
real accounts, and do not change the key after connecting IDs (old tokens
become unreadable; you would reconnect each ID).

## Get your Meta keys yourself — step by step

The software is complete and runs without keys; posting starts once you insert
your own Meta App ID + App Secret. Do this once, in your own browser, logged
in with your main Facebook ID (the one that owns/manages the Pages):

1. Open <https://developers.facebook.com> → top right **My Apps** →
   **Create App**.
2. App type: choose **Business** → Next. App name: anything, e.g.
   `Royal Page Poster`. Contact email: your email. Create the app
   (Facebook may ask for your password again).
3. On the app dashboard, find **Facebook Login** → **Set up**. If it asks for a
   platform, choose **Web** and enter `http://localhost:3000` as the site URL.
4. Left menu: **Facebook Login → Settings**. In
   **Valid OAuth Redirect URIs** paste exactly:
   `http://localhost:3000/api/auth/facebook/callback`
   → **Save Changes**. (Later, on a real domain, add
   `https://your-domain/api/auth/facebook/callback` too and set
   `NEXT_PUBLIC_APP_URL=https://your-domain`.)
5. Left menu: **App settings → Basic**. You will see **App ID** and
   **App Secret** (click **Show** for the secret). These are your keys.
   Never paste the App Secret in chat, WhatsApp, or GitHub.
6. Left menu: **App roles → Roles → Add People** → add every other Facebook
   ID you want to connect as **Tester** (or Developer). Each ID must accept
   the invite (facebook.com → notifications / developers.facebook.com).
   This lets your own IDs connect while the app is in Development mode,
   without App Review.
7. Run this project locally (`npm run dev`), open
   <http://localhost:3000/settings>, paste **App ID** and **App Secret**,
   click **Save all settings**. The secret is encrypted on your machine and
   never shown again. (Alternative: put `META_APP_ID=` / `META_APP_SECRET=`
   in `.env.local` and restart.)
8. Also set `ENCRYPTION_KEY` in `.env.local` before connecting real IDs
   (generation command above), then restart `npm run dev`.
9. Go to **Facebook Accounts → Connect Facebook ID** → log in with the first
   ID → allow the three Page permissions. Its Pages appear automatically.
   Repeat per ID — log out of Facebook between IDs, or use a
   private/incognito window, so the correct ID connects each time.
10. First test: upload 1 image, create a batch of **1 post on 1 Page** with
    your chosen CTA + location, Run, and check the result in History before
    running a full 10-posts-per-Page batch.

### App Review note (important)

- While the Meta app is in **Development mode**, only people with a role on the
  app (Admin / Developer / Tester) can connect and grant these permissions.
  For your own IDs, add each ID as a Tester/Developer under
  App roles → Roles, and it works without review.
- To let IDs **without** an app role connect, the app must go **Live** and pass
  **App Review** for Advanced Access to `pages_manage_posts` (plus Business
  Verification). Meta asks for a screencast showing how posting works, a
  privacy policy URL, and a data-deletion URL/callback.
- Either way, each ID must be an admin (or have create-content permission) on
  the Pages it posts to.

## How each menu works

- **Dashboard** — connected IDs, Pages, queue counts, posted/failed today,
  recent logs, setup/security warnings.
- **Facebook Accounts** — Connect ID (OAuth), per-ID status, token expiry,
  Sync Pages, Reconnect, Disconnect (removes that ID's Pages; history stays).
- **Pages** — all Pages grouped by ID; enable/disable; per-Page defaults:
  location name + Place ID, WhatsApp/call number, caption template.
- **Media Library** — bulk drag-drop upload, tags/folders (sofas, wardrobes…),
  thumbnails, retag, delete. Exact duplicates are skipped by SHA-256 hash.
- **Create Batch** — select Pages → posts per Page → images per post (0–10,
  auto-rotated from selected media, offset per Page) → caption template with
  `{location}` `{page}` `{index}` placeholders → locations rotate from the
  saved list → CTA (none / Get messages / WhatsApp / Call) → gap minutes
  between posts per Page → publish now or schedule start → full preview where
  every post's caption, images and location can be edited → **Run**.
- **Queue** — live batches/jobs, per-post run times, Pause / Resume / Cancel
  batch, Retry failed only. Transient Facebook errors retry automatically
  with backoff (max 3 attempts).
- **History / Logs** — every finished/failed post with Facebook post ID +
  link, exact error message, CTA warnings, one-click retry, system logs.
- **Settings** — Meta App ID/Secret (secret masked, encrypted, never returned
  to the browser), Graph API version, default gap, timezone, saved locations
  CRUD (name + Place ID), caption templates CRUD.

## Known API limits — read before relying on it

- **Pages only.** Personal profiles, Groups and **Marketplace listings have no
  official publishing API**. This software cannot post Marketplace listings.
- **Location tag needs a numeric Facebook Place ID.** Free text like
  "Camden Town" cannot be tagged via the API; the name is used in captions via
  `{location}`, and the Place ID (saved per location in Settings) is sent as
  the `place` parameter. Verify each Place ID with one test post first.
- **CTA button is not guaranteed.** "Get messages / WhatsApp / Call" buttons
  are a composer/Business Suite feature; the Graph API may reject
  `call_to_action` on organic posts. When selected, the app tries it; if
  Facebook rejects it, the post is retried once **without** the button and a
  clear warning is saved on the job and in History — never silently dropped.
  Test one post per CTA type before a big batch. The WhatsApp number in the
  caption remains the reliable contact path.
- **Tokens expire.** Long-lived user tokens last ~60 days; Page tokens derived
  from them last longer but die on password change, permission removal, or a
  Facebook checkpoint. The account then shows "needs reconnect" and its queued
  batch pauses — reconnect the ID, then Resume.
- **Spam/rate limits still apply.** The API does not bypass Facebook policy.
  Identical posts blasted across many Pages, or 10 posts back-to-back with no
  gap, can get Pages/IDs restricted. Keep a real gap (minutes, not seconds),
  vary captions/images/locations per post, and stop if Facebook returns
  rate-limit errors (the queue backs off, but repeated hits mean slow down).
- **Multiple IDs:** connect only IDs you legitimately manage. Facebook's terms
  restrict fake/multiple personal accounts; checkpoints on an ID will pause
  its batches until you reconnect.

## Project layout

```
app/            pages (menus) + api routes (OAuth, accounts, pages, media,
                batches, queue, history, settings, dashboard)
components/     Nav + shared UI (shimmer skeletons, cards, badges)
lib/graph.ts    Graph API client: OAuth exchange, Pages fetch, publishing
                (text / single photo / multi-photo via unpublished uploads
                + attached_media, place, CTA with fallback, scheduling)
lib/queue.ts    background worker: spacing, 1 concurrent post per Page,
                backoff retries, pause/resume/cancel, retry-failed
lib/store.ts    JSON file store (data/store.json) with serialized writes
lib/crypto.ts   AES-256-GCM token/secret encryption
data/           runtime store (gitignored)
uploads/        uploaded images (gitignored)
```

## Security notes

- App Secret and all tokens live server-side only, encrypted at rest.
- `.env*`, `data/` and `uploads/` are gitignored — never commit them.
- This MVP has no login screen of its own: run it locally or behind your own
  authenticated reverse proxy/VPN. Do not expose it publicly as-is.
