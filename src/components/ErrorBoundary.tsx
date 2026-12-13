import { Component, Suspense, type ErrorInfo, type ReactNode } from 'react';
import { Link, Outlet, useLocation } from 'react-router-dom';
import { useOverlay } from '../contexts/OverlayContext';

type RouteVariant = 'public' | 'admin';
type Variant = RouteVariant | 'root';

interface ErrorBoundaryProps {
  variant: Variant;
  // Route boundaries clear their error when this changes. The root boundary
  // sits outside the router and has none.
  pathname?: string;
  onError?: () => void;
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

const HOME_LINKS: Record<RouteVariant, { to: string; label: string }> = {
  public: { to: '/', label: 'Kembali ke Beranda' },
  admin: { to: '/admin', label: 'Kembali ke halaman awal admin' },
};

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error(`[${this.props.variant} error boundary]`, error, info.componentStack);
    this.props.onError?.();
  }

  componentDidUpdate(prevProps: ErrorBoundaryProps, prevState: ErrorBoundaryState) {
    // Only reset once the fallback has been shown, so navigating straight into
    // a broken page does not render it a second time.
    if (prevState.hasError && this.state.hasError && prevProps.pathname !== this.props.pathname) {
      this.setState({ hasError: false });
    }
  }

  private reset = () => {
    this.setState({ hasError: false });
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    const { variant } = this.props;
    const homeLink = variant === 'root' ? null : HOME_LINKS[variant];

    return (
      <div
        role="alert"
        className={`flex flex-col items-center justify-center gap-4 px-4 text-center ${
          variant === 'root' ? 'min-h-screen' : 'py-24'
        }`}
      >
        <p className="text-lg font-medium text-gray-800">
          Terjadi kesalahan saat menampilkan halaman ini.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="rounded-md bg-primary px-4 py-2 font-medium text-white hover:opacity-90"
          >
            Muat ulang
          </button>
          {homeLink && (
            // Resets on click too, because the link may point at the current
            // path, where no pathname change would clear the error.
            <Link to={homeLink.to} onClick={this.reset} className="font-medium text-primary hover:underline">
              {homeLink.label}
            </Link>
          )}
        </div>
      </div>
    );
  }
}

export function RouteErrorBoundary({
  variant,
  onError,
  children,
}: {
  variant: RouteVariant;
  onError?: () => void;
  children: ReactNode;
}) {
  const { pathname } = useLocation();
  return (
    <ErrorBoundary variant={variant} pathname={pathname} onError={onError}>
      {children}
    </ErrorBoundary>
  );
}

export function RouteLoadingFallback({ fullHeight = false }: { fullHeight?: boolean }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={`flex flex-col items-center justify-center gap-3 px-4 text-center ${
        fullHeight ? 'min-h-screen' : 'min-h-[50vh] py-24'
      }`}
    >
      <div
        className="h-10 w-10 animate-spin rounded-full border-4 border-primary border-t-transparent"
        aria-hidden="true"
      />
      <p className="text-base text-gray-600">Memuat halaman...</p>
    </div>
  );
}

// Pathless layout route that wraps every admin page inside AdminLayout's Outlet.
// A page that crashes with a dialog open leaves AdminLayout's backdrop up,
// covering the sidebar and the fallback, so the overlay is closed on error.
export function AdminRouteErrorBoundary() {
  const { resetOverlay } = useOverlay();

  return (
    <RouteErrorBoundary variant="admin" onError={resetOverlay}>
      <Suspense fallback={<RouteLoadingFallback />}>
        <Outlet />
      </Suspense>
    </RouteErrorBoundary>
  );
}
