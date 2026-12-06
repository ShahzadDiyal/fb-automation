# Meta Keys Setup — Step by Step (Roman Urdu)

Ye software **complete hai aur bina keys ke bhi local par chalta hai** (sab menus
khulte hain). Sirf Facebook ID connect karne aur posting ke liye aapki apni
**Meta App ID** aur **App Secret** chahiye. Ye keys aap khud apne browser se
lenge — kisi ko bhejni nahi hain, chat mein paste nahi karni.

Total time: pehli dafa taqreeban 10–15 minute.

---

## Step 0 — Tayyari

- Browser mein us **main Facebook ID** se login karein jis se aap Pages manage
  karte hain. Agar koi ID checkpoint/lock hai to pehle usay apne phone/device
  se unlock karein, warna wo ID connect nahi hogi.
- Project folder khula rakhein, taake keys milte hi laga saken.

## Step 1 — Meta app banayein

1. Browser mein kholein: **https://developers.facebook.com**
2. Upar right side par **My Apps** par click karein.
3. **Create App** button dabayein.
4. **Use cases** wali screen par left filter mein **All** ya
   **Content management** select karke ye use case tick karein:
   **Manage everything on your Page**
   **Yehi sab se zaroori step hai.** Sirf "Facebook Login" wala use case
   select karne se Page permissions nahi milti, login par
   **Invalid Scopes** error aata hai, aur baad mein Page wala use case us
   app mein add bhi nahi hota (sirf Ads wala show hota hai). Agar app galat
   use case par ban gayi hai to nayi app banani hogi.
5. **App name** likhein, masalan: `Royal Page Poster`
6. **App contact email** apni email likhein.
7. **Create app** dabayein. Facebook dobara password maang sakta hai — apna
   password likh kar confirm karein.

Ab aap app ke dashboard par honge. Left side par menu hoga.

## Step 2 — Facebook Login product add karein

1. Dashboard par **Add products to your app** mein **Facebook Login** dhoondein
   → **Set up** dabayein.
   (Agar Facebook Login pehle se left menu mein hai, to ye step skip karein.)
2. Agar platform poochhe to **Web** select karein aur site URL mein likhein:
   `http://localhost:3000` → **Save** / **Continue**.
   Baqi quickstart steps skip kar sakte hain (code copy karne ki zaroorat nahi).

## Step 3 — Redirect URI lagayein (bohat zaroori)

1. Left menu mein **Facebook Login → Settings** kholein.
2. Ye dono options **ON** rakhein:
   - **Client OAuth Login**
   - **Web OAuth Login**
3. **Valid OAuth Redirect URIs** wale box mein bilkul yehi line paste karein
   (aik bhi character idhar udhar na ho):

   ```
   http://localhost:3000/api/auth/facebook/callback
   ```

4. Neeche **Save Changes** dabayein.

> Note: Jab software kabhi asal domain par chalega (masalan
> `https://poster.example.com`), to yahan aik aur line add karni hogi:
> `https://poster.example.com/api/auth/facebook/callback`
> aur `.env.local` mein `NEXT_PUBLIC_APP_URL=https://poster.example.com`
> likhna hoga. Local par is ki zaroorat nahi.

## Step 3B — Page permissions add karein (Invalid Scopes wala error)

Agar ID connect karte waqt **"Invalid Scopes: pages_show_list,
pages_read_engagement, pages_manage_posts"** aaye, to is ka matlab hai ye
teen permissions app mein add nahi hain. Sirf Facebook Login use case select
karna kafi nahi hota. Ye karein:

1. Agar app **Manage everything on your Page** use case par bani hai, to
   seedha step 3 par jayein.
2. Agar app sirf **Facebook Login** use case par bani hai, to us mein Page
   wala use case add nahi hoga (Add more use cases mein sirf Ads wala
   show hoga). **My Apps → Create App** se nayi app banayein aur Step 1 ke
   mutabiq **Manage everything on your Page** select karein, phir is guide
   ke Step 2 (Facebook Login) aur Step 3 (Redirect URI) nayi app par
   dobara karein, aur nayi App ID/Secret software mein lagayein.
3. Use case par **Customize** → **Permissions and features** mein in sab
   ke samne **Add** dabayein, jab tak sab **Added / Ready for testing**
   na show hon:
   - `pages_show_list`
   - `pages_read_engagement`
   - `pages_manage_posts`
   - `pages_messaging`
   - `pages_manage_engagement` (har post par **message comment** ke liye
     lazmi hai: post publish hote hi pehla comment m.me + WhatsApp link
     ke saath khud lagta hai. Get Messages button API se nahi lagta aur
     Page ka action button feed post par show nahi hota, is liye yehi
     comment customer ko message karne ka raasta deta hai)
   - `business_management` (business portfolio wale Pages ke liye)
