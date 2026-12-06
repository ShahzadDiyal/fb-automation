// Regenerate the dummy import templates in public/templates/.
// Run: node scripts/make-templates.mjs
import ExcelJS from "exceljs";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const OUT_DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "public", "templates");

// "section" is only a label for humans; the software ignores extra columns.
const HEADERS = [
  "section", "page_name", "page_id", "repeat", "caption", "image_files",
  "image_tag", "images_per_post", "locations", "place_id", "cta", "phone", "gap_seconds",
  "start_time",
];

const LOCATIONS =
  "Camden Town, Brixton, Stratford, Hackney Central, Peckham, Wembley, Ilford, Greenwich, Tooting, Acton";
const PHONE = "+44 7529 661726";

const SOFA_CAPTION = [
  "🛋️ {Beautiful|Stylish|Comfortable} sofas now available in {location}! ❤️",
  "✨ 2 seater, 3 seater and 3+2 sofa sets in many colours",
  "🚚 FREE delivery anywhere in the UK",
  "💷 Cash on delivery, inspect first then pay",
  "🏡 Perfect for your living room",
  `📲 Call / WhatsApp ${PHONE}`,
].join("\n");

const WARDROBE_CAPTION = [
  "✨ {Beautiful|Stylish|Spacious} wardrobes now available in {location}! ❤️",
  "🪞 2 door, 3 door, 4 door, sliding and mirrored wardrobes",
  "🚚 FREE delivery anywhere in the UK",
  "💷 Cash on delivery, inspect first then pay",
  "🏡 Perfect for your bedroom",
  `📲 Call / WhatsApp ${PHONE}`,
].join("\n");

// Dummy example rows, three sections in one sheet. Use ONE mode for a Page
// and delete the other sections' rows for that Page, warna dono chalengi.
// Section A (repeat shortcut): one row per Page, repeat=10 (4 x 10 = 40 posts).
// Section B (per-post mode): 10 rows for one Page, page_id ke saath, har post
//   ka apna caption, location aur image. cta khaali hai, matlab Get Messages.
// Section C (exact mode): repeat=1, specific image filenames.
const AREAS = LOCATIONS.split(", ");
const SOFA_TYPES = [
  "2 seater sofa", "3 seater sofa", "3+2 sofa set", "corner sofa",
  "U shape sofa", "Chesterfield sofa", "Verona sofa", "Dylan sofa",
  "fabric sofa", "velvet sofa",
];
const perPostRows = SOFA_TYPES.map((type, i) => [
  "B: Per-post mode",
  "Royal Sofas UK",
  "61597175280707", // Royal Sofas UK Page ID (dummy misaal, apni Page ID likhein)
  1,
  [
    `🛋️ ${type[0].toUpperCase() + type.slice(1)} available in {location}! ❤️`,
    "🚚 FREE delivery anywhere in the UK",
    "💷 Cash on delivery, inspect first then pay",
    `📲 Call / WhatsApp ${PHONE}`,
  ].join("\n"),
  i === 2 ? "sofa-03a.jpg, sofa-03b.jpg" : `sofa-${String(i + 1).padStart(2, "0")}.jpg`,
  "",
  i === 2 ? 2 : 1, // ek post mein 2 images ki misaal (1, 2 ya 3 ho sakti hain)
  AREAS[i],
  "", // place_id khaali = Settings wali saved Place ID lagegi
  "", // cta khaali = Get Messages khud lag jayega
  PHONE,
  20,
  "",
]);

const ROWS = [
  ["A: Repeat mode", "Royal Sofas UK", "", 10, SOFA_CAPTION, "", "sofas", 1, LOCATIONS, "", "message", PHONE, 20, ""],
  ["A: Repeat mode", "Royal Wardrobes UK", "", 10, WARDROBE_CAPTION, "", "wardrobes", 1, LOCATIONS, "", "message", PHONE, 20, ""],
  ["A: Repeat mode", "Royal Sofas London", "", 10, SOFA_CAPTION, "", "sofas", 1, LOCATIONS, "", "message", PHONE, 20, ""],
  ["A: Repeat mode", "Royal Wardrobes London", "", 10, WARDROBE_CAPTION, "", "wardrobes", 1, LOCATIONS, "", "message", PHONE, 20, ""],
  ...perPostRows,
  [
    "C: Exact mode", "Royal Sofas UK", "", 1,
    [
      "🛋️ Grey fabric 3+2 sofa set available in {location}! ❤️",
      "🚚 FREE delivery anywhere in the UK",
      "💷 Cash on delivery, inspect first then pay",
      `📲 Call / WhatsApp ${PHONE}`,
    ].join("\n"),
    "sofa-grey-3-seater.jpg, sofa-grey-2-seater.jpg", "", 2,
    "Camden Town", "", "whatsapp", PHONE, 20, "",
  ],
  [
    "C: Exact mode", "Royal Wardrobes London", "", 1,
    [
      "✨ Sliding door wardrobe with mirror available in {location}! ❤️",
      "🚚 FREE delivery anywhere in the UK",
      "💷 Cash on delivery, inspect first then pay",
      `📲 Call / WhatsApp ${PHONE}`,
    ].join("\n"),
    "wardrobe-sliding-mirror.jpg", "", 1,
    "Brixton", "", "message", PHONE, 20, "",
  ],
  [
    "C: Exact mode", "Royal Sofas London", "", 1,
    [
      "🛋️ Verona U shape sofa available in {location}! ❤️",
      "🚚 FREE delivery anywhere in the UK",
      "💷 Cash on delivery, inspect first then pay",
      `📲 Call / WhatsApp ${PHONE}`,
    ].join("\n"),
    "verona-u-shape-sofa.jpg", "", 1,
    "Stratford", "", "message", PHONE, 20, "",
  ],
];

