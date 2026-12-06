// Regenerate the dummy import templates in public/templates/.
// Run: node scripts/make-templates.mjs   (or: npm run templates)
//
// MAIN SHEET "Posts" = per-post rows mode, the proper way:
//   EK ROW = EK POST. Har post ka caption alag, image alag, location alag,
//   same repeat nahi hota. 40 ready rows: 4 Pages x 10 posts.
//   User sirf apni images ko sofa-01.jpg ... sofa-20.jpg aur
//   wardrobe-01.jpg ... wardrobe-20.jpg naam de kar ZIP mein sheet ke
//   saath rakh de, ya Media Library mein upload kar de.
// Second sheet "Repeat mode (optional)" sirf shortcut misaal hai, software
// hamesha "Posts" sheet parhta hai, is liye wo sheet khud nahi chalegi.
import ExcelJS from "exceljs";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const OUT_DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "public", "templates");

const HEADERS = [
  "page_name", "caption", "image_files", "location",
  "place_id", "cta", "auto_comment", "comment_text", "phone", "gap_seconds",
];
const PHONE = "+44 7529 661726";

// 40 alag London micro-areas, har row ka area mukhtalif.
const AREAS = [
  "Camden Town", "Brixton", "Peckham", "Stratford", "Hackney Central",
  "Clapham", "Battersea", "Tottenham", "Wembley", "Ilford",
  "Angel Islington", "Canary Wharf", "Elephant and Castle", "Shepherd's Bush",
  "East Ham", "Barking", "Romford", "Greenwich", "Lewisham", "Shoreditch",
  "Whitechapel", "Tooting", "Acton", "Kilburn", "Finsbury Park",
  "Dalston", "Walthamstow", "City of London", "Hammersmith", "Ealing",
  "Croydon", "Wimbledon", "Richmond", "Putney", "Fulham",
  "Stoke Newington", "Wood Green", "Harrow", "Enfield", "Kensington",
];

// Har sofa post ka type, rang/fabric aur khaas baat alag hai, is liye
// 20 sofa captions ek dusre se bilkul mukhtalif hain.
const SOFAS = [
  ["2 SEATER SOFA", "compact grey fabric 2 seater", "chhote living room aur flat ke liye perfect size", "soft cushions ke saath roz ke istemal ke liye comfortable"],
  ["3 SEATER SOFA", "spacious 3 seater in soft chenille", "poori family ke baithne ke liye khuli aur araam deh seat", "mazboot frame aur premium foam cushions"],
  ["3+2 SOFA SET", "classic 3+2 sofa set in warm beige", "bare living room ko complete look dene wala set", "dono pieces matching fabric aur colour mein"],
  ["CORNER SOFA", "modern corner sofa in dark grey", "kamre ke kone ko behtareen tareeqay se use karein", "zyada seating, kam jagah mein"],
  ["U SHAPE SOFA", "luxury U shape sofa with deep seats", "movie night aur mehmanon ke liye shaandaar choice", "dono taraf chaise style araam"],
  ["VERONA SOFA", "Verona chenille sofa with scatter back cushions", "stylish design jo har ghar mein jachta hai", "naram chenille fabric, asaan safai"],
  ["DYLAN SOFA", "Dylan jumbo cord sofa in full grey", "jumbo cord ki garam aur naram feel", "mazboot baithak, roz ke istemal ke liye best"],
  ["CHESTERFIELD SOFA", "timeless Chesterfield sofa with buttoned back", "classic British style, har drawing room ki shaan", "gehri baithak aur oonche rolled arms"],
  ["1 SEATER ARMCHAIR", "cosy 1 seater armchair", "parhne aur chai peene ka apna khaas kona", "chhoti jagah mein bhi asani se fit"],
  ["SOFA BED", "practical sofa bed for guests", "din mein sofa, raat mein araam deh bed", "mehmanon ke liye alag bed ki zaroorat nahi"],
  ["RECLINER SOFA", "relaxing recliner sofa", "pair phaila kar araam karne ke liye best", "smooth recline mechanism ke saath"],
  ["VELVET SOFA", "elegant velvet sofa in rich colour", "living room ko premium aur royal look dein", "makhmali naram fabric, chamakdaar finish"],
  ["CHENILLE SOFA", "soft chenille fabric sofa", "naram aur garam fabric, sardiyon ke liye perfect", "family ke rozana istemal ke liye mazboot"],
  ["JUMBO CORD SOFA", "full jumbo cord sofa set", "gehri cord lines ke saath modern look", "cushions naram bhi, support bhi pura"],
  ["SCATTER BACK SOFA", "scatter back sofa with colourful cushions", "cushions badal kar look asani se change karein", "araam deh peeche ki support"],
  ["FULL BACK SOFA", "full back sofa with firm support", "kamar ko pura sahara, lambay waqt baithne ke liye best", "saaf suthra seedha design"],
  ["L SHAPE SOFA", "L shape sofa with chaise end", "pair phailane ki jagah ke saath zyada seating", "open plan living room ke liye ideal"],
  ["CHAISE SOFA", "chaise lounge style sofa", "lait kar araam karne walon ke liye khaas", "stylish aur araam deh dono"],
  ["FABRIC SOFA SET", "everyday fabric sofa set in neutral tone", "har rang ki deewaron ke saath match ho jata hai", "bachon aur family ke liye practical choice"],
  ["LEATHER LOOK SOFA", "smart leather look sofa", "saaf karna asaan, look bilkul premium", "modern ghar ke liye saaf suthra style"],
];

