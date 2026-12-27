// Official model lettering for the big name behind each car (the "911",
// "718", "Cayenne" badges). Those are Porsche's own artwork, so they are not
// drawn here: put the supplied file in public/brand/models/ and list it below,
// keyed by the model number or name as it appears in the car's name.
//
//   "911": "/brand/models/911.svg",
//
// SVG or transparent PNG, any colour (only its shape is used). A model with no
// entry falls back to the built-in numerals.
export const MODEL_ART: Record<string, string> = {
  // Porsche Design System model signature.
  // Our own lettering: hand-painted 1950s race numbers.
  "550": "/brand/models/550.svg",
  "718": "/brand/models/718.svg",
  "911": "/brand/models/911.svg",
  cayenne: "/brand/models/cayenne.svg",
  // The 2016 Cayman GT4 predates the 718 name but belongs to the same line.
  cayman: "/brand/models/718.svg",
  panamera: "/brand/models/panamera.svg",
};

// The marque's crest behind the year and title on a car's page. The file is the
// one-colour crest from the Simple Icons project (black on transparent); the
// page shows it in faint white. To use other artwork, replace the file with
// another one-colour SVG or transparent PNG. Set to null for plain lettering.
export const BRAND_ART: string | null = "/brand/porsche-crest.svg";

// "911 Targa 4S" → "911", "550A Spyder" → "550"; otherwise the first word.
export function modelKey(name: string): string {
  return name.match(/\d{3}/)?.[0] ?? name.trim().split(/\s+/)[0] ?? "";
}
