import type { Settings } from 'react-slick';

// Kept free of JSX and runtime react-slick imports so the unit tests can load it.

const SLIDE_MOTION: Settings = {
  speed: 500,
  slidesToScroll: 1,
  autoplaySpeed: 5000,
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
