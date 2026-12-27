import type { Metadata, Viewport } from "next";
import RemoteNav from "@/components/RemoteNav";
import DebugOverlay from "@/components/DebugOverlay";
import TouchGuards from "@/components/TouchGuards";
import UiSwitch from "@/components/UiSwitch";
import Warmup from "@/components/Warmup";
import IdleHome from "@/components/IdleHome";
import {Bebas_Neue, Inter} from "next/font/google";
import {getAllCars} from "@/lib/cars-server";
import {onKiosk} from "@/lib/carFilters";
import "./globals.css";
// Optional visual layer on top of the classic kiosk look — see polish.css.
import "./polish.css";

export const metadata: Metadata = {
  title: "LC4 — La Casita 4",
  description: "La Casita 4 — There is no substitute.",
};

// Fixed kiosk: lay out at the device width and never pinch-zoom.
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
};

// The one switch for the polished look. Set NEXT_PUBLIC_UI=classic (in
// .env.local or the host's environment) to get the original kiosk styling back
// exactly; every polish rule is scoped to html[data-ui="polish"].
// The two typefaces are built into the site and preloaded, rather than fetched
// from Google's servers when a page opens.
const bebas = Bebas_Neue({weight: "400", subsets: ["latin"], display: "swap", variable: "--font-bebas-file"});
const inter = Inter({weight: ["300", "400", "500"], subsets: ["latin"], display: "swap", variable: "--font-inter-file"});

const UI = process.env.NEXT_PUBLIC_UI === "classic" ? "classic" : "polish";

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  // Just enough about each car to get its page and photo ready ahead of a tap.
  const cars = (await getAllCars()).filter(onKiosk).map((c) => ({id: c.id, heroImage: c.heroImage}));
  return (
    <html lang="en" className={`${bebas.variable} ${inter.variable}`} data-ui={UI} data-bg={process.env.NEXT_PUBLIC_BG || "black"} suppressHydrationWarning>
      <body className="bg-black text-white antialiased">
        {children}
        <Warmup cars={cars} />
        <IdleHome />
        <RemoteNav />
        <TouchGuards />
        <UiSwitch />
        <DebugOverlay />
      </body>
    </html>
  );
}
