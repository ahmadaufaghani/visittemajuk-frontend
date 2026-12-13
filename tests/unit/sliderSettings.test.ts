import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  createBreakpointSliderSettings,
  createGallerySliderSettings,
  createSliderSettings,
  getEffectiveSliderSettings,
  getSliderDotCount,
  shouldAutoplay,
  withAutoplayDisabled,
  withNativeControlsDisabled,
} from '../../src/utils/sliderSettings.ts';

const still = (slidesToShow: number) => ({
  slidesToShow,
  dots: false,
  arrows: false,
  infinite: false,
  autoplay: false,
});

const moving = (slidesToShow: number) => ({
  slidesToShow,
  dots: true,
  arrows: true,
  infinite: true,
  autoplay: true,
});

const listSettings = (
  desktop: ReturnType<typeof still>,
  tablet: ReturnType<typeof still>,
  mobile: ReturnType<typeof still>,
) => ({
  ...desktop,
  speed: 500,
  slidesToScroll: 1,
  autoplaySpeed: 5000,
  accessibility: false,
  responsive: [
    { breakpoint: 1024, settings: tablet },
    { breakpoint: 640, settings: mobile },
  ],
});

describe('createBreakpointSliderSettings', () => {
  it('keeps a breakpoint still when every item fits', () => {
    assert.deepEqual(createBreakpointSliderSettings(3, 3), still(3));
  });

  it('lets a breakpoint slide once there are more items than slides', () => {
    assert.deepEqual(createBreakpointSliderSettings(4, 3), moving(3));
  });
});

describe('createSliderSettings with three slides on desktop', () => {
  it('keeps one item still at every breakpoint', () => {
    assert.deepEqual(createSliderSettings(1, 3), listSettings(still(3), still(2), still(1)));
  });

  it('slides two items only on mobile', () => {
    assert.deepEqual(createSliderSettings(2, 3), listSettings(still(3), still(2), moving(1)));
  });

  it('slides three items on tablet and mobile but not on desktop', () => {
    assert.deepEqual(createSliderSettings(3, 3), listSettings(still(3), moving(2), moving(1)));
  });

  it('slides four items at every breakpoint', () => {
    assert.deepEqual(createSliderSettings(4, 3), listSettings(moving(3), moving(2), moving(1)));
  });

  it('keeps an empty list still at every breakpoint', () => {
    assert.deepEqual(createSliderSettings(0, 3), listSettings(still(3), still(2), still(1)));
  });
});

describe('createSliderSettings with two slides on desktop', () => {
  it('shows two slides on tablet as well', () => {
    assert.deepEqual(createSliderSettings(2, 2), listSettings(still(2), still(2), moving(1)));
  });

  it('slides three items at every breakpoint', () => {
    assert.deepEqual(createSliderSettings(3, 2), listSettings(moving(2), moving(2), moving(1)));
  });
});

describe('createGallerySliderSettings', () => {
  const gallery = (canSlide: boolean) => ({
    slidesToShow: 1,
    dots: canSlide,
    arrows: canSlide,
    infinite: canSlide,
    autoplay: canSlide,
    speed: 500,
    slidesToScroll: 1,
    autoplaySpeed: 5000,
    accessibility: false,
  });

  it('keeps an empty gallery still', () => {
    assert.deepEqual(createGallerySliderSettings(0), gallery(false));
  });

  it('keeps a single image still, with no dots, arrows, loop, or autoplay', () => {
    assert.deepEqual(createGallerySliderSettings(1), gallery(false));
  });

  it('slides two images', () => {
    assert.deepEqual(createGallerySliderSettings(2), gallery(true));
  });

  it('slides ten images', () => {
    assert.deepEqual(createGallerySliderSettings(10), gallery(true));
  });
});

describe('arrow-key navigation', () => {
  it('is off for the home list sliders', () => {
    assert.equal(createSliderSettings(6, 3).accessibility, false);
    assert.equal(createSliderSettings(4, 2).accessibility, false);
  });

  it('is off for the detail galleries', () => {
    assert.equal(createGallerySliderSettings(1).accessibility, false);
    assert.equal(createGallerySliderSettings(3).accessibility, false);
  });
});

