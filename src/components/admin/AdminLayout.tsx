import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, Outlet } from 'react-router-dom';
import { useAuth } from '../../contexts/authContextValue';
import { useUnsavedChanges } from '../../contexts/unsavedChangesContextValue';
import { showConfirm } from '../../utils/confirm';
import {
  isPrimaryNavigationClick,
  shouldInterceptNavigationClick,
} from '../../utils/unsavedChanges';
import {
  adminHeaderTitle,
  isAdminRouteActive,
  openedSubMenuAfterNavigation,
  type AdminRoute,
} from '../../utils/adminRoutes';
import {
  MapPin,
  Bed,
  Utensils,
  LogOut,
  Menu,
  Bus,
  Camera,
  ChevronDown,
  ChevronUp,
  X,
  KeyRound,
  Settings,
  Paperclip,
  type LucideIcon,
} from 'lucide-react';
import { useOverlay } from '../../contexts/OverlayContext';
import {
  desktopBreakpointCrossing,
  drawerFocusAction,
  isSidebarDrawerOpen,
  shouldCloseDrawerOnKeyDown,
  sidebarDrawerClass,
  sidebarLayerClass,
} from '../../utils/overlayLayers';
import ChangePasswordModal from './ChangePasswordModal';

// Matches Tailwind's `xl:` breakpoint, where the sidebar stops being a drawer.
const DESKTOP_MIN_WIDTH_PX = 1280;

const SIDEBAR_DRAWER_ID = 'admin-sidebar-drawer';
const DRAWER_FOCUSABLE_SELECTOR = 'a[href], button:not([disabled])';

// Single source for the sidebar, its active state, and the topbar title.
// Index 0 has no submenu because `idOpenedSubMenu === 0` means closed.
const menuItems: ReadonlyArray<AdminRoute & { icon: LucideIcon }> = [
  { title: 'Beranda & Footer', icon: Settings, path: '/admin/settings' },
  {
    title: 'Destinasi',
    headerTitle: 'Manajemen Destinasi',
    icon: MapPin,
    path: '/admin/destinations',
    isIndex: true,
  },
  {
    title: 'Akomodasi',
    headerTitle: 'Manajemen Akomodasi',
    icon: Bed,
    path: '/admin/accommodations',
  },
  {
    title: 'Transportasi',
    icon: Bus,
    path: '/admin/transportations',
    subMenu: [{ title: 'Informasi Tambahan', path: '/admin/transportations/information' }],
  },
  {
    title: 'Kuliner',
    icon: Utensils,
    path: '/admin/culinary',
    subMenu: [{ title: 'Kuliner Khas', path: '/admin/culinary/additional' }],
  },
  {
    title: 'Spot Foto',
    icon: Camera,
    path: '/admin/photo-spots',
    subMenu: [{ title: 'Tips Fotografi', path: '/admin/photo-spots/photography-tips' }],
  },
  { title: 'Artikel', icon: Paperclip, path: '/admin/articles' },
];

