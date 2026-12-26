// Turns raw car cut-outs into kiosk-ready photos, the same format as the
// garage cars: 2000×1000, transparent, the car filling the width with a soft
// drop shadow under it.
//
//   node scripts/process-car-images.mjs <folder of raw PNGs> <output folder>
//
// Each input must already have a transparent background.
import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";

const [, , inDir, outDir] = process.argv;
if (!inDir || !outDir) {
  console.error("usage: node scripts/process-car-images.mjs <in> <out>");
  process.exit(1);
}
fs.mkdirSync(outDir, {recursive: true});

const W = 2000;
const H = 1000;
const MAX_W = 1960; // the car, edge to edge
const MAX_H = 850;
const FLOOR = 930; // where the tyres stand

for (const file of fs.readdirSync(inDir).filter((f) => /\.(png|webp)$/i.test(f)).sort()) {
  // Crop to the car itself, ignoring faint stray pixels.
  const trimmed = await sharp(path.join(inDir, file)).ensureAlpha().trim({threshold: 12}).toBuffer();
  const car = await sharp(trimmed).resize(MAX_W, MAX_H, {fit: "inside", kernel: "lanczos3"}).toBuffer({resolveWithObject: true});
  const cw = car.info.width;
  const ch = car.info.height;
  const left = Math.round((W - cw) / 2);
  const top = FLOOR - ch;

  // Shadow: a soft pool under the whole car plus a darker core at the tyres.
  const shadow = Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">
      <defs><filter id="a" x="-20%" y="-300%" width="140%" height="700%"><feGaussianBlur stdDeviation="26"/></filter>
      <filter id="b" x="-20%" y="-300%" width="140%" height="700%"><feGaussianBlur stdDeviation="10"/></filter></defs>
      <ellipse cx="${W / 2}" cy="${FLOOR - 8}" rx="${cw * 0.47}" ry="34" fill="#000" fill-opacity="0.6" filter="url(#a)"/>
      <ellipse cx="${W / 2}" cy="${FLOOR - 12}" rx="${cw * 0.43}" ry="13" fill="#000" fill-opacity="0.65" filter="url(#b)"/>
    </svg>`,
  );

  const out = path.join(outDir, file.replace(/\.\w+$/, ".webp"));
  await sharp({create: {width: W, height: H, channels: 4, background: {r: 0, g: 0, b: 0, alpha: 0}}})
    .composite([{input: shadow}, {input: car.data, left, top}])
    .webp({quality: 92, alphaQuality: 100})
    .toFile(out);
  console.log(path.basename(out), `${cw}×${ch}`, `${Math.round(fs.statSync(out).size / 1024)} KB`);
}
