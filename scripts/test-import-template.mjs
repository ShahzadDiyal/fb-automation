// Test: generated template ko asal import parser (lib/import.ts) se parh
// kar verify karo ke 40 posts banti hain, koi duplicate caption/image
// nahi, locations/cta/gap sahi parse hote hain, aur duplicate + chhota
// image pool warnings kaam karti hain.
// Run: node scripts/test-import-template.mjs
import { execSync } from "child_process";
import fs from "fs";
import path from "path";
import { createRequire } from "module";
import { fileURLToPath } from "url";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
// Project ke andar compile karo taake node_modules (exceljs/jszip) mil jayein.
const OUT = fs.mkdtempSync(path.join(ROOT, ".tmp-import-test-"));
execSync(
  `npx tsc lib/import.ts --outDir "${OUT}" --module commonjs --target es2022 ` +
    `--moduleResolution node --esModuleInterop --skipLibCheck`,
  { cwd: ROOT, stdio: "inherit" }
);
const require = createRequire(import.meta.url);
const { parseXlsx, parseCsv, expandImport } = require(path.join(OUT, "import.js"));

let failures = 0;
const check = (name, cond, extra = "") => {
  console.log(`${cond ? "PASS" : "FAIL"}  ${name}${extra ? "  " + extra : ""}`);
  if (!cond) failures++;
};

const page = (id, name) => ({
  id, accountId: "acc1", name, category: null, pictureUrl: null,
  pageTokenEnc: "", enabled: true,
  defaults: { locationName: "", placeId: "", whatsapp: "+44 7529 661726", captionTemplate: "" },
  updatedAt: "",
});
const pages = [
  page("111", "Royal Sofas UK"),
  page("222", "Royal Wardrobes UK"),
  page("333", "Royal Sofas London"),
  page("444", "Royal Wardrobes London"),
];
const media = [];
for (let i = 1; i <= 20; i++) {
  media.push({ id: `sofa${i}`, filename: `x${i}.jpg`, originalName: `sofa-${String(i).padStart(2, "0")}.jpg`, mime: "image/jpeg", size: 1, hash: `s${i}`, tag: "sofas", createdAt: "" });
  media.push({ id: `ward${i}`, filename: `y${i}.jpg`, originalName: `wardrobe-${String(i).padStart(2, "0")}.jpg`, mime: "image/jpeg", size: 1, hash: `w${i}`, tag: "wardrobes", createdAt: "" });
}
const ctx = {
  pages,
  accounts: [{ id: "acc1", fbUserId: "1", name: "Test ID", userTokenEnc: "", tokenExpiresAt: null, status: "connected", connectedAt: "", lastSyncAt: null, lastError: null }],
  media,
  locations: [],
  defaultGapSeconds: 20,
  nowMs: Date.parse("2026-12-06T12:00:00Z"),
};

