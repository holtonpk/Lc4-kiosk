import type {Car} from "@/lib/cars";

// Where a car appears on the kiosk. Type-only import: the kiosk pages use
// these without pulling in Firestore.

// The garage grid.
export const inGarage = (car: Car) => !car.former && !car.hidden;

// The Former Residents timeline. `hidden` is deliberately ignored: former cars
// are saved with it set so a kiosk still running an older build (which only
// knows `hidden`) keeps them out of its garage grid.
export const isFormer = (car: Car) => !!car.former;

// Everything the kiosk shows, and so every car with a detail page.
export const onKiosk = (car: Car) => inGarage(car) || isFormer(car);

// Oldest purchase first; cars bought the same year keep the order they were added.
export function byYearBought(a: Car, b: Car) {
  return (a.yearBought ?? a.year) - (b.yearBought ?? b.year) || a.id.localeCompare(b.id);
}

// Set when a former resident's page is opened from the timeline, so the way
// back lands on Former Residents with that car in focus (sessionStorage key).
export const RETURN_TO_FORMER = "lc4-former";

// Set once the "swipe to explore" prompt has been shown; cleared whenever the
// home screen comes up, which is where a visitor's session starts.
export const SWIPE_PROMPT_SEEN = "lc4-swipe-seen";
