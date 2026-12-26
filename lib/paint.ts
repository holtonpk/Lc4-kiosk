// Paint presets for the admin's former-resident form: one tap fills in both
// the paint name and its swatch. Hex values are screen approximations.
export const PAINTS: {name: string; hex: string}[] = [
  {name: "White", hex: "#F4F4F1"},
  {name: "Chalk", hex: "#C9C8C1"},
  {name: "GT Silver", hex: "#A9AEB2"},
  {name: "Agate Grey", hex: "#5C6063"},
  {name: "Black", hex: "#0B0B0C"},
  {name: "Guards Red", hex: "#D5001C"},
  {name: "Carmine Red", hex: "#A1122A"},
  {name: "Racing Yellow", hex: "#F6D300"},
  {name: "Lizard Green", hex: "#7FCB2B"},
  {name: "Shark Blue", hex: "#1F74C4"},
];

export const paintHex = (name: string) =>
  PAINTS.find((p) => p.name.toLowerCase() === name.trim().toLowerCase())?.hex;