const GUIDE = [
  ["Column", "Is mein kya likhna hai"],
  ["page_name", "Connected Page ka naam, bilkul waisa jaisa Facebook par hai. Maslan: Royal Sofas UK"],
  ["page_id", "Page ki numeric ID. Sirf tab likhein jab do Pages ka naam ek jaisa ho. Excel mein is cell ko Text format rakhein, warna lambi ID kharab ho jati hai. page_name ya page_id, ek lazmi hai."],
  ["repeat", "Is ek row se kitni posts banani hain. 10 likha to 10 posts. Khaali chhoda to 1 post."],
  ["caption", "Post ka text. {location} ki jagah har post ka area aa jayega, {page} ki jagah Page ka naam, {index} ki jagah post number. {Beautiful|Stylish} likha to har post par in mein se ek word chuna jayega, taake captions ek jaisi na lagein."],
  ["image_files", "Exact image ke naam, comma se alag. Maslan: sofa1.jpg, sofa2.jpg. Ye naam ZIP wali images ya Media Library wali images se match honay chahiye."],
  ["image_tag", "image_files ki jagah ye use karein: Media Library ka tag ya ZIP ke folder ka naam. Maslan sofas likha to sofas tag ki saari images rotate hongi. Har Page ko alag image se start milega."],
  ["images_per_post", "Har post mein kitni images. 1, 2, 3... zyada se zyada 10. 0 likha to sirf text post."],
  ["locations", "Areas comma se alag likhein. Har post par agla area use hoga. Maslan: Camden Town, Brixton, Stratford"],
  ["place_id", "Location TAG ke liye numeric Facebook Place ID. Ek ID ya comma list (locations ke saath rotate hogi). Khaali chhoda to Settings mein saved location ki Place ID lagegi. ID dhoondne ke liye software mein Settings -> Saved locations mein Search Place ID use karein."],
  ["cta", "Post ke neeche wala button: none, message, whatsapp ya call. Khaali chhoda to har post par Get Messages khud lag jayega."],
  ["phone", "WhatsApp ya call ka number. Maslan: +44 7529 661726"],
  ["gap_seconds", "Ek Page ki do posts ke darmiyan kitne SECOND ka gap. 10 matlab 10 second, 20 matlab 20 second, 60 matlab 1 minute. Jitna chahein likhein."],
  ["start_time", "Pehli post kab jaye. Format: 2026-12-07 09:00. Khaali chhoda to abhi start ho jayegi."],
  ["", ""],
  ["ZIP kaise banayein", "Ek folder banayein, us mein ye sheet rakhein, phir sofas naam ka folder bana kar sofa images us mein, wardrobes folder mein wardrobe images. Phir poore folder ko zip karke Import page par upload karein. Folder ka naam hi image_tag ban jayega."],
  ["Dummy rows: 3 sections", "Section A repeat mode hai: 4 rows, har Page repeat=10 (40 posts). Section B per-post mode hai: ek Page ki 10 rows, page_id ke saath, har post ka apna caption, location aur image. Section C exact mode hai. Ek Page ke liye ek hi mode rakhein, baqi sections ki us Page wali rows delete kar dein, warna dono chalengi. Image ke naam dummy hain, apni images ke naam likhein ya ZIP mein yehi naam ki images rakhein."],
  ["Images kitni chahiye?", "500 posts ke liye 500 images lazmi nahi hain. Library mein maslan 100 sofa images hon to software rotate kar dega. Ek Page par same image dobara nahi aayegi jab tak us Page ne poora pool use na kar liya ho. Har Page alag image se start karta hai. Zyada images matlab zyada variety aur kam spam risk. Pool chhota ho to preview mein warning aa jayegi, posts phir bhi chalengi."],
  ["Zaroori", "Sheet upload karne se pehle woh IDs software mein connect honay chahiye jin ke Pages sheet mein likhe hain, warna preview mein woh rows skip ho jayengi."],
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
const widths = [18, 24, 18, 9, 60, 38, 14, 15, 50, 18, 12, 18, 13, 18];
widths.forEach((w, i) => (ws.getColumn(i + 1).width = w));
for (let r = 2; r <= ROWS.length + 1; r++) {
  ws.getRow(r).height = 90;
  ws.getRow(r).alignment = { vertical: "top", wrapText: true };
}
const guide = wb.addWorksheet("Guide");
for (const row of GUIDE) guide.addRow(row);
guide.getRow(1).font = { bold: true, color: { argb: "FFFFFFFF" } };
guide.getRow(1).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF1877F2" } };
guide.getColumn(1).width = 22;
guide.getColumn(2).width = 110;
for (let r = 2; r <= GUIDE.length; r++) {
  guide.getRow(r).height = 45;
  guide.getRow(r).alignment = { vertical: "top", wrapText: true };
}
await wb.xlsx.writeFile(path.join(OUT_DIR, "fb-posting-template.xlsx"));

// --- CSV ---
const esc = (v) => {
  const s = String(v ?? "");
  return /[",\n]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s;
};
const csv = [HEADERS, ...ROWS].map((r) => r.map(esc).join(",")).join("\r\n") + "\r\n";
fs.writeFileSync(path.join(OUT_DIR, "fb-posting-template.csv"), csv, "utf8");

console.log("Templates written to", OUT_DIR);