4. Save karein. Apni aur Tester IDs ke liye Development mode mein App Review
   ki zaroorat nahi.
5. Software mein **Facebook Accounts → Connect** dobara karein aur permission
   screen par saari permissions tick rehne dein. **Jo IDs pehle se connect
   hain, unhein bhi ek dafa Reconnect karna hoga**, warna un ke purane
   token mein `pages_manage_engagement` nahi hoga aur har post par
   message comment nahi lagega (post phir bhi publish ho jayegi, History
   mein warning aa jayegi).

## Step 4 — App ID aur App Secret lein

1. Left menu mein **App settings → Basic** kholein.
2. Wahan do cheezein milengi:
   - **App ID** — sirf numbers honge, masalan `1234567890123456`
   - **App Secret** — **Show** button dabane par nazar aayega
     (password dobara maang sakta hai)
3. Dono copy kar lein. **App Secret kisi ko na bhejein, chat/WhatsApp/GitHub
   par paste na karein.** Ye sirf apne computer par software mein lagega.

## Step 5 — Baqi IDs ko Tester banayein

Software Development mode mein hoga, is liye sirf wohi IDs connect hongi jin ka
app mein role hoga. Har us ID ke liye jo connect karni hai:

1. Left menu mein **App roles → Roles** kholein.
2. **Add People** dabayein.
3. Role mein **Tester** select karein (Developer bhi chalega).
4. Us ID ka Facebook username ya email likh kar add karein.
5. Phir **us ID se login karke invite accept karein**
   (Facebook notifications mein, ya https://developers.facebook.com/requests
   par). Accept kiye baghair wo ID connect nahi hogi.

Main ID (jis se app banayi) pehle se Admin hai — usay add karne ki zaroorat nahi.

## Step 6 — Permissions samajh lein

ID connect karte waqt Facebook ye permissions maangega, sab **Allow** karni
hain:

| Permission | Kaam |
|---|---|
| `pages_show_list` | ID ke tamam Pages ki list lena |
| `pages_read_engagement` | Page ki basic maloomat parhna |
| `pages_manage_posts` | Page par post publish karna |
| `pages_messaging` | Messenger se mutalliq permission |
| `pages_manage_engagement` | Har post par message comment (m.me + WhatsApp link) lagana |
| `business_management` | Business portfolio wale Pages lena |

**App Review note:** Jab tak sirf aapki apni IDs (Admin/Tester) connect hoti
hain, App Review ki zaroorat **nahi**. Agar kabhi aisi ID connect karni ho jo
app ki Tester na ho, ya software dusre logon ko dena ho, to app ko **Live**
karna hoga aur **App Review → Permissions and features** mein
`pages_manage_posts` ke liye **Advanced Access** lena hoga (screencast, privacy
policy URL aur data deletion URL maangta hai). Abhi ke liye ye step nahi hai.

## Step 7 — Software local par chalayein

Project folder mein terminal/PowerShell kholein:

```powershell
cd fb-page-poster-api
npm install
```

Pehli dafa `.env.local` file banayein (`.env.example` ki copy):

```powershell
copy .env.example .env.local
```

Phir encryption key banayein:

