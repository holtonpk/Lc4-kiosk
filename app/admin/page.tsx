"use client";
import {useState} from "react";
import {useRouter} from "next/navigation";
import Image from "next/image";
import {useCars, deleteCar, saveCar, type Car} from "@/lib/cars";
import {byYearBought} from "@/lib/carFilters";
import ConfirmDialog from "@/components/ConfirmDialog";

export default function AdminHomePage() {
  const router = useRouter();
  const {cars: allCars, loading} = useCars();
  const cars = allCars.filter((car) => !car.former);
  const former = allCars.filter((car) => car.former).sort(byYearBought);
  const [toDelete, setToDelete] = useState<Car | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [toggling, setToggling] = useState<string | null>(null);

  async function toggleHidden(car: Car) {
    setToggling(car.id);
    await saveCar({...car, hidden: !car.hidden});
    setToggling(null);
  }

  async function confirmDelete() {
    if (!toDelete) return;
    setDeleting(true);
    await deleteCar(toDelete.id);
    setDeleting(false);
    setToDelete(null);
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-3xl font-bold text-zinc-900">Your Vehicles</h1>
        <button
          onClick={() => router.push("/admin/new")}
          className="rounded-xl bg-[#5B9BD5] px-6 py-4 text-body font-semibold text-white shadow hover:bg-[#1B3A5C] transition-colors"
        >
          + Add New Vehicle
        </button>
      </div>

      {loading ? (
        <p className="text-body text-zinc-500">Loading vehicles…</p>
      ) : cars.length === 0 ? (
        <p className="text-body text-zinc-500">
          No vehicles yet. Tap &quot;Add New Vehicle&quot; to add your first
          one.
        </p>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-5">
          {cars.map((car) => (
            <div
              key={car.id}
              className="rounded-2xl bg-white shadow overflow-hidden flex flex-col"
            >
              <button
                onClick={() => router.push(`/admin/${car.id}`)}
                className="text-left flex-1"
              >
                <div className={`relative h-36 bg-zinc-100 ${car.hidden ? "opacity-40" : ""}`}>
                  {car.heroImage ? (
                    <Image
                      src={car.heroImage}
                      alt={car.shortName}
                      fill
                      className="object-contain p-2"
                    />
                  ) : (
                    <div className="absolute inset-0 flex items-center justify-center text-zinc-400 text-caption">
                      No photo yet
                    </div>
                  )}
                </div>
                <div className="p-4">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-caption text-zinc-500">{car.year}</p>
                    {car.hidden && (
                      <span className="rounded-full bg-zinc-200 px-2.5 py-0.5 text-caption font-semibold uppercase tracking-wider text-zinc-600">
                        Hidden
                      </span>
                    )}
                  </div>
                  <p className="text-xl font-bold text-zinc-900">
                    {car.shortName || "Untitled Vehicle"}
                  </p>
                </div>
              </button>
              <div className="flex gap-2 px-4 pb-4">
                <button
                  onClick={() => router.push(`/admin/${car.id}`)}
                  className="flex-1 rounded-lg bg-zinc-900 text-white py-2.5 text-caption font-semibold hover:bg-zinc-700"
                >
                  Edit
                </button>
                <button
                  onClick={() => toggleHidden(car)}
                  disabled={toggling === car.id}
                  className="rounded-lg border border-zinc-300 text-zinc-600 px-3 py-2.5 text-caption font-semibold hover:bg-zinc-50 disabled:opacity-50"
                >
                  {car.hidden ? "Show" : "Hide"}
                </button>
                <button
                  onClick={() => setToDelete(car)}
                  className="rounded-lg border border-zinc-300 text-zinc-600 px-3 py-2.5 text-caption font-semibold hover:bg-zinc-50"
                >
                  Remove
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {!loading && (
        <section className="mt-12">
          <div className="flex items-center justify-between gap-4 mb-2">
            <h2 className="text-3xl font-bold text-zinc-900">Former Residents</h2>
            <button
              onClick={() => router.push("/admin/former/new")}
              className="rounded-xl border border-zinc-900 px-6 py-4 text-body font-semibold text-zinc-900 hover:bg-zinc-50"
            >
              + Add Former Resident
            </button>
          </div>
          <p className="text-caption text-zinc-500 mb-6">
            Cars no longer owned, listed on the kiosk by the year they were bought. To move a car here from
            the garage, edit it and turn on &quot;Former Resident&quot;.
          </p>
          {former.length === 0 ? (
            <p className="text-body text-zinc-500">
              None yet. The kiosk only shows the Former Residents tab once there&apos;s at least one.
            </p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-5">
              {former.map((car) => (
                <div
                  key={car.id}
                  className="rounded-2xl bg-white shadow overflow-hidden flex flex-col"
                >
                  <button
                    onClick={() => router.push(`/admin/${car.id}`)}
                    className="text-left flex-1"
                  >
                    <div className="relative h-36 bg-zinc-100">
                      {car.heroImage ? (
                        <Image
                          src={car.heroImage}
                          alt={car.shortName}
                          fill
                          className="object-contain p-2"
                        />
                      ) : (
                        <div className="absolute inset-0 flex items-center justify-center text-zinc-400 text-caption">
                          No photo yet
                        </div>
                      )}
                    </div>
                    <div className="p-4">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-caption text-zinc-500">{car.year}</p>
                        <span className="rounded-full bg-zinc-200 px-2.5 py-0.5 text-caption font-semibold uppercase tracking-wider text-zinc-600">
                          {car.yearBought ? `Bought ${car.yearBought}` : "Year bought not set"}
                        </span>
                      </div>
                      <p className="text-xl font-bold text-zinc-900">
                        {car.shortName || "Untitled Vehicle"}
                      </p>
                    </div>
                  </button>
                  <div className="flex gap-2 px-4 pb-4">
                    <button
                      onClick={() => router.push(`/admin/${car.id}`)}
                      className="flex-1 rounded-lg bg-zinc-900 text-white py-2.5 text-caption font-semibold hover:bg-zinc-700"
                    >
                      Edit
                    </button>
                    <button
                      onClick={() => setToDelete(car)}
                      className="rounded-lg border border-zinc-300 text-zinc-600 px-3 py-2.5 text-caption font-semibold hover:bg-zinc-50"
                    >
                      Remove
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      <ConfirmDialog
        open={!!toDelete}
        title="Remove this vehicle?"
        message={`"${toDelete?.shortName || "This vehicle"}" will be permanently removed from the kiosk. This can't be undone.`}
        confirmLabel={deleting ? "Removing…" : "Yes, Remove It"}
        danger
        onConfirm={confirmDelete}
        onCancel={() => setToDelete(null)}
      />
    </div>
  );
}
