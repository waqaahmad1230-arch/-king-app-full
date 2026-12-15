import type { WebPageDesignStyleId } from '../types/webCarousel.ts';

export interface WebDesignMotionProfile {
  id: WebPageDesignStyleId;
  label: string;
  durationMs: number;
  mediaDurationMs: number;
  easing: string;
  distanceY: string;
  distanceX: string;
  photoScale: number;
  staggerStepMs: number;
  clipReveal: boolean;
}

export const WEB_DESIGN_MOTION_PROFILES: Record<WebPageDesignStyleId, WebDesignMotionProfile> = {
  default: {
    id: 'default',
    label: 'Balanced Storefront Reveal',
    durationMs: 600,
    mediaDurationMs: 740,
    easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
    distanceY: '20px',
    distanceX: '0px',
    photoScale: 1.02,
    staggerStepMs: 75,
    clipReveal: false,
  },
  modern_minimal: {
    id: 'modern_minimal',
    label: 'Subtle Minimal Upward Glide',
    durationMs: 560,
    mediaDurationMs: 700,
    easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
    distanceY: '18px',
    distanceX: '0px',
    photoScale: 1.015,
    staggerStepMs: 70,
    clipReveal: false,
  },
  premium_luxury: {
    id: 'premium_luxury',
    label: 'Slow Atelier Couture Unveil',
    durationMs: 920,
    mediaDurationMs: 1120,
    easing: 'cubic-bezier(0.16, 1, 0.3, 1)',
    distanceY: '24px',
    distanceX: '0px',
    photoScale: 1.04,
    staggerStepMs: 110,
    clipReveal: true,
  },
  editorial_magazine: {
    id: 'editorial_magazine',
    label: 'Staggered Editorial Plate Reveal',
    durationMs: 680,
    mediaDurationMs: 840,
    easing: 'cubic-bezier(0.25, 1, 0.5, 1)',
    distanceY: '20px',
    distanceX: '0px',
    photoScale: 1.02,
    staggerStepMs: 95,
    clipReveal: true,
  },
  modern_technology: {
    id: 'modern_technology',
    label: 'Precision Layered System Snap',
    durationMs: 460,
    mediaDurationMs: 560,
    easing: 'cubic-bezier(0.19, 1, 0.22, 1)',
    distanceY: '16px',
    distanceX: '0px',
    photoScale: 0.985,
    staggerStepMs: 55,
    clipReveal: false,
  },
  bold_creative: {
    id: 'bold_creative',
    label: 'Directional Kinetic Reveal',
    durationMs: 520,
    mediaDurationMs: 640,
    easing: 'cubic-bezier(0.18, 0.89, 0.32, 1.12)',
    distanceY: '30px',
    distanceX: '-16px',
    photoScale: 1.025,
    staggerStepMs: 85,
    clipReveal: true,
  },
  clean_business: {
    id: 'clean_business',
    label: 'Composed Corporate Fade',
    durationMs: 480,
    mediaDurationMs: 580,
    easing: 'cubic-bezier(0.25, 0.46, 0.45, 0.94)',
    distanceY: '14px',
    distanceX: '0px',
    photoScale: 1,
    staggerStepMs: 65,
    clipReveal: false,
  },
  fashion_showcase: {
    id: 'fashion_showcase',
    label: 'Cinematic Runway Curtain Reveal',
    durationMs: 840,
    mediaDurationMs: 1020,
    easing: 'cubic-bezier(0.16, 1, 0.3, 1)',
    distanceY: '26px',
    distanceX: '0px',
    photoScale: 1.05,
    staggerStepMs: 100,
    clipReveal: true,
  },
  product_showcase: {
    id: 'product_showcase',
    label: 'Theater Spotlight Reveal',
    durationMs: 760,
    mediaDurationMs: 900,
    easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
    distanceY: '22px',
    distanceX: '0px',
    photoScale: 0.97,
    staggerStepMs: 85,
    clipReveal: false,
  },
  modern_magazine: {
    id: 'modern_magazine',
    label: 'Staggered Collage Mosaic Reveal',
    durationMs: 620,
    mediaDurationMs: 780,
    easing: 'cubic-bezier(0.2, 0.9, 0.3, 1)',
    distanceY: '24px',
    distanceX: '0px',
    photoScale: 1.025,
    staggerStepMs: 105,
    clipReveal: true,
  },
  elegant_brand: {
    id: 'elegant_brand',
    label: 'Soft Graceful Architectural Float',
    durationMs: 800,
    mediaDurationMs: 940,
    easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
    distanceY: '20px',
    distanceX: '0px',
    photoScale: 1.02,
    staggerStepMs: 90,
    clipReveal: false,
  },
  royal_atelier: {
    id: 'royal_atelier',
    label: 'Regal Palace Velvet Curtain',
    durationMs: 960,
    mediaDurationMs: 1160,
    easing: 'cubic-bezier(0.16, 1, 0.3, 1)',
    distanceY: '28px',
    distanceX: '0px',
    photoScale: 1.045,
    staggerStepMs: 115,
    clipReveal: true,
  },
  vogue_studio: {
    id: 'vogue_studio',
    label: 'Runway High-Fashion Snap',
    durationMs: 740,
    mediaDurationMs: 920,
    easing: 'cubic-bezier(0.19, 1, 0.22, 1)',
    distanceY: '26px',
    distanceX: '10px',
    photoScale: 1.035,
    staggerStepMs: 88,
    clipReveal: true,
  },
  cinema_pro: {
    id: 'cinema_pro',
    label: 'Widescreen Anamorphic Projection',
    durationMs: 880,
    mediaDurationMs: 1080,
    easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
    distanceY: '22px',
    distanceX: '0px',
    photoScale: 0.965,
    staggerStepMs: 95,
    clipReveal: true,
  },
  editorial_pro: {
    id: 'editorial_pro',
    label: 'Swiss Monograph Folio Lift',
    durationMs: 640,
    mediaDurationMs: 800,
    easing: 'cubic-bezier(0.25, 1, 0.5, 1)',
    distanceY: '18px',
    distanceX: '-8px',
    photoScale: 1.018,
    staggerStepMs: 80,
    clipReveal: true,
  },
  tech_vision: {
    id: 'tech_vision',
    label: 'Optical Telemetry Precision Glide',
    durationMs: 440,
    mediaDurationMs: 540,
    easing: 'cubic-bezier(0.16, 1, 0.3, 1)',
    distanceY: '14px',
    distanceX: '0px',
    photoScale: 0.98,
    staggerStepMs: 52,
    clipReveal: false,
  },
  signature: {
    id: 'signature',
    label: 'Calligraphy Silk Drift',
    durationMs: 860,
    mediaDurationMs: 1000,
    easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
    distanceY: '22px',
    distanceX: '0px',
    photoScale: 1.03,
    staggerStepMs: 98,
    clipReveal: false,
  },
  creative_flow: {
    id: 'creative_flow',
    label: 'Staggered Kinetic Cascade',
    durationMs: 540,
    mediaDurationMs: 680,
    easing: 'cubic-bezier(0.18, 0.89, 0.32, 1.08)',
    distanceY: '32px',
    distanceX: '14px',
    photoScale: 1.028,
    staggerStepMs: 82,
    clipReveal: true,
  },
  gallery_master: {
    id: 'gallery_master',
    label: 'Museum Exhibition Placard Settle',
    durationMs: 700,
    mediaDurationMs: 860,
    easing: 'cubic-bezier(0.25, 0.46, 0.45, 0.94)',
    distanceY: '16px',
    distanceX: '0px',
    photoScale: 1.012,
    staggerStepMs: 78,
    clipReveal: false,
  },
  immersive_pro: {
    id: 'immersive_pro',
    label: 'Deep Panoramic Horizon Rise',
    durationMs: 900,
    mediaDurationMs: 1100,
    easing: 'cubic-bezier(0.16, 1, 0.3, 1)',
    distanceY: '34px',
    distanceX: '0px',
    photoScale: 1.055,
    staggerStepMs: 108,
    clipReveal: true,
  },
  prestige: {
    id: 'prestige',
    label: 'Executive Obsidian Brass Settle',
    durationMs: 780,
    mediaDurationMs: 960,
    easing: 'cubic-bezier(0.2, 0.9, 0.3, 1)',
    distanceY: '20px',
    distanceX: '0px',
    photoScale: 1.022,
    staggerStepMs: 92,
    clipReveal: true,
  },
  airborne_reveal: {
    id: 'airborne_reveal',
    label: 'Airborne 3D Floating Ascent',
    durationMs: 920,
    mediaDurationMs: 1160,
    easing: 'cubic-bezier(0.16, 1, 0.3, 1)',
    distanceY: '48px',
    distanceX: '0px',
    photoScale: 0.94,
    staggerStepMs: 112,
    clipReveal: false,
  },
};

