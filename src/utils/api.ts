let memoryToken: string | null = null;

export function setMemoryToken(token: string | null) {
  memoryToken = token;
}

export function getMemoryToken(): string | null {
  return memoryToken;
}

export function getVisitorId(): string {
  if (typeof window === 'undefined') return 'ssr';
  let vid = window.localStorage.getItem('dbs_visitor_id');
  if (!vid) {
    vid = `v_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
    window.localStorage.setItem('dbs_visitor_id', vid);
  }
  return vid;
}

export function getSessionId(): string {
  if (typeof window === 'undefined') return 'ssr';
  let sid = window.sessionStorage.getItem('dbs_session_id');
  if (!sid) {
    sid = `s_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
    window.sessionStorage.setItem('dbs_session_id', sid);
  }
  return sid;
}

export async function apiFetch<T = any>(path: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers || {});
  if (!headers.has('Content-Type') && options.body && typeof options.body === 'string') {
    headers.set('Content-Type', 'application/json');
  }
  if (memoryToken) {
    headers.set('Authorization', `Bearer ${memoryToken}`);
  }
  headers.set('x-visitor-id', getVisitorId());

  const res = await fetch(path, {
    ...options,
    headers,
    credentials: 'include',
  });

  const text = await res.text();
  let data: any = null;
  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    data = { error: text || 'Unexpected server response' };
  }

  if (!res.ok) {
    const err: any = new Error(data?.error || `Request failed (${res.status})`);
    err.status = res.status;
    err.data = data;
    throw err;
  }

  return data as T;
}

export function trackAnalyticsEvent(payload: {
  eventType: 'page_view' | 'search' | 'book_view' | 'collection_view' | 'author_view' | 'category_view';
  path: string;
  searchTerm?: string;
  targetType?: string;
  targetId?: number;
  targetLabel?: string;
}) {
  if (typeof window === 'undefined') return;
  apiFetch('/api/analytics/event', {
    method: 'POST',
    body: JSON.stringify({
      ...payload,
      visitorId: getVisitorId(),
      sessionId: getSessionId(),
    }),
  }).catch(() => {
    // Non-blocking analytics
  });
}
