import React from 'react';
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
import { LibraryPage } from './pages/LibraryPage';
import { RecommendationsPage } from './pages/RecommendationsPage';
import { ReadingStudioPage } from './pages/ReadingStudioPage';
import { AccountPage } from './pages/AccountPage';
import { AboutPage } from './pages/AboutPage';
import { ContactPage } from './pages/ContactPage';
import { AdminLoginPage } from './pages/AdminLoginPage';
import { AdminDashboardPage } from './pages/AdminDashboardPage';

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <BrowserRouter>
        <AuthProvider>
          <BagProvider>
            <BookTransitionProvider>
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
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
            <BookBagDrawer />
            </BookTransitionProvider>
          </BagProvider>
        </AuthProvider>
      </BrowserRouter>
    </MotionConfig>
  );
}
