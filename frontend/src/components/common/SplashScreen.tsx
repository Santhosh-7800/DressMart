import { useState } from 'react';
import { useMediaQuery } from '@/hooks/useMediaQuery';

/** Same breakpoint AdminDashboardPage/StaffDashboardPage/ProfilePage already use to split their own
 *  desktop vs mobile layouts — reused here so "desktop" means the same thing everywhere in the app. */
const DESKTOP_QUERY = '(min-width: 768px)';

const LOGO_BANNER = '/images/splash/ds-looks-logo-banner.webp';

/**
 * Branded boot splash — shown while CatalogHealthGate is waiting on the one-time catalog probe
 * and/or AuthContext's initial auth restore (see CatalogHealthGate.tsx, which owns the timing/exit
 * transition; this component is purely presentational).
 *
 * Same on every screen size (phone website, Android app, desktop): the DS Looks logo banner on a
 * black screen. The banner's own background is black, so the two blend together.
 *
 * Layout: desktop shows the whole wide banner; phones use a square box with the banner
 * `object-cover`-cropped to its centre, which keeps the logo + tagline large (the full 2:1 banner
 * would be tiny on a narrow screen).
 *
 * `exiting` drives the fade/scale-out transition (see CatalogHealthGate). The transition lives on
 * this component's own root: a `transform` on an ancestor of a `fixed` element would reposition it
 * relative to that ancestor instead of the viewport.
 */
export function SplashScreen({ exiting = false }: { exiting?: boolean }) {
  const isDesktop = useMediaQuery(DESKTOP_QUERY);
  const [loaded, setLoaded] = useState(false);

  // The banner's background has faint glow/reflection right up to its edges, which shows as a
  // visible rectangle against the pure-black screen. Desktop: fade all four edges. Phones: the
  // screen's own sides already are the image's sides (the logo fills the width), so only fade top
  // and bottom — a side fade would dim the ends of the logo.
  const bannerMask = isDesktop
    ? 'radial-gradient(ellipse 50% 50% at 50% 50%, #000 58%, transparent 100%)'
    : 'linear-gradient(to bottom, transparent 0%, #000 18%, #000 80%, transparent 100%)';

  return (
    <div
      className={`fixed inset-0 z-[100] flex items-center justify-center overflow-hidden bg-black transition-all duration-300 ease-out ${
        exiting ? 'pointer-events-none scale-105 opacity-0' : 'scale-100 opacity-100'
      }`}
      role="status"
      aria-live="polite"
      aria-label="Loading DS Looks"
    >
      <img
        src={LOGO_BANNER}
        alt="DS Looks — Men's & Kids' Wear"
        onLoad={() => setLoaded(true)}
        // Fades in once decoded rather than painting top-to-bottom on a slow connection.
        className={`transition-opacity duration-300 ease-out ${loaded ? 'opacity-100' : 'opacity-0'} ${
          isDesktop ? 'aspect-[1804/872] w-[min(92vw,1400px)] object-contain' : 'aspect-square w-full max-w-md object-cover pt-safe'
        }`}
        style={{ maskImage: bannerMask, WebkitMaskImage: bannerMask }}
        fetchPriority="high"
        decoding="sync"
      />
    </div>
  );
}