const WARDROBES = [
  ["2 DOOR WARDROBE", "compact 2 door wardrobe", "chhote bedroom ke liye perfect size", "andar hanging rail aur shelf dono"],
  ["3 DOOR WARDROBE", "spacious 3 door wardrobe", "kapron ke liye zyada jagah, saaf suthra design", "mazboot darwazay aur smooth hinges"],
  ["4 DOOR WARDROBE", "large 4 door wardrobe", "poori family ke kapre ek hi jagah", "hanging aur folded kapron ke alag hisse"],
  ["5 DOOR WARDROBE", "extra large 5 door wardrobe", "bare bedroom ke liye shaandaar storage", "har cheez apni jagah par, kamra saaf"],
  ["6 DOOR WARDROBE", "grand 6 door wardrobe", "sab se zyada storage chahiye to yehi best hai", "lambay kapre aur boxes sab ke liye jagah"],
  ["SLIDING DOOR WARDROBE", "modern sliding door wardrobe", "darwaza khulne ki jagah nahi chahiye, chhote kamre ke liye best", "smooth sliding track ke saath"],
  ["MIRRORED WARDROBE", "mirrored wardrobe with full length mirror", "tayyar hone ke liye alag mirror ki zaroorat nahi", "kamra bara aur roshan lagta hai"],
  ["SLIDING WARDROBE WITH MIRROR", "sliding wardrobe with mirror panels", "jagah bhi bache, mirror bhi mil jaye", "modern look, asaan istemal"],
  ["HINGED DOOR WARDROBE", "classic hinged door wardrobe", "saare darwazay ek saath khol kar sab nazar aata hai", "mazboot aur dairpa design"],
  ["WARDROBE WITH DRAWERS", "wardrobe with built in drawers", "chhoti cheezon ke liye alag drawers", "kapre aur samaan dono sambhal kar rakhein"],
  ["CORNER WARDROBE", "corner wardrobe for unused space", "kamre ka kona bhi kaam aa jayega", "zyada storage, kam jagah mein"],
  ["WHITE GLOSS WARDROBE", "white gloss wardrobe with shiny finish", "kamra roshan aur saaf lagta hai", "modern bedroom ke liye best look"],
  ["GREY WARDROBE", "stylish grey wardrobe", "aaj kal ka sab se pasandeeda rang", "har bedroom colour ke saath match"],
  ["OAK EFFECT WARDROBE", "oak effect wooden wardrobe", "lakri jaisi garam feel, mazboot finish", "classic ghar ke liye perfect"],
  ["WALNUT WARDROBE", "rich walnut colour wardrobe", "gehra rang, premium look", "bedroom ko shaandaar bana dein"],
  ["BLACK WARDROBE", "bold black wardrobe", "modern aur stylish pasand walon ke liye", "saaf lines, mazboot body"],
  ["WARDROBE WITH LIGHTS", "wardrobe with built in lights", "andar ki roshni se kapre asani se milte hain", "raat ko bhi sab saaf nazar aata hai"],
  ["FULL MIRROR WARDROBE", "full mirror front wardrobe", "poora darwaza mirror, kamra dugna bara lage", "tayyar hone ke liye behtareen"],
  ["3 DOOR MIRROR WARDROBE", "3 door wardrobe with centre mirror", "storage bhi, mirror bhi, ek saath", "roz ke istemal ke liye practical"],
  ["2 DOOR SLIDING WARDROBE", "2 door sliding wardrobe", "chhote bedroom ke liye jagah bachane wala design", "asani se slide hone walay darwazay"],
];

