import type { ResponsiveObject, Settings } from 'react-slick';

// Kept free of JSX and runtime react-slick imports so the unit tests can load it.

const SLIDE_MOTION: Settings = {
  speed: 500,
  slidesToScroll: 1,
  autoplaySpeed: 5000,
  // Arrow keys would move the slides while focus sits on a card link and leave
  // it on a hidden slide. The arrows and dots stay reachable with Tab instead.
  accessibility: false,
};

export function createBreakpointSliderSettings(itemCount: number, slidesToShow: number): Settings {
  const canSlide = itemCount > slidesToShow;

  return {
    slidesToShow,
    dots: canSlide,
    arrows: canSlide,
    infinite: canSlide,
    autoplay: canSlide,
  };
}

export function createSliderSettings(itemCount: number, desktopSlidesToShow: number): Settings {
  const tabletSlidesToShow = Math.min(desktopSlidesToShow, 2);
  const mobileSlidesToShow = 1;

  return {
    ...createBreakpointSliderSettings(itemCount, desktopSlidesToShow),
    ...SLIDE_MOTION,
    responsive: [
      {
        breakpoint: 1024,
        settings: createBreakpointSliderSettings(itemCount, tabletSlidesToShow),
      },
      {
        breakpoint: 640,
        settings: createBreakpointSliderSettings(itemCount, mobileSlidesToShow),
      },
    ],
  };
}

// Header row of the detail-page galleries: the "Galeri" heading and the slider controls
// share one centered row. Tailwind scans src/**/*.ts, so the classes here are generated.
export const GALLERY_SLIDER_HEADER_CLASS = 'items-center mb-4';

// imageCount is the number of images actually rendered, fallback image included.
export function createGallerySliderSettings(imageCount: number): Settings {
  return {
    ...createBreakpointSliderSettings(imageCount, 1),
    ...SLIDE_MOTION,
  };
}

// Mirrors react-slick's mount boundaries: smaller breakpoints are inclusive max-widths
// (`<= breakpoint`), while the largest breakpoint starts desktop (`>= largest`) because
// react-slick registers `(min-width: largest)` after `(max-width: largest)`.
export function getActiveSliderBreakpoint(settings: Settings, viewportWidth: number): number | null {
  const sorted = [...(settings.responsive ?? [])].sort((a, b) => a.breakpoint - b.breakpoint);
  if (sorted.length === 0) {
    return null;
  }

  const largest = sorted[sorted.length - 1].breakpoint;
  if (viewportWidth >= largest) {
    return null;
  }

  const active = sorted.find((entry) => viewportWidth <= entry.breakpoint);
  return active ? active.breakpoint : null;
}

export function resolveSliderSettingsForBreakpoint(
  settings: Settings,
  breakpoint: number | null,
): Settings {
  const { responsive, ...topLevel } = settings;
  if (breakpoint === null) {
    return topLevel;
  }

  const active = responsive?.find((entry) => entry.breakpoint === breakpoint);
  if (!active || active.settings === 'unslick') {
    return topLevel;
  }
  return { ...topLevel, ...active.settings };
}

export function getEffectiveSliderSettings(settings: Settings, viewportWidth: number): Settings {
  return resolveSliderSettingsForBreakpoint(
    settings,
    getActiveSliderBreakpoint(settings, viewportWidth),
  );
}

export interface AutoplayState {
  // Whether the settings for the active breakpoint ask for autoplay.
  canAutoplay: boolean;
  prefersReducedMotion: boolean;
  stoppedByUser: boolean;
  stoppedByFocus: boolean;
}

export function shouldAutoplay(state: AutoplayState): boolean {
  return (
    state.canAutoplay &&
    !state.prefersReducedMotion &&
    !state.stoppedByUser &&
    !state.stoppedByFocus
  );
}

function withSettingsOverride(settings: Settings, overrides: Partial<Settings>): Settings {
  return {
    ...settings,
    ...overrides,
    responsive: settings.responsive?.map(
      (entry): ResponsiveObject =>
        entry.settings === 'unslick'
          ? entry
          : { ...entry, settings: { ...entry.settings, ...overrides } },
    ),
  };
}

export function withAutoplayDisabled(settings: Settings): Settings {
  return withSettingsOverride(settings, { autoplay: false });
}

export function withNativeControlsDisabled(settings: Settings): Settings {
  return withSettingsOverride(settings, { arrows: false, dots: false });
}

export function getSliderDotCount(slideCount: number, effectiveSettings: Settings): number {
  if (!effectiveSettings.dots || slideCount <= 0) {
    return 0;
  }

  const slidesToShow = effectiveSettings.slidesToShow ?? 1;
  const slidesToScroll = Math.max(1, effectiveSettings.slidesToScroll ?? 1);
  const dotCount = effectiveSettings.infinite
    ? Math.ceil(slideCount / slidesToScroll)
    : Math.ceil((slideCount - slidesToShow) / slidesToScroll) + 1;

  return Math.max(0, dotCount);
}
