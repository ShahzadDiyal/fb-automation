# Import Guide (Excel / CSV / ZIP) — Roman Urdu

Is feature se aap ek hi sheet upload karke saari Pages ki posts bana sakte hain.
Maslan 25 IDs, har ID ke 2 Pages = 50 Pages, har Page par 10 posts = 500 posts,
sirf ek upload aur ek Run button se. IDs ya Pages ki koi limit nahi hai, jitni
connect karein gi utni chalengi.

## Sab se zaroori baat: har post alag, same repeat nahi

**EK ROW = EK POST.** Har post ka caption alag, image alag, location alag.
Same caption ya same image dobara use na karein. Isi liye template ki main
sheet (Posts) mein har post ki apni row hai. Preview duplicate check bhi
karta hai: agar same caption repeat ho jaye, ya ek Page par same image
dobara aa jaye, to preview mein warning aa jayegi. Warning par posts rukti
nahi hain, lekin behtar hai Run se pehle sheet theek kar lein.

## Pehle ye tayyar rakhein

1. Woh saari Facebook IDs software mein connect hon jin ke Pages sheet mein
   likhe hain (Facebook Accounts menu se). Page connected na ho to woh row
   preview mein skip ho jayegi.
2. Images ya to ZIP ke andar hon (neeche tareeqa hai), ya Media Library mein
   pehle se upload hon. Image ke naam sheet ke `image_files` se bilkul
   match honay chahiye.

## Template mein kya hai

Import page se **Dummy Excel template** download karein. Main sheet **Posts**
mein **40 ready rows** hain: 4 Pages (Royal Sofas UK, Royal Wardrobes UK,
Royal Sofas London, Royal Wardrobes London) x 10 posts.

- Har row ka caption dusri rows se bilkul alag hai (alag sofa/wardrobe type,
  alag area, alag lines). Koi price nahi, koi website link nahi.
- Har row ki image ka naam alag hai: `sofa-01.jpg` se `sofa-20.jpg` aur
  `wardrobe-01.jpg` se `wardrobe-20.jpg`. Aap bas apni 20 sofa images aur
  20 wardrobe images ko yehi naam de dein.
- Har row ka location alag London micro-area hai (Camden Town, Brixton,
  Peckham, Stratford waghera).
- `cta` `none` hai. Send message button Facebook API se post par nahi lagta, aur Page ka action button feed post par show nahi hota.
- `auto_comment` `yes` hai: har post publish hote hi pehla comment khud lagega, 🛋️ Pasand aaya? Abhi order karein, Free UK Delivery + Cash on Delivery! 📲 WhatsApp wa.me link (phone diya ho to wohi number, warna default 447529661726) aur Messenger link ke saath. Customer usi comment se seedha message karega. Is ke liye Meta app mein `pages_manage_engagement` Add karke ID Reconnect karein (SETUP-KEYS dekhein).
- `gap_seconds` 20 hai, matlab ek Page ki har post 20 second ke gap se jayegi.

Aap ko sirf captions apni marzi se badalne hain (ya yehi rehne dein), images
ko yehi naam dene hain, aur ZIP bana kar upload karna hai.

## Sheet ke columns

