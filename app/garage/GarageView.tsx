"use client";
import {useState, useEffect, useLayoutEffect, useRef} from "react";
import {useRouter} from "next/navigation";
import Logo from "@/components/Logo";
import {arrive, leaveFor} from "@/lib/flight";
import type {Car} from "@/lib/cars";
import {useLiveCars} from "@/lib/useLiveCars";
import {byYearBought, inGarage, isFormer, RETURN_TO_FORMER, SWIPE_PROMPT_SEEN} from "@/lib/carFilters";
import {useSwipePager} from "@/lib/useSwipePager";
import Image from "next/image";
import CarMirror from "@/components/CarMirror";

// 3×2 in landscape, 2×3 in portrait — six cars per page either way.
const PER_PAGE = 6;

// Renders "(…)" segments of a title smaller and dimmer than the main text.
function CarTitle({name}: {name: string}) {
  return name.split(/(\([^)]*\))/).map((part, i) =>
    part.startsWith("(") ? (
      <span key={i} className="text-lead text-zinc-400">
        {part}
      </span>
    ) : (
      part
    ),
  );
}

function PageArrow({dir, disabled, onClick}: {dir: "prev" | "next"; disabled: boolean; onClick: () => void}) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      aria-label={dir === "prev" ? "Previous page" : "Next page"}
      className="fx-arrow pressable size-touch rounded-full border border-zinc-700 text-zinc-300 flex items-center justify-center active:bg-zinc-900 disabled:opacity-30"
    >
      <svg className="size-s4" viewBox="0 0 20 20" fill="none">
        <path
          d={dir === "prev" ? "M12 4l-6 6 6 6" : "M8 4l6 6-6 6"}
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </button>
  );
}

function ViewTab({active, onClick, children}: {active: boolean; onClick: () => void; children: React.ReactNode}) {
  return (
    <button
      role="tab"
      aria-selected={active}
      onClick={onClick}
      className={`fx-tab pressable min-h-touch px-s2 border-b-2 font-inter text-caption tracking-[0.3em] uppercase ${
        active ? "border-[#5B9BD5] text-white" : "border-transparent text-zinc-500"
      }`}
    >
      {children}
    </button>
  );
}

// Past this many, landscape splits the timeline into two columns so the photos stay a good size.
const TIMELINE_ROWS = 6;

// The home screen's "touch to explore" hand, here flicking its fingertip
// sideways along a short rail: swipe along the timeline. Drawn large for the
// prompt in the middle of the screen.
function SwipeHint() {
  return (
    <svg
      className="h-[clamp(60px,8.4vmin,108px)] w-auto overflow-visible"
      viewBox="-8 -2 40 28"
      fill="none"
      aria-hidden
      // The hint's line weight follows --text-caption; at this size it needs a heavier line.
      style={{"--text-caption": "clamp(19px, 2.6vmin, 29px)"} as React.CSSProperties}
    >
      <path className="swipe-line" d="M0 3.5h17" stroke="#5B9BD5" strokeOpacity="0.4" strokeLinecap="round" />
      {/* The whole hand turns a little about the wrist, so it is the fingertip that travels. */}
      <g className="swipe-hand">
        <g className="swipe-bead">
          <circle cx="8" cy="3" r="3.4" fill="#5B9BD5" opacity="0.25" />
          <circle cx="8" cy="3" r="1.5" fill="#5B9BD5" />
        </g>
        <g stroke="#d4d4d8" strokeLinecap="round" strokeLinejoin="round">
          <path d="M18 11v-1a2 2 0 0 0-4 0" />
          <path d="M14 10V9a2 2 0 0 0-4 0v1" />
          <path d="M10 9.5V4a2 2 0 0 0-4 0v10" />
          <path d="M18 11a2 2 0 1 1 4 0v3a8 8 0 0 1-8 8h-2c-2.8 0-4.5-.86-5.99-2.34l-3.6-3.6a2 2 0 0 1 2.83-2.82L7 15" />
        </g>
      </g>
    </svg>
  );
}

// How long the "swipe to explore" prompt stays up: until the hand's second
// flick lands (see swipe-flick in globals.css), when it starts to fade.
const SWIPE_PROMPT_MS = 1400;

