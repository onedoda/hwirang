/**
 * 표지·소개 이미지 리사이즈/압축 (성능)
 * 원본은 덮어씀. 배포용 web/assets·관련 패키지 동기화.
 */
const fs = require("fs");
const path = require("path");
const sharp = require("sharp");

const root = path.resolve(__dirname, "../../..");
const webAssets = path.join(root, "web", "assets");
const introAssets = path.join(root, "web", "intro", "assets");

async function savePng(buf, dest, maxEdge) {
  let pipe = sharp(buf).rotate();
  const meta = await pipe.metadata();
  const w = meta.width || 1;
  const h = meta.height || 1;
  if (maxEdge && Math.max(w, h) > maxEdge) {
    pipe = sharp(buf).rotate().resize({
      width: w >= h ? maxEdge : undefined,
      height: h > w ? maxEdge : undefined,
      fit: "inside",
      withoutEnlargement: true,
    });
  }
  await pipe.png({ compressionLevel: 9, adaptiveFiltering: true, palette: false }).toFile(dest);
}

async function saveJpeg(buf, dest, maxEdge, quality) {
  let pipe = sharp(buf).rotate();
  const meta = await pipe.metadata();
  const w = meta.width || 1;
  const h = meta.height || 1;
  if (maxEdge && Math.max(w, h) > maxEdge) {
    pipe = sharp(buf).rotate().resize({
      width: w >= h ? maxEdge : undefined,
      height: h > w ? maxEdge : undefined,
      fit: "inside",
      withoutEnlargement: true,
    });
  }
  await pipe.jpeg({ quality: quality || 76, mozjpeg: true }).toFile(dest);
}

function copy(src, dest) {
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.copyFileSync(src, dest);
}

async function optimizeOne(rel, kind, maxEdge, quality) {
  const src = path.join(webAssets, rel);
  if (!fs.existsSync(src)) {
    console.log("skip missing", rel);
    return null;
  }
  const before = fs.statSync(src).size;
  const buf = fs.readFileSync(src);
  const tmp = src + ".__opt";
  if (kind === "jpg") await saveJpeg(buf, tmp, maxEdge, quality);
  else await savePng(buf, tmp, maxEdge);
  const after = fs.statSync(tmp).size;
  fs.renameSync(tmp, src);
  console.log(
    `${rel}: ${(before / 1024).toFixed(0)}KB → ${(after / 1024).toFixed(0)}KB` +
      (maxEdge ? ` (≤${maxEdge}px)` : "")
  );
  return src;
}

async function optimizeIntro() {
  const jobs = [
    ["banguli-crayon.png", "banguli-crayon.jpg", 900, 78],
    ["tori-crayon.png", "tori-crayon.jpg", 900, 78],
    ["yoni-crayon.png", "yoni-crayon.jpg", 900, 78],
    ["banguli-hand.png", null, 512, null],
    ["tori-hand.png", null, 512, null],
    ["yoni-hand.png", null, 512, null],
  ];
  for (const [srcName, jpgOut, maxEdge, q] of jobs) {
    const src = path.join(introAssets, srcName);
    if (!fs.existsSync(src)) continue;
    const before = fs.statSync(src).size;
    const buf = fs.readFileSync(src);
    if (jpgOut) {
      const dest = path.join(introAssets, jpgOut);
      await saveJpeg(buf, dest, maxEdge, q);
      // keep png for now but shrink png too for any leftover refs
      const tmp = src + ".__opt";
      await saveJpeg(buf, tmp, maxEdge, q);
      // replace heavy png with jpeg bytes renamed? better: write compressed jpeg as primary
      // and also overwrite png as resized png for safety
      await savePng(buf, src, maxEdge);
      const afterPng = fs.statSync(src).size;
      const afterJpg = fs.statSync(dest).size;
      console.log(
        `intro/${srcName}: ${(before / 1024).toFixed(0)}KB → png ${(afterPng / 1024).toFixed(0)}KB / jpg ${(afterJpg / 1024).toFixed(0)}KB`
      );
    } else {
      const tmp = src + ".__opt";
      await savePng(buf, tmp, maxEdge);
      fs.renameSync(tmp, src);
      console.log(`intro/${srcName}: ${(before / 1024).toFixed(0)}KB → ${(fs.statSync(src).size / 1024).toFixed(0)}KB`);
    }
  }
  // doll/original jpgs lightly recompress
  for (const name of fs.readdirSync(introAssets)) {
    if (!/\.jpe?g$/i.test(name)) continue;
    if (/crayon\.jpg$/i.test(name)) continue;
    const src = path.join(introAssets, name);
    const before = fs.statSync(src).size;
    const buf = fs.readFileSync(src);
    const tmp = src + ".__opt";
    await saveJpeg(buf, tmp, 1000, 80);
    fs.renameSync(tmp, src);
    console.log(`intro/${name}: ${(before / 1024).toFixed(0)}KB → ${(fs.statSync(src).size / 1024).toFixed(0)}KB`);
  }
}