// Delivery / COD / closing lines bhi rotate hoti hain taake har caption
// ka pura text dusri se alag ho. Koi price nahi, koi website link nahi.
const DELIVERY_LINES = [
  "🚚 FREE delivery all over the UK, Ireland and Scotland",
  "🚚 Free UK delivery, seedha aap ke ghar tak",
  "🚚 Delivery bilkul free hai, poore UK mein",
  "🚚 Hum free delivery dete hain, UK ke har sheher mein",
];
const COD_LINES = [
  "💷 Cash on delivery, pehle product check karein phir payment karein",
  "💷 COD available hai, inspect first then pay",
  "💷 Paisay tab dein jab product ghar pohanch jaye aur check kar lein",
  "💷 Cash on delivery ki sahulat, pehle tasalli phir payment",
];
const CLOSING_LINES = [
  "🏡 Apne ghar ko naya look dein, aaj hi order karein",
  "❤️ Quality aur araam dono ek saath",
  "✨ Limited stock hai, jaldi rabta karein",
  "🏡 Ghar baithe order karein, baqi hum sambhal lenge",
];
const HASHTAGS = [
  "#SofaUK #FurnitureUK #CashOnDelivery #FreeDeliveryUK",
  "#WardrobeUK #BedroomFurniture #CashOnDelivery #FreeDeliveryUK",
  "#HomeFurniture #LondonFurniture #COD #FreeDelivery",
  "#UKHomes #FurnitureSale #CashOnDelivery #HomeDecorUK",
];

function sofaCaption(i, area) {
  const [title, what, line1, line2] = SOFAS[i];
  return [
    `🛋️ ${title} AVAILABLE IN ${area.toUpperCase()} ❤️`,
    `✨ ${what[0].toUpperCase() + what.slice(1)}, ab ${area} mein bhi dastiyab hai.`,
    `❤️ ${line1[0].toUpperCase() + line1.slice(1)}`,
    `✨ ${line2[0].toUpperCase() + line2.slice(1)}`,
    DELIVERY_LINES[i % DELIVERY_LINES.length],
    COD_LINES[i % COD_LINES.length],
    `📍 Serving ${area} aur aas paas ke tamam areas`,
    CLOSING_LINES[i % CLOSING_LINES.length],
    `📲 Call / WhatsApp ${PHONE}`,
    HASHTAGS[i % 2 === 0 ? 0 : 2],
  ].join("\n");
}

function wardrobeCaption(i, area) {
  const [title, what, line1, line2] = WARDROBES[i];
  return [
    `✨ ${title} AVAILABLE IN ${area.toUpperCase()} ❤️`,
    `🏡 ${what[0].toUpperCase() + what.slice(1)}, ab ${area} mein bhi mil raha hai.`,
    `❤️ ${line1[0].toUpperCase() + line1.slice(1)}`,
    `✨ ${line2[0].toUpperCase() + line2.slice(1)}`,
    DELIVERY_LINES[(i + 1) % DELIVERY_LINES.length],
    COD_LINES[(i + 1) % COD_LINES.length],
    `📍 Serving ${area} aur aas paas ke tamam areas`,
    CLOSING_LINES[(i + 1) % CLOSING_LINES.length],
    `📲 Call / WhatsApp ${PHONE}`,
    HASHTAGS[i % 2 === 0 ? 1 : 3],
  ].join("\n");
}

// 4 Pages x 10 posts. Sofa Pages ko sofa-01..sofa-20, wardrobe Pages ko
// wardrobe-01..wardrobe-20. Har image aur har caption sirf ek dafa.
const PAGES = [
  { name: "Royal Sofas UK", kind: "sofa", start: 0 },
  { name: "Royal Wardrobes UK", kind: "wardrobe", start: 0 },
  { name: "Royal Sofas London", kind: "sofa", start: 10 },
  { name: "Royal Wardrobes London", kind: "wardrobe", start: 10 },
];

