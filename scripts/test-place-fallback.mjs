// Test: invalid Place ID (#100) par post fail nahi hoti, baghair
// location publish ho jati hai warning ke saath.
// Run: node scripts/test-place-fallback.mjs
import {
  isCtaError,
  isPlaceTagError,
  runWithPublishFallbacks,
} from "../lib/publish-fallback.ts";

let failures = 0;
const check = (name, cond) => {
  console.log(`${cond ? "PASS" : "FAIL"}  ${name}`);
  if (!cond) failures++;
};

const err = (msg, code) => Object.assign(new Error(msg), { code });
const codeOf = (e) => (typeof e?.code === "number" ? e.code : null);
const PLACE_ERR = "(#100) Param place must be a valid place tag ID";
const CTA_ERR = "(#10) Application does not have permission for this action";

// Classifier
check("place #100 pehchana", isPlaceTagError(PLACE_ERR, 100));
check("place message baghair code bhi", isPlaceTagError(PLACE_ERR, null));
check("token error place nahi", !isPlaceTagError("(#190) Invalid OAuth access token", 190));
check("cta #10 pehchana", isCtaError(CTA_ERR, 10));
check("place error cta nahi", !isCtaError(PLACE_ERR, 100));

// Abbey Wood scenario: place invalid, CTA bhi selected — pehle place
// hata, phir CTA reject, teesri koshish dono ke baghair kamyab.
{
  const calls = [];
  const r = await runWithPublishFallbacks(
    async ({ includeCta, includePlace }) => {
      calls.push({ includeCta, includePlace });
      if (includePlace) throw err(PLACE_ERR, 100);
      if (includeCta) throw err(CTA_ERR, 10);
      return "post123";
    },
    { hasCta: true, hasPlace: true },
    codeOf
  );
  check("post publish ho gayi", r.postId === "post123");
  check("3 koshishain huin", calls.length === 3);
  check(
    "tartib: dono -> baghair place -> baghair dono",
    JSON.stringify(calls) ===
      JSON.stringify([
        { includeCta: true, includePlace: true },
        { includeCta: true, includePlace: false },
        { includeCta: false, includePlace: false },
      ])
  );
  check(
    "location warning asal error ke saath",
    r.warnings.some(
      (w) =>
        w.includes("Location tag nahi laga, post baghair location publish ho gayi") &&
        w.includes(PLACE_ERR)
    )
  );
  check("cta warning bhi hai", r.warnings.some((w) => w.includes("button ke baghair")));
}

// Sirf place invalid, CTA nahi: doosri koshish baghair location kamyab
{
  let n = 0;
  const r = await runWithPublishFallbacks(
    async ({ includePlace }) => {
      n++;
      if (includePlace) throw err(PLACE_ERR, 100);
      return "post456";
    },
    { hasCta: false, hasPlace: true },
    codeOf
  );
  check("baghair location publish", r.postId === "post456" && n === 2);
  check("ek hi warning", r.warnings.length === 1);
}

// Sab theek: ek koshish, koi warning nahi
{
  const r = await runWithPublishFallbacks(
    async () => "post789",
    { hasCta: true, hasPlace: true },
    codeOf
  );
  check("theek post ek koshish", r.postId === "post789" && r.warnings.length === 0);
}

// Asal error (token) fallback nahi, waisa hi fail
{
  let n = 0;
  let threw = null;
  try {
    await runWithPublishFallbacks(
      async () => {
        n++;
        throw err("(#190) Invalid OAuth access token", 190);
      },
      { hasCta: true, hasPlace: true },
      codeOf
    );
  } catch (e) {
    threw = e;
  }
  check("token error fail + ek hi koshish", threw?.code === 190 && n === 1);
}

// Place hataane ke baad bhi asal error aaye to wohi fail hota hai
{
  let threw = null;
  try {
    await runWithPublishFallbacks(
      async ({ includePlace }) => {
        if (includePlace) throw err(PLACE_ERR, 100);
        throw err("(#368) The action attempted has been deemed abusive", 368);
      },
      { hasCta: false, hasPlace: true },
      codeOf
    );
  } catch (e) {
    threw = e;
  }
  check("doosra asal error surface hota hai", threw?.code === 368);
}

console.log(failures ? `\n${failures} FAIL` : "\nALL PASS");
process.exit(failures ? 1 : 0);
