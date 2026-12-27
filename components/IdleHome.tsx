"use client";

import {useEffect} from "react";
import {usePathname, useRouter} from "next/navigation";

// Returns the kiosk to the home screen after five minutes with no touches, so the
// next visitor starts from the beginning. It waits while a video is playing.
// Override the delay with NEXT_PUBLIC_IDLE_SECONDS (0 turns it off).

const IDLE_MS = Number(process.env.NEXT_PUBLIC_IDLE_SECONDS ?? 300) * 1000;
// A YouTube player that never reports its state (blocked, offline) is treated
// as playing, but not for ever.
const UNKNOWN_PLAYER_MAX_MS = 20 * 60 * 1000;
const YT_ORIGINS = ["https://www.youtube-nocookie.com", "https://www.youtube.com"];

export default function IdleHome() {
  const router = useRouter();
  const pathname = usePathname();
  // Nothing to return from on the home screen, and the admin is not the kiosk.
  const off = pathname === "/" || pathname.startsWith("/admin") || !(IDLE_MS > 0);

  useEffect(() => {
    if (off) return;
    let last = Date.now();
    const touched = () => (last = Date.now());
    const events = ["pointerdown", "pointermove", "keydown", "wheel", "touchstart"] as const;
    for (const e of events) window.addEventListener(e, touched, {passive: true, capture: true});

    // YouTube players report play/pause to the page once asked to (the embed
    // is opened with enablejsapi=1). 1 = playing, 3 = buffering.
    const ytState = new WeakMap<Window, number>();
    const onMessage = (e: MessageEvent) => {
      if (!YT_ORIGINS.includes(e.origin) || typeof e.data !== "string") return;
      try {
        const state = JSON.parse(e.data)?.info?.playerState;
        if (typeof state === "number" && e.source) ytState.set(e.source as Window, state);
      } catch {}
    };
    window.addEventListener("message", onMessage);

    // Is a video playing, and do we know that for certain?
    const playing = (): {on: boolean; known: boolean} => {
      for (const v of document.querySelectorAll("video")) if (!v.paused && !v.ended && !v.muted) return {on: true, known: true};
      let unknown = false;
      for (const f of document.querySelectorAll<HTMLIFrameElement>('iframe[src*="youtube"]')) {
        const win = f.contentWindow;
        if (!win) continue;
        const state = ytState.get(win);
        if (state === 1 || state === 3) return {on: true, known: true};
        if (state === undefined) {
          // Ask it to start reporting; until it answers, assume it is playing.
          win.postMessage(JSON.stringify({event: "listening", id: 1, channel: "widget"}), "*");
          unknown = true;
        }
      }
      return {on: unknown && Date.now() - last < UNKNOWN_PLAYER_MAX_MS, known: false};
    };

    let wasPlaying = false;
    const tick = setInterval(() => {
      const p = playing();
      const sure = p.on && p.known;
      // The countdown starts when the video stops, not when it was started.
      if (sure || wasPlaying) last = Date.now();
      wasPlaying = sure;
      if (!p.on && Date.now() - last >= IDLE_MS) router.push("/");
    }, 1000);

    return () => {
      for (const e of events) window.removeEventListener(e, touched, {capture: true});
      window.removeEventListener("message", onMessage);
      clearInterval(tick);
    };
  }, [off, router]);

  return null;
}