const ROWS = [];
PAGES.forEach((page, p) => {
  for (let k = 0; k < 10; k++) {
    const n = page.start + k; // 0..19 within kind
    const area = AREAS[p * 10 + k];
    const caption = page.kind === "sofa" ? sofaCaption(n, area) : wardrobeCaption(n, area);
    const image = `${page.kind}-${String(n + 1).padStart(2, "0")}.jpg`;
    // place_id khaali = Settings wali saved Place ID lagegi.
    // cta khaali rehta hai (button API se nahi lagta); auto_comment yes =
    // har post par pehla comment m.me + WhatsApp link ke saath khud lagega.
    // comment_text sirf pehli row mein: sab posts par yehi comment hoga.
    const commentText = ROWS.length === 0
      ? "🛋️ Pasand aaya? Abhi order karein, Free UK Delivery + Cash on Delivery, pehle check karein phir pay karein! 📲 WhatsApp: {whatsapp} · Messenger: {messenger}"
      : "";
    ROWS.push([page.name, caption, image, area, "", "", "yes", commentText, PHONE, 20]);
  }
});

// --- Self-check: template kabhi repeat ke saath na bane ---
const uniq = (arr) => new Set(arr.map((s) => String(s).trim().toLowerCase())).size;
console.assert(ROWS.length === 40, "40 rows honi chahiye");
console.assert(uniq(ROWS.map((r) => r[1])) === 40, "har caption alag hona chahiye");
console.assert(uniq(ROWS.map((r) => r[2])) === 40, "har image alag honi chahiye");
console.assert(uniq(ROWS.map((r) => r[3])) === 40, "har location alag hona chahiye");
for (const r of ROWS) {
  console.assert(!r[1].includes("—") && !r[1].includes("–"), "em dash nahi hona chahiye");
  console.assert(!/£|\$|https?:|www\./i.test(r[1]), "price ya website link nahi hona chahiye");
}

const GUIDE = [
  ["Column", "Is mein kya likhna hai"],
  ["SAB SE ZAROORI BAAT", "EK ROW = EK POST. Har post ka caption alag, image alag, location alag. Same caption ya same image repeat na karein. Preview mein duplicate ho to software warning de dega."],
  ["page_name", "Connected Page ka naam, bilkul waisa jaisa Facebook par hai. Maslan: Royal Sofas UK. (Do Pages ka naam ek jaisa ho to page_id column add karke numeric ID likhein.)"],
  ["caption", "Us ek post ka pura text. Har row ka caption dusri rows se alag likhein. Chahen to {location} likhein, software us ki jagah us row ka area daal dega."],
  ["image_files", "Us post ki image ka exact naam. Maslan: sofa-01.jpg. Har row ki image alag rakhein. Ek post mein 2-3 images chahiye hon to comma se naam likhein: sofa-01.jpg, sofa-02.jpg. Ye naam ZIP wali images ya Media Library wali images se bilkul match honay chahiye."],
  ["location", "Us post ka ek area. Maslan: Camden Town. Har row mein alag area likhein."],
  ["place_id", "Location TAG ke liye numeric Facebook Place ID. Khaali chhoda to Settings mein saved location ki Place ID lagegi. ID software mein Settings -> Saved locations mein Search Place ID se mil jayegi."],
  ["cta", "none rakhein. Get Messages button Facebook API se post par nahi lagta, aur Page ka action button feed post par show nahi hota."],
  ["auto_comment", "yes ya khaali = post publish hote hi pehla comment khud lagega: Message karein m.me link ke saath, phone diya ho to WhatsApp link bhi. no = comment nahi lagega."],
  ["comment_text", "Apna comment text. Pehli row mein likh dein to sab posts par yehi comment hoga; kisi row mein alag likha ho to us post par wohi lagega. Khaali = Settings/default comment. {whatsapp} {messenger} {page} {location} placeholders chalte hain."],
  ["phone", "Call / WhatsApp number. Maslan: +44 7529 661726"],
  ["gap_seconds", "Ek Page ki do posts ke darmiyan gap seconds mein. 20 matlab 20 second, 60 matlab 1 minute."],
  ["", ""],
  ["ZIP kaise banayein", "Ek folder banayein. Us mein ye sheet rakhein aur saari images (sofa-01.jpg ... sofa-20.jpg, wardrobe-01.jpg ... wardrobe-20.jpg) bhi usi folder mein rakhein, ya images naam ke folder mein. Image ke naam sheet ke image_files se bilkul match honay chahiye. Phir poore folder ko zip karke Import page par upload karein."],
  ["Zyada Pages / zyada posts", "Rows copy karke barha dein, lekin har nayi row ka caption, image aur location badal dein. Maslan 50 Pages x 10 posts = 500 rows, har row alag caption aur alag image ke saath."],
  ["Repeat mode (optional)", "Dusri sheet mein shortcut misaal hai: ek row, repeat=10, image_tag se rotation. Us mein captions milti julti ho sakti hain, is liye proper tareeqa yehi Posts sheet hai. Software hamesha Posts sheet parhta hai."],
  ["Zaroori", "Sheet upload karne se pehle woh IDs software mein connect honay chahiye jin ke Pages sheet mein likhe hain, warna preview mein woh rows skip ho jayengi."],
];

