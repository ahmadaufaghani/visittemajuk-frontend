import { lazy, Suspense } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { AuthProvider } from './contexts/AuthContext';
import { OverlayProvider } from './contexts/OverlayContext';
import { UnsavedChangesProvider } from './contexts/UnsavedChangesContext';
import Navbar from './components/Navbar';
import Footer from './components/Footer';
import ProtectedRoute from './components/admin/ProtectedRoute';
import ConfirmDialogHost from './components/ConfirmDialogHost';
import {
  AdminRouteErrorBoundary,
  RouteErrorBoundary,
  RouteLoadingFallback,
} from './components/ErrorBoundary';
import Home from './pages/Home';
import { ADMIN_DEFAULT_PATH } from './utils/adminRoutes';

const Destinations = lazy(() => import('./pages/Destinations'));
const DestinationDetail = lazy(() => import('./pages/DestinationDetail'));
const Accommodations = lazy(() => import('./pages/Accommodations'));
const AccommodationDetail = lazy(() => import('./pages/AccommodationDetail'));
const Transportation = lazy(() => import('./pages/Transportation'));
const Culinary = lazy(() => import('./pages/Culinary'));
const CulinaryDetail = lazy(() => import('./pages/CulinaryDetail'));
const PhotoSpots = lazy(() => import('./pages/PhotoSpots'));
const PhotoSpotDetail = lazy(() => import('./pages/PhotoSpotDetail'));
const Reviews = lazy(() => import('./pages/Reviews'));
const Articles = lazy(() => import('./pages/Articles'));
const ArticleDetail = lazy(() => import('./pages/ArticleDetail'));

const AdminLogin = lazy(() => import('./pages/admin/AdminLogin'));
const AdminLayout = lazy(() => import('./components/admin/AdminLayout'));
const DestinationList = lazy(() => import('./pages/admin/destinations/DestinationList'));
const DestinationForm = lazy(() => import('./pages/admin/destinations/DestinationForm'));
const AccommodationList = lazy(() => import('./pages/admin/accommodations/AccommodationList'));
const AccommodationForm = lazy(() => import('./pages/admin/accommodations/AccommodationForm'));
const CulinaryList = lazy(() => import('./pages/admin/culinary/CulinaryList'));
const CulinaryForm = lazy(() => import('./pages/admin/culinary/CulinaryForm'));
const AdditionalCulinaryList = lazy(
  () => import('./pages/admin/additionalCulinary/AdditionalCulinaryList'),
);
const PhotoSpotList = lazy(() => import('./pages/admin/photoSpots/PhotoSpotList'));
const PhotoSpotForm = lazy(() => import('./pages/admin/photoSpots/PhotoSpotForm'));
const TransportationList = lazy(
  () => import('./pages/admin/transportations/TransportationList'),
);
const TransportationForm = lazy(
  () => import('./pages/admin/transportations/TransportationForm'),
);
const AdditionalInformationList = lazy(
  () => import('./pages/admin/additionalInformation/AdditionalInformationList'),
);
const SiteSettingsPage = lazy(() => import('./pages/admin/Settings/SiteSettingsPage'));
const PhotographyTipList = lazy(
  () => import('./pages/admin/photographyTips/PhotographyTipList'),
);
const PhotographyTipForm = lazy(
  () => import('./pages/admin/photographyTips/PhotographyTipForm'),
);
const ReviewBannerPage = lazy(() => import('./pages/admin/reviews/ReviewBannerPage'));
const ArticleForm = lazy(() => import('./pages/admin/articles/ArticleForm'));
const ArticleList = lazy(() => import('./pages/admin/articles/ArticleList'));

