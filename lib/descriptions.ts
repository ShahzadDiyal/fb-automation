// Bulk descriptions paste parser for Create Batch.
//
// User pastes many descriptions in one textarea, separated by markers:
//   Description:1
//   <caption text, as many lines as needed>
//   Description:2
//   <caption text>
// Variants accepted: "Description 1:", "Description 1", "description: 2",
// and text starting on the marker line itself ("Description:1 Sofa...").
// Order is kept exactly as pasted; the numbers are only separators.
// Anything before the first marker is ignored, empty blocks are skipped.

const MARKER =
  /^\s*description\s*(?::\s*\d+|\s+\d+\s*:?)\s*(?::\s*)?(.*)$/i;

export function parseDescriptions(text: string): string[] {
  if (!text.trim()) return [];
  const blocks: string[][] = [];
  let current: string[] | null = null;

  for (const line of text.split(/\r?\n/)) {
    const m = line.match(MARKER);
    if (m) {
      current = [];
      blocks.push(current);
      const rest = (m[1] ?? "").trim();
      if (rest) current.push(rest);
    } else if (current) {
      current.push(line);
    }
    // Lines before the first marker are preamble: ignore them.
  }

  return blocks
    .map((lines) => lines.join("\n").trim())
    .filter((d) => d.length > 0);
}