// Optional shortcut example, alag sheet mein. Software "Posts" sheet hi
// parhta hai, ye sheet upload par khud nahi chalegi.
const REPEAT_HEADERS = ["page_name", "repeat", "caption", "image_tag", "locations", "cta", "phone", "gap_seconds"];
const REPEAT_ROWS = [
  ["Royal Sofas UK", 10,
    ["🛋️ {Beautiful|Stylish|Comfortable} sofas now available in {location}! ❤️",
     "🚚 FREE delivery anywhere in the UK",
     "💷 Cash on delivery, inspect first then pay",
     `📲 Call / WhatsApp ${PHONE}`].join("\n"),
    "sofas", "Camden Town, Brixton, Stratford, Hackney Central, Peckham", "", PHONE, 20],
  ["Royal Wardrobes UK", 10,
    ["✨ {Beautiful|Stylish|Spacious} wardrobes now available in {location}! ❤️",
     "🚚 FREE delivery anywhere in the UK",
     "💷 Cash on delivery, inspect first then pay",
     `📲 Call / WhatsApp ${PHONE}`].join("\n"),
    "wardrobes", "Camden Town, Brixton, Stratford, Hackney Central, Peckham", "", PHONE, 20],
];

fs.mkdirSync(OUT_DIR, { recursive: true });

// --- XLSX ---
const wb = new ExcelJS.Workbook();
const ws = wb.addWorksheet("Posts");
ws.addRow(HEADERS);
for (const row of ROWS) ws.addRow(row);
ws.getRow(1).font = { bold: true, color: { argb: "FFFFFFFF" } };
ws.getRow(1).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF1877F2" } };
ws.views = [{ state: "frozen", ySplit: 1 }];
ws.autoFilter = { from: "A1", to: `J${ROWS.length + 1}` };
[24, 70, 22, 22, 16, 10, 14, 50, 18, 13].forEach((w, i) => (ws.getColumn(i + 1).width = w));
for (let r = 2; r <= ROWS.length + 1; r++) {
  ws.getRow(r).height = 150;
  ws.getRow(r).alignment = { vertical: "top", wrapText: true };
}

const guide = wb.addWorksheet("Guide");
for (const row of GUIDE) guide.addRow(row);
guide.getRow(1).font = { bold: true, color: { argb: "FFFFFFFF" } };
guide.getRow(1).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF1877F2" } };
guide.getColumn(1).width = 26;
guide.getColumn(2).width = 115;
for (let r = 2; r <= GUIDE.length; r++) {
  guide.getRow(r).height = 48;
  guide.getRow(r).alignment = { vertical: "top", wrapText: true };
}

const rep = wb.addWorksheet("Repeat mode (optional)");
rep.addRow(REPEAT_HEADERS);
for (const row of REPEAT_ROWS) rep.addRow(row);
rep.getRow(1).font = { bold: true, color: { argb: "FFFFFFFF" } };
rep.getRow(1).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF64748B" } };
[24, 10, 60, 16, 50, 10, 18, 13].forEach((w, i) => (rep.getColumn(i + 1).width = w));
for (let r = 2; r <= REPEAT_ROWS.length + 1; r++) {
  rep.getRow(r).height = 90;
  rep.getRow(r).alignment = { vertical: "top", wrapText: true };
}
await wb.xlsx.writeFile(path.join(OUT_DIR, "fb-posting-template.xlsx"));

// --- CSV (main Posts sheet ka mirror) ---
const esc = (v) => {
  const s = String(v ?? "");
  return /[",\n]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s;
};
const csv = [HEADERS, ...ROWS].map((r) => r.map(esc).join(",")).join("\r\n") + "\r\n";
fs.writeFileSync(path.join(OUT_DIR, "fb-posting-template.csv"), csv, "utf8");

console.log(`Templates written to ${OUT_DIR} (${ROWS.length} unique per-post rows)`);
