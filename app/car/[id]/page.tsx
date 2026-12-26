import {getAllCars, getCarById} from "@/lib/cars-server";
import {inGarage, onKiosk} from "@/lib/carFilters";
import {carStats} from "@/lib/carStats";
import CarView, {type GarageBest} from "./CarView";

export async function generateStaticParams() {
  const cars = await getAllCars();
  return cars.filter(onKiosk).map((car) => ({id: car.id}));
}

export default async function CarPage({params}: {params: Promise<{id: string}>}) {
  const {id} = await params;
  const [car, allCars] = await Promise.all([getCarById(id), getAllCars()]);

  if (!car || !onKiosk(car))
    return (
      <div className="w-screen h-screen bg-black flex items-center justify-center">
        <p className="text-body text-zinc-500">Vehicle not found.</p>
      </div>
    );

  // The yardstick for this car's stat bars: the best of the cars in the garage.
  const stats = allCars.filter(inGarage).map(carStats);
  const best: GarageBest = {
    hp: Math.max(0, ...stats.map((s) => s.hp)),
    speed: Math.max(0, ...stats.map((s) => s.speed)),
    zeroSixty: Math.min(...stats.map((s) => s.zeroSixty).filter((v) => v > 0), Infinity),
  };
  if (!Number.isFinite(best.zeroSixty)) best.zeroSixty = 0;

  return <CarView car={car} best={best} />;
}
