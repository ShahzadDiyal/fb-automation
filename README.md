# FB Page Poster (Graph API)

Batch posting software for **Facebook Pages** using the official Meta Graph API.
No browser automation, no extensions. Connect as many Facebook IDs as you
manage (no cap), sync all their Pages, build a batch (posts per Page, images
per post, captions, rotating locations, CTA) or import a whole plan from an
Excel/CSV/ZIP file, preview everything, press **Create Queue** — that only
creates the queue (status *ready*), nothing posts yet. Posting starts only
when you click **Run queue** on the Queue page; then a background queue
posts automatically with spacing between posts on each Page. A scheduled
start time still applies after the Run click: Run arms the queue, the
schedule decides when the first post goes.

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
2. App name: anything, e.g.
   `Royal Page Poster`. Contact email: your email → Next. On **Use
   cases**, filter **All** / **Content management** and select
   **Manage everything on your Page** (NOT only Facebook Login — that app
   cannot take Page permissions later and login fails with "Invalid
   Scopes"). Connect a business portfolio if asked, then create the app.
3. On the app dashboard, find **Facebook Login** → **Set up**. If it asks for a
   platform, choose **Web** and enter `http://localhost:3000` as the site URL.
4. Left menu: **Facebook Login → Settings**. In
   **Valid OAuth Redirect URIs** paste exactly:
   `http://localhost:3000/api/auth/facebook/callback`
   → **Save Changes**. (Later, on a real domain, add
   `https://your-domain/api/auth/facebook/callback` too and set
   `NEXT_PUBLIC_APP_URL=https://your-domain`.)
5. **Add the Page permissions (or login fails with "Invalid Scopes")**:
   Dashboard → **Customize** the **Manage everything on your Page** use
   case → **Permissions and features** → **Add**
   `pages_show_list`, `pages_read_engagement`, `pages_manage_posts`,
   `pages_messaging`, `pages_manage_engagement` (required for the auto
   first comment with m.me/WhatsApp links on every post — the per-post
   message entry that works via API, since the Get Messages button is
   rejected and the Page action button does not show on feed posts), and
   `business_management` (for Pages inside a business portfolio)
   until all show as Added / Ready for testing. Development mode + Tester
   roles need no App Review. **Already-connected IDs must Reconnect once**
   after adding `pages_manage_engagement`, or their old token cannot post
   the message comment.
6. Left menu: **App settings → Basic**. You will see **App ID** and
   **App Secret** (click **Show** for the secret). These are your keys.
   Never paste the App Secret in chat, WhatsApp, or GitHub.
7. Left menu: **App roles → Roles → Add People** → add every other Facebook
   ID you want to connect as **Tester** (or Developer). Each ID must accept
   the invite (facebook.com → notifications / developers.facebook.com).
   This lets your own IDs connect while the app is in Development mode,
   without App Review.
8. Run this project locally (`npm run dev`), open
   <http://localhost:3000/settings>, paste **App ID** and **App Secret**,
   click **Save all settings**. The secret is encrypted on your machine and
   never shown again. (Alternative: put `META_APP_ID=` / `META_APP_SECRET=`
   in `.env.local` and restart.)
9. Also set `ENCRYPTION_KEY` in `.env.local` before connecting real IDs
   (generation command above), then restart `npm run dev`.
10. Go to **Facebook Accounts → Connect Facebook ID** → log in with the first
   ID → allow all the Page permissions (incl. `pages_manage_engagement`). Its Pages appear automatically.
   Repeat per ID — the dialog sends `auth_type=reauthenticate`, so Facebook
   asks for login again each connect; log in with the next ID in the same
   browser (no need to log out the previous ID; a separate Chrome profile or
   incognito window also works). The token is saved encrypted in the
   software, so after connecting you can log out of Facebook in the browser
   and posting keeps working.
11. First test: upload 1 image, create a batch of **1 post on 1 Page** with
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
  saved list → CTA (none / Get messages / WhatsApp / Call) → gap in seconds
  between posts per Page (preset chips 0/10/20/30/60/120/300 or custom) → publish now or schedule start → full preview where
  every post's caption, images and location can be edited → **Create Queue**
  (queue only; posting starts from **Run queue** on the Queue page). Location
  field auto-suggests real Facebook places as you type; tick *Sab posts par
  yehi location lagao* to use one selected location for every post.
  **Bulk descriptions:** section 2 has one big textarea — if you pick
  10 posts/Page x 5 Pages, it asks for 50 descriptions with a live counter.
  Paste them separated by marker lines `Description:1`, `Description:2`, …
  and press *Descriptions fill karein*: every preview post box fills in
  order (still editable per post). Fewer than needed = remaining posts keep
  the caption template; extra descriptions are ignored with a warning.
- **Import** — upload one Excel (.xlsx), CSV or ZIP (sheet + images) and the
  whole plan becomes posts: one row per Page with `repeat=10` makes 10 posts
  for that Page, rotating images/locations. Preview shows totals, per-Page
  counts and per-row errors before anything is queued. Dummy template +
  Roman Urdu guide are downloadable on the page; see
  [IMPORT-GUIDE.md](IMPORT-GUIDE.md).
- **Queue** — live batches/jobs, per-post run times, **Run queue** per ready
  batch (or Run all queues), Pause / Resume / Cancel batch, Retry failed only.
  A new batch/import never posts by itself. Transient Facebook errors retry automatically
  with backoff (max 3 attempts).
- **History / Logs** — every finished/failed post with Facebook post ID +
  link, exact error message, CTA warnings, one-click retry, system logs.
- **Settings** — Meta App ID/Secret (secret masked, encrypted, never returned
  to the browser), Graph API version, default gap, timezone, saved locations
  CRUD (name + Place ID), caption templates CRUD.

## Known API limits — read before relying on it

- **Pages only.** Personal profiles, Groups and **Marketplace listings have no
  official publishing API**. This software cannot post Marketplace listings.
- **Location tag needs a numeric Facebook Place ID.** Facebook's own
  place search (`/search?type=place`) is no longer supported — it returns
  `(#200) Permissions error (subcode 2069030)` and Reconnect does not fix
  it. Suggestions instead come from: your saved locations, a built-in
  worldwide directory (UK areas + major world cities; "Tag ready" entries
  carry a verified Place ID), and free OpenStreetMap map search (any
  place worldwide, name only). Any location you save in Settings with its
  Place ID appears in suggestions everywhere; manual Place ID entry and
  the import sheet's `place_id` column always work.
  Free text like
  "Camden Town" cannot be tagged via the API; the name is used in captions via
  `{location}`, and the Place ID (saved per location in Settings) is sent as
  the `place` parameter. Verify each Place ID with one test post first.
- **CTA button does not attach via API.** "Get messages / WhatsApp / Call"
  buttons are a composer/Business Suite feature; the Graph API rejects
  `call_to_action` on organic posts, and the Page action button does not
  show on feed posts. The working per-post message entry is the **auto
  first comment** (default ON): right after publishing, the app comments
  "🛋️ Pasand aaya? Abhi order karein, Free UK Delivery + Cash on Delivery, pehle check karein phir pay karein! 📲 WhatsApp: https://wa.me/{digits} · Messenger: https://m.me/{pageId}" (digits = set kiya hua number, warna default 447529661726)
  (WhatsApp part only when a phone is set). It needs
  `pages_manage_engagement` — add it in the Meta app and Reconnect each ID
  once. Create Batch checkbox "Har post par message comment lagao", import
  column `auto_comment` (blank = yes, `no` = off). Apne comments (1+):
  Create Batch ke comment boxes ("+ Comment add karein" se jitne chahein,
  max 10), Settings ke default comments, ya import column `comment_text`
  (pehli row mein likha ho to sab posts par yehi; row ka apna text
  override; ek cell mein multiple comments ke darmiyan akeli `---` wali
  line). Har comment publish ke baad alag, tartib se lagta hai; ek fail
  ho to baqi phir bhi try hote hain aur History mein "2/3 lag gaye"
  dikhta hai. Khaali = default message. Placeholders har comment mein:
  `{whatsapp}` `{messenger}` `{page}` `{location}`. Comment ki line
  breaks/blank lines har raaste par mehfooz hain (URL-encoded publish),
  merge kabhi nahi hotin. Bulk descriptions copy-paste ke ilawa .txt/.md file se
  bhi upload ho sakti hain (Description:1 format). Comment failure is a
  History warning only; the post stays done.
- **Tokens expire.** Long-lived user tokens last ~60 days; Page tokens derived
  from them last longer but die on password change, permission removal, or a
  Facebook checkpoint. The account then shows "needs reconnect" and its queued
  batch pauses — reconnect the ID, then Resume.
- **Spam/rate limits still apply.** The API does not bypass Facebook policy.
  Identical posts blasted across many Pages, or 10 posts back-to-back with no
  gap, can get Pages/IDs restricted. The gap is yours to choose in seconds
  (10, 20, 60, ...), but very small gaps raise the restriction risk,
  vary captions/images/locations per post, and stop if Facebook returns
  rate-limit errors (the queue backs off, but repeated hits mean slow down).
- **Multiple IDs:** connect only IDs you legitimately manage. Facebook's terms
  restrict fake/multiple personal accounts; checkpoints on an ID will pause
  its batches until you reconnect.

## Bulk import (Excel / CSV / ZIP)

For many IDs/Pages, do not build batches by hand. Prepare one sheet and
upload it in the **Import** menu. **One row = one post**: every post gets
its own caption, its own image and its own location, nothing repeats. The
dummy template ships 40 ready per-post rows (4 Pages x 10 posts, unique
captions, `sofa-01.jpg`...`wardrobe-20.jpg`, unique London micro-areas,
blank cta = Get Messages, gap 20s). Preview warns (without blocking) on
duplicate captions, an image reused on the same Page, or a too-small image
pool. An optional `repeat`/`image_tag` shortcut still works:

| Column | Meaning |
|---|---|
| `page_name` / `page_id` | Connected Page (name case-insensitive, or exact ID). One is required |
| `repeat` | Posts to generate from this row (default 1) |
| `caption` | That post's full text, different on every row (`{location}` `{page}` `{index}` and `{a\|b\|c}` spintax also work) |
| `image_files` | That post's exact image filename(s), comma-separated, different on every row |
| `image_tag` | Or a Media Library tag/folder, rotated, offset per Page |
| `images_per_post` | 0-10 (default 1) |
| `location` | That post's one area (legacy `locations` list still rotates across repeats) |
| `place_id` | Numeric Facebook Place ID(s) for the location tag, comma-separated, rotated with `locations`. Blank = saved-location / Page-default Place ID (find IDs with Search Place ID in Settings) |
| `cta` | `none` / `message` / `whatsapp` / `call` (blank = Get Messages on every post) |
| `phone` | Number for whatsapp/call |
| `gap_seconds` | Spacing between posts on the same Page, in seconds (10, 20, 60, ...). Legacy `gap_minutes` sheets still work |
| `start_time` | First post time (`2026-12-07 09:00`), blank = now |

Upload `.xlsx`, `.csv`, or a `.zip` containing the sheet plus images with
exactly the filenames named in `image_files` (an image folder inside the
zip also becomes its Media Library tag, e.g. `sofas/`). Scale by copying
rows and changing caption/image/location on each: 50 Pages x 10 posts =
500 unique rows. Repeat shortcut rows can be mixed in. Image
tag pools rotate with a per-Page cursor and offset: a Page does not repeat
an image until it has used the whole pool, so 500 posts/day do not need 500
unique images (preview warns, without blocking, when a pool is smaller than
posts-per-Page x images-per-post). Preview shows totals, per-Page counts and
per-row errors/warnings; bad rows are excluded, valid rows still queue.
Create Queue makes a normal *ready* batch: nothing posts until **Run queue**
is clicked on the Queue page, then pause/cancel/retry work as usual. PDF/Word import is
deliberately not supported: rows cannot be parsed reliably from them.
Dummy template (`public/templates/fb-posting-template.xlsx` / `.csv`,
regenerate with `npm run templates`, verify with `node scripts/test-import-template.mjs`) and the Roman Urdu
[IMPORT-GUIDE.md](IMPORT-GUIDE.md) explain the format for non-technical use.

## Scaling to many IDs / Pages (content pack workflow)

Do NOT write content per Page or per post. Upload once, reuse daily:

1. **Images once:** Media Library -> bulk upload, tag by type
   (`sofa-2-seater`, `sofa-3-seater`, `corner`, `wardrobe-sliding`,
   `wardrobe-mirrored`, ...). Aim for 30+ images per type.
2. **Captions once:** Settings -> save 10-20 caption templates per type.
   Inside a template, `{option A|option B|option C}` (spintax) is picked
   automatically per post, and `{location}` / `{page}` fill themselves.
   10 templates x a few spintax choices = hundreds of different captions.
3. **Locations once:** Settings -> save the London micro-area list;
   locations rotate across posts automatically.
4. **Daily run (one click):** either Create Batch -> select Pages (any
   number of IDs/Pages, no cap) -> posts per Page -> tick "Rotate all saved
   templates" -> select the image tag -> Generate preview -> check the
   unique-combination count (0 duplicates) -> Create Queue -> Queue page par
   Run queue; or keep one master sheet
   (one row per post, unique caption/image/location per row) and upload it
   in **Import** -> Preview -> Create Queue -> Queue page par Run queue.

Example: 25 IDs x 2 Pages x 10 posts = 500 posts/day needs no daily
content work after the one-time pack above. Choose the gap per Page in
seconds on the frontend/sheet and stop an
ID for the day if Facebook rate-limits it.

Note on connecting many IDs: in Meta app development mode only IDs with an
app role (Admin/Developer/Tester) can connect. Connecting IDs without a
role needs App Review (Advanced Access for `pages_show_list`,
`pages_read_engagement`, `pages_manage_posts`) and usually business
verification. Add each ID as a Tester first for testing.

## Project layout

```
app/            pages (menus) + api routes (OAuth, accounts, pages, media,
                batches, import, queue, history, settings, dashboard)
lib/import.ts   bulk sheet/ZIP parsing, validation, row expansion to posts
lib/media.ts    shared Media Library ingest (upload route + ZIP import)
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

## Post format: "Page is at <Place>" + message comment

Har post ke baad software Facebook se post wapas parh kar Queue/History mein
verification line dikhata hai, maslan:
`Location: Bradford United Kindom ✓ · Button: nahi laga ✗ · Message comment: lag gaya ✓`

Ye format lane ke liye:
1. Send message button Facebook API se post par nahi lagta, aur Page ka
   action button feed post par show nahi hota. Is liye har post par pehla
   comment khud lagta hai: 🛋️ Pasand aaya? Abhi order karein, Free UK
   Delivery + Cash on Delivery! 📲 WhatsApp wa.me link (phone set ho to
   wohi number, warna default 447529661726) aur Messenger link ke saath. Meta app mein `pages_manage_engagement` Add
   karke har ID ek dafa Reconnect karein.
2. Location worldwide ho sakti hai: naam likhte hi suggestions aayengi
   (saved locations + built-in list + map). **Tag ready** wali select
   karein to Place ID khud bhar jayegi. Map wali se sirf naam bharta hai,
   tag ke liye Place ID haath se likh kar Settings mein ek dafa save kar
   dein, phir woh har jagah suggestion mein aayegi. Excel mein wahi ID
   `place_id` column mein likhein, ya location naam saved/directory se
   exact match rakhein.
3. CTA: `none` rakhein, aur message comment ON rakhein (Create Batch checkbox / sheet mein `auto_comment` yes ya khaali).
4. Pehle sirf **1 post test** karein aur History mein verification line check
   karein. Location ✓ aur Message comment ✓ aaye to batch chalayein.
- **Location sirf naam se:** sheet/settings mein sirf naam likhein (maslan
  London, Dubai ya Karachi), `place_id` khaali chhor dein. Software publish
  ke waqt pehle saved locations, phir built-in worldwide directory se Place
  ID laga deta hai. Na mile to post phir bhi ho jati hai aur History mein
  warning aati hai ke Place ID haath se save kar dein. (Facebook ki place
  search band hai, error 2069030 — Reconnect se theek nahi hoti.)
