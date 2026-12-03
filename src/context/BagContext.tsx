import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { Book } from '../types';

export interface BagItem {
  book: Book;
  quantity: number;
}

interface BagContextValue {
  items: BagItem[];
  drawerOpen: boolean;
  totalCount: number;
  subtotalInr: number;
  openDrawer: () => void;
  closeDrawer: () => void;
  addToBag: (book: Book, qty?: number) => void;
  addManyToBag: (books: Book[]) => void;
  updateQuantity: (bookId: number, quantity: number) => void;
  removeFromBag: (bookId: number) => void;
  clearBag: () => void;
  isInBag: (bookId: number) => boolean;
}

const STORAGE_KEY = 'dbs_reading_bag_v1';

const BagContext = createContext<BagContextValue | null>(null);

export const BagProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [items, setItems] = useState<BagItem[]>(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      return raw ? (JSON.parse(raw) as BagItem[]) : [];
    } catch {
      return [];
    }
  });
  const [drawerOpen, setDrawerOpen] = useState(false);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    } catch {
      // Ignore storage quota errors
    }
  }, [items]);

  const addToBag = useCallback((book: Book, qty = 1) => {
    setItems((prev) => {
      const existing = prev.find((item) => item.book.id === book.id);
      if (existing) {
        return prev.map((item) =>
          item.book.id === book.id
            ? { ...item, quantity: Math.min(10, item.quantity + qty) }
            : item
        );
      }
      return [{ book, quantity: Math.max(1, Math.min(10, qty)) }, ...prev];
    });
  }, []);

  const addManyToBag = useCallback((books: Book[]) => {
    setItems((prev) => {
      const map = new Map(prev.map((item) => [item.book.id, { ...item }]));
      for (const book of books) {
        const existing = map.get(book.id);
        if (existing) {
          existing.quantity = Math.min(10, existing.quantity + 1);
        } else {
          map.set(book.id, { book, quantity: 1 });
        }
      }
      return Array.from(map.values());
    });
    setDrawerOpen(true);
  }, []);

  const updateQuantity = useCallback((bookId: number, quantity: number) => {
    if (quantity <= 0) {
      setItems((prev) => prev.filter((item) => item.book.id !== bookId));
      return;
    }
    const clamped = Math.min(10, Math.max(1, quantity));
    setItems((prev) =>
      prev.map((item) => (item.book.id === bookId ? { ...item, quantity: clamped } : item))
    );
  }, []);

  const removeFromBag = useCallback((bookId: number) => {
    setItems((prev) => prev.filter((item) => item.book.id !== bookId));
  }, []);

  const clearBag = useCallback(() => {
    setItems([]);
  }, []);

  const isInBag = useCallback(
    (bookId: number) => items.some((item) => item.book.id === bookId),
    [items]
  );

  const totalCount = useMemo(
    () => items.reduce((sum, item) => sum + item.quantity, 0),
    [items]
  );

  const subtotalInr = useMemo(
    () => items.reduce((sum, item) => sum + (item.book.priceInr || 399) * item.quantity, 0),
    [items]
  );

  return (
    <BagContext.Provider
      value={{
        items,
        drawerOpen,
        totalCount,
        subtotalInr,
        openDrawer: () => setDrawerOpen(true),
        closeDrawer: () => setDrawerOpen(false),
        addToBag,
        addManyToBag,
        updateQuantity,
        removeFromBag,
        clearBag,
        isInBag,
      }}
    >
      {children}
    </BagContext.Provider>
  );
};

export function useBag() {
  const ctx = useContext(BagContext);
  if (!ctx) throw new Error('useBag must be used inside BagProvider');
  return ctx;
}
