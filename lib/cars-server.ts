import {unstable_cache} from "next/cache";
import {collection, getDocs, orderBy, query} from "firebase/firestore";
import {db} from "@/lib/firebase";
import type {Car} from "@/lib/cars";

export const CARS_TAG = "cars";

export const getAllCars = unstable_cache(
  async (): Promise<Car[]> => {
    const q = query(collection(db, "cars"), orderBy("year"));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as Car);
  },
  ["cars-all"],
  {tags: [CARS_TAG], revalidate: 3600},
);

// One car, read from the same saved list as the garage. (It used to be saved
// separately per car, so a car's page could show older data than the garage
// did: photos added to the database were missing from some pages for up to
// an hour.)
export async function getCarById(id: string): Promise<Car | null> {
  return (await getAllCars()).find((c) => c.id === id) ?? null;
}