describe('getEffectiveSliderSettings', () => {
  const effective = (itemCount: number, width: number) =>
    getEffectiveSliderSettings(createSliderSettings(itemCount, 3), width);

  const summary = (itemCount: number, width: number) => {
    const settings = effective(itemCount, width);
    return { slidesToShow: settings.slidesToShow, autoplay: settings.autoplay };
  };

  it('drops the responsive list and keeps the shared timing', () => {
    const settings = effective(6, 1025);
    assert.equal('responsive' in settings, false);
    assert.equal(settings.autoplaySpeed, 5000);
    assert.equal(settings.accessibility, false);
  });

  it('matches react-slick breakpoint boundaries, including desktop at the largest breakpoint', () => {
    assert.deepEqual(summary(3, 640), { slidesToShow: 1, autoplay: true });
    assert.deepEqual(summary(3, 641), { slidesToShow: 2, autoplay: true });
    assert.deepEqual(summary(3, 1023), { slidesToShow: 2, autoplay: true });
    assert.deepEqual(summary(3, 1024), { slidesToShow: 3, autoplay: false });
    assert.deepEqual(summary(3, 1025), { slidesToShow: 3, autoplay: false });
  });

  it('uses top-level desktop settings at the largest breakpoint even with a single responsive entry', () => {
    const settings = {
      slidesToShow: 3,
      responsive: [{ breakpoint: 768, settings: { slidesToShow: 1 } }],
    };
    assert.equal(getEffectiveSliderSettings(settings, 767).slidesToShow, 1);
    assert.equal(getEffectiveSliderSettings(settings, 768).slidesToShow, 3);
  });

  it('slides four items at every width', () => {
    assert.deepEqual(summary(4, 640), { slidesToShow: 1, autoplay: true });
    assert.deepEqual(summary(4, 641), { slidesToShow: 2, autoplay: true });
    assert.deepEqual(summary(4, 1023), { slidesToShow: 2, autoplay: true });
    assert.deepEqual(summary(4, 1024), { slidesToShow: 3, autoplay: true });
    assert.deepEqual(summary(4, 1025), { slidesToShow: 3, autoplay: true });
  });

  it('slides six items at every width', () => {
    assert.deepEqual(summary(6, 640), { slidesToShow: 1, autoplay: true });
    assert.deepEqual(summary(6, 641), { slidesToShow: 2, autoplay: true });
    assert.deepEqual(summary(6, 1023), { slidesToShow: 2, autoplay: true });
    assert.deepEqual(summary(6, 1025), { slidesToShow: 3, autoplay: true });
  });

  it('matches breakpoints listed in any order', () => {
    const settings = {
      slidesToShow: 3,
      responsive: [
        { breakpoint: 640, settings: { slidesToShow: 1 } },
        { breakpoint: 1024, settings: { slidesToShow: 2 } },
      ],
    };
    assert.equal(getEffectiveSliderSettings(settings, 600).slidesToShow, 1);
    assert.equal(getEffectiveSliderSettings(settings, 800).slidesToShow, 2);
  });

  it('uses the top level for a gallery without breakpoints', () => {
    const settings = getEffectiveSliderSettings(createGallerySliderSettings(2), 375);
    assert.equal(settings.slidesToShow, 1);
    assert.equal(settings.autoplay, true);
  });
});

describe('shouldAutoplay', () => {
  const running = {
    canAutoplay: true,
    prefersReducedMotion: false,
    stoppedByUser: false,
    stoppedByFocus: false,
  };

  it('runs when the slider can move and nothing stops it', () => {
    assert.equal(shouldAutoplay(running), true);
  });

  it('stays still when the active breakpoint cannot slide', () => {
    assert.equal(shouldAutoplay({ ...running, canAutoplay: false }), false);
  });

  it('stays still when the user prefers reduced motion', () => {
    assert.equal(shouldAutoplay({ ...running, prefersReducedMotion: true }), false);
  });

  it('stays still after the user pauses it', () => {
    assert.equal(shouldAutoplay({ ...running, stoppedByUser: true }), false);
  });

  it('stays still after keyboard focus enters it', () => {
    assert.equal(shouldAutoplay({ ...running, stoppedByFocus: true }), false);
  });
});