| Column | Kya likhna hai |
|---|---|
| `page_name` | Connected Page ka naam, bilkul waisa jaisa Facebook par hai |
| `caption` | Us ek post ka pura text. Har row ka caption alag likhein, same repeat na karein. Chahen to `{location}` likhein, software us ki jagah us row ka area daal dega |
| `image_files` | Us post ki image ka exact naam, maslan `sofa-01.jpg`. Har row ki image alag rakhein. Ek post mein 2-3 images chahiye hon to comma se naam likhein: `sofa-01.jpg, sofa-02.jpg` |
| `location` | Us post ka ek area, maslan `Camden Town`. Har row mein alag area likhein |
| `place_id` | Location **tag** ke liye numeric Facebook Place ID. Khaali chhoda to Settings mein saved location / Page default ki Place ID lagegi. ID dhoondne ke liye software mein Settings → Saved locations mein **Search Place ID** use karein |
| `cta` | `none` rakhein. Get Messages/WhatsApp/Call button API se post par nahi lagta |
| `auto_comment` | `yes` ya khaali = har post par pehla comment m.me + WhatsApp link ke saath khud lagega. `no` = comment nahi lagega |
| `comment_text` | Apna comment text. Pehli row mein likh dein to sab posts par yehi comments honge; kisi row mein alag likha ho to us post par wohi lagenge. Khaali = Settings/default comments. **Multiple comments:** ek hi cell mein har comment ke darmiyan akeli `---` wali line likhein, har comment alag post hoga tartib se. Har comment ki line breaks/blank lines waisi hi rahengi, merge nahi hongi. `{whatsapp}` `{messenger}` `{page}` `{location}` placeholders har comment mein chalte hain |
| `phone` | Call / WhatsApp number, maslan `+44 7529 661726` |
| `gap_seconds` | Ek Page ki posts ke darmiyan gap **seconds** mein. `20` matlab 20 second, `60` matlab 1 minute |

Optional columns bhi chalte hain agar add karein: `page_id` (jab do Pages ka
naam ek jaisa ho, cell ko **Text** format rakhein), `start_time` (pehli post
ka waqt, format `2026-12-07 09:00`, khaali = abhi start), aur shortcut mode
ke liye `repeat` / `image_tag` (neeche dekhein). Extra columns hon to koi
masla nahi, software ignore kar dega.

## ZIP kaise banayein (sheet + images ek saath)

1. Computer par ek folder banayein, maslan `posting`.
2. Us mein apni sheet (`fb-posting-template.xlsx`) rakhein.
3. Saari images bhi usi folder mein rakhein, exact unhi naamon ke saath jo
   sheet ke `image_files` mein likhe hain (`sofa-01.jpg`, `sofa-02.jpg`,
   ... `wardrobe-20.jpg`). Images alag `images` folder mein bhi rakh sakte
   hain, naam match hona chahiye.
4. Poore `posting` folder par right click karke ZIP banayein.
5. Import page par woh ZIP upload karein, Preview check karein, phir Run.

Jo images pehle se Media Library mein hain woh dobara add nahi hongi
(duplicate khud skip ho jata hai). Sirf sheet upload karni ho to `.xlsx` ya
`.csv` seedha upload karein, images Media Library se naam se match ho
jayengi.

**PDF ya Word file nahi chalegi.** Un se rows reliably nahi parhi ja sakti,
is liye Excel/CSV hi sahi format hai.

## Zyada Pages, zyada posts: 500 posts/day ki misaal

Rows copy karke barha dein, lekin **har nayi row ka caption, image aur
location badal dein**. Maslan:

- 50 Pages x 10 posts = **500 rows**, har row mein us post ka apna caption,
  apni image (`sofa-21.jpg`, `sofa-22.jpg` ... aise aage barhate jayein) aur
  apna area.
- Ek Page ki 10 rows ek saath rakhein taake check karna asaan ho.
- Nayi Page add karni ho to kisi Page ki 10 rows copy karein, `page_name`
  badlein, aur har row ka caption, image naam aur location naya likhein.
  Sirf Page ka naam badal kar same captions na chalayein, preview duplicate
  warning de dega.

## Duplicate warnings preview mein

Preview ye check karke warning deta hai (posts rukti nahi hain):

- **Duplicate caption:** same caption ek Page par ya alag Pages par repeat
  ho raha ho. Rows ke number bhi likhe aayenge.
- **Duplicate image:** same image ek hi Page ki do ya zyada posts mein aa
  rahi ho.
- **Image pool chhota:** shortcut mode mein tag ki images posts se kam hon
  to warning aayegi ke kuch images repeat hongi.

Warning aaye to sheet mein woh rows theek karke dobara upload karein, phir
Run dabayein.

