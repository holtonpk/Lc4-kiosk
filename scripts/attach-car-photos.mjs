// Uploads a set of gallery photos for each car and lists them on the car's
// page (the Photos tab).
//   node scripts/attach-car-photos.mjs <folder>
// The folder holds one sub-folder per car, named with the car's id, with the
// photos inside in the order they should appear (01.jpg, 02.jpg, ...).
// A car that already has photos is left alone unless --replace is passed.
import {readFileSync, readdirSync, statSync} from "node:fs";
import {resolve, dirname, join} from "node:path";
import {fileURLToPath} from "node:url";
import {initializeApp} from "firebase/app";
import {getAuth, signInAnonymously} from "firebase/auth";
import {getFirestore, doc, getDoc, updateDoc} from "firebase/firestore";
import {getStorage, ref, uploadBytes, getDownloadURL} from "firebase/storage";

const __dirname = dirname(fileURLToPath(import.meta.url));
for (const line of readFileSync(resolve(__dirname, "../.env.local"), "utf8").split("\n")) {
  const match = line.match(/^([\w.-]+)=(.*)$/);
  if (match) process.env[match[1]] ??= match[2];
}

const dir = process.argv[2];
const replace = process.argv.includes("--replace");
if (!dir) {
  console.error("usage: node scripts/attach-car-photos.mjs <folder> [--replace]");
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
const stamp = Date.now();

for (const id of readdirSync(dir).filter((f) => statSync(join(dir, f)).isDirectory()).sort()) {
  const snap = await getDoc(doc(db, "cars", id));
  if (!snap.exists()) {
    console.log(`No car "${id}", skipped`);
    continue;
  }
  const car = snap.data();
  if (car.photos?.length && !replace) {
    console.log(`${id} already has ${car.photos.length} photos, skipped`);
    continue;
  }
  const urls = [];
  for (const file of readdirSync(join(dir, id)).filter((f) => /\.jpe?g$/i.test(f)).sort()) {
    const storageRef = ref(storage, `cars/${id}/${stamp}-${file}`);
    await uploadBytes(storageRef, readFileSync(join(dir, id, file)), {contentType: "image/jpeg"});
    urls.push(await getDownloadURL(storageRef));
  }
  await updateDoc(doc(db, "cars", id), {photos: urls});
  console.log(`${urls.length} photos → ${car.year} ${car.model}`);
}
process.exit(0);
