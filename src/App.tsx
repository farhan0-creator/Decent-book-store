import React, { Suspense, lazy } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { MotionConfig } from 'motion/react';
import { AuthProvider } from './context/AuthContext';
import { BagProvider } from './context/BagContext';
import { BookTransitionProvider } from './context/BookTransitionContext';
import { Layout } from './components/Layout';
import { BookBagDrawer } from './components/BookBagDrawer';
import { HomePage } from './pages/HomePage';
import { DiscoverPage } from './pages/DiscoverPage';
import { CategoriesPage } from './pages/CategoriesPage';
import { CategoryDetailPage } from './pages/CategoryDetailPage';
import { BookDetailPage } from './pages/BookDetailPage';
import { AuthorsPage } from './pages/AuthorsPage';
import { AuthorDetailPage } from './pages/AuthorDetailPage';
import { CollectionsPage } from './pages/CollectionsPage';
import { CollectionDetailPage } from './pages/CollectionDetailPage';
import { AboutPage } from './pages/AboutPage';
import { ContactPage } from './pages/ContactPage';

const LibraryPage = lazy(() => import('./pages/LibraryPage').then((m) => ({ default: m.LibraryPage })));
const RecommendationsPage = lazy(() =>
  import('./pages/RecommendationsPage').then((m) => ({ default: m.RecommendationsPage }))
);
const ReadingStudioPage = lazy(() =>
  import('./pages/ReadingStudioPage').then((m) => ({ default: m.ReadingStudioPage }))
);
const AccountPage = lazy(() => import('./pages/AccountPage').then((m) => ({ default: m.AccountPage })));
const ResetPasswordPage = lazy(() => import('./pages/ResetPasswordPage'));
const AdminLoginPage = lazy(() =>
  import('./pages/AdminLoginPage').then((m) => ({ default: m.AdminLoginPage }))
);
const AdminDashboardPage = lazy(() =>
  import('./pages/AdminDashboardPage').then((m) => ({ default: m.AdminDashboardPage }))
);
const GuidesPage = lazy(() => import('./pages/GuidesPage').then((m) => ({ default: m.GuidesPage })));
const GuideDetailPage = lazy(() =>
  import('./pages/GuideDetailPage').then((m) => ({ default: m.GuideDetailPage }))
);
const PolicyPage = lazy(() => import('./pages/PolicyPage').then((m) => ({ default: m.PolicyPage })));

const RouteFallback: React.FC = () => (
  <div className="min-h-[60vh] flex items-center justify-center text-sm text-[#4A463F]">
    Loading page...
  </div>
);

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <BrowserRouter>
        <AuthProvider>
          <BagProvider>
            <BookTransitionProvider>
              <Suspense fallback={<RouteFallback />}>
                <Routes>
                  <Route path="/admin/login" element={<AdminLoginPage />} />
                  <Route path="/admin" element={<AdminDashboardPage />} />

                  <Route
                    path="/"
                    element={
                      <Layout>
                        <HomePage />
                      </Layout>
                    }
                  />
                  <Route
                    path="/discover"
                    element={
                      <Layout>
                        <DiscoverPage />
                      </Layout>
                    }
                  />
                  <Route
                    path="/categories"
                    element={
                      <Layout>
                        <CategoriesPage />
                      </Layout>
                    }
                  />
                  <Route
                    path="/categories/:slug"
                    element={
                      <Layout>
                        <CategoryDetailPage />
                      </Layout>
                    }
                  />
                  <Route
                    path="/studio"
                    element={
                      <Layout>
                        <ReadingStudioPage />
                      </Layout>
                    }
                  />
                  <Route
                    path="/books/:slug"
                    element={
                      <Layout>
                        <BookDetailPage />
                      </Layout>
                    }
                  />
                  <Route
                    path="/authors"
                    element={
                      <Layout>
                        <AuthorsPage />
                      </Layout>
                    }
                  />
                  <Route
                    path="/authors/:slug"
                    element={
                      <Layout>
                        <AuthorDetailPage />
                      </Layout>
                    }
                  />
                  <Route
                    path="/collections"
                    element={
                      <Layout>
                        <CollectionsPage />
                      </Layout>
                    }
                  />
                  <Route
                    path="/collections/:slug"
                    element={
                      <Layout>
                        <CollectionDetailPage />
                      </Layout>
                    }
                  />
                  <Route
                    path="/library"
                    element={
                      <Layout>
                        <LibraryPage />
                      </Layout>
                    }
                  />
                  <Route
                    path="/recommendations"
                    element={
                      <Layout>
                        <RecommendationsPage />
                      </Layout>
                    }
                  />
                  <Route
                    path="/account"
                    element={
                      <Layout>
                        <AccountPage />
                      </Layout>
                    }
                  />
                  <Route
                    path="/reset-password"
                    element={
                      <Layout>
                        <ResetPasswordPage />
                      </Layout>
                    }
                  />
                  <Route
                    path="/about"
                    element={
                      <Layout>
                        <AboutPage />
                      </Layout>
                    }
                  />
                  <Route
                    path="/contact"
                    element={
                      <Layout>
                        <ContactPage />
                      </Layout>
                    }
                  />
                  <Route
                    path="/guides"
                    element={
                      <Layout>
                        <GuidesPage />
                      </Layout>
                    }
                  />
                  <Route
                    path="/guides/:slug"
                    element={
                      <Layout>
                        <GuideDetailPage />
                      </Layout>
                    }
                  />
                  <Route
                    path="/privacy-policy"
                    element={
                      <Layout>
                        <PolicyPage kind="privacy" />
                      </Layout>
                    }
                  />
                  <Route
                    path="/terms"
                    element={
                      <Layout>
                        <PolicyPage kind="terms" />
                      </Layout>
                    }
                  />
                  <Route
                    path="/shipping-and-cod-policy"
                    element={
                      <Layout>
                        <PolicyPage kind="shipping-cod" />
                      </Layout>
                    }
                  />
                  <Route path="*" element={<Navigate to="/" replace />} />
                </Routes>
              </Suspense>
              <BookBagDrawer />
            </BookTransitionProvider>
          </BagProvider>
        </AuthProvider>
      </BrowserRouter>
    </MotionConfig>
  );
}
