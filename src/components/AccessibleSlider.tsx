import React, { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import Slider, { type Settings } from 'react-slick';
import { ChevronLeft, ChevronRight, Pause, Play } from 'lucide-react';
import { useReducedMotion } from '../hooks/useReducedMotion';
import {
  getActiveSliderBreakpoint,
  getSliderDotCount,
  resolveSliderSettingsForBreakpoint,
  shouldAutoplay,
  withAutoplayDisabled,
  withNativeControlsDisabled,
} from '../utils/sliderSettings';
import { createSliderDragGuard } from '../utils/sliderDragGuard';

interface AccessibleSliderProps {
  // Accessible name of the carousel region.
  label: string;
  settings: Settings;
  className?: string;
  children: React.ReactNode;
}

const CONTROL_BUTTON_CLASS =
  'inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full border-2 border-gray-500 bg-white text-gray-800 transition-colors duration-200 hover:bg-gray-100 focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-primary';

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
  const dragGuardRef = useRef(createSliderDragGuard());
  const [stoppedByUser, setStoppedByUser] = useState(false);
  const [stoppedByFocus, setStoppedByFocus] = useState(false);
  const [currentSlide, setCurrentSlide] = useState(() => settings.initialSlide ?? 0);

  const prefersReducedMotion = useReducedMotion();
  // Resolve breakpoints in one place and pass flat settings to react-slick so resize
  // direction at the largest breakpoint (e.g. 1440px -> 1024px) never diverges from controls.
  const activeBreakpoint = useSyncExternalStore(
    subscribeToResize,
    () => getActiveSliderBreakpoint(settings, window.innerWidth),
    () => null,
  );
  const isUnslick =
    activeBreakpoint !== null &&
    Boolean(
      settings.responsive?.some(
        (entry) => entry.breakpoint === activeBreakpoint && entry.settings === 'unslick',
      ),
    );
  const effectiveSettings = resolveSliderSettingsForBreakpoint(settings, activeBreakpoint);
  const effectiveSlidesToShow = effectiveSettings.slidesToShow ?? 1;
  const effectiveSlidesToScroll = Math.max(1, effectiveSettings.slidesToScroll ?? 1);

  const slideCount = React.Children.toArray(children).length;
  const canSlide = !isUnslick && slideCount > effectiveSlidesToShow;
  const canAutoplay = canSlide && Boolean(effectiveSettings.autoplay);
  const showArrows = canSlide && Boolean(effectiveSettings.arrows);
  const dotCount = canSlide ? getSliderDotCount(slideCount, effectiveSettings) : 0;
  const showControls = showArrows || dotCount > 0;

  const slidesToScroll = effectiveSlidesToScroll;
  const rawDotIndex = Math.floor(currentSlide / slidesToScroll);
  const maxFiniteSlide = slideCount - effectiveSlidesToShow;
  const activeDotIndex =
    dotCount > 0
      ? effectiveSettings.infinite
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

  const baseSettings = prefersReducedMotion
    ? withAutoplayDisabled(effectiveSettings)
    : effectiveSettings;
  const sliderSettings: Settings = {
    ...withNativeControlsDisabled(baseSettings),
    beforeChange: handleBeforeChange,
    afterChange: handleAfterChange,
  };

  useEffect(() => {
    if (!canSlide) {
      dragGuardRef.current.reset();
    }
  }, [canSlide]);

  const handleSliderMouseDownCapture = (event: React.MouseEvent<HTMLDivElement>) => {
    if (!canSlide) return;
    dragGuardRef.current.onMouseDown(event.clientX, event.clientY, event.button === 0);
  };

  const handleSliderMouseMoveCapture = (event: React.MouseEvent<HTMLDivElement>) => {
    if (!canSlide) return;
    dragGuardRef.current.onMouseMove(event.clientX, event.clientY, (event.buttons & 1) === 1);
  };

  const handleSliderMouseUpCapture = () => {
    dragGuardRef.current.onMouseUp();
  };

  // react-slick suppresses dragged link clicks in a bubble-phase onClick on .slick-list,
  // which runs after React Router's <Link> handler. Cancel default navigation in capture
  // without stopping propagation, so react-slick's bubble handler still resets clickable=true.
  const handleSliderClickCapture = (event: React.MouseEvent<HTMLDivElement>) => {
    if (!canSlide) return;
    if (dragGuardRef.current.consumeClickSuppression(event.detail > 0)) {
      event.preventDefault();
    }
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
      {isUnslick ? (
        <div className="regular slider">{children}</div>
      ) : (
        <div
          className="min-w-0"
          onMouseDownCapture={handleSliderMouseDownCapture}
          onMouseMoveCapture={handleSliderMouseMoveCapture}
          onMouseUpCapture={handleSliderMouseUpCapture}
          onClickCapture={handleSliderClickCapture}
        >
          <Slider ref={sliderRef} {...sliderSettings}>
            {children}
          </Slider>
        </div>
      )}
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
