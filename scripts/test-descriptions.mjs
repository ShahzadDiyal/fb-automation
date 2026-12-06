// Test: bulk descriptions parser (Description:1, Description:2, ...).
// Run: node scripts/test-descriptions.mjs
import { parseDescriptions } from "../lib/descriptions.ts";

let failures = 0;
const check = (name, cond) => {
  console.log(`${cond ? "PASS" : "FAIL"}  ${name}`);
  if (!cond) failures++;
};
const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// Basic: 3 descriptions, multi-line bodies kept intact.
check(
  "Description:1/2/3 split, multi-line body",
  eq(
    parseDescriptions(
      "Description:1\nSofa one\nsecond line\n\nDescription:2\nWardrobe two\nDescription:3\nSofa three"
    ),
    ["Sofa one\nsecond line", "Wardrobe two", "Sofa three"]
  )
);

// Variants: "Description 1:", "description: 2", "Description 3".
check(
  "marker variants accepted",
  eq(
    parseDescriptions(
      "Description 1:\nA\ndescription: 2\nB\nDescription 3\nC"
    ),
    ["A", "B", "C"]
  )
);

// Text on the marker line itself.
check(
  "inline text after marker kept",
  eq(parseDescriptions("Description:1 Sofa available\nFree delivery"), [
    "Sofa available\nFree delivery",
  ])
);

// Preamble before first marker ignored; empty blocks skipped.
check(
  "preamble ignored, empty block skipped",
  eq(
    parseDescriptions("meri descriptions ye hain:\nDescription:1\n\nDescription:2\nB"),
    ["B"]
  )
);

// No markers -> nothing parsed (counter shows 0, user fixes format).
check("no markers -> empty", eq(parseDescriptions("just one caption"), []));
check("empty text -> empty", eq(parseDescriptions("  \n "), []));

// 50 descriptions (10 posts x 5 Pages) all parsed in order.
const fifty = Array.from(
  { length: 50 },
  (_, i) => `Description:${i + 1}\nCaption number ${i + 1}`
).join("\n");
const parsed = parseDescriptions(fifty);
check(
  "50 descriptions parsed in order",
  parsed.length === 50 &&
    parsed[0] === "Caption number 1" &&
    parsed[49] === "Caption number 50"
);

// CRLF line endings (paste from Windows/Word).
check(
  "CRLF paste works",
  eq(parseDescriptions("Description:1\r\nA\r\nDescription:2\r\nB"), ["A", "B"])
);

console.log(failures ? `\n${failures} FAIL` : "\nALL PASS");
process.exit(failures ? 1 : 0);
