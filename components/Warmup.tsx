"use client";

import {useEffect} from "react";
import {usePathname, useRouter} from "next/navigation";
import {optimized, warm, W_CARD, W_FULL, W_THUMB} from "@/lib/img";

// Gets everything ready before it is asked for. Once the page on screen has
// finished loading and the browser is idle, it fetches every car's page and
// main photo in the background, so a tap shows the next screen at once.
// It also turns on the image cache (public/sw.js) that keeps photos on the
// kiosk between visits and restarts.

type Lite = {id: string; heroImage: string};

// Next keeps a fetched page ready for five minutes; refresh just inside that.
const REFRESH_MS = 4.5 * 60 * 1000;

export default function Warmup({cars}: {cars: Lite[]}) {
  const router = useRouter();
  const admin = usePathname().startsWith("/admin");

  useEffect(() => {
    if (admin) return;
    if (process.env.NODE_ENV === "production" && "serviceWorker" in navigator)
      navigator.serviceWorker.register("/sw.js").catch(() => {});

    const routes = () => {
      router.prefetch("/garage");
      for (const car of cars) router.prefetch(`/car/${car.id}`);
    };
    const photos = () => {
      const portrait = matchMedia("(orientation: portrait)").matches;
      const heroes = cars.filter((c) => c.heroImage).map((c) => c.heroImage);
      warm([
        // what the garage and the car pages show first
        ...heroes.map((src) => optimized(src, W_CARD)),
        // the small copy the floor reflection is measured from
        ...heroes.map((src) => optimized(src, W_THUMB)),
        // the car page's photo when the screen is upright, and full screen
        ...(portrait ? heroes.map((src) => optimized(src, W_FULL)) : []),
      ]);
    };

    let idle = 0;
    const start = () => {
      idle = window.requestIdleCallback?.(() => (routes(), photos()), {timeout: 3000}) ?? 0;
    };
    if (document.readyState === "complete") start();
    else window.addEventListener("load", start, {once: true});
    const again = setInterval(routes, REFRESH_MS);
    return () => {
      window.removeEventListener("load", start);
      window.cancelIdleCallback?.(idle);
      clearInterval(again);
    };
  }, [admin, cars, router]);

  return null;
}