describe('withAutoplayDisabled', () => {
  it('turns autoplay off at the top level and at every breakpoint', () => {
    const settings = withAutoplayDisabled(createSliderSettings(6, 3));
    assert.equal(settings.autoplay, false);
    for (const width of [640, 641, 1023, 1025]) {
      assert.equal(getEffectiveSliderSettings(settings, width).autoplay, false);
    }
  });

  it('keeps every other setting', () => {
    const settings = withAutoplayDisabled(createSliderSettings(6, 3));
    assert.equal(getEffectiveSliderSettings(settings, 641).slidesToShow, 2);
    assert.equal(settings.dots, true);
  });
});

describe('withNativeControlsDisabled', () => {
  it('turns arrows and dots off at the top level and at every breakpoint', () => {
    const settings = withNativeControlsDisabled(createSliderSettings(6, 3));
    assert.equal(settings.arrows, false);
    assert.equal(settings.dots, false);
    for (const width of [640, 641, 1023, 1025]) {
      const effective = getEffectiveSliderSettings(settings, width);
      assert.equal(effective.arrows, false);
      assert.equal(effective.dots, false);
    }
  });

  it('keeps unslick responsive entries unchanged', () => {
    const settings = withNativeControlsDisabled({
      arrows: true,
      dots: true,
      responsive: [
        { breakpoint: 1024, settings: { arrows: true, dots: true, slidesToShow: 2 } },
        { breakpoint: 640, settings: 'unslick' },
      ],
    });
    assert.equal(settings.arrows, false);
    assert.equal(settings.dots, false);
    assert.deepEqual(settings.responsive, [
      { breakpoint: 1024, settings: { arrows: false, dots: false, slidesToShow: 2 } },
      { breakpoint: 640, settings: 'unslick' },
    ]);
  });

  it('keeps every other setting at the top level and in responsive entries', () => {
    const settings = withNativeControlsDisabled(createSliderSettings(6, 3));
    assert.equal(settings.autoplay, true);
    assert.equal(settings.infinite, true);
    assert.equal(getEffectiveSliderSettings(settings, 641).slidesToShow, 2);
    assert.equal(getEffectiveSliderSettings(settings, 641).autoplay, true);

    const gallery = withNativeControlsDisabled(createGallerySliderSettings(3));
    assert.equal(gallery.arrows, false);
    assert.equal(gallery.dots, false);
    assert.equal(gallery.autoplay, true);
    assert.equal(gallery.responsive, undefined);
  });
});

describe('getSliderDotCount', () => {
  it('returns zero when dots are disabled or omitted', () => {
    assert.equal(
      getSliderDotCount(6, { dots: false, infinite: true, slidesToShow: 3, slidesToScroll: 1 }),
      0,
    );
    assert.equal(
      getSliderDotCount(6, { infinite: true, slidesToShow: 3, slidesToScroll: 1 }),
      0,
    );
  });

  it('returns zero when slideCount is zero or negative', () => {
    assert.equal(
      getSliderDotCount(0, { dots: true, infinite: true, slidesToShow: 1, slidesToScroll: 1 }),
      0,
    );
    assert.equal(
      getSliderDotCount(-2, { dots: true, infinite: false, slidesToShow: 1, slidesToScroll: 1 }),
      0,
    );
  });

  it('matches react-slick dot count when infinite is true', () => {
    assert.equal(
      getSliderDotCount(6, { dots: true, infinite: true, slidesToShow: 3, slidesToScroll: 1 }),
      6,
    );
    assert.equal(
      getSliderDotCount(5, { dots: true, infinite: true, slidesToShow: 3, slidesToScroll: 2 }),
      3,
    );
    assert.equal(
      getSliderDotCount(3, { dots: true, infinite: true }),
      3,
    );
  });

  it('matches react-slick dot count when infinite is false and clamps below zero', () => {
    assert.equal(
      getSliderDotCount(6, { dots: true, infinite: false, slidesToShow: 3, slidesToScroll: 1 }),
      4,
    );
    assert.equal(
      getSliderDotCount(6, { dots: true, infinite: false, slidesToShow: 3, slidesToScroll: 2 }),
      3,
    );
    assert.equal(
      getSliderDotCount(1, { dots: true, infinite: false, slidesToShow: 3, slidesToScroll: 1 }),
      0,
    );
  });
});
