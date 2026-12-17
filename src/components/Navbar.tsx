import React, { useState, useEffect, useRef } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Menu, X, MapPin } from 'lucide-react';
import { isNavbarRouteActive } from '../utils/navbarRoutes';

const DESKTOP_NAV_MIN_WIDTH_PX = 768;
const MOBILE_MENU_ID = 'navbar-mobile-menu';

const MOBILE_NAV_LINKS = [
  { to: '/', label: 'Beranda' },
  { to: '/destinasi', label: 'Destinasi' },
  { to: '/akomodasi', label: 'Akomodasi' },
  { to: '/transportasi', label: 'Transportasi' },
  { to: '/kuliner', label: 'Kuliner' },
  { to: '/foto', label: 'Spot Foto' },
  { to: '/ulasan', label: 'Ulasan' },
  { to: '/artikel', label: 'Artikel' },
] as const;

const DESKTOP_NAV_LINKS = [
  ...MOBILE_NAV_LINKS,
  { to: '/artikel', label: 'Artikel' },
] as const;

const Navbar: React.FC = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);
  const location = useLocation();
  const menuButtonRef = useRef<HTMLButtonElement>(null);

  const toggleMenu = () => {
    setIsOpen((prev) => !prev);
  };

  const closeMenu = () => {
    setIsOpen(false);
  };

  useEffect(() => {
    const handleScroll = () => {
      if (window.scrollY > 50) {
        setIsScrolled(true);
      } else {
        setIsScrolled(false);
      }
    };

    window.addEventListener('scroll', handleScroll);
    return () => {
      window.removeEventListener('scroll', handleScroll);
    };
  }, []);

  useEffect(() => {
    setIsOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented) {
        return;
      }

      setIsOpen(false);
      menuButtonRef.current?.focus();
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  useEffect(() => {
    const mediaQuery = window.matchMedia(
      `(min-width: ${DESKTOP_NAV_MIN_WIDTH_PX}px)`
    );

    const handleMediaChange = (event: MediaQueryListEvent) => {
      if (event.matches) {
        setIsOpen(false);
      }
    };

    mediaQuery.addEventListener('change', handleMediaChange);
    return () => {
      mediaQuery.removeEventListener('change', handleMediaChange);
    };
  }, []);

  const isActive = (path: string) => isNavbarRouteActive(location.pathname, path);

  return (
    <nav
      className={`fixed w-full z-50 transition-all duration-300 ${
        isScrolled ? 'bg-white shadow-md py-2' : 'bg-transparent py-4'
      }`}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between items-center">
          <div className="flex items-center">
            <Link to="/" className="flex items-center" onClick={closeMenu}>
              <MapPin className="h-8 w-8 text-primary" aria-hidden="true" />
              <span className="ml-2 text-xl font-bold text-primary font-heading">
                Visit Temajuk
              </span>
            </Link>
          </div>

          {/* Desktop Menu */}
          <div className="hidden md:flex space-x-8">
            {DESKTOP_NAV_LINKS.map(({ to, label }) => {
              const active = isActive(to);
              return (
                <Link
                  key={to}
                  to={to}
                  aria-current={active ? 'page' : undefined}
                  className={`${
                    active
                      ? 'text-primary font-medium border-b-2 border-primary'
                      : 'text-gray-700 hover:text-primary'
                  } transition-colors duration-200`}
                >
                  {label}
                </Link>
              );
            })}
          </div>

          {/* Mobile menu button */}
          <div className="md:hidden flex items-center">
            <button
              ref={menuButtonRef}
              type="button"
              onClick={toggleMenu}
              aria-label={isOpen ? 'Tutup menu navigasi' : 'Buka menu navigasi'}
              aria-expanded={isOpen}
              aria-controls={MOBILE_MENU_ID}
              className="h-11 w-11 inline-flex items-center justify-center rounded-md -my-1.5 -mr-2.5 text-gray-700 hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              {isOpen ? (
                <X className="h-6 w-6" aria-hidden="true" />
              ) : (
                <Menu className="h-6 w-6" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>

        {/* Mobile Menu */}
        <div id={MOBILE_MENU_ID} className="md:hidden" hidden={!isOpen}>
          {isOpen && (
            <div className="px-2 pt-2 pb-3 space-y-1 bg-white rounded-md shadow-lg mt-2">
              {MOBILE_NAV_LINKS.map(({ to, label }) => {
                const active = isActive(to);
                return (
                  <Link
                    key={to}
                    to={to}
                    aria-current={active ? 'page' : undefined}
                    className={`${
                      active
                        ? 'bg-primary text-white'
                        : 'text-gray-700 hover:bg-gray-50'
                    } block px-3 py-2 rounded-md text-base font-medium`}
                    onClick={closeMenu}
                  >
                    {label}
                  </Link>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </nav>
  );
};

export default Navbar;
