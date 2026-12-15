export interface Category {
  id: number;
  name: string;
  slug: string;
  description: string;
  imageUrl: string;
  displayOrder: number;
  bookCount?: number;
}

export interface Author {
  id: number;
  name: string;
  slug: string;
  biography: string;
  portraitUrl: string;
  expertise: string[];
  verifiedBio: boolean;
  bookCount?: number;
}

export interface Book {
  id: number;
  title: string;
  slug: string;
  authorId: number;
  authorName: string;
  authorSlug: string;
  categoryId: number;
  categoryName: string;
  categorySlug: string;
  description: string;
  overview: string;
  whyExplore: string;
  coverUrl: string;
  topics: string[];
  themes: string[];
  publicationInfo: string;
  publisher: string;
  isVerifiedPub: boolean;
  isFeatured: boolean;
  isTrending: boolean;
  isPublished: boolean;
  viewCount: number;
  priceInr: number;
  stockCount?: number;
  isInStock?: boolean;
  createdAt: string;
}

export interface Collection {
  id: number;
  name: string;
  slug: string;
  description: string;
  coverUrl: string;
  isFeatured: boolean;
  isPublished: boolean;
  displayOrder: number;
  books?: Book[];
  bookCount?: number;
}

export interface SiteSettings {
  heroHeadline: string;
  heroDescription: string;
  heroImageUrl: string;
  promoBannerText: string;
  promoBannerEnabled: boolean;
  showFeaturedSection: boolean;
  showCategoriesSection: boolean;
  showRecentSection: boolean;
  showTrendingSection: boolean;
  showAuthorsSection: boolean;
  showCollectionsSection: boolean;
  showRecommendationsSection: boolean;
  showNewsletterSection: boolean;
}

export interface UserProfile {
  id: number;
  fullName: string;
  email: string;
  role: 'user' | 'admin';
  provider: 'email' | 'google' | 'apple';
  status: 'active' | 'suspended';
  avatarUrl: string;
  emailVerified: boolean;
  preferences: {
    favoriteGenres?: string[];
    favoriteTopics?: string[];
    newsletterOptIn?: boolean;
  };
  createdAt: string;
  lastLoginAt: string | null;
}

export interface SavedBookEntry {
  bookId: number;
  status: 'saved' | 'interested';
  note: string;
  savedAt: string;
  book?: Book;
}

export interface ReadingList {
  id: number;
  name: string;
  description: string;
  createdAt: string;
  books: Book[];
}

export interface AuthProviderStatus {
  email: boolean;
  google: {
    configured: boolean;
    missingEnv: string[];
  };
  apple: {
    configured: boolean;
    missingEnv: string[];
  };
  adminClaimAvailable: boolean;
  primaryAdminEmail: string;
}

export interface AuthEvent {
  id: number;
  userId: number | null;
  email: string;
  provider: string;
  eventType: string;
  status: 'success' | 'failure';
  details: string;
  createdAt: string;
}

export interface AdminNotification {
  id: number;
  type: string;
  title: string;
  message: string;
  isRead: boolean;
  createdAt: string;
}

export interface CodOrder {
  id: number;
  orderNumber: string;
  bookId: number;
  bookTitle: string;
  quantity: number;
  unitPriceInr: number;
  totalAmountInr: number;
  paymentMethod: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  deliveryAddress: string;
  city: string;
  state: string;
  pincode: string;
  notes: string;
  status: 'pending' | 'confirmed' | 'dispatched' | 'delivered' | 'cancelled';
  gmailAdminStatus: string;
  gmailCustomerStatus: string;
  userId: number | null;
  createdAt: string;
}

export interface AnalyticsOverview {
  totalRegisteredUsers: number;
  totalVisitors: number;
  totalPageViews?: number;
  uniqueVisitors: number;
  returningVisitors: number;
  activeUsers: number;
  newRegistrations: number;
  totalBooks: number;
  totalBookViews: number;
  totalSavedBooks: number;
  totalCollections: number;
  newsletterSubscribers: number;
  totalOrders?: number;
  pendingOrders?: number;
  confirmedOrders?: number;
  dispatchedOrders?: number;
  deliveredOrders?: number;
  cancelledOrders?: number;
  deliveredRevenueInr?: number;
  pendingPipelineInr?: number;
  codRevenueInr?: number;
  commerceStatus: string;
}
