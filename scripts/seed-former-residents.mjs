// Adds the original list of former residents to Firestore.
// Usage: node scripts/seed-former-residents.mjs
// Safe to re-run: cars that already exist are left alone, so admin edits survive.
import {readFileSync} from "node:fs";
import {resolve, dirname} from "node:path";
import {fileURLToPath} from "node:url";
import {initializeApp} from "firebase/app";
import {getAuth, signInAnonymously} from "firebase/auth";
import {getFirestore, doc, getDoc, setDoc} from "firebase/firestore";
import {paintHex} from "../lib/paint.ts";

const __dirname = dirname(fileURLToPath(import.meta.url));

for (const line of readFileSync(resolve(__dirname, "../.env.local"), "utf8").split("\n")) {
  const match = line.match(/^([\w.-]+)=(.*)$/);
  if (match) process.env[match[1]] ??= match[2];
}

// [year bought, model year, name, color] — in the order they were bought.
const FORMER = [
  [2009, 2004, "911 Carrera 4S", "White"],
  [2015, 2014, "911 Carrera S", "White"],
  [2016, 2016, "Cayman GT4", "GT Silver"],
  [2018, 2017, "911 Carrera S", "Carmine Red"],
  [2018, 2015, "911 GT3", "White"],
  [2020, 2019, "911 GT3 RS", "Lizard Green"],
  [2021, 2020, "718 Spyder", "White"],
  [2021, 2021, "Panamera GTS", "Chalk"],
  [2022, 2021, "911 Carrera 4S", "GT Silver"],
  [2022, 2022, "718 Cayman GT4 RS", "Carmine Red"],
];

const app = initializeApp({
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
});
const db = getFirestore(app);

// Writes need a signed-in user, the same anonymous sign-in the admin uses.
await signInAnonymously(getAuth(app));

let added = 0;
for (const [i, [yearBought, year, name, color]] of FORMER.entries()) {
  // Zero-padded so these sort ahead of admin-created ids (car-<timestamp>-…)
  // and keep this order within a purchase year.
  const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, "-");
  const id = `car-${String(i + 1).padStart(13, "0")}-${slug}`;
  const ref = doc(db, "cars", id);
  if ((await getDoc(ref)).exists()) {
    console.log(`Exists, skipped: ${id}`);
    continue;
  }
  await setDoc(ref, {
    id,
    year,
    model: name,
    shortName: name,
    tagline: "",
    heroImage: "",
    specs: {engine: [], drivetrain: [], performance: [], dimensions: []},
    videos: [],
    photos: [],
    former: true,
    // Keeps kiosks on an older build from showing it in the garage grid.
    hidden: true,
    yearBought,
    color,
    colorHex: paintHex(color),
  });
  added++;
  console.log(`Added ${yearBought}: ${year} ${name} (${color})`);
}

console.log(`Done. Added ${added} of ${FORMER.length} former residents.`);
process.exit(0);
