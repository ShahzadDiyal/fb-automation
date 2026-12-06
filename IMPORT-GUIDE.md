# Import Guide (Excel / CSV / ZIP) — Roman Urdu

Is feature se aap ek hi sheet upload karke saari Pages ki posts bana sakte hain.
Maslan 25 IDs, har ID ke 2 Pages = 50 Pages, har Page par 10 posts = 500 posts,
sirf ek upload aur ek Run button se. IDs ya Pages ki koi limit nahi hai, jitni
connect karein gi utni chalengi.

## Pehle ye tayyar rakhein

1. Woh saari Facebook IDs software mein connect hon jin ke Pages sheet mein
   likhe hain (Facebook Accounts menu se). Page connected na ho to woh row
   preview mein skip ho jayegi.
2. Images ya to Media Library mein upload hon (tag ke saath, maslan `sofas`,
   `wardrobes`), ya ZIP ke andar hon (neeche tareeqa hai).

## Sheet kaise bharni hai

Import page se **Dummy Excel template** download karein. Us mein misaal ki
rows pehle se bhari hui hain (Royal Sofas UK, Royal Wardrobes UK, Royal Sofas
London, Royal Wardrobes London). Aap bas apni Pages ke hisaab se rows
badal / barha dein.

**Ek row = ek Page ka plan.** Columns ye hain:

| Column | Kya likhna hai |
|---|---|
| `page_name` | Connected Page ka naam, bilkul waisa jaisa Facebook par hai |
| `page_id` | Page ki numeric ID. Sirf tab likhein jab do Pages ka naam ek jaisa ho. Excel mein cell ko **Text** format rakhein, warna lambi ID kharab ho jati hai |
| `repeat` | Is row se kitni posts banani hain. `10` likha to 10 posts. Khaali = 1 |
| `caption` | Post ka text. `{location}` ki jagah har post ka area, `{page}` ki jagah Page ka naam, `{index}` ki jagah post number aa jayega. `{Beautiful\|Stylish\|Comfortable}` likha to har post par in mein se ek word chuna jayega, taake captions ek jaisi na lagein |
| `image_files` | Exact image naam, comma se alag: `sofa1.jpg, sofa2.jpg`. Ye naam ZIP ya Media Library ki images se match honay chahiye |
| `image_tag` | Ya phir ye: Media Library ka tag / ZIP ke folder ka naam, maslan `sofas`. Us tag ki saari images rotate hongi, aur har Page alag image se start karega |
| `images_per_post` | Har post mein kitni images (0 se 10). Khaali = 1 |
| `locations` | Areas comma se alag: `Camden Town, Brixton, Stratford`. Har post par agla area use hoga |
| `place_id` | Location **tag** ke liye numeric Facebook Place ID. Ek ID likhein ya comma se list, locations ke saath rotate hogi. Khaali chhoda to Settings mein saved location / Page default ki Place ID lagegi. ID dhoondne ke liye software mein Settings → Saved locations mein **Search Place ID** use karein, naam search karke result select karein |
| `cta` | Button: `none`, `message`, `whatsapp` ya `call`. **Khaali chhoda to har post par Get Messages khud lag jayega** |
| `phone` | WhatsApp / call number, maslan `+44 7529 661726` |
| `gap_seconds` | Ek Page ki posts ke darmiyan gap **seconds** mein. `10` matlab har post 10 second baad, `20` matlab 20 second, `60` matlab 1 minute. Jitna chahein likhein. Purani sheet ka `gap_minutes` bhi chalega (wo minute samjha jayega) |
| `start_time` | Pehli post kab jaye, format `2026-12-07 09:00`. Khaali chhoda to abhi start |

Extra columns hon to koi masla nahi, software ignore kar dega.
`page_name` ya `page_id` mein se ek lazmi hai.

### Teen tareeqay (teeno template mein sections A, B, C mein dikhaye gaye hain)

- **Section A, Repeat mode (shortcut, roz ka kaam):** ek row per Page,
  `repeat = 10`, `image_tag = sofas`, locations ki list. Software 10 alag
  posts bana dega, har post ka area aur image alag. 50 Pages ki sirf 50 rows.
- **Section B, Per-post mode:** har post ki apni row. `page_id` likhein,
  `repeat = 1`, aur har row mein us post ka apna caption, apna location aur
  apni image. Template mein Royal Sofas UK ki 10 rows misaal ke tor par di
  hain (post 1, post 2, ... post 10). Jab har post ka content aap khud tay
  karna chahein to ye mode use karein.
- **Section C, Exact mode:** `repeat = 1` aur `image_files` mein exact image
  naam. Jab kisi khaas product ki post karni ho.

