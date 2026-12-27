// The hand-off between the garage and a car's page (polished look only): the
// page being left dips to black, and the next one comes up out of it. The
// veil lives on <body>, so it survives the route change and there is never a
// hard cut from one page to the other.

const ID = "lc4-veil";

/** Leave the current page: dip to black, then let `go` do the navigation. */
export function leaveFor(go: () => void) {
  if (typeof document === "undefined" || document.documentElement.dataset.ui !== "polish" || !document.body.animate)
    return go();
  document.getElementById(ID)?.remove();
  const veil = document.createElement("div");
  veil.id = ID;
  veil.style.cssText = "position:fixed;inset:0;z-index:100;pointer-events:none;background:#050506;opacity:0";
  document.body.appendChild(veil);
  veil.animate([{opacity: 0}, {opacity: 1}], {duration: 220, easing: "ease-out", fill: "forwards"});
  setTimeout(go, 200);
  // If the next page never lifts it (an error, a redirect), don't leave the screen dark.
  setTimeout(() => {
    if (veil.isConnected && !veil.dataset.lifting) arrive();
  }, 6000);
}

/** Called by the page that has just appeared: lift the veil. */
export function arrive() {
  const veil = document.getElementById(ID);
  if (!veil || veil.dataset.lifting) return;
  veil.dataset.lifting = "1";
  veil.animate([{opacity: 1}, {opacity: 0}], {duration: 520, easing: "ease-in-out", fill: "forwards"}).onfinish = () =>
    veil.remove();
}
