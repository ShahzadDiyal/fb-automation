// Test: multi-line comment text — line breaks / blank lines mehfooz rahein,
// Facebook par comment ek line mein merge na ho.
// Run: node scripts/test-comment.mjs
import {
  normalizeCommentText,
  renderCommentText,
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

console.log(failures ? `\n${failures} FAIL` : "\nALL PASS");
process.exit(failures ? 1 : 0);
