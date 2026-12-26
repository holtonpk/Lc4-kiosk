import type {Car} from "@/lib/cars";

// The three headline figures. The admin's dedicated fields win; older cars
// fall back to reading them out of the spec lines. 0 means "not known".
export function carStats(car: Car) {
  const hp =
    car.horsepower ??
    parseInt(car.specs.engine.find((s) => s.includes("hp"))?.match(/(\d+)\s*hp/)?.[1] || "0");
  const speed =
    car.topSpeed ??
    parseInt(car.specs.performance.find((s) => s.includes("Top Speed"))?.match(/(\d+)\s*mph/)?.[1] || "0");
  const zeroSixty =
    car.zeroToSixty ??
    parseFloat(car.specs.performance.find((s) => s.includes("0–60"))?.match(/([\d.]+)\s*seconds/)?.[1] || "0");
  return {hp, speed, zeroSixty};
}
