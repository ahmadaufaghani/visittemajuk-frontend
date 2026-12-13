import React from 'react';

interface DetailHeroProps {
  imageUrl: string;
  category: string;
  title: string;
}

// Darkest at the bottom and at least 55% black from 3rem below the wrapper's top, so the
// badge and title under its 4rem top padding keep white text at 4.5:1 on a white photo,
// with 1rem to spare for the badge's padding.
const TEXT_SCRIM =
  'linear-gradient(to top, rgba(0, 0, 0, 0.75) 0%, rgba(0, 0, 0, 0.55) calc(100% - 3rem), rgba(0, 0, 0, 0) 100%)';

/**
 * Photo banner at the top of a detail page, 50vh tall. The page puts it 64px from the
 * top, the height of the transparent Navbar, so no white strip shows between them.
 */
const DetailHero: React.FC<DetailHeroProps> = ({ imageUrl, category, title }) => (
  <div className="relative w-full h-[50vh] overflow-hidden bg-gray-800">
    {/* The heading below names the place, so the photo is decorative. */}
    <img src={imageUrl} alt="" className="absolute inset-0 w-full h-full object-cover" />
    <div className="absolute bottom-0 left-0 w-full px-6 pt-16 pb-6" style={{ backgroundImage: TEXT_SCRIM }}>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <span className="bg-accent text-primary-dark font-medium px-3 py-1 rounded-full text-sm">
          {category}
        </span>
        <h1 className="text-3xl md:text-4xl lg:text-5xl font-bold text-white mt-2 font-heading">
          {title}
        </h1>
      </div>
    </div>
  </div>
);

export default DetailHero;
