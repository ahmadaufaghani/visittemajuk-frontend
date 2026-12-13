import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';
import { formatCssBackgroundUrl, isHashAnchorLink } from '../utils/bannerHelpers';

interface HeroProps {
  title?: string | null;
  subtitle?: string | null;
  imageUrl: string;
  buttonText?: string | null;
  buttonLink?: string | null;
}

const BUTTON_CLASS_NAME =
  'inline-flex items-center min-h-[44px] bg-accent hover:bg-accent-dark text-primary-dark font-medium px-6 py-3 rounded-md shadow-lg transition-all duration-300 transform hover:scale-105 motion-reduce:hover:scale-100';

const Hero: React.FC<HeroProps> = ({
  title,
  subtitle,
  imageUrl,
  buttonText,
  buttonLink,
}) => {
  const [isLoaded, setIsLoaded] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => {
      setIsLoaded(true);
    }, 100);

    return () => clearTimeout(timer);
  }, []);

  const backgroundImage = formatCssBackgroundUrl(imageUrl);

  return (
    <div className="relative h-screen overflow-hidden bg-primary-dark">
      {/* Background Image */}
      <div
        className="absolute inset-0 w-full h-full bg-cover bg-center"
        style={backgroundImage ? { backgroundImage } : undefined}
      >
        <div className="absolute inset-0 bg-black bg-opacity-40"></div>
      </div>

      {/* Content */}
      <div className="relative h-full flex items-center justify-center text-center px-4 sm:px-6 lg:px-8">
        <div
          className={`max-w-3xl transition-all duration-1000 ease-out transform motion-reduce:transition-none motion-reduce:translate-y-0 ${
            isLoaded ? 'translate-y-0 opacity-100' : 'translate-y-10 opacity-0'
          }`}
        >
          <h1 className="text-4xl sm:text-5xl md:text-6xl font-bold text-white font-heading mb-4">
            {title ?? ''}
          </h1>
          <p className="text-xl md:text-2xl text-gray-200 mb-8">{subtitle ?? ''}</p>
          {buttonText && buttonLink && (
            isHashAnchorLink(buttonLink) ? (
              <a href={buttonLink} className={BUTTON_CLASS_NAME}>
                {buttonText}
                <ChevronRight className="ml-2 h-5 w-5" aria-hidden="true" />
              </a>
            ) : (
              <Link to={buttonLink} className={BUTTON_CLASS_NAME}>
                {buttonText}
                <ChevronRight className="ml-2 h-5 w-5" aria-hidden="true" />
              </Link>
            )
          )}
        </div>
      </div>

      {/* Scroll indicator */}
      <div className="absolute bottom-8 left-1/2 transform -translate-x-1/2 animate-bounce motion-reduce:animate-none">
        <div className="w-8 h-12 rounded-full border-2 border-white flex items-start justify-center">
          <div className="w-1 h-3 bg-white rounded-full mt-2 animate-pulse motion-reduce:animate-none"></div>
        </div>
      </div>
    </div>
  );
};

export default Hero;