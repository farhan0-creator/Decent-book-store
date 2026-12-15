import React, { useEffect, useState } from 'react';
import { Banknote, Check, Download, Mail, Radio, Search, Send, Shield, UserCheck, UserX } from 'lucide-react';
import type { AdminNotification, AuthEvent, AuthProviderStatus, CodOrder, SiteSettings } from '../../types';
import { apiFetch, getMemoryToken } from '../../utils/api';
import { getGmailAccessToken } from '../../utils/firebaseAuth';

export const AdminUsersPanel: React.FC = () => {
  const [users, setUsers] = useState<any[]>([]);
  const [q, setQ] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [providerFilter, setProviderFilter] = useState('all');
  const [selectedUser, setSelectedUser] = useState<any | null>(null);
  const [feedback, setFeedback] = useState('');

  const loadUsers = async () => {
    const params = new URLSearchParams({ q, status: statusFilter, provider: providerFilter });
    const res = await apiFetch<{ users: any[] }>(`/api/admin/users?${params.toString()}`);
    setUsers(res.users);
  };

  useEffect(() => {
    loadUsers().catch(() => {});
  }, [q, statusFilter, providerFilter]);

  const toggleStatus = async (u: any) => {
    const next = u.status === 'suspended' ? 'active' : 'suspended';
    try {
      await apiFetch(`/api/admin/users/${u.id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status: next }),
      });
      setFeedback(`Updated ${u.email} to ${next}.`);
      await loadUsers();
    } catch (err: any) {
      setFeedback(err.message);
    }
  };

  return (
    <div className="space-y-5">
      {feedback && <div className="p-3 rounded-xl bg-[#1F4E46]/10 text-xs font-medium text-[#1F4E46]">{feedback}</div>}
      <div className="bg-white border border-[#E2DDD3] rounded-2xl p-4 sm:p-5 flex flex-wrap gap-3 items-center justify-between">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-4 h-4 text-[#787268] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search users by name or email..."
            className="w-full min-h-[40px] pl-9 pr-3 rounded-lg border border-[#E2DDD3] bg-[#F8F6F1] text-xs"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          aria-label="Filter by account status"
          className="min-h-[40px] px-3 rounded-lg border border-[#E2DDD3] bg-[#F8F6F1] text-xs"
        >
          <option value="all">All Statuses</option>
          <option value="active">Active</option>
          <option value="suspended">Suspended</option>
        </select>
        <select
          value={providerFilter}
          onChange={(e) => setProviderFilter(e.target.value)}
          aria-label="Filter by provider"
          className="min-h-[40px] px-3 rounded-lg border border-[#E2DDD3] bg-[#F8F6F1] text-xs"
        >
          <option value="all">All Providers</option>
          <option value="email">Email</option>
          <option value="google">Google</option>
          <option value="apple">Apple</option>
        </select>
      </div>

      <div className="bg-white border border-[#E2DDD3] rounded-2xl p-5 overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-[#E2DDD3] text-[#787268]">
              <th className="py-2 pr-3 font-semibold">ID</th>
              <th className="py-2 pr-3 font-semibold">User</th>
              <th className="py-2 pr-3 font-semibold">Provider</th>
              <th className="py-2 pr-3 font-semibold">Role</th>
              <th className="py-2 pr-3 font-semibold">Status</th>
              <th className="py-2 pr-3 font-semibold text-right">Saved</th>
              <th className="py-2 pr-3 font-semibold text-right">Lists</th>
              <th className="py-2 pr-3 font-semibold">Last Login</th>
              <th className="py-2 font-semibold text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#EFECE5]">
            {users.length === 0 ? (
              <tr>
                <td colSpan={9} className="py-8 text-center text-[#787268]">No users match these filters.</td>
              </tr>
            ) : (
              users.map((u) => (
                <tr key={u.id} className="hover:bg-[#F8F6F1]/70">
                  <td className="py-3 pr-3 font-mono tabular-nums text-[#787268]">#{u.id}</td>
                  <td className="py-3 pr-3">
                    <button
                      type="button"
                      onClick={() => setSelectedUser(u)}
                      className="text-left hover:text-[#1F4E46]"
                    >
                      <div className="font-medium text-[#1A1917]">{u.fullName}</div>
                      <div className="text-[#787268]">{u.email}</div>
                    </button>
                  </td>
                  <td className="py-3 pr-3 capitalize">{u.provider}</td>
                  <td className="py-3 pr-3 capitalize">{u.role}</td>
                  <td className="py-3 pr-3">
                    <span className={u.status === 'suspended' ? 'text-[#B91C1C] font-medium' : 'text-[#1F4E46] font-medium'}>
                      {u.status}
                    </span>
                  </td>
                  <td className="py-3 pr-3 text-right font-mono tabular-nums">{u.savedBooksCount}</td>
                  <td className="py-3 pr-3 text-right font-mono tabular-nums">{u.readingListsCount}</td>
                  <td className="py-3 pr-3 font-mono tabular-nums text-[#787268]">
                    {u.lastLoginAt ? new Date(u.lastLoginAt).toLocaleDateString() : '—'}
                  </td>
                  <td className="py-3 text-right">
                    <button
                      type="button"
                      onClick={() => toggleStatus(u)}
                      className="min-h-[32px] px-2.5 py-1 rounded-lg border border-[#E2DDD3] hover:border-[#1A1917] inline-flex items-center gap-1"
                    >
                      {u.status === 'suspended' ? <UserCheck className="w-3.5 h-3.5" /> : <UserX className="w-3.5 h-3.5" />}
                      <span>{u.status === 'suspended' ? 'Reactivate' : 'Suspend'}</span>
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {selectedUser && (
        <div className="bg-white border border-[#E2DDD3] rounded-2xl p-5 flex items-start justify-between gap-4">
          <div className="text-xs space-y-1">
            <h3 className="font-serif text-lg font-semibold text-[#1A1917]">{selectedUser.fullName}</h3>
            <p className="text-[#4A463F]">Email: {selectedUser.email} · Verified: {selectedUser.emailVerified ? 'Yes' : 'No'}</p>
            <p className="text-[#787268]">Registered: {new Date(selectedUser.createdAt).toLocaleString()}</p>
          </div>
          <button type="button" onClick={() => setSelectedUser(null)} className="text-xs text-[#787268] hover:text-[#1A1917]">
            Close
          </button>
        </div>
      )}
    </div>
  );
};

export const AdminAuthLogsPanel: React.FC = () => {
  const [events, setEvents] = useState<AuthEvent[]>([]);
  const [provider, setProvider] = useState('all');
  const [eventType, setEventType] = useState('all');
  const [q, setQ] = useState('');

  useEffect(() => {
    const params = new URLSearchParams({ provider, eventType, q });
    apiFetch<{ events: AuthEvent[] }>(`/api/admin/auth-events?${params.toString()}`)
      .then((res) => setEvents(res.events))
      .catch(() => {});
  }, [provider, eventType, q]);

  return (
    <div className="space-y-5">
      <div className="bg-white border border-[#E2DDD3] rounded-2xl p-4 flex flex-wrap gap-3">
        <input
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Filter by email..."
          className="flex-1 min-w-[200px] min-h-[40px] px-3 rounded-lg border border-[#E2DDD3] bg-[#F8F6F1] text-xs"
        />
        <select
          value={provider}
          onChange={(e) => setProvider(e.target.value)}
          aria-label="Filter provider"
          className="min-h-[40px] px-3 rounded-lg border border-[#E2DDD3] bg-[#F8F6F1] text-xs"
        >
          <option value="all">All Providers</option>
          <option value="email">Email</option>
          <option value="google">Google</option>
          <option value="apple">Apple</option>
        </select>
        <select
          value={eventType}
          onChange={(e) => setEventType(e.target.value)}
          aria-label="Filter event type"
          className="min-h-[40px] px-3 rounded-lg border border-[#E2DDD3] bg-[#F8F6F1] text-xs"
        >
          <option value="all">All Events</option>
          <option value="login">Login</option>
          <option value="logout">Logout</option>
          <option value="register">Registration</option>
          <option value="failed_auth">Failed Auth</option>
          <option value="password_reset">Password Reset</option>
          <option value="admin_bootstrap">Admin Setup</option>
        </select>
      </div>

      <div className="bg-white border border-[#E2DDD3] rounded-2xl p-5 overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-[#E2DDD3] text-[#787268]">
              <th className="py-2 pr-3 font-semibold">Timestamp</th>
              <th className="py-2 pr-3 font-semibold">Email</th>
              <th className="py-2 pr-3 font-semibold">Provider</th>
              <th className="py-2 pr-3 font-semibold">Event</th>
              <th className="py-2 pr-3 font-semibold">Outcome</th>
              <th className="py-2 font-semibold">Details</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#EFECE5]">
            {events.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-8 text-center text-[#787268]">No authentication logs match these filters.</td>
              </tr>
            ) : (
              events.map((ev) => (
                <tr key={ev.id}>
                  <td className="py-3 pr-3 font-mono tabular-nums text-[#787268] whitespace-nowrap">
                    {new Date(ev.createdAt).toLocaleString()}
                  </td>
                  <td className="py-3 pr-3 font-medium text-[#1A1917]">{ev.email}</td>
                  <td className="py-3 pr-3 capitalize">{ev.provider}</td>
                  <td className="py-3 pr-3">{ev.eventType}</td>
                  <td className="py-3 pr-3">
                    <span className={ev.status === 'failure' ? 'text-[#B91C1C] font-medium' : 'text-[#1F4E46] font-medium'}>
                      {ev.status}
                    </span>
                  </td>
                  <td className="py-3 text-[#4A463F]">{ev.details}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export const AdminLiveActivityPanel: React.FC = () => {
  const [events, setEvents] = useState<any[]>([]);
  const [connected, setConnected] = useState(false);
  const [streamError, setStreamError] = useState('');

  useEffect(() => {
    let active = true;
    let es: EventSource | null = null;

    (async () => {
      try {
        const { ticket } = await apiFetch<{ ticket: string }>('/api/admin/activity/ticket', {
          method: 'POST',
        });
        if (!active) return;
        es = new EventSource(`/api/admin/activity/stream?ticket=${encodeURIComponent(ticket)}`, {
          withCredentials: true,
        });
        es.onopen = () => {
          if (active) {
            setConnected(true);
            setStreamError('');
          }
        };
        es.onmessage = (msg) => {
          if (!active) return;
          try {
            const data = JSON.parse(msg.data);
            if (data.type === 'connected' && Array.isArray(data.recent)) {
              setEvents(data.recent);
              setConnected(true);
            } else if (data.id) {
              setEvents((prev) => [data, ...prev].slice(0, 50));
            }
          } catch {
            // Ignore parse errors
          }
        };
        es.onerror = () => {
          if (active) setConnected(false);
        };
      } catch (err: any) {
        if (active) {
          setConnected(false);
          setStreamError(err?.message || 'Unable to authorize live stream.');
        }
      }
    })();

    return () => {
      active = false;
      if (es) es.close();
    };
  }, []);

  return (
    <div className="bg-white border border-[#E2DDD3] rounded-2xl p-6 space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Radio className={`w-4 h-4 ${connected ? 'text-[#1F4E46]' : 'text-[#787268]'}`} />
          <h2 className="font-serif text-xl font-semibold text-[#1A1917]">Real-Time Activity Center</h2>
        </div>
        <span className="text-xs font-medium text-[#4A463F]">
          {streamError ? streamError : connected ? 'Live stream connected' : 'Connecting stream...'}
        </span>
      </div>

      {events.length === 0 ? (
        <div className="py-10 text-center text-xs text-[#787268] border border-dashed border-[#E2DDD3] rounded-xl">
          Waiting for live platform events (registrations, book explorations, saves, newsletter signups).
        </div>
      ) : (
        <div className="divide-y divide-[#EFECE5]">
          {events.map((ev) => (
            <div key={ev.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
              <div>
                <span className="font-semibold text-[#1A1917]">{ev.title}</span>
                <span className="text-[#787268] mx-1.5">·</span>
                <span className="text-[#4A463F]">{ev.detail}</span>
              </div>
              <div className="text-[#787268] font-mono tabular-nums shrink-0">
                {ev.actor} · {new Date(ev.createdAt).toLocaleTimeString()}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export const AdminHomepageCmsPanel: React.FC = () => {
  const [settings, setSettings] = useState<SiteSettings | null>(null);
  const [savedMsg, setSavedMsg] = useState('');

  useEffect(() => {
    apiFetch<{ settings: SiteSettings }>('/api/admin/homepage')
      .then((res) => setSettings(res.settings))
      .catch(() => {});
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!settings) return;
    await apiFetch('/api/admin/homepage', {
      method: 'PUT',
      body: JSON.stringify({ settings }),
    });
    setSavedMsg('Homepage layout and copy updated.');
    setTimeout(() => setSavedMsg(''), 3000);
  };

  if (!settings) return <div className="p-6 bg-white border border-[#E2DDD3] rounded-2xl text-xs">Loading homepage settings...</div>;

  return (
    <form onSubmit={handleSave} className="bg-white border border-[#E2DDD3] rounded-2xl p-6 space-y-5">
      <h2 className="font-serif text-xl font-semibold text-[#1A1917]">Homepage Content &amp; Section Visibility</h2>
      {savedMsg && <div className="p-3 rounded-xl bg-[#1F4E46]/10 text-xs font-medium text-[#1F4E46]">{savedMsg}</div>}

      <div>
        <label htmlFor="cms-hero-head" className="block text-xs font-medium text-[#4A463F] mb-1">Hero Headline</label>
        <input
          id="cms-hero-head"
          type="text"
          value={settings.heroHeadline}
          onChange={(e) => setSettings({ ...settings, heroHeadline: e.target.value })}
          className="w-full min-h-[42px] px-3.5 rounded-xl border border-[#E2DDD3] bg-[#F8F6F1] text-sm"
        />
      </div>

      <div>
        <label htmlFor="cms-hero-desc" className="block text-xs font-medium text-[#4A463F] mb-1">Hero Supporting Description</label>
        <textarea
          id="cms-hero-desc"
          rows={2}
          value={settings.heroDescription}
          onChange={(e) => setSettings({ ...settings, heroDescription: e.target.value })}
          className="w-full p-3.5 rounded-xl border border-[#E2DDD3] bg-[#F8F6F1] text-sm"
        />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-end">
        <div>
          <label htmlFor="cms-banner" className="block text-xs font-medium text-[#4A463F] mb-1">Promotional Announcement Banner</label>
          <input
            id="cms-banner"
            type="text"
            value={settings.promoBannerText}
            onChange={(e) => setSettings({ ...settings, promoBannerText: e.target.value })}
            className="w-full min-h-[40px] px-3.5 rounded-xl border border-[#E2DDD3] bg-[#F8F6F1] text-xs"
          />
        </div>
        <label className="inline-flex items-center gap-2 text-xs font-medium min-h-[40px]">
          <input
            type="checkbox"
            checked={settings.promoBannerEnabled}
            onChange={(e) => setSettings({ ...settings, promoBannerEnabled: e.target.checked })}
          />
          <span>Display top announcement banner</span>
        </label>
      </div>

      <div>
        <p className="text-xs font-semibold uppercase tracking-wider text-[#787268] mb-3">Homepage Section Visibility</p>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
          {[
            ['showFeaturedSection', 'Featured Books'],
            ['showCategoriesSection', 'Popular Categories'],
            ['showRecentSection', 'Recently Added'],
            ['showTrendingSection', 'Trending Discoveries'],
            ['showAuthorsSection', 'Featured Authors'],
            ['showCollectionsSection', 'Curated Collections'],
            ['showRecommendationsSection', 'Recommendations'],
            ['showNewsletterSection', 'Newsletter Box'],
          ].map(([key, label]) => (
            <label key={key} className="inline-flex items-center gap-2 p-2.5 rounded-lg bg-[#F8F6F1] border border-[#E2DDD3] cursor-pointer">
              <input
                type="checkbox"
                checked={Boolean((settings as any)[key])}
                onChange={(e) => setSettings({ ...settings, [key]: e.target.checked })}
              />
              <span>{label}</span>
            </label>
          ))}
        </div>
      </div>

      <button type="submit" className="min-h-[42px] px-5 rounded-xl bg-[#1F4E46] text-white text-xs font-semibold">
        Publish Homepage Changes
      </button>
    </form>
  );
};

export const AdminNewsletterPanel: React.FC = () => {
  const [subscribers, setSubscribers] = useState<any[]>([]);
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('all');

  const load = async () => {
    const params = new URLSearchParams({ q, status });
    const res = await apiFetch<{ subscribers: any[] }>(`/api/admin/newsletter?${params.toString()}`);
    setSubscribers(res.subscribers);
  };

  useEffect(() => {
    load().catch(() => {});
  }, [q, status]);

  const handleExport = async () => {
    const token = getMemoryToken();
    const res = await fetch('/api/admin/newsletter/export', {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      credentials: 'include',
    });
    const csv = await res.text();
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'newsletter-subscribers.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5">
      <div className="bg-white border border-[#E2DDD3] rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3 flex-1">
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search subscriber email..."
            className="min-w-[200px] min-h-[40px] px-3 rounded-lg border border-[#E2DDD3] bg-[#F8F6F1] text-xs"
          />
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            aria-label="Filter subscriber status"
            className="min-h-[40px] px-3 rounded-lg border border-[#E2DDD3] bg-[#F8F6F1] text-xs"
          >
            <option value="all">All Statuses</option>
            <option value="subscribed">Subscribed</option>
            <option value="unsubscribed">Unsubscribed</option>
          </select>
        </div>
        <button
          type="button"
          onClick={handleExport}
          className="min-h-[40px] px-4 rounded-xl border border-[#E2DDD3] bg-white hover:bg-[#F8F6F1] text-xs font-semibold inline-flex items-center gap-1.5"
        >
          <Download className="w-3.5 h-3.5" />
          <span>Export CSV</span>
        </button>
      </div>

      <div className="bg-white border border-[#E2DDD3] rounded-2xl p-5 overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-[#E2DDD3] text-[#787268]">
              <th className="py-2 pr-4 font-semibold">Email</th>
              <th className="py-2 pr-4 font-semibold">Subscribed Date</th>
              <th className="py-2 pr-4 font-semibold">Status</th>
              <th className="py-2 font-semibold text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#EFECE5]">
            {subscribers.length === 0 ? (
              <tr>
                <td colSpan={4} className="py-8 text-center text-[#787268]">No newsletter subscribers yet.</td>
              </tr>
            ) : (
              subscribers.map((s) => (
                <tr key={s.id}>
                  <td className="py-3 pr-4 font-medium">{s.email}</td>
                  <td className="py-3 pr-4 font-mono tabular-nums text-[#787268]">
                    {new Date(s.subscribedAt).toLocaleDateString()}
                  </td>
                  <td className="py-3 pr-4 capitalize">{s.status}</td>
                  <td className="py-3 text-right">
                    <button
                      type="button"
                      onClick={async () => {
                        await apiFetch(`/api/admin/newsletter/${s.id}`, {
                          method: 'PATCH',
                          body: JSON.stringify({ status: s.status === 'subscribed' ? 'unsubscribed' : 'subscribed' }),
                        });
                        await load();
                      }}
                      className="text-xs text-[#1F4E46] hover:underline"
                    >
                      {s.status === 'subscribed' ? 'Unsubscribe' : 'Resubscribe'}
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export const AdminNotificationsPanel: React.FC<{
  notifications: AdminNotification[];
  onRefresh: () => Promise<void>;
}> = ({ notifications, onRefresh }) => {
  const markAll = async () => {
    await apiFetch('/api/admin/notifications/read-all', { method: 'POST' });
    await onRefresh();
  };

  return (
    <div className="bg-white border border-[#E2DDD3] rounded-2xl p-6 space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="font-serif text-xl font-semibold text-[#1A1917]">Admin Notification Center</h2>
        {notifications.some((n) => !n.isRead) && (
          <button type="button" onClick={markAll} className="text-xs font-semibold text-[#1F4E46] inline-flex items-center gap-1">
            <Check className="w-3.5 h-3.5" />
            <span>Mark all read</span>
          </button>
        )}
      </div>

      {notifications.length === 0 ? (
        <p className="text-xs text-[#787268] py-8 text-center">No notifications recorded yet.</p>
      ) : (
        <div className="divide-y divide-[#EFECE5]">
          {notifications.map((n) => (
            <div key={n.id} className="py-3.5 flex items-start justify-between gap-4">
              <div>
                <div className="flex items-center gap-2">
                  <span className={`text-xs font-semibold ${n.isRead ? 'text-[#4A463F]' : 'text-[#1A1917]'}`}>
                    {n.title}
                  </span>
                  {!n.isRead && <span className="text-[11px] font-semibold text-[#1F4E46]">Unread</span>}
                </div>
                <p className="text-xs text-[#4A463F] mt-0.5">{n.message}</p>
                <p className="text-[11px] text-[#787268] mt-1 font-mono tabular-nums">
                  {new Date(n.createdAt).toLocaleString()}
                </p>
              </div>
              {!n.isRead && (
                <button
                  type="button"
                  onClick={async () => {
                    await apiFetch(`/api/admin/notifications/${n.id}/read`, { method: 'PATCH' });
                    await onRefresh();
                  }}
                  className="text-xs text-[#1F4E46] hover:underline shrink-0"
                >
                  Mark read
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export const AdminOrdersPanel: React.FC<{ onOrderChange?: () => Promise<void> }> = ({ onOrderChange }) => {
  const [orders, setOrders] = useState<CodOrder[]>([]);
  const [mailerConfigured, setMailerConfigured] = useState(false);
  const [statusFilter, setStatusFilter] = useState('all');
  const [q, setQ] = useState('');
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');
  const [sendingId, setSendingId] = useState<number | null>(null);

  const loadOrders = async () => {
    const params = new URLSearchParams({ status: statusFilter, q });
    const res = await apiFetch<{ orders: CodOrder[]; mailerConfigured: boolean }>(`/api/admin/orders?${params.toString()}`);
    setOrders(res.orders);
    setMailerConfigured(Boolean(res.mailerConfigured));
  };

  useEffect(() => {
    loadOrders().catch(() => {});
  }, [statusFilter, q]);

  const handleStatusChange = async (orderId: number, status: CodOrder['status']) => {
    setError('');
    setFeedback('');
    try {
      await apiFetch(`/api/admin/orders/${orderId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      setFeedback('Order status updated.');
      await loadOrders();
      if (onOrderChange) await onOrderChange();
    } catch (err: any) {
      setError(err.message || 'Unable to update order status.');
    }
  };

  const handleNotifyGmail = async (orderId: number) => {
    setError('');
    setFeedback('');
    setSendingId(orderId);
    try {
      const headers: Record<string, string> = {};
      const gmailToken = getGmailAccessToken();
      if (gmailToken) {
        headers['X-Gmail-Token'] = gmailToken;
      }
      const res = await apiFetch<{ order: CodOrder; method: string }>(`/api/admin/orders/${orderId}/notify-gmail`, {
        method: 'POST',
        headers,
      });
      setFeedback(`Gmail notification sent for ${res.order.orderNumber} (${res.method}).`);
      await loadOrders();
    } catch (err: any) {
      setError(err.message || 'Unable to send Gmail notification.');
    } finally {
      setSendingId(null);
    }
  };

  return (
    <div className="space-y-5">
      {feedback && <div className="p-3 rounded-xl bg-[#1F4E46]/10 text-xs font-medium text-[#1F4E46]">{feedback}</div>}
      {error && <div className="p-3 rounded-xl bg-[#FEF2F2] text-xs font-medium text-[#B91C1C]">{error}</div>}

      {!mailerConfigured && !getGmailAccessToken() && (
        <div className="p-4 rounded-2xl bg-[#EFECE5]/80 border border-[#E2DDD3] text-xs text-[#4A463F] flex items-start gap-2.5">
          <Mail className="w-4 h-4 text-[#1F4E46] shrink-0 mt-0.5" />
          <div>
            <span className="font-semibold text-[#1A1917]">Gmail Dispatch Mode:</span> Server SMTP (`GMAIL_USER` &amp; `GMAIL_APP_PASSWORD`) is not set yet. Sign in via{' '}
            <span className="font-semibold">Google Sign-In</span> on the Admin Login page to send Gmail order alerts directly from this panel with 1 click.
          </div>
        </div>
      )}

      <div className="bg-white border border-[#E2DDD3] rounded-2xl p-4 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-4 h-4 text-[#787268] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search order #, customer, phone, or book..."
            className="w-full min-h-[40px] pl-9 pr-3 rounded-lg border border-[#E2DDD3] bg-[#F8F6F1] text-xs"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          aria-label="Filter order status"
          className="min-h-[40px] px-3 rounded-lg border border-[#E2DDD3] bg-[#F8F6F1] text-xs"
        >
          <option value="all">All Order Statuses</option>
          <option value="pending">Pending</option>
          <option value="confirmed">Confirmed</option>
          <option value="dispatched">Dispatched</option>
          <option value="delivered">Delivered</option>
          <option value="cancelled">Cancelled</option>
        </select>
      </div>

      <div className="bg-white border border-[#E2DDD3] rounded-2xl p-5 overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-[#E2DDD3] text-[#787268]">
              <th className="py-2 pr-3 font-semibold">Order</th>
              <th className="py-2 pr-3 font-semibold">Book &amp; COD</th>
              <th className="py-2 pr-3 font-semibold">Customer</th>
              <th className="py-2 pr-3 font-semibold">Delivery Address</th>
              <th className="py-2 pr-3 font-semibold">Gmail Alert</th>
              <th className="py-2 font-semibold text-right">Status &amp; Dispatch</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#EFECE5]">
            {orders.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-10 text-center text-[#787268]">
                  No Cash on Delivery orders found yet.
                </td>
              </tr>
            ) : (
              orders.map((ord) => (
                <tr key={ord.id} className="hover:bg-[#F8F6F1]/70 align-top">
                  <td className="py-3 pr-3 whitespace-nowrap">
                    <div className="font-mono font-semibold text-[#1A1917]">{ord.orderNumber}</div>
                    <div className="text-[11px] text-[#787268] font-mono">
                      {new Date(ord.createdAt).toLocaleString()}
                    </div>
                  </td>
                  <td className="py-3 pr-3">
                    <div className="font-medium text-[#1A1917]">{ord.bookTitle}</div>
                    <div className="text-[#4A463F] font-mono mt-0.5">
                      Qty {ord.quantity} × ₹{ord.unitPriceInr} = <span className="font-semibold text-[#1F4E46]">₹{ord.totalAmountInr} COD</span>
                    </div>
                  </td>
                  <td className="py-3 pr-3">
                    <div className="font-medium text-[#1A1917]">{ord.customerName}</div>
                    <div className="text-[#4A463F]">{ord.customerPhone}</div>
                    <div className="text-[#787268]">{ord.customerEmail}</div>
                  </td>
                  <td className="py-3 pr-3 max-w-[230px] text-[#4A463F]">
                    {ord.deliveryAddress}, {ord.city}, {ord.state} - {ord.pincode}
                    {ord.notes && <div className="text-[11px] text-[#787268] mt-1">Note: {ord.notes}</div>}
                  </td>
                  <td className="py-3 pr-3 whitespace-nowrap">
                    <span
                      className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium ${
                        ord.gmailAdminStatus === 'sent_smtp' || ord.gmailAdminStatus === 'sent_gmail_api'
                          ? 'bg-[#1F4E46]/10 text-[#1F4E46]'
                          : 'bg-amber-50 text-amber-800 border border-amber-200'
                      }`}
                    >
                      <Banknote className="w-3 h-3" />
                      <span>
                        {ord.gmailAdminStatus === 'sent_smtp'
                          ? 'Sent (SMTP)'
                          : ord.gmailAdminStatus === 'sent_gmail_api'
                          ? 'Sent (Gmail)'
                          : 'Pending Gmail'}
                      </span>
                    </span>
                  </td>
                  <td className="py-3 text-right whitespace-nowrap space-y-2">
                    <select
                      value={ord.status}
                      onChange={(e) => handleStatusChange(ord.id, e.target.value as CodOrder['status'])}
                      aria-label={`Status for order ${ord.orderNumber}`}
                      className="min-h-[34px] px-2.5 rounded-lg border border-[#E2DDD3] bg-[#F8F6F1] text-xs font-medium block ml-auto"
                    >
                      <option value="pending">Pending</option>
                      <option value="confirmed">Confirmed</option>
                      <option value="dispatched">Dispatched</option>
                      <option value="delivered">Delivered</option>
                      <option value="cancelled">Cancelled</option>
                    </select>
                    <button
                      type="button"
                      disabled={sendingId === ord.id}
                      onClick={() => handleNotifyGmail(ord.id)}
                      className="min-h-[32px] px-2.5 py-1 rounded-lg border border-[#1F4E46]/30 text-[#1F4E46] hover:bg-[#1F4E46]/10 text-[11px] font-semibold inline-flex items-center gap-1"
                    >
                      <Send className="w-3 h-3" />
                      <span>{sendingId === ord.id ? 'Sending...' : 'Send Gmail Alert'}</span>
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export const AdminSettingsPanel: React.FC = () => {
  const [allowlist, setAllowlist] = useState<{ email: string; added_by: string; created_at: string }[]>([]);
  const [contacts, setContacts] = useState<any[]>([]);
  const [providers, setProviders] = useState<AuthProviderStatus | null>(null);
  const [mailerConfigured, setMailerConfigured] = useState(false);

  const load = async () => {
    const res = await apiFetch<{
      allowlist: any[];
      contacts: any[];
      providers: AuthProviderStatus;
      mailerConfigured?: boolean;
    }>('/api/admin/settings');
    setAllowlist(res.allowlist);
    setContacts(res.contacts);
    setProviders(res.providers);
    setMailerConfigured(Boolean(res.mailerConfigured));
  };

  useEffect(() => {
    load().catch(() => {});
  }, []);

  return (
    <div className="space-y-6">
      <div className="bg-white border border-[#E2DDD3] rounded-2xl p-6 space-y-4">
        <div className="flex items-center gap-2">
          <Shield className="w-4 h-4 text-[#1F4E46]" />
          <h2 className="font-serif text-xl font-semibold">Exclusive Administrator Access Policy</h2>
        </div>
        <p className="text-xs text-[#4A463F]">
          Administrator access is strictly locked exclusively to{' '}
          <span className="font-semibold text-[#1A1917]">{providers?.primaryAdminEmail || 'mohammednizam7290@gmail.com'}</span>.
          Public registration or external role promotion cannot create additional admin accounts.
        </p>

        <div className="divide-y divide-[#EFECE5]">
          {allowlist.map((a) => (
            <div key={a.email} className="py-2.5 flex items-center justify-between text-xs">
              <div>
                <span className="font-medium text-[#1A1917]">{a.email}</span>
                <span className="text-[#1F4E46] ml-2 font-semibold">· Exclusive Primary Administrator</span>
              </div>
              <span className="text-[11px] font-mono text-[#787268]">Locked</span>
            </div>
          ))}
        </div>
      </div>

      <div className="bg-white border border-[#E2DDD3] rounded-2xl p-6 space-y-3">
        <h2 className="font-serif text-xl font-semibold">Authentication &amp; Gmail Notification Configuration</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
          <div className="p-3.5 rounded-xl bg-[#F8F6F1] border border-[#E2DDD3]">
            <p className="font-semibold text-[#1A1917]">Email &amp; Password</p>
            <p className="text-[#1F4E46] mt-1">Active (scrypt + signed sessions)</p>
          </div>
          <div className="p-3.5 rounded-xl bg-[#F8F6F1] border border-[#E2DDD3]">
            <p className="font-semibold text-[#1A1917]">Google Sign-In</p>
            <p className="text-[#1F4E46] mt-1">
              {providers?.google.configured
                ? 'Active (Firebase Auth + Gmail API)'
                : `Missing: ${providers?.google.missingEnv.join(', ')}`}
            </p>
          </div>
          <div className="p-3.5 rounded-xl bg-[#F8F6F1] border border-[#E2DDD3]">
            <p className="font-semibold text-[#1A1917]">Sign in with Apple</p>
            <p className="text-[#4A463F] mt-1">
              {providers?.apple.configured
                ? 'Configured'
                : 'Requires Apple Services ID & Key'}
            </p>
          </div>
          <div className="p-3.5 rounded-xl bg-[#F8F6F1] border border-[#E2DDD3]">
            <p className="font-semibold text-[#1A1917]">Order Gmail Alerts</p>
            <p className="text-[#4A463F] mt-1">
              {mailerConfigured
                ? 'SMTP Auto-Send Active'
                : 'Ready via Connected Gmail (or set GMAIL_USER & GMAIL_APP_PASSWORD)'}
            </p>
          </div>
        </div>
      </div>

      {contacts.length > 0 && (
        <div className="bg-white border border-[#E2DDD3] rounded-2xl p-6 space-y-3">
          <h2 className="font-serif text-xl font-semibold">Recent Contact Submissions</h2>
          <div className="divide-y divide-[#EFECE5]">
            {contacts.map((c) => (
              <div key={c.id} className="py-3 text-xs">
                <p className="font-semibold text-[#1A1917]">{c.subject} — {c.name} ({c.email})</p>
                <p className="text-[#4A463F] mt-1">{c.message}</p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