Ek Page ke liye ek hi mode rakhein. Template as-is upload karein to teeno
sections chalengi, is liye jo mode nahi chahiye us ki rows delete kar dein.

Manual tareeqa bhi app mein maujood hai: **Create Batch** menu mein Page
select karein, us Page ki 10 posts ka content, locations aur images dein,
Get Messages select karein (wahan bhi yehi default hai), Run dabayein, phir
agle Page ke liye yehi dohrayein. Excel mode usi kaam ko ek hi file mein
saari Pages ke liye kar deta hai.

## Images kitni chahiye? 500 posts ke liye 500 images lazmi nahi

50 Pages x 10 posts = 500 posts roz, aur ek post mein 1, 2 ya 3 images ho
sakti hain. Is ka matlab ye nahi ke aap ko roz 500 nayi images chahiye.

- Library mein maslan **100 sofa images** hon to software unhein rotate kar
  dega. Har Page alag image se start karta hai, taake saari Pages ek hi din
  ek hi image na lagayein.
- **Ek Page par same image dobara nahi aayegi jab tak us Page ne poora pool
  use na kar liya ho.** 100 images aur roz 10 posts matlab ek Page par koi
  image 10 din tak repeat nahi hogi.
- Images per post 2 ya 3 rakhein to pool jaldi khatam hoga, is liye utni
  zyada images library mein rakhein.
- Agar pool posts se chhota ho to preview mein warning aa jayegi ke kuch
  images repeat hongi. Posts phir bhi chalengi, rukengi nahi.
- Zyada images = zyada variety = Facebook ki nazar mein kam spam risk.
  Caption mein `{a|b|c}` variants aur alag locations bhi yehi kaam karte hain.

## ZIP kaise banayein (sheet + images ek saath)

1. Computer par ek folder banayein, maslan `posting`.
2. Us mein apni sheet (`posts.xlsx`) rakhein.
3. Us ke andar `sofas` naam ka folder bana kar sofa images us mein daalein,
   `wardrobes` folder mein wardrobe images.
4. Poore `posting` folder par right click karke ZIP banayein.
5. Import page par woh ZIP upload karein.

Folder ka naam hi tag ban jayega, to sheet mein `image_tag = sofas` likhna
kaafi hai. Jo images pehle se Media Library mein hain woh dobara add nahi
hongi (duplicate khud skip ho jata hai).

Sirf sheet upload karni ho to `.xlsx` ya `.csv` seedha upload karein, images
Media Library se naam ya tag se match ho jayengi.

**PDF ya Word file nahi chalegi.** Un se rows reliably nahi parhi ja sakti,
is liye Excel/CSV hi sahi format hai.

## Upload, preview, Run

1. **Import** menu kholein, file select karein, **Preview check karein** dabayein.
2. Preview mein dikhega: total rows, kitni posts banengi, har Page ki kitni
   posts, pehli aur aakhri post ka waqt.
3. Agar kisi row mein masla ho (Page connected nahi, image nahi mili, ghalat
   cta) to woh row number ke saath laal rang mein dikhegi aur skip ho jayegi.
   Sahi rows phir bhi chal sakti hain. Warning wali rows chalti hain, sirf
   dhyaan dilaya jata hai.
4. Neeche har post ki list bhi dikhegi (Page, waqt, area, images, caption).
   Check karke **Run** dabayein.
5. Posts Queue mein chali jayengi. Wahan se Pause, Cancel aur failed posts ka
   Retry bilkul waisa hi hai jaisa Create Batch mein hota hai.

Preview se kuch post nahi hota. Posting sirf Run dabane ke baad start hoti hai,
aur jab tak queue chal rahi ho computer/server on rehna chahiye.

## Aam maslay

- **"Page connected nahi hai"** — us ID ko pehle connect karein, ya sheet mein
  Page ka naam bilkul waisa likhein jaisa Facebook par hai (extra space bhi
  masla kar sakta hai).
- **"image_tag ki koi image nahi"** — us tag se Media Library mein images
  upload karein, ya ZIP mein usi naam ka folder banayein.
- **"images nahi mili"** — `image_files` ke naam ZIP/Media Library ke naam se
  bilkul match honay chahiye, spelling check karein.
- **Do Pages ka naam ek jaisa** — un rows mein `page_id` likhein.
- **Posts boht jaldi ja rahi hain** — `gap_seconds` barha dein (maslan 60 ya 300).
  Ek hi caption/image har jagah repeat karne se Facebook spam samajh sakta
  hai, is liye caption mein `{a|b|c}` variants aur zyada images rakhein.