async function syncPackages() {
  const pairs = [
    ["layer_sun.png", path.join(root, "web/anims/sun-moon/assets/layer_sun.png")],
    ["layer_moon.png", path.join(root, "web/anims/sun-moon/assets/layer_moon.png")],
    ["layer_ginkgo_leaf.png", path.join(root, "web/anims/ginkgo/assets/layer_ginkgo_leaf.png")],
    ["layer_banguli.png", path.join(root, "web/anims/banguli/assets/layer_banguli.png")],
    ["layer_banguli_crown.png", path.join(root, "web/anims/banguli/assets/layer_banguli_crown.png")],
    ["layer_tori.png", path.join(root, "web/anims/tori/assets/layer_tori.png")],
    ["layer_tori_ear_l.png", path.join(root, "web/anims/tori/assets/layer_tori_ear_l.png")],
    ["layer_tori_ear_r.png", path.join(root, "web/anims/tori/assets/layer_tori_ear_r.png")],
    ["layer_yoni.png", path.join(root, "web/anims/yoni/assets/layer_yoni.png")],
    ["layer_yoni_wink.png", path.join(root, "web/anims/yoni/assets/layer_yoni_wink.png")],
  ];
  const fairy = path.join(root, "동화", "애니", "표지", "assets");
  const coverNames = [
    "layer_meadow_sky.jpg",
    "layer_night_sky.jpg",
    "layer_forest_sky.jpg",
    "layer_forest_night_sky.jpg",
    "layer_meadow_ground.png",
    "layer_forest_ground.png",
    "layer_sun.png",
    "layer_moon.png",
    "layer_ginkgo_leaf.png",
    "layer_banguli.png",
    "layer_banguli_crown.png",
    "layer_tori.png",
    "layer_tori_ear_l.png",
    "layer_tori_ear_r.png",
    "layer_yoni.png",
    "layer_yoni_wink.png",
    "layer_horizon_front.png",
  ];
  for (const [name, dest] of pairs) {
    const src = path.join(webAssets, name);
    if (fs.existsSync(src) && dest) copy(src, dest);
  }
  for (const name of coverNames) {
    const src = path.join(webAssets, name);
    if (fs.existsSync(src)) copy(src, path.join(fairy, name));
  }
  // keep horizon_front identical to meadow_ground
  copy(path.join(webAssets, "layer_meadow_ground.png"), path.join(webAssets, "layer_horizon_front.png"));
  copy(path.join(webAssets, "layer_meadow_ground.png"), path.join(webAssets, "layer_night_ground.png"));
  console.log("synced anim + 표지 packages");
}

(async () => {
  // skies / grounds
  await optimizeOne("layer_meadow_sky.jpg", "jpg", 720, 74);
  await optimizeOne("layer_night_sky.jpg", "jpg", 720, 74);
  await optimizeOne("layer_forest_sky.jpg", "jpg", 720, 74);
  await optimizeOne("layer_forest_night_sky.jpg", "jpg", 720, 74);
  await optimizeOne("layer_meadow_ground.png", "png", 720);
  await optimizeOne("layer_forest_ground.png", "png", 720);

  // small on-screen
  await optimizeOne("layer_sun.png", "png", 384);
  await optimizeOne("layer_moon.png", "png", 384);
  await optimizeOne("layer_ginkgo_leaf.png", "png", 256);

  // characters
  await optimizeOne("layer_banguli.png", "png", 640);
  await optimizeOne("layer_banguli_crown.png", "png", 320);
  await optimizeOne("layer_tori.png", "png", 640);
  await optimizeOne("layer_tori_ear_l.png", "png", 128);
  await optimizeOne("layer_tori_ear_r.png", "png", 128);
  await optimizeOne("layer_yoni.png", "png", 640);
  await optimizeOne("layer_yoni_wink.png", "png", 96);

  await syncPackages();
  await optimizeIntro();

  // first-paint estimate
  const first = [
    "layer_meadow_sky.jpg",
    "layer_meadow_ground.png",
    "layer_sun.png",
    "layer_moon.png",
    "layer_ginkgo_leaf.png",
    "layer_banguli.png",
    "layer_banguli_crown.png",
    "layer_tori.png",
    "layer_tori_ear_l.png",
    "layer_tori_ear_r.png",
    "layer_yoni.png",
    "layer_yoni_wink.png",
  ];
  let sum = 0;
  for (const n of first) sum += fs.statSync(path.join(webAssets, n)).size;
  console.log(`\nFirst-paint cover images ≈ ${(sum / 1024 / 1024).toFixed(2)} MB (night sky deferred)`);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