export function getDesignMotionProfile(styleId?: WebPageDesignStyleId): WebDesignMotionProfile {
  if (styleId && styleId in WEB_DESIGN_MOTION_PROFILES) {
    return WEB_DESIGN_MOTION_PROFILES[styleId];
  }
  return WEB_DESIGN_MOTION_PROFILES.default;
}

export function getMotionCssVariables(profile: WebDesignMotionProfile): Record<string, string> {
  return {
    '--ks-reveal-duration': `${profile.durationMs}ms`,
    '--ks-reveal-media-duration': `${profile.mediaDurationMs}ms`,
    '--ks-reveal-ease': profile.easing,
    '--ks-reveal-y': profile.distanceY,
    '--ks-reveal-x': profile.distanceX,
    '--ks-reveal-photo-scale': String(profile.photoScale),
    '--ks-reveal-stagger': `${profile.staggerStepMs}ms`,
  };
}

export type RevealBehaviorMode = 'reduced_motion' | 'fallback_visible' | 'observer_active';

export function resolveRevealBehavior({
  prefersReducedMotion,
  hasIntersectionObserver,
}: {
  prefersReducedMotion: boolean;
  hasIntersectionObserver: boolean;
}): RevealBehaviorMode {
  if (prefersReducedMotion) return 'reduced_motion';
  if (!hasIntersectionObserver) return 'fallback_visible';
  return 'observer_active';
}

