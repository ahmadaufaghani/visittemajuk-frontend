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

// imageCount is the number of images actually rendered, fallback image included.
export function createGallerySliderSettings(imageCount: number): Settings {
  return {
    ...createBreakpointSliderSettings(imageCount, 1),
    ...SLIDE_MOTION,
  };
}

// Mirrors react-slick: each breakpoint is a max-width that includes itself, the
// smallest matching one wins, and wider viewports use the top-level settings.
export function getEffectiveSliderSettings(settings: Settings, viewportWidth: number): Settings {
  const { responsive, ...topLevel } = settings;
  const active = [...(responsive ?? [])]
    .sort((a, b) => a.breakpoint - b.breakpoint)
    .find((entry) => viewportWidth <= entry.breakpoint);

  if (!active || active.settings === 'unslick') {
    return topLevel;
  }
  return { ...topLevel, ...active.settings };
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

export function withAutoplayDisabled(settings: Settings): Settings {
  return {
    ...settings,
    autoplay: false,
    responsive: settings.responsive?.map(
      (entry): ResponsiveObject =>
        entry.settings === 'unslick'
          ? entry
          : { ...entry, settings: { ...entry.settings, autoplay: false } },
    ),
  };
}