## Shortcut mode (optional, sirf jab jaldi ho)

Template ki dusri sheet **Repeat mode (optional)** mein misaal hai: ek row
per Page, `repeat = 10`, `image_tag = sofas`, locations ki list. Software
images aur areas rotate kar dega aur caption mein `{location}` aur
`{Beautiful|Stylish}` jaise variants bhar dega. Lekin is mode mein captions
milti julti ho sakti hain, is liye **proper tareeqa yehi hai ke har post ki
apni row ho** jaisa main Posts sheet mein hai. Software hamesha Posts sheet
parhta hai, dusri sheet khud nahi chalti. Shortcut use karna ho to woh rows
Posts sheet mein copy karein.

Manual tareeqa bhi app mein maujood hai: **Create Batch** menu mein Page
select karein, us Page ki 10 posts ka content, locations aur images dein,
Get Messages select karein, Run dabayein, phir agle Page ke liye yehi
dohrayein. Excel mode usi kaam ko ek hi file mein saari Pages ke liye kar
deta hai.

## Upload, preview, Create Queue, phir Run queue

1. **Import** menu kholein, file select karein, **Preview check karein** dabayein.
2. Preview mein dikhega: total rows, kitni posts banengi, har Page ki kitni
   posts, pehli aur aakhri post ka waqt.
3. Agar kisi row mein masla ho (Page connected nahi, image nahi mili) to woh
   row number ke saath laal rang mein dikhegi aur skip ho jayegi. Sahi rows
   phir bhi chal sakti hain. Duplicate wali warnings peeli dikhengi.
4. Neeche har post ki list bhi dikhegi (Page, waqt, area, images, caption).
   Check karke **Create Queue** dabayein. Is se sirf queue banegi, posting
   abhi start nahi hogi.
5. Queue page khulega. Jab tayyar hon to wahan **Run queue** dabayein, tabhi
   posting start hogi. Pause, Cancel aur failed posts ka Retry bhi wahin se hai.

Preview aur queue banane se kuch post nahi hota. Posting sirf Run queue dabane ke baad start hoti hai,
aur jab tak queue chal rahi ho computer/server on rehna chahiye.

## Aam maslay

- **"Page connected nahi hai"** — us ID ko pehle connect karein, ya sheet mein
  Page ka naam bilkul waisa likhein jaisa Facebook par hai.
- **"images nahi mili"** — `image_files` ke naam ZIP/Media Library ke naam se
  bilkul match honay chahiye, spelling aur `.jpg` / `.png` check karein.
- **Duplicate caption / image warning** — woh rows ka caption ya image badal
  dein, har post alag rakhein.
- **Do Pages ka naam ek jaisa** — un rows mein `page_id` column add karke ID likhein.
- **Posts boht jaldi ja rahi hain** — `gap_seconds` barha dein (maslan 60 ya 300).

## Location tag + Send message button (screenshot wala format)

Post par "Page is at <Place>" aur photo ke neeche **Send message** button
lane ke liye har row mein:
- `location` mein area ka naam (maslan Bradford) aur `place_id` mein us ki
  numeric Facebook Place ID. Place ID software ke **Settings → Saved
  locations → Search Place ID** se milegi. Agar `place_id` khaali ho to
  software saved location ke naam se ID dhoondhta hai, is liye naam exact
  match rakhein.
- `cta` `none` rakhein aur `auto_comment` `yes` (ya khaali) rakhein.
  Send message button API se post par nahi lagta aur Page ka action
  button feed post par show nahi hota, is liye software har post par
  pehla comment m.me + WhatsApp link ke saath khud lagata hai.
- Pehle **1 post test** karein aur **History** ki verification line check
  karein: `Location: … ✓ · Message comment: lag gaya ✓`.
- `place_id` khaali chhor sakte hain: sirf `location` mein naam likhein,
  software khud Facebook par jagah dhoondh kar tag kar dega aur ID save kar
  lega. History ki verification line mein resolved jagah ka naam dikhega.
