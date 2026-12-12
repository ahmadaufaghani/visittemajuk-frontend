import React from 'react';
import { Link } from 'react-router-dom';
import { Star } from 'lucide-react';
import { nameInitial } from '../utils/nameInitial';

interface TestimonialDestination {
  slug: string;
  title: string;
}

interface TestimonialProps {
  name: string;
  date: string;
  rating: number;
  text: string;
  destination?: TestimonialDestination | null;
}

const Testimonial: React.FC<TestimonialProps> = ({
  name,
  date,
  rating,
  text,
  destination,
}) => {
  return (
    <div className="bg-white p-6 h-auto sm:h-full rounded-lg shadow-md hover:shadow-lg transition-shadow duration-300">
      <div className="flex items-center mb-4">
        <div
          aria-hidden="true"
          className="w-12 h-12 shrink-0 rounded-full bg-primary text-white flex items-center justify-center text-lg font-semibold mr-4"
        >
          {nameInitial(name)}
        </div>
        <div>
          <h3 className="font-semibold text-gray-800">{name}</h3>
          {destination && (
            <Link
              to={`/destinasi/${encodeURIComponent(destination.slug)}`}
              className="block text-sm font-medium text-primary hover:text-primary-dark [overflow-wrap:anywhere] transition-colors duration-200"
            >
              {destination.title}
            </Link>
          )}
          <p className="text-gray-500 text-sm">{date}</p>
        </div>
      </div>
      <div role="img" aria-label={`Rating ${rating} dari 5`} className="flex mb-3">
        {[...Array(5)].map((_, i) => (
          <Star
            key={i}
            aria-hidden="true"
            className={`h-5 w-5 ${
              i < rating ? 'text-accent-dark fill-current' : 'text-gray-300'
            }`}
          />
        ))}
      </div>
      <p className="text-gray-600">{text}</p>
    </div>
  );
};

export default Testimonial;
