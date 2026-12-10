// Audit: har async/action button ke andar Spinner + disabled hona chahiye.
// Instant UI buttons (filter, select, add/remove row) exempt hain — list mein dikhte hain.
import fs from "node:fs";
import path from "node:path";

const roots = ["app", "components"];
const files = [];
for (const root of roots) {
  for (const e of fs.readdirSync(root, { recursive: true })) {
    const f = path.join(root, String(e));
    if (f.endsWith(".tsx")) files.push(f);
  }
}

// Action button pehchan: onClick mein async kaam / busy / api / run / act / save waghera
const ACTION = /(runBusy|run\(|act\(|sync\(|disconnect\(|save|retry|remove\(|retag|doPreview|doRun|search\(|toggle\(page|upload|setBusy|onClick=\{run\})/;
let fail = 0;
for (const file of files) {
  const src = fs.readFileSync(file, "utf8");
  const blocks = src.match(/<button[\s\S]*?<\/button>/g) ?? [];
  for (const block of blocks) {
    const label = (block.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim() || "(icon)").slice(0, 60);
    if (!ACTION.test(block)) {
      console.log(`instant-ui  ${file} :: ${label}`);
      continue;
    }
    const hasSpinner = block.includes("<Spinner");
    const hasDisabled = /disabled=/.test(block);
    if (hasSpinner && hasDisabled) {
      console.log(`OK          ${file} :: ${label}`);
    } else {
      fail++;
      console.log(`MISSING     ${file} :: ${label} spinner=${hasSpinner} disabled=${hasDisabled}`);
    }
  }
  // Link-buttons (Connect/Reconnect/Create Batch)
  for (const m of src.matchAll(/<(?:a|LoadingLink)[^>]*className=\{(?:btnPrimary|btnGhost)[\s\S]*?<\/(?:a|LoadingLink)>/g)) {
    const ok = m[0].includes("<Spinner") || m[0].startsWith("<LoadingLink");
    console.log(`${ok ? "OK         " : "MISSING    "} ${file} :: link-button`);
    if (!ok) fail++;
  }
}
// Minimum visible duration guard
const ui = fs.readFileSync("components/ui.tsx", "utf8");
if (!ui.includes("MIN_BUSY_MS") || !ui.includes("waitMinVisible(startedAt)")) {
  fail++;
  console.log("MISSING     components/ui.tsx :: MIN_BUSY_MS guard");
} else console.log("OK          components/ui.tsx :: MIN_BUSY_MS guard");

console.log(fail ? `\nFAIL: ${fail} button(s) without loading` : "\nALL PASS: har action button par spinner + disabled hai");
process.exit(fail ? 1 : 0);