export interface ScrollRevealAttachmentResult {
  mode: RevealBehaviorMode;
  observedCount: number;
  disconnect: () => void;
}

export function attachScrollRevealObserver(
  container: HTMLElement | null,
  options: {
    prefersReducedMotion: boolean;
    rootMargin?: string;
  }
): ScrollRevealAttachmentResult {
  if (!container) {
    return {
      mode: resolveRevealBehavior({
        prefersReducedMotion: options.prefersReducedMotion,
        hasIntersectionObserver: typeof IntersectionObserver !== 'undefined',
      }),
      observedCount: 0,
      disconnect: () => {},
    };
  }

  const targets = Array.from(container.querySelectorAll<HTMLElement>('[data-reveal]'));
  const hasIO = typeof IntersectionObserver !== 'undefined';
  const mode = resolveRevealBehavior({
    prefersReducedMotion: options.prefersReducedMotion,
    hasIntersectionObserver: hasIO,
  });

  if (mode !== 'observer_active') {
    targets.forEach((el) => {
      el.setAttribute('data-reveal-state', 'visible');
    });
    return {
      mode,
      observedCount: 0,
      disconnect: () => {},
    };
  }

  const viewportHeight =
    typeof window !== 'undefined' && typeof window.innerHeight === 'number' && window.innerHeight > 0
      ? window.innerHeight
      : 800;

  const initialVisibleTargets: HTMLElement[] = [];

  targets.forEach((el) => {
    const rect =
      typeof el.getBoundingClientRect === 'function'
        ? el.getBoundingClientRect()
        : { top: 0, bottom: 100 };
    const isInInitialViewport = rect.top < viewportHeight * 0.94 && rect.bottom > 0;
    el.setAttribute('data-reveal-state', 'pending');
    if (isInInitialViewport) {
      initialVisibleTargets.push(el);
    }
  });

  let rafId1: number | null = null;
  let rafId2: number | null = null;
  let failsafeTimer: ReturnType<typeof setTimeout> | null = null;

  const revealInitialElements = () => {
    initialVisibleTargets.forEach((el) => {
      el.setAttribute('data-reveal-state', 'visible');
    });
  };

  if (initialVisibleTargets.length > 0) {
    if (typeof requestAnimationFrame === 'function') {
      rafId1 = requestAnimationFrame(() => {
        rafId2 = requestAnimationFrame(revealInitialElements);
      });
    } else {
      revealInitialElements();
    }
    failsafeTimer = setTimeout(revealInitialElements, 320);
  }

  const observer = new IntersectionObserver(
    (entries) => {
      const currentViewportH =
        typeof window !== 'undefined' && typeof window.innerHeight === 'number' && window.innerHeight > 0
          ? window.innerHeight
          : viewportHeight;

      entries.forEach((entry) => {
        const target = entry.target as HTMLElement;
        const rect = entry.boundingClientRect;

        if (
          entry.isIntersecting &&
          (entry.intersectionRatio >= 0.06 || rect.top < currentViewportH * 0.88)
        ) {
          target.setAttribute('data-reveal-state', 'visible');
        } else if (
          !entry.isIntersecting &&
          (rect.top > currentViewportH + 24 || rect.bottom < -24)
        ) {
          target.setAttribute('data-reveal-state', 'pending');
        }
      });
    },
    {
      threshold: [0, 0.06, 0.15],
      rootMargin: options.rootMargin || '0px 0px -4% 0px',
    }
  );

  targets.forEach((el) => observer.observe(el));

  return {
    mode: 'observer_active',
    observedCount: targets.length,
    disconnect: () => {
      if (rafId1 !== null && typeof cancelAnimationFrame === 'function') {
        cancelAnimationFrame(rafId1);
      }
      if (rafId2 !== null && typeof cancelAnimationFrame === 'function') {
        cancelAnimationFrame(rafId2);
      }
      if (failsafeTimer !== null) {
        clearTimeout(failsafeTimer);
      }
      observer.disconnect();
    },
  };
}

