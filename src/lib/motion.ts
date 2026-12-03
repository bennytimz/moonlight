// GSAP is loaded after first paint and only when something needs to move.
type G = typeof import('gsap').gsap;
let p: Promise<G> | null = null;

export function gsapReady(): Promise<G> {
  p ??= import('gsap').then((m) => m.gsap ?? (m as any).default);
  return p;
}

const reduced = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Run a choreography with GSAP, unless the viewer prefers less motion. */
export function loadGsap(fn: (g: G) => unknown) {
  if (reduced()) return;
  gsapReady()
    .then((g) => {
      try {
        fn(g);
      } catch {
        /* element went away */
      }
    })
    .catch(() => {});
}

/** Warm the GSAP chunk once the page is idle. */
export function preloadGsap() {
  const w = window as any;
  (w.requestIdleCallback ?? ((f: () => void) => setTimeout(f, 1200)))(() => void gsapReady());
}
