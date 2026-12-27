// The optimizer's URL for a photo at a given width: the same address
// next/image asks for, so a copy fetched ahead of time is the copy the page
// then uses. `w` must be one of the widths in next.config.ts (deviceSizes and
// imageSizes), or the optimizer refuses it.
export const optimized = (src: string, w: number) => `/_next/image?url=${encodeURIComponent(src)}&w=${w}&q=75`;

// Widths the kiosk actually uses.
export const W_THUMB = 384; // gallery tiles, timeline thumbnails, reflection measuring
export const W_CARD = 750; // garage card and the car page's photo in landscape
export const W_FULL = 1920; // full screen, and the car page's photo in portrait

// Photos fetched ahead of a tap are held here so the browser keeps them
// decoded in memory for as long as the kiosk page is open.
const held = new Map<string, HTMLImageElement>();

/** Fetch these photos in the background, a few at a time, in order. */
export function warm(urls: string[], concurrency = 3) {
  const queue = urls.filter((u) => u && !held.has(u));
  const next = () => {
    const url = queue.shift();
    if (!url) return;
    const img = new Image();
    held.set(url, img);
    img.decoding = "async";
    img.onload = img.onerror = next;
    img.src = url;
  };
  for (let i = 0; i < concurrency; i++) next();
}