const AdminLayout: React.FC = () => {
  const { user, logout } = useAuth();
  const { hasUnsavedChanges, setHasUnsavedChanges } = useUnsavedChanges();
  const location = useLocation();
  const navigate = useNavigate();
  const [idOpenedSubMenu, setIdOpenedSubMenu] = useState<number>(0);
  const [isChangePasswordOpen, setIsChangePasswordOpen] = useState(false);
  const overlay = useOverlay();
  const { changeStatus, changeStatusSideBarMobile, changeStatusDialogForm, statusDialogForm } = overlay;
  const isDrawerOpen = isSidebarDrawerOpen(overlay);
  const drawerRef = useRef<HTMLDivElement>(null);
  const drawerOpenerRef = useRef<HTMLButtonElement>(null);
  const wasDrawerOpenRef = useRef(isDrawerOpen);

  // Runs before paint so a dialog or backdrop left open on the previous route
  // (for example after the browser Back button) never shows for a frame.
  useLayoutEffect(() => {
    changeStatusSideBarMobile(false);
    changeStatusDialogForm(false);
    changeStatus(false);
  }, [location.pathname, changeStatus, changeStatusSideBarMobile, changeStatusDialogForm]);

  const isActive = (route: AdminRoute) => isAdminRouteActive(menuItems, route, location.pathname);

  const handleNavigationClick = (
    event: React.MouseEvent<HTMLAnchorElement>,
    targetPath: string,
    afterNavigate?: () => void,
  ) => {
    const closeSidebar = () => {
      overlay.changeStatusSideBarMobile(false);
      overlay.changeStatusDialogForm(false);
      overlay.changeStatus(false);
      afterNavigate?.();
    };

    if (
      !shouldInterceptNavigationClick({
        hasUnsavedChanges,
        currentPathname: location.pathname,
        targetPathname: targetPath,
        button: event.button,
        metaKey: event.metaKey,
        ctrlKey: event.ctrlKey,
        shiftKey: event.shiftKey,
        altKey: event.altKey,
      })
    ) {
      if (isPrimaryNavigationClick(event)) {
        closeSidebar();
      }
      return;
    }

    event.preventDefault();
    showConfirm({
      title: 'Perubahan Belum Disimpan',
      message:
        'Ada perubahan yang belum disimpan. Tinggalkan halaman ini? Perubahan yang belum disimpan akan hilang.',
      confirmText: 'Tinggalkan',
      cancelText: 'Batal',
      onConfirm: () => {
        setHasUnsavedChanges(false);
        closeSidebar();
        navigate(targetPath);
      },
    });
  };

  const handleLogoutClick = () => {
    if (!hasUnsavedChanges) {
      logout();
      return;
    }

    showConfirm({
      title: 'Perubahan Belum Disimpan',
      message:
        'Ada perubahan yang belum disimpan. Tetap keluar? Perubahan yang belum disimpan akan hilang.',
      confirmText: 'Keluar',
      cancelText: 'Batal',
      onConfirm: () => {
        setHasUnsavedChanges(false);
        logout();
      },
    });
  };

  useEffect(() => {
    const desktopQuery = window.matchMedia(`(min-width: ${DESKTOP_MIN_WIDTH_PX}px)`);
    const handleBreakpointChange = (event: MediaQueryListEvent) => {
      const { closeSideBarMobile, closeBackdrop } = desktopBreakpointCrossing({
        isDesktop: event.matches,
        statusDialogForm,
      });
      if (closeSideBarMobile) changeStatusSideBarMobile(false);
      if (closeBackdrop) changeStatus(false);
    };

    desktopQuery.addEventListener('change', handleBreakpointChange);
    return () => desktopQuery.removeEventListener('change', handleBreakpointChange);
  }, [statusDialogForm, changeStatus, changeStatusSideBarMobile]);

  // Every way of closing the drawer (Escape, close button, backdrop, a menu
  // link, a route change) ends here, so focus always returns to the opener.
  useEffect(() => {
    const action = drawerFocusAction({ wasOpen: wasDrawerOpenRef.current, isOpen: isDrawerOpen });
    wasDrawerOpenRef.current = isDrawerOpen;

    if (action === 'focus-first') {
      drawerRef.current?.querySelector<HTMLElement>(DRAWER_FOCUSABLE_SELECTOR)?.focus();
    } else if (action === 'restore-opener') {
      const opener = drawerOpenerRef.current;
      if (opener?.isConnected) {
        opener.focus({ preventScroll: true });
      }
    }
  }, [isDrawerOpen]);

  // On the drawer and on its floating close button, which sits outside the
  // drawer in the DOM but is reachable with Shift+Tab from the first link.
  const handleDrawerKeyDown = (event: React.KeyboardEvent<HTMLElement>) => {
    if (
      !shouldCloseDrawerOnKeyDown({
        key: event.key,
        isOpen: isDrawerOpen,
        defaultPrevented: event.defaultPrevented,
      })
    ) {
      return;
    }
    event.preventDefault();
    changeStatusSideBarMobile(false);
    changeStatus(false);
  };

  useEffect(() => {
    setIdOpenedSubMenu((opened) => openedSubMenuAfterNavigation(menuItems, location.pathname, opened));
  }, [location.pathname]);

  return (
    <div className="relative min-h-screen bg-gray-100 xl:flex">
      <div
        onClick={() => {
          overlay.changeStatusSideBarMobile(false);
          overlay.changeStatusDialogForm(false);
          overlay.changeStatus(false);
        }}
        className={`${overlay.status ? 'absolute' : 'hidden'} bg-black/80 backdrop-blur w-full h-full z-10`}
      ></div>

      <button
        type="button"
        aria-label="Tutup menu admin"
        onKeyDown={handleDrawerKeyDown}
        onClick={() => {
          overlay.changeStatusSideBarMobile(false);
          overlay.changeStatus(false);
        }}
        className={`rounded-full h-12 w-12 bg-gray-400/50 flex justify-center items-center z-20 bottom-10 right-10 ${
          overlay.statusSideBarMobile && overlay.status ? 'fixed' : 'hidden'
        } xl:hidden`}
      >
        <X className="h-4 w-4" />
      </button>

      <div
        id={SIDEBAR_DRAWER_ID}
        ref={drawerRef}
        onKeyDown={handleDrawerKeyDown}
        className={`${sidebarDrawerClass(overlay)} ${sidebarLayerClass(
          overlay,
        )} fixed top-0 h-dvh w-64 flex flex-col bg-white xl:visible xl:sticky xl:top-0 xl:h-screen xl:translate-x-0 xl:shadow-lg duration-500 ease-in-out`}
      >
        <div className="shrink-0 p-6 border-b border-gray-200">
          <div className="flex items-center">
            <MapPin className="h-8 w-8 text-primary" />
            <div className="ml-3">
              <h1 className="text-xl font-bold text-gray-800">Admin Panel</h1>
              <p className="text-sm text-gray-600">Visit Temajuk</p>
            </div>
          </div>
        </div>

        <nav className="flex-1 overflow-y-auto xl:mt-6">
          {menuItems.map((item, index) => (
            <div key={item.title}>
              <div
                className={`px-6 py-3 flex items-center justify-between ${
                  isActive(item) ? 'bg-primary text-white' : 'bg-white text-gray-700'
                }`}
              >
                <Link
                  onClick={(event) => {
                    handleNavigationClick(event, item.path, () => setIdOpenedSubMenu(0));
                  }}
                  to={item.path}
                  className="flex items-center font-medium mb-2"
                >
                  <item.icon className="h-5 w-5 mr-3" />
                  {item.title}
                </Link>
                {item.subMenu && item.subMenu.length > 0 ? (
                  <button
                    type="button"
                    aria-expanded={idOpenedSubMenu === index}
                    aria-label={`Buka submenu ${item.title}`}
                    onClick={() => setIdOpenedSubMenu((prev) => (prev === index ? 0 : index))}
                  >
                    {idOpenedSubMenu === index ? (
                      <ChevronUp className="h-4 w-4" />
                    ) : (
                      <ChevronDown className="h-4 w-4" />
                    )}
                  </button>
                ) : null}
              </div>
              {idOpenedSubMenu === index && item.subMenu && item.subMenu.length > 0
                ? item.subMenu.map((childItem) => (
                    <div
                      key={`${item.title}-submenu-${childItem.title}`}
                      className={`pl-12 py-3 ${
                        isActive(childItem) ? 'bg-gray-200 text-gray-700' : 'bg-white text-gray-700'
                      }`}
                    >
                      <Link
                        onClick={(event) => {
                          handleNavigationClick(event, childItem.path);
                        }}
                        to={childItem.path}
                        className="flex items-center gap-4 font-medium text-sm mb-2"
                      >
                        <span>{'\u2022'}</span>
                        <span>{childItem.title}</span>
                      </Link>
                    </div>
                  ))
                : null}
            </div>
          ))}
        </nav>

        <div className="shrink-0 w-64 p-6 border-t border-gray-200 bg-white">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-800">{user?.username}</p>
              <p className="text-xs text-gray-600">Administrator</p>
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setIsChangePasswordOpen(true)}
                className="p-2 text-gray-600 hover:text-primary transition-colors duration-200"
                title="Ganti Password"
                aria-label="Ganti Password"
              >
                <KeyRound className="h-5 w-5" />
              </button>
              <button
                onClick={handleLogoutClick}
                className="p-2 text-gray-600 hover:text-red-600 transition-colors duration-200"
                title="Logout"
                aria-label="Logout"
              >
                <LogOut className="h-5 w-5" />
              </button>
            </div>
          </div>
        </div>
      </div>

      <div className="flex-1 flex flex-col min-w-0">
        <header className="bg-white shadow-sm border-b border-gray-200">
          <div className="flex items-center gap-4 px-6 py-4">
            <button
              ref={drawerOpenerRef}
              type="button"
              aria-label="Buka menu admin"
              aria-expanded={isDrawerOpen}
              aria-controls={SIDEBAR_DRAWER_ID}
              onClick={() => {
                overlay.changeStatusSideBarMobile(true);
                overlay.changeStatus(true);
              }}
              className="-m-2.5 shrink-0 rounded-md p-2.5 text-gray-700 hover:bg-gray-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary xl:hidden"
            >
              <Menu className="h-6 w-6" aria-hidden="true" />
            </button>
            <h2 className="text-2xl font-semibold text-gray-800">
              {adminHeaderTitle(menuItems, location.pathname)}
            </h2>
          </div>
        </header>

        <main className="flex-1 p-6">
          <Outlet />
        </main>
      </div>

      <ChangePasswordModal
        isOpen={isChangePasswordOpen}
        onClose={() => setIsChangePasswordOpen(false)}
      />
    </div>
  );
};

export default AdminLayout;