function App() {
  return (
    <AuthProvider>
      <Router>
        <Routes>
          {/* Public Routes with Navbar and Footer */}
          <Route path="/*" element={
            <div className="flex flex-col min-h-screen">
              <Navbar />
              <main className="flex-grow">
                <RouteErrorBoundary variant="public">
                  <Suspense fallback={<RouteLoadingFallback />}>
                    <Routes>
                      <Route path="/" element={<Home />} />
                      <Route path="/destinasi" element={<Destinations />} />
                      <Route path="/destinasi/:slug" element={<DestinationDetail />} />
                      <Route path="/akomodasi" element={<Accommodations />} />
                      <Route path="/akomodasi/:id" element={<AccommodationDetail />} />
                      <Route path="/transportasi" element={<Transportation />} />
                      <Route path="/kuliner" element={<Culinary />} />
                      <Route path="/kuliner/:id" element={<CulinaryDetail />} />
                      <Route path="/foto" element={<PhotoSpots />} />
                      <Route path="/foto/:id" element={<PhotoSpotDetail />} />
                      <Route path="/ulasan" element={<Reviews />} />
                      <Route path="/artikel" element={<Articles />} />
                      <Route path="/artikel/:slug" element={<ArticleDetail />} />
                    </Routes>
                  </Suspense>
                </RouteErrorBoundary>
              </main>
              <Footer />
            </div>
          } />

          {/* Admin Routes without Navbar and Footer */}
          <Route
            path="/admin/login"
            element={
              <RouteErrorBoundary variant="admin">
                <Suspense fallback={<RouteLoadingFallback fullHeight />}>
                  <AdminLogin />
                </Suspense>
              </RouteErrorBoundary>
            }
          />
          <Route path="/admin/*" element={
            <ProtectedRoute>
              <UnsavedChangesProvider>
                <OverlayProvider>
                  <RouteErrorBoundary variant="admin">
                    <Suspense fallback={<RouteLoadingFallback fullHeight />}>
                      <AdminLayout />
                    </Suspense>
                  </RouteErrorBoundary>
                </OverlayProvider>
              </UnsavedChangesProvider>
            </ProtectedRoute>
          }>
            <Route element={<AdminRouteErrorBoundary />}>
              <Route index element={<Navigate to={ADMIN_DEFAULT_PATH} replace />} />
              <Route path="destinations" element={<DestinationList />} />
              <Route path="destinations/add" element={<DestinationForm />} />
              <Route path="destinations/edit/:slug" element={<DestinationForm />} />
              <Route path="accommodations" element={<AccommodationList />} />
              <Route path="accommodations/add" element={<AccommodationForm />} />
              <Route path="accommodations/edit/:id" element={<AccommodationForm />} />
              <Route path="culinary" element={<CulinaryList />} />
              <Route path="culinary/additional" element={<AdditionalCulinaryList/>} />
              <Route path="culinary/add" element={<CulinaryForm />} />
              <Route path="culinary/edit/:id" element={<CulinaryForm />} />
              <Route path="photo-spots" element={<PhotoSpotList />} />
              <Route path="photo-spots/add" element={<PhotoSpotForm />} />
              <Route path="photo-spots/edit/:id" element={<PhotoSpotForm />} />
              <Route path="photo-spots/photography-tips" element={<PhotographyTipList />} />
              <Route path="photo-spots/photography-tips/add" element={<PhotographyTipForm />} />
              <Route path="photo-spots/photography-tips/edit/:id" element={<PhotographyTipForm />} />
              <Route path="transportations" element={<TransportationList />} />
              <Route path="transportations/information" element={<AdditionalInformationList />} />
              <Route path="transportations/add" element={<TransportationForm />} />
              <Route path="transportations/edit/:id" element={<TransportationForm />} />
              <Route path="settings" element={<SiteSettingsPage />} />
              <Route path="reviews" element={<ReviewBannerPage />} />
              <Route path="articles" element={<ArticleList />} />
              <Route path="articles/add" element={<ArticleForm />} />
              <Route path="articles/edit/:id" element={<ArticleForm />} />
            </Route>
          </Route>
        </Routes>
      </Router>
      <ConfirmDialogHost />
      <Toaster
        position="top-right"
        toastOptions={{
          duration: 4000,
          style: {
            borderRadius: '8px',
            background: '#fff',
            color: '#1f2937',
            fontSize: '14px',
            boxShadow: '0 4px 12px rgba(0, 0, 0, 0.12)',
          },
          success: {
            iconTheme: {
              primary: '#2E7D32',
              secondary: '#fff',
            },
          },
          error: {
            iconTheme: {
              primary: '#dc2626',
              secondary: '#fff',
            },
          },
        }}
      />
    </AuthProvider>
  );
}

export default App;