```powershell
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Jo lambi si line nikle, wo `.env.local` mein is tarah likh dein:

```
ENCRYPTION_KEY=wo-lambi-line-yahan
```

Phir software chalayein:

```powershell
npm run dev
```

Browser mein kholein: **http://localhost:3000**

## Step 8 — Keys software mein lagayein (do tareeqay, aik chunein)

**Tareeqa A — Settings page se (asaan):**

1. http://localhost:3000/settings kholein.
2. **App ID** aur **App Secret** paste karein.
3. **Save all settings** dabayein. Secret encrypted save ho jayega aur dobara
   screen par nazar nahi aayega. Restart ki zaroorat nahi.

**Tareeqa B — `.env.local` file se:**

`.env.local` mein ye lines likh dein, phir `npm run dev` band karke dobara
chalayein:

```
META_APP_ID=aapki-app-id
META_APP_SECRET=aapka-app-secret
```

## Step 9 — Pehli ID connect karein aur test karein

1. **Facebook Accounts** page kholein → **Connect Facebook ID** dabayein.
2. Facebook login khulega — us ID se login karein aur saari permissions
   **Allow** karein.
3. Wapas software mein aa jayenge aur us ID ke tamam Pages khud sync ho
   jayenge. **Pages** menu mein check kar lein.
4. Dusri ID ke liye: dobara **Connect Facebook ID** dabayein. Facebook login
   dobara maangega (software `auth_type=reauthenticate` bhejta hai), doosri ID
   se login kar lein — pehli ID logout karne ki zaroorat nahi, chahein to alag
   Chrome profile ya incognito window bhi use kar sakte hain. Har ID ka token
   alag software mein save ho jata hai, password kabhi save nahi hota, aur
   connect ke baad browser se Facebook logout kar sakte hain — posting chalti
   rahe gi, browser khula rakhna zaroori nahi.
5. **Pehla test chhota rakhein:** Media Library mein 1 image upload karein,
   Create Batch mein 1 Page par sirf **1 post** banayein (apni location + CTA
   ke saath), **Create Queue** dabayein (is se sirf queue banegi), phir Queue
   page par **Run queue** dabayein, aur History mein result/link check karein.
   Yaad rakhein: queue banane se posting khud start nahi hoti, Run queue
   dabana lazmi hai. Location likhte hi worldwide suggestions aayengi
   (saved + built-in list + map); "Tag ready" wali select karein to Place
   ID khud bhar jayegi. "Sab posts par yehi location lagao" tick karne se
   ek hi location sab posts par lagegi.
   Sab theek ho to phir full batch (masalan 10 posts per Page) chalayein.

---

## Agar masla aaye

| Error / masla | Hal |
|---|---|
| "URL blocked" / redirect URI mismatch | Step 3 wali line dobara check karein — bilkul `http://localhost:3000/api/auth/facebook/callback` honi chahiye, aakhir mein slash na ho. Save Changes dabana na bhoolein. |
| ID connect nahi hoti / "app not set up" | Wo ID app ki Tester nahi hai ya invite accept nahi kiya. Step 5 dobara karein. |
| Permission denied | Connect karte waqt saari permissions Allow karein. Agar pehle mana kar diya tha to Facebook Settings → Apps and websites se app remove karke dobara connect karein. |
| Checkpoint / ID lock | Us ID ko pehle apne phone/device par Facebook app se unlock karein, phir software mein Reconnect karein. |
| Token expired (taqreeban 60 din baad) | Facebook Accounts mein us ID par **Reconnect** dabayein aur dobara login karein. |
| Post ho gayi lekin Get Messages/WhatsApp button nahi aaya | Ye Facebook API ki limit hai — History mein warning likhi hogi. Caption mein WhatsApp number hi reliable tareeqa hai. |
| Location tag nahi laga | Tag ke liye numeric **Place ID** chahiye, sirf naam caption mein aata hai. Naam likh kar **Tag ready** suggestion select karein, ya Place ID haath se likh kar Settings mein save karein. Excel mein `place_id` column bhi use ho sakta hai. Facebook ki place search band hai (error 2069030), Reconnect se theek nahi hoti. |

## Yaad rakhein

- **Marketplace listings** is software se nahi hongi — Facebook us ke liye
  official API nahi deta. Ye sirf **Facebook Pages** ke liye hai.
- Posts ke darmiyan **gap seconds mein** aap khud select karte hain
  (10 sec, 20 sec, 1 min ya custom), frontend se ya sheet ke `gap_seconds`
  column se. Boht chhota gap restriction ka risk barha deta hai.
- `.env.local`, `data/` aur `uploads/` kabhi GitHub par upload na karein —
  in mein aapke tokens hote hain (ye pehle se `.gitignore` mein hain).

## "Is at <Place>" + Send message wala format

Post aisi dikhni chahiye: Page naam ke saath "is at Bradford United Kindom"
aur photo ke neeche **Send message** button. Is ke liye:
1. Send message button Facebook API se post par nahi lagta. Har Page par ek dafa Send message action button on kar dein, phir har post mein select nahi karna pare ga.
2. Location worldwide ho sakti hai. Naam likhte hi suggestions aayengi
   (saved locations + built-in list + map). **Tag ready** wali select
   karein, **Save all settings**. Map wali se sirf naam bharta hai; tag ke
   liye Place ID haath se likh kar ek dafa save kar dein.
3. CTA `none` rakhein (API par button nahi lagta, Page button use karein).
4. Sirf **1 post test** karein, phir **History** mein verification line dekhein:
   `Location: … ✓` aaye to batch chalayein (button Page par on rakhein).
- Location ke liye sirf naam likhna aksar kaafi hai: software saved
  locations aur built-in worldwide directory se Place ID laga deta hai.
  Jo jagah list mein na ho, us ki Place ID ek dafa haath se Settings mein
  save kar dein, phir woh suggestion mein bhi aayegi.
