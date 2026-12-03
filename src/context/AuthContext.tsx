import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type { AuthProviderStatus, Book, ReadingList, SavedBookEntry, UserProfile } from '../types';
import { apiFetch, setMemoryToken } from '../utils/api';
import {
  clearGmailAccessToken,
  getGmailAccessToken,
  signInWithApplePopup,
  signInWithGooglePopup,
} from '../utils/firebaseAuth';

const GUEST_STORAGE_KEY = 'dbs_guest_library_v1';
const RECENT_STORAGE_KEY = 'dbs_recent_books_v1';

interface GuestSavedItem {
  bookId: number;
  status: 'saved' | 'interested';
  note: string;
  savedAt: string;
}

interface AuthContextValue {
  user: UserProfile | null;
  loading: boolean;
  providers: AuthProviderStatus | null;
  savedEntries: SavedBookEntry[];
  readingLists: ReadingList[];
  recentBooks: Book[];
  isSaved: (bookId: number) => boolean;
  getSavedEntry: (bookId: number) => SavedBookEntry | undefined;
  recordRecentBook: (book: Book) => void;
  toggleSaveBook: (book: Book, status?: 'saved' | 'interested') => Promise<void>;
  updateSavedNote: (bookId: number, status: 'saved' | 'interested', note: string) => Promise<void>;
  createReadingList: (name: string, description: string) => Promise<void>;
  addBookToList: (listId: number, bookId: number) => Promise<void>;
  removeBookFromList: (listId: number, bookId: number) => Promise<void>;
  deleteReadingList: (listId: number) => Promise<void>;
  login: (email: string, password: string, options?: { adminPortal?: boolean }) => Promise<UserProfile>;
  loginWithFirebase: (provider: 'google' | 'apple', options?: { adminPortal?: boolean }) => Promise<UserProfile>;
  register: (fullName: string, email: string, password: string) => Promise<UserProfile>;
  logout: () => Promise<void>;
  gmailConnected: boolean;
  refreshUser: () => Promise<void>;
  refreshLibrary: () => Promise<void>;
  refreshProviders: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function readGuestItems(): GuestSavedItem[] {
  try {
    const raw = window.localStorage.getItem(GUEST_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as GuestSavedItem[]) : [];
  } catch {
    return [];
  }
}

function writeGuestItems(items: GuestSavedItem[]) {
  try {
    window.localStorage.setItem(GUEST_STORAGE_KEY, JSON.stringify(items));
  } catch {
    // Ignore storage quota errors
  }
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [gmailConnected, setGmailConnected] = useState(Boolean(getGmailAccessToken()));
  const [providers, setProviders] = useState<AuthProviderStatus | null>(null);
  const [savedEntries, setSavedEntries] = useState<SavedBookEntry[]>([]);
  const [readingLists, setReadingLists] = useState<ReadingList[]>([]);
  const [recentBooks, setRecentBooks] = useState<Book[]>(() => {
    try {
      const raw = window.localStorage.getItem(RECENT_STORAGE_KEY);
      return raw ? (JSON.parse(raw) as Book[]) : [];
    } catch {
      return [];
    }
  });

  const loadGuestLibrary = useCallback(async () => {
    const guestItems = readGuestItems();
    if (guestItems.length === 0) {
      setSavedEntries([]);
      setReadingLists([]);
      return;
    }
    try {
      const res = await apiFetch<{ books: Book[] }>('/api/books');
      const bookMap = new Map(res.books.map((b) => [b.id, b]));
      setSavedEntries(
        guestItems
          .map((item) => ({
            ...item,
            book: bookMap.get(item.bookId),
          }))
          .filter((entry) => Boolean(entry.book))
      );
      setReadingLists([]);
    } catch {
      setSavedEntries([]);
    }
  }, []);

  const refreshLibrary = useCallback(async () => {
    if (!user) {
      await loadGuestLibrary();
      return;
    }
    try {
      const data = await apiFetch<{ savedBooks: SavedBookEntry[]; readingLists: ReadingList[] }>('/api/library');
      setSavedEntries(data.savedBooks || []);
      setReadingLists(data.readingLists || []);
    } catch {
      // Ignore if session expired
    }
  }, [user, loadGuestLibrary]);

  const refreshProviders = useCallback(async () => {
    try {
      const data = await apiFetch<AuthProviderStatus>('/api/auth/providers');
      setProviders(data);
    } catch {
      // Non-fatal
    }
  }, []);

  const refreshUser = useCallback(async () => {
    try {
      const data = await apiFetch<{ user: UserProfile | null }>('/api/auth/session');
      setUser(data.user);
      if (!data.user) {
        setMemoryToken(null);
      }
    } catch {
      setUser(null);
      setMemoryToken(null);
    }
  }, []);

  useEffect(() => {
    let mounted = true;
    (async () => {
      await Promise.all([refreshProviders(), refreshUser()]);
      if (mounted) setLoading(false);
    })();
    return () => {
      mounted = false;
    };
  }, [refreshProviders, refreshUser]);

  useEffect(() => {
    if (!loading) {
      refreshLibrary();
    }
  }, [loading, user, refreshLibrary]);

  const syncGuestAfterAuth = useCallback(async () => {
    const guestItems = readGuestItems();
    if (guestItems.length > 0) {
      try {
        await apiFetch('/api/library/sync', {
          method: 'POST',
          body: JSON.stringify({ items: guestItems }),
        });
        writeGuestItems([]);
      } catch {
        // Keep guest items if sync failed
      }
    }
  }, []);

  const login = useCallback(
    async (email: string, password: string, options?: { adminPortal?: boolean }) => {
      const data = await apiFetch<{ user: UserProfile; token: string }>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password, adminPortal: Boolean(options?.adminPortal) }),
      });
      setMemoryToken(data.token);
      setUser(data.user);
      await syncGuestAfterAuth();
      return data.user;
    },
    [syncGuestAfterAuth]
  );

  const loginWithFirebase = useCallback(
    async (provider: 'google' | 'apple', options?: { adminPortal?: boolean }) => {
      const creds = provider === 'google' ? await signInWithGooglePopup() : await signInWithApplePopup();
      if (provider === 'google' && 'gmailAccessToken' in creds && creds.gmailAccessToken) {
        setGmailConnected(true);
      }
      const data = await apiFetch<{ user: UserProfile; token: string }>('/api/auth/firebase', {
        method: 'POST',
        body: JSON.stringify({ idToken: creds.idToken, provider, adminPortal: Boolean(options?.adminPortal) }),
      });
      setMemoryToken(data.token);
      setUser(data.user);
      await syncGuestAfterAuth();
      await refreshProviders();
      return data.user;
    },
    [syncGuestAfterAuth, refreshProviders]
  );

  const register = useCallback(
    async (fullName: string, email: string, password: string) => {
      const data = await apiFetch<{ user: UserProfile; token: string }>('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify({ fullName, email, password }),
      });
      setMemoryToken(data.token);
      setUser(data.user);
      await syncGuestAfterAuth();
      await refreshProviders();
      return data.user;
    },
    [syncGuestAfterAuth, refreshProviders]
  );

  const logout = useCallback(async () => {
    try {
      await apiFetch('/api/auth/logout', { method: 'POST' });
    } catch {
      // Proceed cleanly
    }
    clearGmailAccessToken();
    setGmailConnected(false);
    setMemoryToken(null);
    setUser(null);
    setReadingLists([]);
    await loadGuestLibrary();
  }, [loadGuestLibrary]);

  const isSaved = useCallback(
    (bookId: number) => savedEntries.some((entry) => entry.bookId === bookId),
    [savedEntries]
  );

  const getSavedEntry = useCallback(
    (bookId: number) => savedEntries.find((entry) => entry.bookId === bookId),
    [savedEntries]
  );

  const recordRecentBook = useCallback((book: Book) => {
    setRecentBooks((prev) => {
      const next = [book, ...prev.filter((b) => b.id !== book.id)].slice(0, 10);
      try {
        window.localStorage.setItem(RECENT_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore
      }
      return next;
    });
  }, []);

  const toggleSaveBook = useCallback(
    async (book: Book, status: 'saved' | 'interested' = 'saved') => {
      const exists = savedEntries.some((e) => e.bookId === book.id);
      if (user) {
        if (exists) {
          await apiFetch(`/api/library/save/${book.id}`, { method: 'DELETE' });
        } else {
          await apiFetch('/api/library/save', {
            method: 'POST',
            body: JSON.stringify({ bookId: book.id, status }),
          });
        }
        await refreshLibrary();
      } else {
        const current = readGuestItems();
        const next = exists
          ? current.filter((i) => i.bookId !== book.id)
          : [{ bookId: book.id, status, note: '', savedAt: new Date().toISOString() }, ...current];
        writeGuestItems(next);
        setSavedEntries((prev) =>
          exists
            ? prev.filter((e) => e.bookId !== book.id)
            : [{ bookId: book.id, status, note: '', savedAt: new Date().toISOString(), book }, ...prev]
        );
      }
    },
    [user, savedEntries, refreshLibrary]
  );

  const updateSavedNote = useCallback(
    async (bookId: number, status: 'saved' | 'interested', note: string) => {
      if (user) {
        await apiFetch('/api/library/save', {
          method: 'POST',
          body: JSON.stringify({ bookId, status, note }),
        });
        await refreshLibrary();
      } else {
        const current = readGuestItems().map((item) =>
          item.bookId === bookId ? { ...item, status } : item
        );
        writeGuestItems(current);
        setSavedEntries((prev) =>
          prev.map((e) => (e.bookId === bookId ? { ...e, status } : e))
        );
      }
    },
    [user, refreshLibrary]
  );

  const createReadingList = useCallback(
    async (name: string, description: string) => {
      await apiFetch('/api/library/lists', {
        method: 'POST',
        body: JSON.stringify({ name, description }),
      });
      await refreshLibrary();
    },
    [refreshLibrary]
  );

  const addBookToList = useCallback(
    async (listId: number, bookId: number) => {
      await apiFetch(`/api/library/lists/${listId}/books`, {
        method: 'POST',
        body: JSON.stringify({ bookId }),
      });
      await refreshLibrary();
    },
    [refreshLibrary]
  );

  const removeBookFromList = useCallback(
    async (listId: number, bookId: number) => {
      await apiFetch(`/api/library/lists/${listId}/books/${bookId}`, {
        method: 'DELETE',
      });
      await refreshLibrary();
    },
    [refreshLibrary]
  );

  const deleteReadingList = useCallback(
    async (listId: number) => {
      await apiFetch(`/api/library/lists/${listId}`, { method: 'DELETE' });
      await refreshLibrary();
    },
    [refreshLibrary]
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        providers,
        savedEntries,
        readingLists,
        recentBooks,
        isSaved,
        getSavedEntry,
        recordRecentBook,
        toggleSaveBook,
        updateSavedNote,
        createReadingList,
        addBookToList,
        removeBookFromList,
        deleteReadingList,
        login,
        loginWithFirebase,
        register,
        logout,
        gmailConnected,
        refreshUser,
        refreshLibrary,
        refreshProviders,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
