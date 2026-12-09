import { useState } from 'react';

/** DS Looks logo (monogram + wordmark + "Men's Wear"), cropped tight to the artwork on a white
 *  background. Source artwork: design-assets/splash/ds-looks-logo-original.png. */
const LOGO = '/images/splash/ds-looks-logo.webp';

/**
 * Branded boot splash — shown while CatalogHealthGate is waiting on the one-time catalog probe
 * and/or AuthContext's initial auth restore (see CatalogHealthGate.tsx, which owns the timing/exit
 * transition; this component is purely presentational).
 *
 * Identical on every platform (desktop website, phone website, Android app): the DS Looks logo
 * centred on plain white. The logo's own background is white, so it blends into the screen with no
 * visible edge, and the Android app's native launch image (res/drawable*\/splash.png) is the same
 * logo on white — so the hand-off from the native launch screen to this one is seamless.
 *
 * Sized to fit both dimensions (`object-contain`, never cropped): ~70% of the width on a phone,
 * capped on wide screens so it doesn't become huge on a desktop monitor.
 *
 * `exiting` drives the fade/scale-out transition (see CatalogHealthGate). The transition lives on
 * this component's own root: a `transform` on an ancestor of a `fixed` element would reposition it
 * relative to that ancestor instead of the viewport.
 */
export function SplashScreen({ exiting = false }: { exiting?: boolean }) {
  const [loaded, setLoaded] = useState(false);

  return (
    <div
      className={`fixed inset-0 z-[100] flex items-center justify-center overflow-hidden bg-white px-6 pt-safe pb-safe transition-all duration-300 ease-out ${
        exiting ? 'pointer-events-none scale-105 opacity-0' : 'scale-100 opacity-100'
      }`}
      role="status"
      aria-live="polite"
      aria-label="Loading DS Looks"
    >
      <img
        src={LOGO}
        alt="DS Looks — Men's Wear"
        onLoad={() => setLoaded(true)}
        // Fades in once decoded rather than painting top-to-bottom on a slow connection.
        className={`h-auto max-h-[50vh] w-[70vw] max-w-[420px] object-contain transition-opacity duration-300 ease-out ${
          loaded ? 'opacity-100' : 'opacity-0'
        }`}
        fetchPriority="high"
        decoding="sync"
      />
    </div>
  );
}
