/**
 * 동화/애니 원본 → web/anims · web/title 배포본 복사 (빌드 필수 아님).
 *
 * 사용: node web/assets/_imgtool/sync_anims.js
 * 옵션: --dry  복사하지 않고 대상만 출력
 */
const fs = require("fs");
const path = require("path");

const ROOT = path.resolve(__dirname, "../../..");
const DRY = process.argv.includes("--dry");

/** @type {Array<{ from: string, to: string, note?: string }>} */
const PACKS = [
  { from: "동화/애니/타이틀", to: "web/title" },
  { from: "동화/애니/방울이", to: "web/anims/banguli" },
  { from: "동화/애니/토리", to: "web/anims/tori" },
  { from: "동화/애니/예쁜이", to: "web/anims/yeppeuni" },
  { from: "동화/애니/예쁜이표정", to: "web/anims/yeppeuni-expr" },
  { from: "동화/애니/요니", to: "web/anims/yoni" },
  { from: "동화/애니/햇님달님", to: "web/anims/sun-moon" },
  { from: "동화/애니/구름", to: "web/anims/clouds" },
  { from: "동화/애니/은행잎", to: "web/anims/ginkgo" },
  { from: "동화/애니/소품", to: "web/anims/props" },
  { from: "동화/애니/토리표정", to: "web/anims/tori-expr" },
  { from: "동화/애니/요니표정", to: "web/anims/yoni-expr" },
];

const SKIP_NAMES = new Set([
  ".DS_Store",
  "Thumbs.db",
  "Desktop.ini",
]);

function shouldSkip(name) {
  if (SKIP_NAMES.has(name)) return true;
  if (name.startsWith("qa_")) return true;
  if (name.startsWith("preview_")) return true;
  if (name.endsWith(".ps1")) return true;
  return false;
}

function copyDir(src, dest, stats) {
  if (!fs.existsSync(src)) {
    stats.missing.push(src);
    return;
  }
  fs.mkdirSync(dest, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    if (shouldSkip(entry.name)) {
      stats.skipped.push(path.join(src, entry.name));
      continue;
    }
    const from = path.join(src, entry.name);
    const to = path.join(dest, entry.name);
    if (entry.isDirectory()) {
      copyDir(from, to, stats);
      continue;
    }
    stats.files += 1;
    if (!DRY) fs.copyFileSync(from, to);
    stats.copied.push(`${from} → ${to}`);
  }
}

function main() {
  const stats = { files: 0, copied: [], skipped: [], missing: [] };
  console.log(DRY ? "[dry-run] anim sync" : "[sync] 동화/애니 → web/");
  for (const pack of PACKS) {
    const from = path.join(ROOT, pack.from);
    const to = path.join(ROOT, pack.to);
    console.log(`- ${pack.from} → ${pack.to}`);
    copyDir(from, to, stats);
  }
  console.log(`files: ${stats.files}`);
  if (stats.missing.length) {
    console.log("missing sources:");
    stats.missing.forEach((m) => console.log(`  ! ${m}`));
  }
  if (DRY) {
    stats.copied.slice(0, 40).forEach((line) => console.log(`  ${line}`));
    if (stats.copied.length > 40) console.log(`  … +${stats.copied.length - 40} more`);
  }
}

main();