export function attachAirborneParallax(
  container: HTMLElement | null,
  options: {
    enabled: boolean;
    prefersReducedMotion: boolean;
  }
): { active: boolean; disconnect: () => void } {
  if (!container) {
    return { active: false, disconnect: () => {} };
  }

  const targets = Array.from(
    container.querySelectorAll<HTMLElement>(
      '[data-reveal="photo"], [data-reveal="hero-media"], [data-reveal="full-screen"]'
    )
  );

  if (!options.enabled || options.prefersReducedMotion || typeof window === 'undefined' || targets.length === 0) {
    targets.forEach((el) => {
      if (el.style?.removeProperty) {
        el.style.removeProperty('--ks-air-parallax-y');
      }
    });
    return { active: false, disconnect: () => {} };
  }

  let rafId: number | null = null;

  const updatePositions = () => {
    rafId = null;
    const vh = window.innerHeight > 0 ? window.innerHeight : 800;
    const mid = vh * 0.5;
    for (const el of targets) {
      if (el.getAttribute('data-reveal-state') !== 'visible') continue;
      if (typeof el.getBoundingClientRect !== 'function') continue;
      const rect = el.getBoundingClientRect();
      if (rect.bottom < -120 || rect.top > vh + 120) continue;
      const center = rect.top + rect.height * 0.5;
      const normalized = Math.max(-1, Math.min(1, (center - mid) / vh));
      const offsetPx = normalized * -16;
      if (el.style?.setProperty) {
        el.style.setProperty('--ks-air-parallax-y', `${offsetPx.toFixed(1)}px`);
      }
    }
  };

  const scheduleUpdate = () => {
    if (rafId !== null) return;
    if (typeof requestAnimationFrame === 'function') {
      rafId = requestAnimationFrame(updatePositions);
    } else {
      updatePositions();
    }
  };

  window.addEventListener('scroll', scheduleUpdate, { passive: true });
  window.addEventListener('resize', scheduleUpdate, { passive: true });
  scheduleUpdate();

  return {
    active: true,
    disconnect: () => {
      window.removeEventListener('scroll', scheduleUpdate);
      window.removeEventListener('resize', scheduleUpdate);
      if (rafId !== null && typeof cancelAnimationFrame === 'function') {
        cancelAnimationFrame(rafId);
      }
      targets.forEach((el) => {
        if (el.style?.removeProperty) {
          el.style.removeProperty('--ks-air-parallax-y');
        }
      });
    },
  };
}

