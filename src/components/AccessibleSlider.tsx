import React, { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import Slider, { type Settings } from 'react-slick';
import { ChevronLeft, ChevronRight, Pause, Play } from 'lucide-react';
import { useReducedMotion } from '../hooks/useReducedMotion';
import {
  getEffectiveSliderSettings,
  getSliderDotCount,
  shouldAutoplay,
  withAutoplayDisabled,
  withNativeControlsDisabled,
} from '../utils/sliderSettings';

interface AccessibleSliderProps {
  // Accessible name of the carousel region.
  label: string;
  settings: Settings;
  className?: string;
  children: React.ReactNode;
}

interface EffectiveSliderControls {
  autoplay: boolean;
  arrows: boolean;
  dots: boolean;
  infinite: boolean;
  slidesToShow: number;
  slidesToScroll: number;
}

const DEFAULT_EFFECTIVE_CONTROLS: EffectiveSliderControls = {
  autoplay: false,
  arrows: false,
  dots: false,
  infinite: false,
  slidesToShow: 1,
  slidesToScroll: 1,
};

const DEFAULT_EFFECTIVE_SNAPSHOT = JSON.stringify(DEFAULT_EFFECTIVE_CONTROLS);

const CONTROL_BUTTON_CLASS =
  'inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full border-2 border-gray-500 bg-white text-gray-800 transition-colors duration-200 hover:bg-gray-100 focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-primary';

function getEffectiveControlSnapshot(settings: Settings, viewportWidth: number): string {
  const effective = getEffectiveSliderSettings(settings, viewportWidth);
  const controls: EffectiveSliderControls = {
    autoplay: Boolean(effective.autoplay),
    arrows: Boolean(effective.arrows),
    dots: Boolean(effective.dots),
    infinite: Boolean(effective.infinite),
    slidesToShow: effective.slidesToShow ?? 1,
    slidesToScroll: Math.max(1, effective.slidesToScroll ?? 1),
  };
  return JSON.stringify(controls);
}

function subscribeToResize(onChange: () => void): () => void {
  window.addEventListener('resize', onChange);
  return () => window.removeEventListener('resize', onChange);
}

const AccessibleSlider: React.FC<AccessibleSliderProps> = ({
  label,
  settings,
  className,
  children,
}) => {
  const regionRef = useRef<HTMLDivElement>(null);
  const sliderRef = useRef<Slider>(null);
  const pauseButtonRef = useRef<HTMLButtonElement>(null);
  const [stoppedByUser, setStoppedByUser] = useState(false);
  const [stoppedByFocus, setStoppedByFocus] = useState(false);
  const [currentSlide, setCurrentSlide] = useState(() => settings.initialSlide ?? 0);

  const prefersReducedMotion = useReducedMotion();
  // react-slick matches its breakpoints against the viewport width, scrollbar
  // included. The snapshot is a primitive string, so resizing within a breakpoint does not re-render.
  const effectiveSnapshot = useSyncExternalStore(
    subscribeToResize,
    () => getEffectiveControlSnapshot(settings, window.innerWidth),
    () => DEFAULT_EFFECTIVE_SNAPSHOT,
  );
  const effectiveControls = JSON.parse(effectiveSnapshot) as EffectiveSliderControls;

  const slideCount = React.Children.toArray(children).length;
  const canSlide = slideCount > effectiveControls.slidesToShow;
  const canAutoplay = canSlide && effectiveControls.autoplay;
  const showArrows = canSlide && effectiveControls.arrows;
  const dotCount = canSlide ? getSliderDotCount(slideCount, effectiveControls) : 0;
  const showControls = showArrows || dotCount > 0;

  const slidesToScroll = effectiveControls.slidesToScroll;
  const rawDotIndex = Math.floor(currentSlide / slidesToScroll);
  const maxFiniteSlide = slideCount - effectiveControls.slidesToShow;
  const activeDotIndex =
    dotCount > 0
      ? effectiveControls.infinite
        ? ((rawDotIndex % dotCount) + dotCount) % dotCount
        : currentSlide >= maxFiniteSlide
          ? dotCount - 1
          : Math.min(Math.max(rawDotIndex, 0), dotCount - 1)
      : 0;

  const hasAutoplayControl = canAutoplay && !prefersReducedMotion;
  const isPlaying = shouldAutoplay({
    canAutoplay,
    prefersReducedMotion,
    stoppedByUser,
    stoppedByFocus,
  });

  // react-slick keeps its own paused state and does not resume when the autoplay
  // prop turns back on, so the slider is told to play or pause on every change,
  // including a breakpoint change that turns autoplay on or off. The call waits
  // a task: a prop change makes react-slick run autoPlay('update') after its own
  // state update, which clears a timer started earlier while it still reads as paused.
  useEffect(() => {
    const timer = window.setTimeout(() => {
      const slider = sliderRef.current;
      if (!slider) return;
      if (isPlaying) {
        slider.slickPlay();
      } else {
        slider.slickPause();
      }
    }, 0);
    return () => window.clearTimeout(timer);
  }, [isPlaying, canAutoplay]);

  // react-slick hides inactive and cloned slides with aria-hidden only, so the
  // links inside them stay focusable. inert takes them out of the Tab order.
  useEffect(() => {
    const region = regionRef.current;
    if (!region) return;

    const syncInert = () => {
      region.querySelectorAll<HTMLElement>('.slick-slide').forEach((slide) => {
        slide.toggleAttribute('inert', slide.getAttribute('aria-hidden') === 'true');
      });
    };

    syncInert();
    const observer = new MutationObserver(syncInert);
    observer.observe(region, {
      subtree: true,
      childList: true,
      attributeFilter: ['aria-hidden'],
    });
    return () => observer.disconnect();
  }, []);

  // Focus bubbles up from the slides, arrows, and dots. Only keyboard focus
  // (:focus-visible) stops autoplay, and focusing the pause button changes nothing.
  // It is recorded even at a breakpoint without autoplay, so a later resize into
  // one does not start the slides under the user's focus.
  const handleFocus = (event: React.FocusEvent<HTMLDivElement>) => {
    const target: Element = event.target;
    if (target === pauseButtonRef.current) return;
    if (target.matches(':focus-visible')) {
      setStoppedByFocus(true);
    }
  };

  const toggleAutoplay = () => {
    if (isPlaying) {
      setStoppedByUser(true);
    } else {
      setStoppedByUser(false);
      setStoppedByFocus(false);
    }
  };

  const handleBeforeChange = (current: number, next: number) => {
    setCurrentSlide(next);
    settings.beforeChange?.(current, next);
  };

  const handleAfterChange = (current: number) => {
    setCurrentSlide(current);
    settings.afterChange?.(current);
  };

  const baseSettings = prefersReducedMotion ? withAutoplayDisabled(settings) : settings;
  const sliderSettings: Settings = {
    ...withNativeControlsDisabled(baseSettings),
    beforeChange: handleBeforeChange,
    afterChange: handleAfterChange,
  };

  const AutoplayIcon = isPlaying ? Pause : Play;
  const regionClassName = className ? `min-w-0 ${className}` : 'min-w-0';

  return (
    <div
      ref={regionRef}
      role="region"
      aria-label={label}
      onFocus={handleFocus}
      className={regionClassName}
    >
      {hasAutoplayControl && (
        <div className="mb-2 flex justify-end">
          <button
            ref={pauseButtonRef}
            type="button"
            onClick={toggleAutoplay}
            aria-label={isPlaying ? 'Jeda slide otomatis' : 'Putar slide otomatis'}
            className={CONTROL_BUTTON_CLASS}
          >
            <AutoplayIcon className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
      )}
      <Slider ref={sliderRef} {...sliderSettings}>
        {children}
      </Slider>
      {showControls && (
        <div className="mt-4 flex items-center justify-between gap-2">
          {showArrows && (
            <button
              type="button"
              onClick={() => sliderRef.current?.slickPrev()}
              aria-label="Slide sebelumnya"
              className={CONTROL_BUTTON_CLASS}
            >
              <ChevronLeft className="h-5 w-5" aria-hidden="true" />
            </button>
          )}
          {dotCount > 0 && (
            <ul className="flex min-w-0 flex-1 flex-wrap items-center justify-center">
              {Array.from({ length: dotCount }, (_, index) => {
                const isActive = index === activeDotIndex;
                return (
                  <li key={index}>
                    <button
                      type="button"
                      onClick={() => sliderRef.current?.slickGoTo(index * slidesToScroll)}
                      aria-label={`Tampilkan slide ${index + 1}`}
                      aria-current={isActive ? 'true' : undefined}
                      className="inline-flex h-11 w-11 items-center justify-center rounded-full focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-primary"
                    >
                      <span
                        aria-hidden="true"
                        className={`rounded-full transition-colors duration-200 ${
                          isActive ? 'h-3 w-3 bg-primary' : 'h-2.5 w-2.5 bg-gray-500'
                        }`}
                      />
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
          {showArrows && (
            <button
              type="button"
              onClick={() => sliderRef.current?.slickNext()}
              aria-label="Slide berikutnya"
              className={CONTROL_BUTTON_CLASS}
            >
              <ChevronRight className="h-5 w-5" aria-hidden="true" />
            </button>
          )}
        </div>
      )}
    </div>
  );
};

export default AccessibleSlider;
