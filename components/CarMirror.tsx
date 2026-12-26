"use client";

import Image from "next/image";
import {useEffect, useState} from "react";

/*
 * Floor reflection under a car photo (polished look only; hidden in classic).
 *
 * The cars are shot at an angle, so their tyres touch the ground along a V:
 * lowest at the near front wheel, rising towards the rear and towards the far
 * front corner. A plain flip would leave the mirror image hanging under the
 * rear wheel, so the copy is split at the front wheel and each half is flipped
 * and sheared to lie along its own side of the V. Where that V sits is read
 * from the photo itself, so every car — including ones added later in the
 * admin — gets a reflection that meets its tyres. Styling is in polish.css.
 */

type Geometry = {x: number; y: number; side: number; nose: number};

const cache = new Map<string, Geometry | null>();

async function measure(src: string): Promise<Geometry | null> {
  // A small copy is plenty, and it's the size the garage already has cached.
  const img = document.createElement("img");
  img.src = `/_next/image?url=${encodeURIComponent(src)}&w=384&q=75`;
  await img.decode();
  const W = img.naturalWidth;
  const H = img.naturalHeight;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  ctx.drawImage(img, 0, 0);
  const alpha = ctx.getImageData(0, 0, W, H).data;

  // The underside of the car: the lowest solid pixel in each column. Solid
  // only, so the soft drop shadow in the photo doesn't count as car.
  const low: number[] = [];
  for (let x = 0; x < W; x++) {
    let y = H - 1;
    while (y >= 0 && alpha[(y * W + x) * 4 + 3] < 250) y--;
    low.push(y);
  }
  const floor = Math.max(...low);
  if (floor < H * 0.5) return null;

  // The near front tyre is the lowest point; take the middle of its footprint.
  const foot = low.map((y, x) => (y >= floor - 1 ? x : -1)).filter((x) => x >= 0);
  const fx = foot[Math.floor(foot.length / 2)];

  // The ground line on each side is the shallowest line from that tyre that
  // still passes under the rest of the car.
  const rise = (dir: 1 | -1) => {
    let best = Infinity;
    for (let x = fx + dir * Math.round(W * 0.12); x >= 0 && x < W; x += dir) {
      if (low[x] < 0) continue;
      best = Math.min(best, (floor - low[x]) / Math.abs(x - fx));
    }
    return best;
  };
  const side = rise(1);
  const nose = rise(-1);
  if (!(side >= 0 && side < 0.45 && nose >= 0 && nose < 0.45)) return null;
  return {x: (fx + 0.5) / W, y: (floor + 1) / H, side, nose};
}

const deg = (slope: number) => `${(Math.atan(2 * slope) * 180) / Math.PI}deg`;

export default function CarMirror({src, sizes}: {src: string; sizes: string}) {
  const [measured, setMeasured] = useState<{src: string; geo: Geometry | null} | null>(null);
  const geo = cache.get(src) ?? (measured?.src === src ? measured.geo : null);

  useEffect(() => {
    if (cache.has(src) || document.documentElement.dataset.ui !== "polish") return;
    let live = true;
    measure(src)
      .catch(() => null)
      .then((g) => {
        cache.set(src, g);
        if (live) setMeasured({src, geo: g});
      });
    return () => {
      live = false;
    };
  }, [src]);

  if (!geo) return null;
  return (
    <div
      className="fx-mirror hidden"
      aria-hidden
      style={
        {
          "--mx": `${geo.x * 100}%`,
          "--my": `${geo.y * 100}%`,
          "--mside": deg(geo.side),
          "--mnose": deg(geo.nose),
        } as React.CSSProperties
      }
    >
      <Image src={src} alt="" fill loading="eager" sizes={sizes} className="fx-mirror-front" />
      <Image src={src} alt="" fill loading="eager" sizes={sizes} className="fx-mirror-side" />
    </div>
  );
}
