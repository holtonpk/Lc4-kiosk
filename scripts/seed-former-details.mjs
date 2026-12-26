// Fills in the former residents' car pages: a one-line description, the three
// headline figures and the spec sheet, from the manufacturer's US figures for
// each model.
//   node scripts/seed-former-details.mjs
// Safe to re-run: a car that already has a description, figures or spec lines
// is left alone, so admin edits survive. Pass --replace to overwrite.
import {readFileSync} from "node:fs";
import {resolve, dirname} from "node:path";
import {fileURLToPath} from "node:url";
import {initializeApp} from "firebase/app";
import {getAuth, signInAnonymously} from "firebase/auth";
import {getFirestore, collection, getDocs, doc, updateDoc} from "firebase/firestore";

const __dirname = dirname(fileURLToPath(import.meta.url));
for (const line of readFileSync(resolve(__dirname, "../.env.local"), "utf8").split("\n")) {
  const match = line.match(/^([\w.-]+)=(.*)$/);
  if (match) process.env[match[1]] ??= match[2];
}
const replace = process.argv.includes("--replace");

// Keyed by the car's place in the order they were bought (car-000000000000N-…).
const DETAILS = {
  1: {
    tagline: "The Turbo's wide body and brakes, with the naturally aspirated flat-six.",
    horsepower: 315, topSpeed: 174, zeroToSixty: 4.9,
    engine: ["Engine: 3.6-liter naturally aspirated flat-six", "Horsepower: 315 hp @ 6,800 rpm", "Torque: 273 lb-ft @ 4,250 rpm (370 Nm)"],
    drivetrain: ["Drivetrain: All-wheel drive (AWD)", "Transmission: 6-speed manual (5-speed Tiptronic S optional)"],
    performance: ["Top Speed: 174 mph (280 km/h)", "Acceleration (0-60 mph): 4.9 seconds"],
    dimensions: ["Wheelbase: 92.5 inches (2,350 mm)", "Length: 174.6 inches (4,435 mm)", "Width: 72.0 inches without mirrors (1,830 mm)", "Curb Weight: Approx. 3,240 lbs (1,470 kg)"],
  },
  2: {
    tagline: "The 991 generation: longer wheelbase, lighter body, 400 naturally aspirated horsepower.",
    horsepower: 400, topSpeed: 188, zeroToSixty: 4.3,
    engine: ["Engine: 3.8-liter naturally aspirated flat-six", "Horsepower: 400 hp @ 7,400 rpm", "Torque: 325 lb-ft @ 5,600 rpm (440 Nm)"],
    drivetrain: ["Drivetrain: Rear-wheel drive (RWD)", "Transmission: 7-speed manual (7-speed PDK optional)"],
    performance: ["Top Speed: 188 mph (302 km/h)", "Acceleration (0-60 mph): 4.3 seconds"],
    dimensions: ["Wheelbase: 96.5 inches (2,450 mm)", "Length: 176.8 inches (4,491 mm)", "Width: 71.2 inches without mirrors (1,808 mm)", "Curb Weight: Approx. 3,120 lbs (1,415 kg)"],
  },
  3: {
    tagline: "The first Cayman GT4: the 911 Carrera S engine, GT3 suspension parts, manual only.",
    horsepower: 385, topSpeed: 183, zeroToSixty: 4.2,
    engine: ["Engine: 3.8-liter naturally aspirated flat-six, mid-mounted", "Horsepower: 385 hp @ 7,400 rpm", "Torque: 309 lb-ft @ 4,750–6,000 rpm (420 Nm)"],
    drivetrain: ["Drivetrain: Rear-wheel drive (RWD)", "Transmission: 6-speed manual"],
    performance: ["Top Speed: 183 mph (295 km/h)", "Acceleration (0-60 mph): 4.2 seconds"],
    dimensions: ["Wheelbase: 97.8 inches (2,484 mm)", "Length: 174.7 inches (4,438 mm)", "Width: 71.5 inches without mirrors (1,817 mm)", "Curb Weight: Approx. 2,955 lbs (1,340 kg)"],
  },
  4: {
    tagline: "The first turbocharged Carrera S: a 3.0-liter twin-turbo flat-six.",
    horsepower: 420, topSpeed: 191, zeroToSixty: 4.1,
    engine: ["Engine: 3.0-liter twin-turbo flat-six", "Horsepower: 420 hp @ 6,500 rpm", "Torque: 368 lb-ft @ 1,700–5,000 rpm (500 Nm)"],
    drivetrain: ["Drivetrain: Rear-wheel drive (RWD)", "Transmission: 7-speed manual (7-speed PDK optional)"],
    performance: ["Top Speed: 191 mph (308 km/h)", "Acceleration (0-60 mph): 4.1 seconds"],
    dimensions: ["Wheelbase: 96.5 inches (2,450 mm)", "Length: 177.1 inches (4,499 mm)", "Width: 71.2 inches without mirrors (1,808 mm)", "Curb Weight: Approx. 3,150 lbs (1,430 kg)"],
  },
  5: {
    tagline: "A 9,000 rpm flat-six and the first 911 with rear-axle steering.",
    horsepower: 475, topSpeed: 195, zeroToSixty: 3.3,
    engine: ["Engine: 3.8-liter naturally aspirated flat-six", "Horsepower: 475 hp @ 8,250 rpm", "Torque: 324 lb-ft @ 6,250 rpm (440 Nm)"],
    drivetrain: ["Drivetrain: Rear-wheel drive (RWD) with rear-axle steering", "Transmission: 7-speed PDK"],
    performance: ["Top Speed: 195 mph (315 km/h)", "Acceleration (0-60 mph): 3.3 seconds"],
    dimensions: ["Wheelbase: 96.7 inches (2,457 mm)", "Length: 178.9 inches (4,545 mm)", "Width: 72.9 inches without mirrors (1,852 mm)", "Curb Weight: Approx. 3,150 lbs (1,430 kg)"],
  },
  6: {
    tagline: "A 4.0-liter, 520 hp flat-six in the Turbo's wide body, built for the track.",
    horsepower: 520, topSpeed: 193, zeroToSixty: 3.0,
    engine: ["Engine: 4.0-liter naturally aspirated flat-six", "Horsepower: 520 hp @ 8,250 rpm", "Torque: 346 lb-ft @ 6,000 rpm (470 Nm)"],
    drivetrain: ["Drivetrain: Rear-wheel drive (RWD) with rear-axle steering", "Transmission: 7-speed PDK"],
    performance: ["Top Speed: 193 mph (312 km/h)", "Acceleration (0-60 mph): 3.0 seconds"],
    dimensions: ["Wheelbase: 96.6 inches (2,453 mm)", "Length: 179.4 inches (4,557 mm)", "Width: 74.0 inches without mirrors (1,880 mm)", "Curb Weight: Approx. 3,150 lbs (1,430 kg)"],
  },
  7: {
    tagline: "The open-top sibling of the Cayman GT4: a 4.0-liter flat-six and a manual gearbox.",
    horsepower: 414, topSpeed: 187, zeroToSixty: 4.2,
    engine: ["Engine: 4.0-liter naturally aspirated flat-six, mid-mounted", "Horsepower: 414 hp @ 7,600 rpm", "Torque: 309 lb-ft @ 5,000–6,800 rpm (420 Nm)"],
    drivetrain: ["Drivetrain: Rear-wheel drive (RWD)", "Transmission: 6-speed manual"],
    performance: ["Top Speed: 187 mph (301 km/h)", "Acceleration (0-60 mph): 4.2 seconds"],
    dimensions: ["Wheelbase: 97.8 inches (2,484 mm)", "Length: 174.5 inches (4,430 mm)", "Width: 70.9 inches without mirrors (1,801 mm)", "Curb Weight: Approx. 3,200 lbs (1,450 kg)"],
  },
  8: {
    tagline: "The driver's Panamera: a twin-turbo V8, all-wheel drive and four seats.",
    horsepower: 473, topSpeed: 186, zeroToSixty: 3.7,
    engine: ["Engine: 4.0-liter twin-turbo V8", "Horsepower: 473 hp @ 6,500 rpm", "Torque: 457 lb-ft @ 1,800–4,000 rpm (620 Nm)"],
    drivetrain: ["Drivetrain: All-wheel drive (AWD)", "Transmission: 8-speed PDK"],
    performance: ["Top Speed: 186 mph (300 km/h)", "Acceleration (0-60 mph): 3.7 seconds"],
    dimensions: ["Wheelbase: 116.1 inches (2,950 mm)", "Length: 198.8 inches (5,053 mm)", "Width: 76.3 inches without mirrors (1,937 mm)", "Curb Weight: Approx. 4,650 lbs (2,110 kg)"],
  },
  9: {
    tagline: "The 992 generation with all-wheel drive and 443 twin-turbo horsepower.",
    horsepower: 443, topSpeed: 190, zeroToSixty: 3.4,
    engine: ["Engine: 3.0-liter twin-turbo flat-six", "Horsepower: 443 hp @ 6,500 rpm", "Torque: 390 lb-ft @ 2,300–5,000 rpm (530 Nm)"],
    drivetrain: ["Drivetrain: All-wheel drive (AWD)", "Transmission: 8-speed PDK (7-speed manual optional)"],
    performance: ["Top Speed: 190 mph (306 km/h)", "Acceleration (0-60 mph): 3.4 seconds"],
    dimensions: ["Wheelbase: 96.5 inches (2,450 mm)", "Length: 177.9 inches (4,519 mm)", "Width: 72.9 inches without mirrors (1,852 mm)", "Curb Weight: Approx. 3,490 lbs (1,580 kg)"],
  },
  10: {
    tagline: "The 911 GT3's 9,000 rpm engine, mounted in the middle.",
    horsepower: 493, topSpeed: 196, zeroToSixty: 3.2,
    engine: ["Engine: 4.0-liter naturally aspirated flat-six, mid-mounted", "Horsepower: 493 hp @ 8,400 rpm", "Torque: 331 lb-ft @ 6,750 rpm (450 Nm)"],
    drivetrain: ["Drivetrain: Rear-wheel drive (RWD)", "Transmission: 7-speed PDK"],
    performance: ["Top Speed: 196 mph (315 km/h)", "Acceleration (0-60 mph): 3.2 seconds"],
    dimensions: ["Wheelbase: 97.8 inches (2,482 mm)", "Length: 175.3 inches (4,456 mm)", "Width: 71.7 inches without mirrors (1,822 mm)", "Curb Weight: Approx. 3,230 lbs (1,465 kg)"],
  },
};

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

for (const snap of (await getDocs(collection(db, "cars"))).docs) {
  const car = snap.data();
  const n = Number(car.id.match(/^car-0+(\d+)-/)?.[1]);
  const d = car.former && DETAILS[n];
  if (!d) continue;
  const filled = car.tagline || car.horsepower || Object.values(car.specs ?? {}).some((lines) => lines?.length);
  if (filled && !replace) {
    console.log(`${car.id} already has details, skipped`);
    continue;
  }
  const {tagline, horsepower, topSpeed, zeroToSixty, ...specs} = d;
  await updateDoc(doc(db, "cars", car.id), {tagline, horsepower, topSpeed, zeroToSixty, specs});
  console.log(`${car.year} ${car.model}: details added`);
}
process.exit(0);
