// Regenerate PNG app icons from public/logo.svg (needs sharp, bundled with Next.js)
import sharp from "sharp";
import { mkdir } from "node:fs/promises";

await mkdir("public/icons", { recursive: true });
for (const [file, size] of [
  ["public/icons/icon-192.png", 192],
  ["public/icons/icon-512.png", 512],
  ["public/icons/apple-touch-icon.png", 180],
]) {
  await sharp("public/logo.svg", { density: 300 }).resize(size, size).png().toFile(file);
  console.log("wrote", file);
}