for (const [label, rows] of [
  ["xlsx", await parseXlsx(fs.readFileSync(path.join(ROOT, "public/templates/fb-posting-template.xlsx")))],
  ["csv", parseCsv(fs.readFileSync(path.join(ROOT, "public/templates/fb-posting-template.csv"), "utf8"))],
]) {
  const preview = expandImport(rows, ctx);
  const posts = preview.posts;
  check(`${label}: 40 rows`, preview.totals.rows === 40, `rows=${preview.totals.rows}`);
  check(`${label}: 40 posts, 0 errors`, posts.length === 40 && preview.totals.errors === 0,
    `posts=${posts.length} errors=${preview.totals.errors} ${JSON.stringify(preview.issues)}`);
  check(`${label}: 0 warnings (koi duplicate nahi)`, preview.totals.warnings === 0,
    JSON.stringify(preview.issues));
  const captions = new Set(posts.map((p) => p.caption.trim().toLowerCase()));
  check(`${label}: 40 unique captions`, captions.size === 40, `unique=${captions.size}`);
  const images = posts.flatMap((p) => p.imageNames);
  check(`${label}: 40 unique images`, images.length === 40 && new Set(images).size === 40);
  for (const pp of preview.perPage) {
    const pageImages = posts.filter((p) => p.pageId === pp.pageId).flatMap((p) => p.imageNames);
    check(`${label}: ${pp.pageName} 10 posts, images repeat nahi`,
      pp.posts === 10 && new Set(pageImages).size === pageImages.length);
  }
  const locations = new Set(posts.map((p) => p.locationName));
  check(`${label}: 40 unique locations`, locations.size === 40, [...locations].slice(0, 3).join(", "));
  check(`${label}: cta sab message (Get Messages)`, posts.every((p) => p.cta === "message"));
  check(`${label}: auto_comment sab yes`, posts.every((p) => p.autoComment === true));
  check(`${label}: comment_text pehli row se sab posts par`, posts.every((p) => p.commentText.includes("{whatsapp}")));
  check(`${label}: phone sab par hai`, posts.every((p) => p.whatsapp === "+44 7529 661726"));
  // Gap: ek Page ki posts 20 second ke gap par hain.
  const first = posts.filter((p) => p.pageId === "111").map((p) => Date.parse(p.runAfter)).sort((a, b) => a - b);
  const gaps = first.slice(1).map((t, i) => (t - first[i]) / 1000);
  check(`${label}: gap_seconds 20 parse hua`, gaps.every((g) => g === 20), `gaps=${gaps.join(",")}`);
  check(`${label}: caption mein price/link/em dash nahi`,
    posts.every((p) => !/£|https?:|www\.|—/.test(p.caption)));
}

// Duplicate protection: same caption same Page + cross Page, same image same Page.
const dupRows = parseCsv([
  "page_name,caption,image_files,location,cta,phone,gap_seconds",
  'Royal Sofas UK,"Same caption here",sofa-01.jpg,Camden Town,,+44 7529 661726,20',
  'Royal Sofas UK,"same caption here",sofa-01.jpg,Brixton,,+44 7529 661726,20',
  'Royal Sofas London,"Same caption here",sofa-02.jpg,Peckham,,+44 7529 661726,20',
  'Royal Sofas UK,"Bilkul alag caption",sofa-03.jpg,Stratford,,+44 7529 661726,20',
].join("\n"));
const dup = expandImport(dupRows, ctx);
check("duplicate: posts phir bhi banti hain (block nahi)", dup.posts.length === 4 && dup.totals.errors === 0);
check("duplicate: caption warning aayi",
  dup.issues.some((i) => i.level === "warning" && i.message.includes("Duplicate caption")),
  JSON.stringify(dup.issues.map((i) => i.message)));
check("duplicate: image warning aayi",
  dup.issues.some((i) => i.level === "warning" && i.message.includes("Duplicate image")));

// Chhota image pool (repeat + image_tag): pool warning + duplicate image warning.
const poolCtx = { ...ctx, media: media.filter((m) => m.tag === "sofas").slice(0, 3) };
const poolRows = parseCsv([
  "page_name,repeat,caption,image_tag,locations,gap_seconds",
  'Royal Sofas UK,10,"Sofa in {location} number {index}",sofas,"Camden Town, Brixton, Peckham, Stratford, Hackney Central, Clapham, Battersea, Tottenham, Wembley, Ilford",20',
].join("\n"));
const pool = expandImport(poolRows, poolCtx);
check("pool: 10 posts banti hain", pool.posts.length === 10);
check("pool: chhota pool warning dikhti hai",
  pool.issues.some((i) => i.message.includes("Image pool chhota hai")),
  JSON.stringify(pool.issues.map((i) => i.message)));
check("pool: repeat image warning bhi aati hai",
  pool.issues.some((i) => i.message.includes("Duplicate image")));

fs.rmSync(OUT, { recursive: true, force: true });
console.log(failures ? `\n${failures} FAIL` : "\nALL PASS");
process.exit(failures ? 1 : 0);
