// Test: multi-line comment text — line breaks / blank lines mehfooz rahein,
// Facebook par comment ek line mein merge na ho.
// Run: node scripts/test-comment.mjs
import {
  joinCommentTexts,
  normalizeCommentText,
  normalizeCommentTexts,
  renderCommentText,
  renderCommentTexts,
  resolveCommentTexts,
  splitCommentTexts,
} from "../lib/comment.ts";

let failures = 0;
const check = (name, cond) => {
  console.log(`${cond ? "PASS" : "FAIL"}  ${name}`);
  if (!cond) failures++;
};

// User ka asal comment (blank lines ke saath).
const userComment = [
  "🛏️ Ready to transform your bedroom? Order your Divan Bed today!",
  "",
  "🚚 FREE UK Delivery",
  "💷 Cash on Delivery Available",
  "✅ First Check, Then Pay",
  "✨ Multiple Sizes, Fabrics & Storage Options",
  "",
  "🌐 Website: https://royalfurnitures.store",
  "📲 WhatsApp: https://wa.me/447529661726",
  "💬 Messenger: {messenger}",
  "",
  "Shop with confidence and find the perfect bed for your home! ❤️",
].join("\n");

const rendered = renderCommentText(userComment, { pageId: "123456" });
check(
  "multi-line comment: har line aur blank line mehfooz",
  rendered === userComment.replace("{messenger}", "https://m.me/123456")
);
check("blank lines count same (3)", rendered.split("\n\n").length === 4);
check("koi \\r nahi bacha", !rendered.includes("\r"));

// Windows textarea / Excel se aaya \r\n bhi \n ban jaye, lines merge na hon.
const crlf = renderCommentText("line1\r\n\r\nline2\rline3", { pageId: "1" });
check("CRLF/CR -> LF, blank line mehfooz", crlf === "line1\n\nline2\nline3");

// Placeholders multi-line text ke andar bhi bhar jayein.
const ph = renderCommentText(
  "{page}\n📍 {location}\n📲 {whatsapp}\n💬 {messenger}",
  { pageId: "99", pageName: "Royal Sofas UK", locationName: "London", whatsapp: "+44 7529 661726" }
);
check(
  "placeholders har line par",
  ph ===
    "Royal Sofas UK\n📍 London\n📲 https://wa.me/447529661726\n💬 https://m.me/99"
);

// Shuru/aakhir ki khaali lines hat jayein, andar ki nahi.
check(
  "sirf kinare trim, andar mehfooz",
  renderCommentText("\n\nA\n\nB\n\n", { pageId: "1" }) === "A\n\nB"
);

// URL-encoded body: line break %0A ban kar jaye (multipart \r\n wala
// masla na ho jo Facebook par comment merge kar deta tha).
const body = new URLSearchParams();
body.append("message", normalizeCommentText(userComment));
check(
  "URL-encoded body mein %0A%0A (blank line)",
  body.toString().includes("%0A%0A") && !body.toString().includes("%0D")
);
check(
  "URL-encoded round-trip bilkul same text",
  new URLSearchParams(body.toString()).get("message") === userComment
);


// --- Multiple comments per post (1+) ---
const multi = [
  "Pehla comment\n\n🚚 FREE UK Delivery\n📲 {whatsapp}",
  "Doosra comment {page}\n\n📍 {location}\n💬 {messenger}",
  "Teesra comment\nline2\n\nline4",
];
const renderedMulti = renderCommentTexts(multi, {
  pageId: "42",
  pageName: "Royal Sofas UK",
  locationName: "Leeds",
  whatsapp: "+44 7529 661726",
});
check("3 comments tartib se", renderedMulti.length === 3);
check(
  "har comment ki line breaks + blank lines mehfooz, placeholders bhar gaye",
  renderedMulti[0] ===
    "Pehla comment\n\n🚚 FREE UK Delivery\n📲 https://wa.me/447529661726" &&
    renderedMulti[1] ===
      "Doosra comment Royal Sofas UK\n\n📍 Leeds\n💬 https://m.me/42" &&
    renderedMulti[2] === "Teesra comment\nline2\n\nline4"
);

// Import/settings single text: akeli "---" wali line = agla comment.
const fromSheet = splitCommentTexts(
  "Comment ek\n\nline2\r\n---\r\nComment do\n---  \n\nComment teen\n\n"
);
check(
  "--- separator se 3 comments, andar ki blank lines mehfooz",
  JSON.stringify(fromSheet) ===
    JSON.stringify(["Comment ek\n\nline2", "Comment do", "Comment teen"])
);
check(
  "--- darmiyan mein text ke saath separator nahi (merge/split ghalat nahi)",
  splitCommentTexts("price --- offer\nline2").length === 1
);
check(
  "join -> split round-trip bilkul same",
  JSON.stringify(splitCommentTexts(joinCommentTexts(multi))) ===
    JSON.stringify(multi)
);
check(
  "normalize array + andar --- dono chalte hain, khaali skip",
  JSON.stringify(normalizeCommentTexts(["A\n---\nB", "", "  ", "C"])) ===
    JSON.stringify(["A", "B", "C"])
);
check(
  "resolve: per-post > batch > settings, pehla bhara hua jeet-ta hai",
  JSON.stringify(resolveCommentTexts([], "", ["batch\ncomment"], "settings")) ===
    JSON.stringify(["batch\ncomment"]) &&
    JSON.stringify(resolveCommentTexts(undefined, "settings\n---\ndoosra")) ===
      JSON.stringify(["settings", "doosra"])
);
check(
  "khaali comments = built-in default ek comment",
  renderCommentTexts([], { pageId: "7" }).length === 1 &&
    renderCommentTexts("", { pageId: "7" })[0].includes("https://m.me/7")
);
check(
  "max 10 comments cap",
  normalizeCommentTexts(Array.from({ length: 15 }, (_, i) => `c${i}`)).length === 10
);

// Har comment URL-encoded body mein %0A ke saath, %0D kabhi nahi.
check(
  "har comment ka URL-encoded round-trip same, merge nahi",
  renderedMulti.every((text) => {
    const b = new URLSearchParams();
    b.append("message", normalizeCommentText(text));
    return (
      new URLSearchParams(b.toString()).get("message") === text &&
      !b.toString().includes("%0D")
    );
  })
);

console.log(failures ? `\n${failures} FAIL` : "\nALL PASS");
process.exit(failures ? 1 : 0);
