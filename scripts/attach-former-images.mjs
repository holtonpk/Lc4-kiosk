// Uploads the processed former-resident photos and sets each as its car's
// main photo.
//   node scripts/attach-former-images.mjs <folder of NN-name.webp files>
// Files are matched to cars by their leading number (01 → first car bought).
// A car that already has a photo is left alone unless --replace is passed.
import {readFileSync, readdirSync} from "node:fs";
import {resolve, dirname, join} from "node:path";
import {fileURLToPath} from "node:url";
import {initializeApp} from "firebase/app";
import {getAuth, signInAnonymously} from "firebase/auth";
import {getFirestore, collection, getDocs, doc, updateDoc} from "firebase/firestore";
import {getStorage, ref, uploadBytes, getDownloadURL} from "firebase/storage";

const __dirname = dirname(fileURLToPath(import.meta.url));
for (const line of readFileSync(resolve(__dirname, "../.env.local"), "utf8").split("\n")) {
  const match = line.match(/^([\w.-]+)=(.*)$/);
  if (match) process.env[match[1]] ??= match[2];
}

const dir = process.argv[2];
const replace = process.argv.includes("--replace");
if (!dir) {
  console.error("usage: node scripts/attach-former-images.mjs <folder> [--replace]");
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

// The seeded former residents: car-0000000000001-…, …02-…, and so on.
const cars = (await getDocs(collection(db, "cars"))).docs.map((d) => d.data());
const stamp = Date.now();

for (const file of readdirSync(dir).filter((f) => /^\d+-.*\.webp$/.test(f)).sort()) {
  const n = parseInt(file, 10);
  const car = cars.find((c) => c.former && c.id.startsWith(`car-${String(n).padStart(13, "0")}-`));
  if (!car) {
    console.log(`No former resident #${n} for ${file}, skipped`);
    continue;
  }
  if (car.heroImage && !replace) {
    console.log(`${car.id} already has a photo, skipped`);
    continue;
  }
  const storageRef = ref(storage, `cars/${car.id}/${stamp}-${file}`);
  await uploadBytes(storageRef, readFileSync(join(dir, file)), {contentType: "image/webp"});
  await updateDoc(doc(db, "cars", car.id), {heroImage: await getDownloadURL(storageRef)});
  console.log(`${file} → ${car.year} ${car.model}`);
}
process.exit(0);
