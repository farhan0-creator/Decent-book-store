import React, { useCallback, useEffect, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import {
  Activity,
  Banknote,
  BarChart3,
  Bell,
  BookOpen,
  FolderKanban,
  Grid2x2,
  Home,
  LayoutDashboard,
  LogOut,
  Mail,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Settings,
  ShieldAlert,
  Users,
  X,
} from 'lucide-react';
import type { AdminNotification, AnalyticsOverview, Author, Book, Category, Collection } from '../types';
import { useAuth } from '../context/AuthContext';
import { apiFetch } from '../utils/api';
import { applySeo } from '../utils/seo';
import { PopularBooksBarChart, ProviderDoughnutChart, VisitorLineChart } from '../components/admin/AdminCharts';
import { AdminCatalogManager } from '../components/admin/AdminCatalogManager';
import {
  AdminAuthLogsPanel,
  AdminHomepageCmsPanel,
  AdminLiveActivityPanel,
  AdminNewsletterPanel,
  AdminNotificationsPanel,
  AdminOrdersPanel,
  AdminSettingsPanel,
  AdminUsersPanel,
} from '../components/admin/AdminOperationsPanels';

type AdminTab =
  | 'overview'
  | 'orders'
  | 'analytics'
  | 'activity'
  | 'books'
  | 'authors'
  | 'categories'
  | 'collections'
  | 'homepage'
  | 'users'
  | 'auth-logs'
  | 'newsletter'
  | 'notifications'
  | 'settings';

export const AdminDashboardPage: React.FC = () => {
  const { user, loading: authLoading, logout } = useAuth();
  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [overview, setOverview] = useState<AnalyticsOverview | null>(null);
  const [analytics, setAnalytics] = useState<any | null>(null);
  const [range, setRange] = useState<'today' | '7d' | '30d' | '90d' | 'custom'>('30d');
  const [customFrom, setCustomFrom] = useState('');
  const [customTo, setCustomTo] = useState('');

  const [books, setBooks] = useState<Book[]>([]);
  const [authors, setAuthors] = useState<Author[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [collections, setCollections] = useState<Collection[]>([]);
  const [notifications, setNotifications] = useState<AdminNotification[]>([]);
  const [backupStatus, setBackupStatus] = useState('');

  useEffect(() => {
    applySeo({
      title: 'Admin Control Center — Decent Book Store',
      description: 'Protected website administration, analytics, and catalog management.',
      canonicalPath: '/admin',
      noindex: true,
    });
  }, []);

  const refreshAll = useCallback(async () => {
    const [ov, bks, auths, cats, cols, notifs] = await Promise.all([
      apiFetch<AnalyticsOverview>('/api/admin/overview'),
      apiFetch<{ books: Book[] }>('/api/admin/books'),
      apiFetch<{ authors: Author[] }>('/api/authors'),
      apiFetch<{ categories: Category[] }>('/api/categories'),
      apiFetch<{ collections: Collection[] }>('/api/admin/collections'),
      apiFetch<{ notifications: AdminNotification[] }>('/api/admin/notifications'),
    ]);
    setOverview(ov);
    setBooks(bks.books);
    setAuthors(auths.authors);
    setCategories(cats.categories);
    setCollections(cols.collections);
    setNotifications(notifs.notifications);
  }, []);

  const loadAnalytics = useCallback(async () => {
    const params = new URLSearchParams({ range });
    if (range === 'custom' && customFrom && customTo) {
      params.set('from', customFrom);
      params.set('to', customTo);
    }
    const res = await apiFetch(`/api/admin/analytics?${params.toString()}`);
    setAnalytics(res);
  }, [range, customFrom, customTo]);

  useEffect(() => {
    if (user?.role === 'admin') {
      refreshAll().catch(() => {});
      loadAnalytics().catch(() => {});
    }
  }, [user, refreshAll, loadAnalytics]);

  if (authLoading) {
    return (
      <div className="min-h-screen bg-[#F8F6F1] flex items-center justify-center text-sm text-[#4A463F]">
        Verifying administrator session...
      </div>
    );
  }

  if (!user || user.role !== 'admin') {
    return <Navigate to="/admin/login" replace />;
  }

  const unreadCount = notifications.filter((n) => !n.isRead).length;

  const pendingOrdersCount = overview?.pendingOrders ?? 0;

  const navItems: { id: AdminTab; label: string; icon: React.ReactNode }[] = [
    { id: 'overview', label: 'Overview', icon: <LayoutDashboard className="w-4 h-4 shrink-0" /> },
    { id: 'orders', label: `Orders (COD)${pendingOrdersCount > 0 ? ` (${pendingOrdersCount})` : ''}`, icon: <Banknote className="w-4 h-4 shrink-0" /> },
    { id: 'analytics', label: 'Analytics', icon: <BarChart3 className="w-4 h-4 shrink-0" /> },
    { id: 'activity', label: 'Live Activity', icon: <Activity className="w-4 h-4 shrink-0" /> },
    { id: 'books', label: 'Books', icon: <BookOpen className="w-4 h-4 shrink-0" /> },
    { id: 'authors', label: 'Authors', icon: <Users className="w-4 h-4 shrink-0" /> },
    { id: 'categories', label: 'Categories', icon: <Grid2x2 className="w-4 h-4 shrink-0" /> },
    { id: 'collections', label: 'Collections', icon: <FolderKanban className="w-4 h-4 shrink-0" /> },
    { id: 'homepage', label: 'Homepage CMS', icon: <Home className="w-4 h-4 shrink-0" /> },
    { id: 'users', label: 'Users', icon: <Users className="w-4 h-4 shrink-0" /> },
    { id: 'auth-logs', label: 'Login Activity', icon: <ShieldAlert className="w-4 h-4 shrink-0" /> },
    { id: 'newsletter', label: 'Newsletter', icon: <Mail className="w-4 h-4 shrink-0" /> },
    { id: 'notifications', label: `Notifications${unreadCount > 0 ? ` (${unreadCount})` : ''}`, icon: <Bell className="w-4 h-4 shrink-0" /> },
    { id: 'settings', label: 'Settings', icon: <Settings className="w-4 h-4 shrink-0" /> },
  ];

  const selectTab = (tab: AdminTab) => {
    setActiveTab(tab);
    setMobileMenuOpen(false);
  };

  return (
    <div className="min-h-screen bg-[#F8F6F1] text-[#1A1917] flex">
      {/* Desktop Sidebar */}
      <aside
        className={`hidden lg:flex flex-col border-r border-[#E2DDD3] bg-white transition-all duration-200 shrink-0 ${
          sidebarCollapsed ? 'w-16' : 'w-64'
        }`}
      >
        <div className="h-16 px-4 border-b border-[#E2DDD3] flex items-center justify-between">
          {!sidebarCollapsed && (
            <span className="font-serif text-base font-semibold truncate">Decent Admin</span>
          )}
          <button
            type="button"
            onClick={() => setSidebarCollapsed((c) => !c)}
            aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="min-w-[36px] min-h-[36px] rounded-lg hover:bg-[#F8F6F1] flex items-center justify-center text-[#4A463F]"
          >
            {sidebarCollapsed ? <PanelLeftOpen className="w-4 h-4" /> : <PanelLeftClose className="w-4 h-4" />}
          </button>
        </div>

        <nav aria-label="Admin sidebar" className="flex-1 p-2.5 space-y-1 overflow-y-auto">
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => selectTab(item.id)}
              className={`w-full min-h-[40px] px-3 rounded-xl text-xs font-medium flex items-center gap-3 transition-colors whitespace-nowrap ${
                activeTab === item.id
                  ? 'bg-[#1F4E46] text-white'
                  : 'text-[#4A463F] hover:bg-[#F8F6F1] hover:text-[#1A1917]'
              }`}
            >
              {item.icon}
              {!sidebarCollapsed && <span className="truncate">{item.label}</span>}
            </button>
          ))}
        </nav>

        <div className="p-3 border-t border-[#E2DDD3]">
          <Link
            to="/"
            className="w-full min-h-[38px] px-3 rounded-lg text-xs font-medium text-[#4A463F] hover:bg-[#F8F6F1] flex items-center gap-2"
          >
            <Home className="w-4 h-4 shrink-0" />
            {!sidebarCollapsed && <span>Public Website</span>}
          </Link>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-black/40" onClick={() => setMobileMenuOpen(false)} />
          <div className="relative w-72 max-w-[85vw] bg-white h-full border-r border-[#E2DDD3] p-4 flex flex-col z-10 overflow-y-auto">
            <div className="flex items-center justify-between pb-4 border-b border-[#E2DDD3]">
              <span className="font-serif text-lg font-semibold">Admin Control</span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close admin menu"
                className="min-w-[36px] min-h-[36px] flex items-center justify-center"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="mt-4 space-y-1 flex-1">
              {navItems.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => selectTab(item.id)}
                  className={`w-full min-h-[42px] px-3 rounded-xl text-xs font-medium flex items-center gap-3 ${
                    activeTab === item.id ? 'bg-[#1F4E46] text-white' : 'text-[#4A463F] hover:bg-[#F8F6F1]'
                  }`}
                >
                  {item.icon}
                  <span>{item.label}</span>
                </button>
              ))}
            </nav>
            <Link to="/" className="mt-4 pt-4 border-t border-[#E2DDD3] text-xs font-medium text-[#1F4E46]">
              ← View Public Website
            </Link>
          </div>
        </div>
      )}

      {/* Main Admin Workspace */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="h-16 bg-white border-b border-[#E2DDD3] px-4 sm:px-6 flex items-center justify-between gap-4 sticky top-0 z-30">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open admin navigation"
              className="lg:hidden min-w-[40px] min-h-[40px] rounded-lg border border-[#E2DDD3] flex items-center justify-center"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div className="min-w-0">
              <p className="text-[11px] text-[#787268] truncate">
                Decent Book Store / Admin / {navItems.find((i) => i.id === activeTab)?.label}
              </p>
              <h1 className="font-serif text-lg font-semibold truncate">
                {navItems.find((i) => i.id === activeTab)?.label}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => selectTab('notifications')}
              aria-label="Open admin notifications"
              className="relative min-w-[40px] min-h-[40px] rounded-lg border border-[#E2DDD3] flex items-center justify-center hover:bg-[#F8F6F1]"
            >
              <Bell className="w-4 h-4 text-[#4A463F]" />
              {unreadCount > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[16px] h-[16px] px-1 rounded-full bg-[#B45309] text-white text-[10px] flex items-center justify-center tabular-nums">
                  {unreadCount}
                </span>
              )}
            </button>

            <span className="hidden sm:inline text-xs text-[#4A463F] truncate max-w-[180px]">
              {user.email}
            </span>

            <button
              type="button"
              onClick={logout}
              className="min-h-[38px] px-3 rounded-lg border border-[#E2DDD3] text-xs font-medium hover:bg-[#F8F6F1] inline-flex items-center gap-1.5"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Sign Out</span>
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto space-y-6">
          {activeTab === 'overview' && (
            <>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
                {[
                  ['Registered Users', overview?.totalRegisteredUsers ?? 0],
                  ['Unique Visitors', overview?.uniqueVisitors ?? 0],
                  ['Total Page Views', overview?.totalPageViews ?? overview?.totalVisitors ?? 0],
                  ['Active Users (30d)', overview?.activeUsers ?? 0],
                  ['New Signups (7d)', overview?.newRegistrations ?? 0],
                  ['Total Books', overview?.totalBooks ?? 0],
                  ['Total Book Views', overview?.totalBookViews ?? 0],
                  ['Saved Books', overview?.totalSavedBooks ?? 0],
                  ['Subscribers', overview?.newsletterSubscribers ?? 0],
                  ['Returning Visitors', overview?.returningVisitors ?? 0],
                ].map(([label, value]) => (
                  <div key={String(label)} className="bg-white border border-[#E2DDD3] rounded-2xl p-4">
                    <p className="text-xs text-[#787268]">{label}</p>
                    <p className="font-serif text-2xl font-semibold text-[#1A1917] mt-1 font-mono tabular-nums">
                      {value}
                    </p>
                  </div>
                ))}
              </div>

              {/* Cash on Delivery Sales & Revenue Breakdown Card */}
              <div className="bg-white border border-[#E2DDD3] rounded-2xl p-5 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-[#787268]">
                      Cash on Delivery (COD) Commerce &amp; Revenue
                    </p>
                    <h2 className="font-serif text-lg font-semibold text-[#1A1917] mt-0.5">
                      Status: {overview?.commerceStatus || 'Cash on Delivery (COD) Active'}
                    </h2>
                    <p className="text-xs text-[#4A463F] mt-1">
                      Delivered Revenue:{' '}
                      <span className="font-mono font-semibold text-[#1F4E46]">
                        ₹{overview?.deliveredRevenueInr ?? overview?.codRevenueInr ?? 0}
                      </span>{' '}
                      · Active Pending/Dispatched COD Pipeline:{' '}
                      <span className="font-mono font-semibold text-[#1A1917]">
                        ₹{overview?.pendingPipelineInr ?? 0}
                      </span>
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={async () => {
                        setBackupStatus('Creating snapshot...');
                        try {
                          const res = await apiFetch<{ fileName: string; sizeBytes: number }>('/api/admin/backup', {
                            method: 'POST',
                          });
                          setBackupStatus(`Backup saved: ${res.fileName} (${Math.round(res.sizeBytes / 1024)} KB)`);
                        } catch (err: any) {
                          setBackupStatus(err?.message || 'Backup failed.');
                        }
                      }}
                      className="text-xs font-medium px-3.5 py-2 rounded-xl border border-[#E2DDD3] bg-[#F8F6F1] text-[#1A1917] hover:border-[#1F4E46]"
                    >
                      Create DB Backup
                    </button>
                    <button
                      type="button"
                      onClick={() => selectTab('orders')}
                      className="text-xs font-semibold px-4 py-2 rounded-xl bg-[#1F4E46] text-white hover:bg-[#173B35]"
                    >
                      Manage COD Orders →
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 pt-3 border-t border-[#EFECE5] text-xs">
                  <div className="p-2.5 rounded-xl bg-[#F8F6F1]">
                    <span className="text-[#787268]">Pending</span>
                    <p className="font-mono font-semibold text-[#1A1917] tabular-nums">{overview?.pendingOrders ?? 0}</p>
                  </div>
                  <div className="p-2.5 rounded-xl bg-[#F8F6F1]">
                    <span className="text-[#787268]">Confirmed</span>
                    <p className="font-mono font-semibold text-[#1A1917] tabular-nums">{overview?.confirmedOrders ?? 0}</p>
                  </div>
                  <div className="p-2.5 rounded-xl bg-[#F8F6F1]">
                    <span className="text-[#787268]">Dispatched</span>
                    <p className="font-mono font-semibold text-[#1A1917] tabular-nums">{overview?.dispatchedOrders ?? 0}</p>
                  </div>
                  <div className="p-2.5 rounded-xl bg-[#1F4E46]/10">
                    <span className="text-[#1F4E46]">Delivered</span>
                    <p className="font-mono font-semibold text-[#1F4E46] tabular-nums">{overview?.deliveredOrders ?? 0}</p>
                  </div>
                  <div className="p-2.5 rounded-xl bg-[#FEF2F2]">
                    <span className="text-[#B91C1C]">Cancelled (Excluded)</span>
                    <p className="font-mono font-semibold text-[#B91C1C] tabular-nums">{overview?.cancelledOrders ?? 0}</p>
                  </div>
                </div>

                {backupStatus && (
                  <p className="text-xs font-medium text-[#1F4E46]">{backupStatus}</p>
                )}
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="bg-white border border-[#E2DDD3] rounded-2xl p-5">
                  <h2 className="font-serif text-lg font-semibold mb-4">Visitor Growth</h2>
                  <VisitorLineChart data={analytics?.visitorSeries || []} />
                </div>
                <div className="bg-white border border-[#E2DDD3] rounded-2xl p-5">
                  <h2 className="font-serif text-lg font-semibold mb-4">Most Explored Books</h2>
                  <PopularBooksBarChart books={analytics?.popularBooks || []} />
                </div>
              </div>
            </>
          )}

          {activeTab === 'analytics' && (
            <div className="space-y-6">
              <div className="bg-white border border-[#E2DDD3] rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  {(['today', '7d', '30d', '90d', 'custom'] as const).map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => setRange(r)}
                      className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-medium border ${
                        range === r
                          ? 'bg-[#1F4E46] text-white border-[#1F4E46]'
                          : 'bg-[#F8F6F1] text-[#4A463F] border-[#E2DDD3]'
                      }`}
                    >
                      {r === 'today' ? 'Today' : r === '7d' ? 'Last 7 days' : r === '30d' ? 'Last 30 days' : r === '90d' ? 'Last 90 days' : 'Custom'}
                    </button>
                  ))}
                </div>
                {range === 'custom' && (
                  <div className="flex items-center gap-2 text-xs">
                    <input type="date" value={customFrom} onChange={(e) => setCustomFrom(e.target.value)} className="px-2.5 py-1.5 rounded-lg border border-[#E2DDD3]" />
                    <span>to</span>
                    <input type="date" value={customTo} onChange={(e) => setCustomTo(e.target.value)} className="px-2.5 py-1.5 rounded-lg border border-[#E2DDD3]" />
                  </div>
                )}
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                <div className="bg-white border border-[#E2DDD3] rounded-2xl p-4">
                  <p className="text-xs text-[#787268]">Pages / Session</p>
                  <p className="font-mono text-2xl font-semibold mt-1 tabular-nums">{analytics?.engagement?.pagesPerSession ?? 0}</p>
                </div>
                <div className="bg-white border border-[#E2DDD3] rounded-2xl p-4">
                  <p className="text-xs text-[#787268]">Search Queries</p>
                  <p className="font-mono text-2xl font-semibold mt-1 tabular-nums">{analytics?.engagement?.totalSearches ?? 0}</p>
                </div>
                <div className="bg-white border border-[#E2DDD3] rounded-2xl p-4">
                  <p className="text-xs text-[#787268]">Saved Books</p>
                  <p className="font-mono text-2xl font-semibold mt-1 tabular-nums">{analytics?.engagement?.totalBookSaves ?? 0}</p>
                </div>
                <div className="bg-white border border-[#E2DDD3] rounded-2xl p-4">
                  <p className="text-xs text-[#787268]">User Reading Lists</p>
                  <p className="font-mono text-2xl font-semibold mt-1 tabular-nums">{analytics?.engagement?.totalCollectionsCreated ?? 0}</p>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <div className="lg:col-span-2 bg-white border border-[#E2DDD3] rounded-2xl p-5">
                  <h2 className="font-serif text-lg font-semibold mb-4">Visitor Trends</h2>
                  <VisitorLineChart data={analytics?.visitorSeries || []} />
                </div>
                <div className="bg-white border border-[#E2DDD3] rounded-2xl p-5">
                  <h2 className="font-serif text-lg font-semibold mb-4">Auth Provider Distribution</h2>
                  <ProviderDoughnutChart providers={analytics?.providerDistribution || []} />
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="bg-white border border-[#E2DDD3] rounded-2xl p-5">
                  <h2 className="font-serif text-lg font-semibold mb-4">Popular Books</h2>
                  <PopularBooksBarChart books={analytics?.popularBooks || []} />
                </div>
                <div className="bg-white border border-[#E2DDD3] rounded-2xl p-5">
                  <h2 className="font-serif text-lg font-semibold mb-4">Top Search Terms &amp; Landing Pages</h2>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                    <div>
                      <p className="font-semibold text-[#787268] mb-2">Common Searches</p>
                      {(analytics?.topSearchTerms || []).length === 0 ? (
                        <p className="text-[#787268]">No searches logged yet.</p>
                      ) : (
                        <ul className="space-y-1.5">
                          {analytics.topSearchTerms.map((s: any) => (
                            <li key={s.term} className="flex justify-between">
                              <span className="truncate">{s.term}</span>
                              <span className="font-mono tabular-nums text-[#787268]">{s.searches}</span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                    <div>
                      <p className="font-semibold text-[#787268] mb-2">Top Pages</p>
                      {(analytics?.landingPages || []).length === 0 ? (
                        <p className="text-[#787268]">No page views logged yet.</p>
                      ) : (
                        <ul className="space-y-1.5">
                          {analytics.landingPages.map((p: any) => (
                            <li key={p.path} className="flex justify-between">
                              <span className="truncate font-mono">{p.path}</span>
                              <span className="font-mono tabular-nums text-[#787268]">{p.views}</span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'orders' && <AdminOrdersPanel onOrderChange={refreshAll} />}
          {activeTab === 'activity' && <AdminLiveActivityPanel />}

          {(activeTab === 'books' ||
            activeTab === 'authors' ||
            activeTab === 'categories' ||
            activeTab === 'collections') && (
            <AdminCatalogManager
              section={activeTab}
              books={books}
              authors={authors}
              categories={categories}
              collections={collections}
              onRefresh={refreshAll}
            />
          )}

          {activeTab === 'homepage' && <AdminHomepageCmsPanel />}
          {activeTab === 'users' && <AdminUsersPanel />}
          {activeTab === 'auth-logs' && <AdminAuthLogsPanel />}
          {activeTab === 'newsletter' && <AdminNewsletterPanel />}
          {activeTab === 'notifications' && (
            <AdminNotificationsPanel notifications={notifications} onRefresh={refreshAll} />
          )}
          {activeTab === 'settings' && <AdminSettingsPanel />}
        </main>
      </div>
    </div>
  );
};