// Which Former Residents layout to show. The horizontal rail is the one being
// tried out; set NEXT_PUBLIC_TIMELINE=columns to go back to the two columns.
const TIMELINE_COLUMNS = process.env.NEXT_PUBLIC_TIMELINE === "columns";

// Cars he used to own on one long rail, oldest purchase first. Swipe (or use
// the arrows) to move along it; the car in the middle is the one in focus.
function FormerStrip({cars, startId}: {cars: Car[]; startId?: string | null}) {
  const router = useRouter();
  const strip = useRef<HTMLDivElement>(null);
  // Back from a car's page: open on that car again, without the prompt.
  const found = startId ? cars.findIndex((c) => c.id === startId) : -1;
  const start = found >= 0 ? found : cars.length - 1;
  // The page opens on the most recent former resident, at the far end of the
  // rail; swiping goes back through the years.
  const [active, setActive] = useState(start);
  // The "swipe to explore" prompt: up for a few seconds, or until they touch anything.
  // It shows once per session (a session starts at the home screen), not
  // every time Former Residents is opened.
  const [prompted, setPrompted] = useState(
    () => found >= 0 || (typeof window !== "undefined" && sessionStorage.getItem(SWIPE_PROMPT_SEEN) !== null),
  );
  useEffect(() => {
    sessionStorage.setItem(SWIPE_PROMPT_SEEN, "1");
    const t = setTimeout(() => setPrompted(true), SWIPE_PROMPT_MS);
    return () => clearTimeout(t);
  }, []);

  // One stop's exact width. It is a share of the screen (38vw), so rarely a
  // whole number of pixels: offsetWidth would round it, and a scroll aimed at
  // the rounded figure lands a few pixels off the car, which the snap then
  // visibly corrects.
  const stopWidth = () => strip.current?.firstElementChild?.getBoundingClientRect().width ?? 0;

  // How close each car is to the middle of the strip, 1 (dead centre) to 0 (a
  // whole stop away or more). The CSS sizes and brightens each car from this,
  // so the focus moves in step with the scroll itself rather than switching.
  const paint = () => {
    const el = strip.current;
    const stop = stopWidth();
    if (!el || !stop) return;
    const at = el.scrollLeft / stop;
    Array.from(el.children).forEach((child, i) => {
      (child as HTMLElement).style.setProperty("--focus", Math.max(0, 1 - Math.abs(i - at)).toFixed(3));
    });
    setActive(Math.max(0, Math.min(cars.length - 1, Math.round(at))));
  };
  const onScroll = paint;
  const go = (i: number) => {
    strip.current?.scrollTo({left: i * stopWidth(), behavior: "smooth"});
  };
  useLayoutEffect(() => {
    if (strip.current) strip.current.scrollLeft = start * stopWidth();
    paint();
    // Once, when the timeline opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Fingers scroll the strip natively. A mouse (or pen) drags it by hand:
  // the strip follows the pointer, then settles on the nearest car, or the
  // next one along after a quick flick.
  const drag = useRef<{x: number; left: number; moved: boolean; lastX: number; lastT: number; v: number} | null>(null);
  const dragged = useRef(false);
  const onPointerDown = (e: React.PointerEvent) => {
    e.stopPropagation(); // the garage's own page-swipe handling sits around this view
    setPrompted(true);
    const el = strip.current;
    if (!el || e.pointerType === "touch" || e.button !== 0) return;
    dragged.current = false;
    drag.current = {x: e.clientX, left: el.scrollLeft, moved: false, lastX: e.clientX, lastT: e.timeStamp, v: 0};
  };
  const onPointerMove = (e: React.PointerEvent) => {
    const el = strip.current;
    const d = drag.current;
    if (!el || !d) return;
    const dx = e.clientX - d.x;
    if (!d.moved) {
      if (Math.abs(dx) < 8) return;
      d.moved = true;
      dragged.current = true;
      el.style.scrollSnapType = "none";
      el.setPointerCapture(e.pointerId);
    }
    if (e.timeStamp > d.lastT) d.v = (e.clientX - d.lastX) / (e.timeStamp - d.lastT);
    d.lastX = e.clientX;
    d.lastT = e.timeStamp;
    el.scrollLeft = d.left - dx;
  };
  const onPointerUp = () => {
    const el = strip.current;
    const d = drag.current;
    drag.current = null;
    if (!el || !d?.moved || !stopWidth()) return;
    const stop = stopWidth();
    const flick = Math.abs(d.v) > 0.4 ? -Math.sign(d.v) * 0.5 : 0;
    go(Math.max(0, Math.min(cars.length - 1, Math.round(el.scrollLeft / stop + flick))));
    // Snapping comes back once the strip has come to rest, never mid-glide.
    let done = false;
    const restore = () => {
      if (done) return;
      done = true;
      el.removeEventListener("scrollend", restore);
      el.style.scrollSnapType = "";
    };
    el.addEventListener("scrollend", restore);
    setTimeout(restore, 1500);
  };

  return (
    <div
      className="strip-wrap relative h-full flex flex-col justify-center gap-s6 pt-s6"
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
    >
      <div className="relative flex-none">
      <div ref={strip} onScroll={onScroll} className="strip rise-in cursor-grab active:cursor-grabbing">
        {cars.map((car, i) => (
          <div
            key={car.id}
            className="strip-stop"
            data-active={i === active ? "" : undefined}
            style={{"--focus": i === start ? 1 : 0} as React.CSSProperties}
            // A tap on the car in focus opens its page; a tap on a neighbour brings it into focus.
            onClick={() => {
              if (dragged.current) return;
              if (i !== active) return go(i);
              sessionStorage.setItem(RETURN_TO_FORMER, car.id);
              router.prefetch(`/car/${car.id}`);
              leaveFor(() => router.push(`/car/${car.id}`));
            }}
          >
            <div className="fx-thumb strip-photo relative">
              {car.heroImage && <CarMirror src={car.heroImage} sizes="(orientation: portrait) 70vw, 38vw" />}
              {car.heroImage && (
                <Image
                  src={car.heroImage}
                  alt=""
                  fill
                  loading="eager"
                  sizes="(orientation: portrait) 70vw, 38vw"
                  className="object-contain"
                />
              )}
            </div>
            <span className="strip-rail" aria-hidden />
            <div className="strip-text min-w-0 max-w-full pt-s2">
              <p className="font-bebas text-headline leading-none tracking-wider text-zinc-400">
                {car.yearBought ?? ""}
              </p>
              <h2 className="mt-s2 truncate font-bebas text-title leading-none tracking-wider text-white">
                <CarTitle name={car.shortName} />
              </h2>
              <p className="mt-s1 truncate font-inter text-caption tracking-[0.2em] uppercase text-zinc-500">
                {car.year} model
              </p>
              {/* Only under the car in focus, the one a tap opens. */}
              <p
                className="mt-s3 font-inter text-caption tracking-[0.3em] pl-[0.3em] uppercase text-[#5B9BD5]"
                style={{opacity: "calc(var(--focus, 0) * 2 - 1)"}}
              >
                View car
              </p>
            </div>
          </div>
        ))}
      </div>
      </div>
      <div className="flex-none flex flex-col items-center">
        <div className="flex items-center justify-center gap-s4">
          <PageArrow dir="prev" disabled={active === 0} onClick={() => go(active - 1)} />
          {/* One mark per car along the rail; the car in focus is the long blue one. */}
          <div className="flex items-center gap-s1" aria-label={`Car ${active + 1} of ${cars.length}`}>
            {cars.map((car, i) => (
              <span
                key={car.id}
                className={`h-[3px] rounded-full transition-all duration-300 ${
                  i === active ? "w-s6 bg-[#5B9BD5]" : "w-s2 bg-zinc-700"
                }`}
              />
            ))}
          </div>
          <PageArrow dir="next" disabled={active === cars.length - 1} onClick={() => go(active + 1)} />
        </div>
      </div>
      {/* The prompt: large, in the middle of the screen, on its own dark plate.
          It never blocks a touch, and the first touch anywhere dismisses it. */}
      <div
        className={`absolute inset-0 z-10 flex items-center justify-center pointer-events-none transition-opacity duration-500 ${
          prompted ? "opacity-0" : "opacity-100"
        }`}
        aria-hidden={prompted}
      >
        <div className="flex flex-col items-center gap-s3 px-s6 py-s4 rounded-3xl border border-white/10 bg-black/75 backdrop-blur-md shadow-[0_30px_80px_-20px_rgba(0,0,0,0.9)]">
          <SwipeHint />
          <span className="font-inter text-[calc(var(--text-lead)*0.85)] tracking-[0.3em] pl-[0.3em] uppercase text-zinc-200 whitespace-nowrap">
            Swipe to explore
          </span>
        </div>
      </div>
    </div>
  );
}

// The two-column version of the same list. Read-only: nothing here opens.
// The year on the rail is the year he bought it; the model year sits under
// the name, so neither needs a column heading.
function FormerTimeline({cars}: {cars: Car[]}) {
  const router = useRouter();
  const columns = cars.length > TIMELINE_ROWS ? 2 : 1;
  const rows = Math.ceil(cars.length / columns);
  return (
    <div className="h-full flex flex-col px-page pt-s3 pb-s4">
      <p className="flex-none pb-s2 font-inter text-caption tracking-[0.3em] uppercase text-zinc-500">
        In the order they joined the garage
      </p>
      <div
        className="timeline flex-1 min-h-0"
        style={{"--rows": rows, "--count": cars.length} as React.CSSProperties}
      >
        {cars.map((car, i) => (
          <div
            key={car.id}
            className="timeline-row rise-in"
            style={{animationDelay: `${100 + i * 50}ms`}}
            onClick={() => {
              router.prefetch(`/car/${car.id}`);
              leaveFor(() => router.push(`/car/${car.id}`));
            }}
          >
            <span className="font-bebas text-title tracking-wider text-zinc-400">{car.yearBought ?? ""}</span>
            <span className="timeline-rail" aria-hidden />
            <div className="fx-thumb relative self-stretch my-s1">
              {car.heroImage && <CarMirror src={car.heroImage} sizes="(orientation: portrait) 30vw, 16vw" />}
              {car.heroImage && (
                <Image
                  src={car.heroImage}
                  alt=""
                  fill
                  loading="eager"
                  sizes="(orientation: portrait) 30vw, 16vw"
                  className="object-contain"
                />
              )}
            </div>
            <div className="min-w-0">
              <h2 className="truncate font-bebas text-title leading-none tracking-wider text-white">
                <CarTitle name={car.shortName} />
              </h2>
              <p className="mt-s1 truncate font-inter text-caption tracking-[0.2em] uppercase text-zinc-500">
                {car.year} model
              </p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function GarageView({cars: initialCars}: {cars: Car[]}) {
  const router = useRouter();
  const liveCars = useLiveCars(initialCars);
  const cars = liveCars.filter(inGarage);
  const former = liveCars.filter(isFormer).sort(byYearBought);
  const [visible, setVisible] = useState(false);
  const [wantsFormer, setWantsFormer] = useState(false);
  // Coming back from a former resident's page: reopen the timeline on that car.
  const [returnTo, setReturnTo] = useState<string | null>(null);
  // Coming back from a car's page: lift the veil it left behind.
  useEffect(() => {
    arrive();
  }, []);
  useEffect(() => {
    const id = sessionStorage.getItem(RETURN_TO_FORMER);
    if (!id) return;
    sessionStorage.removeItem(RETURN_TO_FORMER);
    // Read after mount: the server render cannot know where the visitor came from.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setReturnTo(id);
    setWantsFormer(true);
  }, []);
  // The last former resident can be removed in the admin while it's on screen.
  const showFormer = wantsFormer && former.length > 0;
  const [requestedPage, setPage] = useState(0);
  const pageCount = Math.max(1, Math.ceil(cars.length / PER_PAGE));
  // A car removed in the admin can shrink the page count under us.
  const page = Math.min(requestedPage, pageCount - 1);
  const pages = Array.from({length: pageCount}, (_, i) => cars.slice(i * PER_PAGE, (i + 1) * PER_PAGE));
  const {viewport, track, dragging, handlers} = useSwipePager(pageCount, page, setPage);

  useEffect(() => {
    setTimeout(() => setVisible(true), 50);
  }, []);

  function selectView(formerView: boolean) {
    setWantsFormer(formerView);
    setReturnTo(null);
    // The grid remounts on the way back, so it restarts from its first page.
    setPage(0);
  }

  function go(delta: number) {
    setPage(Math.min(pageCount - 1, Math.max(0, page + delta)));
  }

  // Remote: → from the last card in a row (← from the first) turns the page
  // and keeps focus on the same row.
  function onKeyDown(e: React.KeyboardEvent) {
    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
    const card = (e.target as HTMLElement).closest<HTMLElement>("[data-card-index]");
    if (!card) return;
    const cols = matchMedia("(orientation: portrait)").matches ? 2 : 3;
    const i = Number(card.dataset.cardIndex);
    const col = i % cols;
    const delta = e.key === "ArrowRight" && col === cols - 1 ? 1 : e.key === "ArrowLeft" && col === 0 ? -1 : 0;
    const next = page + delta;
    if (!delta || next < 0 || next >= pageCount) return;
    e.preventDefault();
    setPage(next);
    const row = Math.floor(i / cols);
    const targetIndex = Math.min(row * cols + (delta > 0 ? 0 : cols - 1), pages[next].length - 1);
    requestAnimationFrame(() =>
      viewport.current
        ?.querySelector<HTMLElement>(`[data-page="${next}"] [data-card-index="${targetIndex}"]`)
        ?.focus({preventScroll: true}),
    );
  }

  return (
    <div className="screen fx-garage bg-black">
      {/* Header */}
      <header
        className={`fx-header mx-page flex items-center justify-between gap-s4 pt-s6 pb-s3 border-b border-zinc-800 transition-all duration-700 ${
          visible ? "opacity-100 translate-y-0" : "opacity-0 -translate-y-4"
        }`}
      >
        <button
          onClick={() => router.push("/")}
          aria-label="Home"
          className="pressable min-h-touch flex items-center"
        >
          <Logo onDark className="w-[clamp(140px,16vmin,240px)] h-auto" />
        </button>

        {former.length > 0 ? (
          <div role="tablist" className="flex items-center gap-s2">
            <ViewTab active={!showFormer} onClick={() => selectView(false)}>
              The Garage
            </ViewTab>
            <ViewTab active={showFormer} onClick={() => selectView(true)}>
              Former Residents
            </ViewTab>
          </div>
        ) : (
          <p className="font-inter text-caption tracking-[0.3em] uppercase text-zinc-500 text-right">
            Select a vehicle
          </p>
        )}
      </header>

      {/* Car grid — pages sit side by side; the track follows the finger */}
      <main
        ref={viewport}
        className="min-h-0 overflow-hidden"
        data-dragging={dragging ? "" : undefined}
        onKeyDown={onKeyDown}
        {...handlers}
      >
        {showFormer ? (
          TIMELINE_COLUMNS ? (
            <FormerTimeline cars={former} />
          ) : (
            <FormerStrip cars={former} startId={returnTo} />
          )
        ) : cars.length === 0 ? (
          <div className="flex items-center justify-center h-full">
            <p className="font-inter text-caption tracking-[0.3em] uppercase text-zinc-600">
              No vehicles found
            </p>
          </div>
        ) : (
          <div ref={track} className="flex h-full will-change-transform">
            {pages.map((pageCars, p) => (
              <div
                key={p}
                data-page={p}
                inert={p !== page}
                aria-hidden={p !== page}
                className="w-full h-full flex-none px-page py-s4 grid gap-s3 grid-cols-3 grid-rows-2 portrait:grid-cols-2 portrait:grid-rows-3"
              >
                {pageCars.map((car, i) => (
                  <button
                    key={car.id}
                    onClick={(e) => {
              e.currentTarget.dataset.tapped = "";
              router.prefetch(`/car/${car.id}`);
              leaveFor(() => router.push(`/car/${car.id}`));
            }}
                    data-card-index={i}
                    data-nav-default={i === 0 ? "" : undefined}
                    className="fx-card rise-in pressable group min-h-0 flex flex-col relative bg-zinc-900 rounded-2xl overflow-hidden border border-zinc-800 active:border-white text-left"
                    style={{animationDelay: `${150 + i * 60}ms`}}
                  >
                    {/* Car image area — w-full: older Chromium (webOS) doesn't stretch flex children of a <button> */}
                    <div className="fx-stage relative w-full flex-1 min-h-0 bg-zinc-950 overflow-hidden">
                      {/* Gradient floor */}
                      <div className="absolute inset-0 bg-gradient-to-t from-zinc-900 to-transparent" />

                      {car.heroImage && Math.abs(p - page) <= 1 && (
                        <CarMirror src={car.heroImage} sizes="(orientation: portrait) 50vw, 36vw" />
                      )}
                      {car.heroImage ? (
                        <Image
                          src={car.heroImage}
                          alt={car.model}
                          fill
                          // The current page and its neighbours load up front so a swipe never reveals blanks.
                          loading={Math.abs(p - page) <= 1 ? "eager" : "lazy"}
                          sizes="(orientation: portrait) 50vw, 36vw"
                          className="object-contain px-s3 pt-s3 transition-transform duration-500 group-active:scale-105"
                        />
                      ) : (
                        <div className="absolute inset-0 flex items-center justify-center">
                          <svg
                            className="w-1/3 h-auto text-zinc-700"
                            viewBox="0 0 100 50"
                            fill="currentColor"
                          >
                            <path d="M15 35 C15 35 20 20 35 18 L45 15 C50 13 55 13 60 15 L75 20 C82 22 85 28 85 35 L85 38 C85 40 83 42 81 42 L78 42 C77 38 74 35 70 35 C66 35 63 38 62 42 L38 42 C37 38 34 35 30 35 C26 35 23 38 22 42 L19 42 C17 42 15 40 15 38 Z" />
                          </svg>
                        </div>
                      )}
                    </div>

                    {/* Info */}
                    <div className="fx-glass w-full flex-none px-s3 pt-s2 pb-s3">
                      <p className="font-inter text-caption tracking-[0.3em] uppercase text-zinc-500 mb-s1">
                        {car.year}
                      </p>
                      <h2 className="font-bebas text-title tracking-wider text-white portrait:min-h-[2.2em]">
                        <CarTitle name={car.shortName} />
                      </h2>
                    </div>

                    {/* Tap / focus arrow */}
                    <div className="tap-arrow absolute top-s2 right-s2 size-s6 rounded-full bg-black/50 flex items-center justify-center opacity-0 group-active:opacity-100 group-focus-visible:opacity-100 transition-opacity duration-200">
                      <svg className="size-s3" viewBox="0 0 14 14" fill="none">
                        <path
                          d="M3 7h8M7 3l4 4-4 4"
                          stroke="white"
                          strokeWidth="1.5"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </svg>
                    </div>
                  </button>
                ))}
              </div>
            ))}
          </div>
        )}
      </main>

      {/* Footer: page controls (only when needed) + tagline */}
      <footer
        className={`flex flex-col items-center gap-s2 pb-s4 transition-all duration-700 delay-700 ${visible ? "opacity-100" : "opacity-0"}`}
      >
        {!showFormer && pageCount > 1 && (
          <div className="flex items-center gap-s4">
            <PageArrow dir="prev" disabled={page === 0} onClick={() => go(-1)} />
            <div className="flex items-center gap-s1" aria-label={`Page ${page + 1} of ${pageCount}`}>
              {Array.from({length: pageCount}).map((_, i) => (
                <span
                  key={i}
                  data-active={i === page ? "" : undefined}
                  className={`fx-dot h-s2 rounded-full transition-all duration-300 ${i === page ? "w-s4 bg-white" : "w-s2 bg-zinc-700"}`}
                />
              ))}
            </div>
            <PageArrow dir="next" disabled={page === pageCount - 1} onClick={() => go(1)} />
          </div>
        )}
        <p className="fx-footline font-inter text-caption tracking-[0.35em] uppercase text-zinc-700">
          There is no substitute.
        </p>
      </footer>
    </div>
  );
}
