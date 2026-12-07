// Regression test: 27 Pages x 10 posts = exactly 270, 10 per Page,
// koi Page skip nahi, koi duplicate nahi.
// Bug tha: double-click se 2 batches (20 posts/Page), selection badalne
// par purana preview (Pages skip), image offset overlap (duplicate sets).
// Run: node scripts/test-batch-270.mjs
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import ts from "typescript";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");

let failures = 0;
const check = (name, cond) => {
  console.log(`${cond ? "PASS" : "FAIL"}  ${name}`);
  if (!cond) failures++;
};

// Transpile the real lib/batch-preview.ts and run it.
const src = read("lib/batch-preview.ts");
const js = ts.transpileModule(src, {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
}).outputText;
const tmp = path.join(ROOT, "scripts", ".batch-preview.tmp.mjs");
fs.writeFileSync(tmp, js);
const { buildBatchPreview } = await import(tmp);
fs.unlinkSync(tmp);

// User ka exact scenario: 27 Pages, 10 posts/Page, 4 images/post, 266 images.
const pages = Array.from({ length: 27 }, (_, i) => ({
  id: `page-${i + 1}`,
  name: `Page ${i + 1}`,
  defaults: { locationName: "", placeId: "", whatsapp: "", captionTemplate: "" },
}));
// Duplicate Page row bhi daal kar dekho (sync glitch): phir bhi 270 hi hon.
const pagesWithDupe = [...pages, { ...pages[0] }, { ...pages[13] }];
const imagePool = Array.from({ length: 266 }, (_, i) => `img-${i + 1}`);

const posts = buildBatchPreview({
  pages: pagesWithDupe,
  selectedPageIds: new Set(pages.map((p) => p.id)),
  postsPerPage: 10,
  imagesPerPost: 4,
  imagePool,
  locations: [{ name: "London", placeId: "123" }],
  sameLocation: false,
  batchLocation: { name: "", placeId: "" },
  template: "Sofa {page} post {index} in {location}",
  rotateTemplates: false,
  savedTemplates: [],
});

check("exactly 270 posts", posts.length === 270);
const perPage = new Map();
for (const p of posts) perPage.set(p.pageId, (perPage.get(p.pageId) ?? 0) + 1);
check("har selected Page mojood hai (27/27, koi skip nahi)", perPage.size === 27);
check(
  "har Page par exactly 10 posts (20 wala bug nahi)",
  [...perPage.values()].every((n) => n === 10)
);
check(
  "har post par 4 images",
  posts.every((p) => p.imageIds.length === 4)
);
const combos = new Set(posts.map((p) => `${p.pageId}|${p.caption}|${p.imageIds.join(",")}`));
check("koi duplicate post nahi (page+caption+images)", combos.size === posts.length);
check(
  "har post ke andar koi image repeat nahi (4 alag images)",
  posts.every((p) => new Set(p.imageIds).size === p.imageIds.length)
);
check(
  "pehli image tartib se unique: post 1..266 ki first images sab alag (266/266)",
  new Set(posts.slice(0, 266).map((p) => p.imageIds[0])).size === 266 &&
    posts[0].imageIds[0] === "img-1" &&
    posts[265].imageIds[0] === "img-266"
);
check(
  "Page 2 ki pehli post ki first image img-11 hai (Page 1 ke 10 posts ke baad)",
  posts[10].imageIds[0] === "img-11"
);

// User ka example: 270 posts, 270 images, 4/post — har post ki
// pehli image unique (270/270), baqi 3 random aur post ke andar alag.
const posts270 = buildBatchPreview({
  pages,
  selectedPageIds: new Set(pages.map((p) => p.id)),
  postsPerPage: 10,
  imagesPerPost: 4,
  imagePool: Array.from({ length: 270 }, (_, i) => `img-${i + 1}`),
  locations: [{ name: "London", placeId: "123" }],
  sameLocation: false,
  batchLocation: { name: "", placeId: "" },
  template: "Sofa {page} post {index} in {location}",
  rotateTemplates: false,
  savedTemplates: [],
});
check(
  "270 posts + 270 images: har post ki pehli image unique (270/270)",
  new Set(posts270.map((p) => p.imageIds[0])).size === 270
);
check(
  "270 wala case: har post mein 4 alag images, pehli baqiyon se mukhtalif",
  posts270.every(
    (p) => p.imageIds.length === 4 && new Set(p.imageIds).size === 4
  )
);

// Static guards: double-submit + idempotency + stale preview.
const batchPage = read("app/batch/page.tsx");
const batchesApi = read("app/api/batches/route.ts");
const importPage = read("app/import/page.tsx");
check(
  "Create Queue synchronous ref guard (double-click = ek hi POST)",
  batchPage.includes("creatingRef.current") && importPage.includes("creatingRef.current")
);
check(
  "clientRequestId preview ke saath banta aur POST mein jata hai",
  batchPage.includes("clientRequestId: clientRequestIdRef.current") &&
    importPage.includes("clientRequestId: clientRequestIdRef.current")
);
check(
  "server idempotency: same clientRequestId = existing batch, nayi queue nahi",
  batchesApi.includes("b.clientRequestId === clientRequestId") &&
    batchesApi.includes("duplicate: true")
);
check(
  "selection badalne par purana preview saaf ho jata hai (Pages skip nahi hongi)",
  batchPage.includes("invalidatePreview()")
);
check(
  "Create Queue button click par disabled + spinner (double-click impossible)",
  (batchPage.match(/disabled=\{running\}/g) ?? []).length >= 2 &&
    batchPage.includes("{running && <Spinner />}") &&
    importPage.includes("disabled={busy !== null}")
);

console.log(failures ? `\n${failures} FAIL` : "\nALL PASS");
process.exit(failures ? 1 : 0);
