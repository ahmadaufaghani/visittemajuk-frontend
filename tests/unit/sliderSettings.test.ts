import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  createBreakpointSliderSettings,
  createGallerySliderSettings,
  createSliderSettings,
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
