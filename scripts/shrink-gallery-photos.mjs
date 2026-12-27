// Re-saves every car's gallery photos at screen size, so the kiosk never has
// to pull a multi-megabyte original through the image resizer (which gives up
// after 7 seconds and leaves the tile blank).
//
//   node scripts/shrink-gallery-photos.mjs <backup.json>            dry run: lists what would change
//   node scripts/shrink-gallery-photos.mjs <backup.json> --write    does it
//   node scripts/shrink-gallery-photos.mjs <backup.json> --restore  puts the old photo lists back
//
// Each photo wider or taller than 1920px, or heavier than 450 KB, is saved
// again as a JPEG no bigger than 1920px on its longest side, uploaded beside
// the original, and the car is pointed at the new file. Originals are never
// deleted, and the old photo lists are written to <backup.json> first.
import {existsSync, readFileSync, writeFileSync} from "node:fs";
import {resolve, dirname} from "node:path";
import {fileURLToPath} from "node:url";
import sharp from "sharp";
import {initializeApp} from "firebase/app";
import {getAuth, signInAnonymously} from "firebase/auth";
import {getFirestore, collection, doc, getDocs, updateDoc} from "firebase/firestore";
import {getStorage, ref, uploadBytes, getDownloadURL} from "firebase/storage";

const MAX_SIDE = 1920;
const MAX_BYTES = 450_000;

const __dirname = dirname(fileURLToPath(import.meta.url));
for (const line of readFileSync(resolve(__dirname, "../.env.local"), "utf8").split("\n")) {
  const match = line.match(/^([\w.-]+)=(.*)$/);
  if (match) process.env[match[1]] ??= match[2];
}

const backupPath = process.argv[2];
const write = process.argv.includes("--write");
const restore = process.argv.includes("--restore");
if (!backupPath || backupPath.startsWith("--")) {
  console.error("usage: node scripts/shrink-gallery-photos.mjs <backup.json> [--write | --restore]");
  process.exit(1);
}

const app = initializeApp({
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
});
await signInAnonymously(getAuth(app));
const db = getFirestore(app);
const storage = getStorage(app);

if (restore) {
  const backup = JSON.parse(readFileSync(backupPath, "utf8"));
  for (const [id, photos] of Object.entries(backup)) {
    await updateDoc(doc(db, "cars", id), {photos});
    console.log(`restored ${photos.length} photos → ${id}`);
  }
  process.exit(0);
}

const cars = (await getDocs(collection(db, "cars"))).docs.map((d) => d.data());
if (write) {
  if (existsSync(backupPath)) {
    console.error(`${backupPath} already exists: refusing to overwrite an earlier backup.`);
    process.exit(1);
  }
  writeFileSync(backupPath, JSON.stringify(Object.fromEntries(cars.map((c) => [c.id, c.photos ?? []])), null, 2));
  console.log(`Old photo lists saved to ${backupPath}`);
}

const stamp = Date.now();
const kb = (n) => `${Math.round(n / 1024)} KB`;
let before = 0;
let after = 0;
let changed = 0;
let failed = 0;

async function download(url) {
  for (let attempt = 1; ; attempt++) {
    try {
      const res = await fetch(url, {signal: AbortSignal.timeout(120_000)});
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return Buffer.from(await res.arrayBuffer());
    } catch (e) {
      if (attempt === 3) throw e;
    }
  }
}

for (const car of cars.sort((a, b) => a.id.localeCompare(b.id))) {
  const photos = car.photos ?? [];
  if (!photos.length) continue;
  const next = [...photos];
  let carChanged = 0;
  // A few at a time: quick, without flooding the connection.
  for (let i = 0; i < photos.length; i += 4) {
    await Promise.all(
      photos.slice(i, i + 4).map(async (url, k) => {
        const n = i + k;
        try {
          if (!url.includes("firebasestorage.googleapis.com")) return;
          const original = await download(url);
          const meta = await sharp(original).metadata();
          before += original.length;
          const big = Math.max(meta.width ?? 0, meta.height ?? 0) > MAX_SIDE || original.length > MAX_BYTES;
          if (!big) {
            after += original.length;
            return;
          }
          const small = await sharp(original)
            .rotate() // honour the camera's orientation before the tag is dropped
            .resize({width: MAX_SIDE, height: MAX_SIDE, fit: "inside", withoutEnlargement: true})
            .jpeg({quality: 82, mozjpeg: true})
            .toBuffer();
          after += small.length;
          carChanged++;
          if (!write) return;
          const storageRef = ref(storage, `cars/${car.id}/${stamp}-s${String(n + 1).padStart(2, "0")}.jpg`);
          await uploadBytes(storageRef, small, {
            contentType: "image/jpeg",
            cacheControl: "public, max-age=31536000, immutable",
          });
          next[n] = await getDownloadURL(storageRef);
        } catch (e) {
          failed++;
          console.log(`  ! ${car.id} photo ${n + 1}: ${e.message} (left as it was)`);
        }
      }),
    );
  }
  if (write && carChanged) await updateDoc(doc(db, "cars", car.id), {photos: next});
  changed += carChanged;
  console.log(`${car.id}: ${carChanged} of ${photos.length} ${write ? "re-saved" : "would be re-saved"}`);
}

console.log(
  `\n${changed} photos ${write ? "re-saved" : "to re-save"}, ${failed} failed. Gallery total ${kb(before)} → ${kb(after)}.` +
    (write ? "" : "\nDry run: nothing was changed. Add --write to do it."),
);
process.exit(0);
