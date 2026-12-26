"use client";
import {useEffect} from "react";

// Side-by-side comparison of the two looks without a rebuild: open any page
// with ?ui=classic or ?ui=polish. The choice sticks for the browser session;
// ?ui=default goes back to whatever NEXT_PUBLIC_UI says.

const KEY = "lc4-ui";

export default function UiSwitch() {
  useEffect(() => {
    const q = new URLSearchParams(location.search).get("ui");
    try {
      if (q === "classic" || q === "polish") sessionStorage.setItem(KEY, q);
      if (q === "default") sessionStorage.removeItem(KEY);
      const ui = sessionStorage.getItem(KEY);
      if (ui) document.documentElement.dataset.ui = ui;
    } catch {
      if (q === "classic" || q === "polish") document.documentElement.dataset.ui = q;
    }
  }, []);
  return null;
}
