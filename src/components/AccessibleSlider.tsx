import React, { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import Slider, { type Settings } from 'react-slick';
import { Pause, Play } from 'lucide-react';
import { useReducedMotion } from '../hooks/useReducedMotion';
import {
  getEffectiveSliderSettings,
  shouldAutoplay,
  withAutoplayDisabled,
} from '../utils/sliderSettings';

interface AccessibleSliderProps {
  // Accessible name of the carousel region.
  label: string;
  settings: Settings;
  className?: string;
  children: React.ReactNode;
}

interface SliderArrowProps {
  label: string;
  // Filled in by react-slick, which keeps the slick-prev/slick-next classes.
  className?: string;
  style?: React.CSSProperties;
  onClick?: React.MouseEventHandler<HTMLButtonElement>;
}

// The icon is slick-theme's ::before arrow, so the button has no icon of its own.
const SliderArrow: React.FC<SliderArrowProps> = ({ label, className, style, onClick }) => (
  <button type="button" className={className} style={style} onClick={onClick} aria-label={label} />
);

const renderDot = (index: number) => (
  <button type="button" aria-label={`Tampilkan slide ${index + 1}`}>
    {index + 1}
  </button>
);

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

  const prefersReducedMotion = useReducedMotion();
  // react-slick matches its breakpoints against the viewport width, scrollbar
  // included. The snapshot is a boolean, so resizing within a breakpoint does not re-render.
  const canAutoplay = useSyncExternalStore(
    subscribeToResize,
    () => Boolean(getEffectiveSliderSettings(settings, window.innerWidth).autoplay),
    () => false,
  );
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

  const sliderSettings: Settings = {
    ...(prefersReducedMotion ? withAutoplayDisabled(settings) : settings),
    prevArrow: <SliderArrow label="Slide sebelumnya" />,
    nextArrow: <SliderArrow label="Slide berikutnya" />,
    customPaging: renderDot,
  };

  const AutoplayIcon = isPlaying ? Pause : Play;

  return (
    <div ref={regionRef} role="region" aria-label={label} onFocus={handleFocus}>
      {hasAutoplayControl && (
        <div className="mb-2 flex justify-end">
          <button
            ref={pauseButtonRef}
            type="button"
            onClick={toggleAutoplay}
            aria-label={isPlaying ? 'Jeda slide otomatis' : 'Putar slide otomatis'}
            className="inline-flex h-11 w-11 items-center justify-center rounded-full border-2 border-gray-500 bg-white text-gray-800 transition-colors duration-200 hover:bg-gray-100 focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            <AutoplayIcon className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
      )}
      <Slider ref={sliderRef} {...sliderSettings} className={className}>
        {children}
      </Slider>
    </div>
  );
};

export default AccessibleSlider;
