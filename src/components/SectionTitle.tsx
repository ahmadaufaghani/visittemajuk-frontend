import React from 'react';

interface SectionTitleProps {
  title?: string;
  subtitle?: string;
  center?: boolean;
  /** Drops the bottom margin when the parent row sets the spacing itself. */
  noBottomMargin?: boolean;
}

const SectionTitle: React.FC<SectionTitleProps> = ({
  title,
  subtitle,
  center = false,
  noBottomMargin = false,
}) => {
  return (
    <div className={`${noBottomMargin ? '' : 'mb-12'} ${center ? 'text-center' : ''}`}>
      <h2 className="text-3xl md:text-4xl font-bold font-heading text-gray-800 mb-3">
        {title ?? ''}
      </h2>
      {subtitle && (
        <p className="text-lg text-gray-600 max-w-3xl mx-auto">{subtitle}</p>
      )}
      <div className={`h-1 w-20 bg-accent mt-4 ${center ? 'mx-auto' : ''}`}></div>
    </div>
  );
};

export default SectionTitle;