import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Banknote, CheckCircle2, Minus, Plus, ShoppingBag, Trash2, Truck, X } from 'lucide-react';
import { useBag } from '../context/BagContext';
import { useAuth } from '../context/AuthContext';
import { apiFetch } from '../utils/api';
import { getGmailAccessToken } from '../utils/firebaseAuth';
import { ProtectedImage } from './ProtectedImage';

export const BookBagDrawer: React.FC = () => {
  const {
    items,
    drawerOpen,
    totalCount,
    subtotalInr,
    closeDrawer,
    updateQuantity,
    removeFromBag,
    clearBag,
  } = useBag();
  const { user } = useAuth();

  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [customerName, setCustomerName] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [city, setCity] = useState('Hyderabad');
  const [stateName, setStateName] = useState('Telangana');
  const [pincode, setPincode] = useState('500023');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [placedOrderNumbers, setPlacedOrderNumbers] = useState<string[]>([]);

  useEffect(() => {
    if (drawerOpen && user) {
      setCustomerName((prev) => prev || user.fullName || '');
      setCustomerEmail((prev) => prev || user.email || '');
    }
    if (!drawerOpen) {
      setError('');
    }
  }, [drawerOpen, user]);

  useEffect(() => {
    if (!drawerOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeDrawer();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [drawerOpen, closeDrawer]);

  if (!drawerOpen) return null;

  const freeDeliveryThreshold = 599;
  const freeDeliveryProgress = Math.min(100, Math.round((subtotalInr / freeDeliveryThreshold) * 100));
  const remainingForFree = Math.max(0, freeDeliveryThreshold - subtotalInr);

  const handlePlaceBundleCod = async (e: React.FormEvent) => {
    e.preventDefault();
    if (items.length === 0) return;
    setError('');
    setSubmitting(true);
    try {
      const headers: Record<string, string> = {};
      const gmailToken = getGmailAccessToken();
      if (gmailToken) {
        headers['X-Gmail-Token'] = gmailToken;
      }

      const res = await apiFetch<{ orders: Array<{ orderNumber: string }> }>('/api/orders/batch', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          items: items.map((item) => ({
            bookId: item.book.id,
            quantity: item.quantity,
          })),
          customerName,
          customerEmail,
          customerPhone,
          deliveryAddress,
          city,
          state: stateName,
          pincode,
          notes: items.length > 1 ? `Reading Bag Order (${items.length} titles)` : '',
          paymentMethod: 'COD',
        }),
      });

      setPlacedOrderNumbers((res.orders || []).map((o) => o.orderNumber));
      clearBag();
      setCheckoutOpen(false);
    } catch (err: any) {
      setError(err.message || 'Unable to place your COD bundle order.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Reading Bag and COD Checkout"
      className="fixed inset-0 z-50 flex justify-end bg-[#1A1917]/50 backdrop-blur-sm modal-backdrop-in"
      onClick={closeDrawer}
    >
      <aside
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md bg-[#F8F6F1] border-l border-[#E2DDD3] h-full flex flex-col shadow-2xl"
      >
        <div className="px-5 py-4 bg-white border-b border-[#E2DDD3] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <ShoppingBag className="w-4 h-4 text-[#1F4E46]" />
            <h2 className="font-serif text-lg font-semibold text-[#1A1917]">
              Reading Bag ({totalCount})
            </h2>
          </div>
          <button
            type="button"
            onClick={closeDrawer}
            aria-label="Close Reading Bag"
            className="min-w-[36px] min-h-[36px] rounded-lg flex items-center justify-center text-[#787268] hover:text-[#1A1917] hover:bg-[#EFECE5]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Free Delivery Progress Meter */}
        <div className="px-5 py-3 bg-[#EFECE5]/60 border-b border-[#E2DDD3]">
          <div className="flex items-center justify-between text-xs mb-1.5">
            <span className="inline-flex items-center gap-1.5 text-[#1A1917] font-medium">
              <Truck className="w-3.5 h-3.5 text-[#1F4E46]" />
              {remainingForFree === 0
                ? 'Free Express Delivery unlocked'
                : `Add ₹${remainingForFree} more for free delivery`}
            </span>
            <span className="font-mono text-[#1F4E46] tabular-nums">{freeDeliveryProgress}%</span>
          </div>
          <div className="h-1.5 rounded-full bg-[#E2DDD3] overflow-hidden">
            <div
              className="h-full bg-[#1F4E46] transition-all duration-300"
              style={{ width: `${freeDeliveryProgress}%` }}
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {placedOrderNumbers.length > 0 && (
            <div className="p-4 rounded-xl bg-[#1F4E46]/10 border border-[#1F4E46]/25 space-y-2">
              <div className="flex items-center gap-2 text-sm font-semibold text-[#1F4E46]">
                <CheckCircle2 className="w-4 h-4" />
                <span>COD Order Placed!</span>
              </div>
              <p className="text-xs text-[#4A463F] leading-relaxed">
                Confirmed order reference{placedOrderNumbers.length > 1 ? 's' : ''}:{' '}
                <span className="font-mono font-semibold text-[#1A1917]">
                  {placedOrderNumbers.join(', ')}
                </span>
              </p>
            </div>
          )}

          {items.length === 0 ? (
            <div className="text-center py-14 px-4 bg-white border border-[#E2DDD3] rounded-2xl">
              <ShoppingBag className="w-8 h-8 text-[#787268] mx-auto mb-3" />
              <p className="font-serif text-lg font-semibold text-[#1A1917]">Your Reading Bag is empty</p>
              <p className="mt-1.5 text-xs text-[#4A463F] leading-relaxed">
                Add textbooks, NCERT sets, or novels from any shelf or open the Walnut Spine Shelf to browse covers.
              </p>
              <Link
                to="/studio"
                onClick={closeDrawer}
                className="mt-4 inline-flex min-h-[40px] px-4 py-2 rounded-xl bg-[#1F4E46] text-white text-xs font-semibold hover:bg-[#173B35]"
              >
                Open Spine Shelf
              </Link>
            </div>
          ) : checkoutOpen ? (
            <form onSubmit={handlePlaceBundleCod} className="space-y-3.5 bg-white border border-[#E2DDD3] rounded-2xl p-4">
              <div className="flex items-center justify-between border-b border-[#EFECE5] pb-2.5">
                <h3 className="font-serif text-base font-semibold text-[#1A1917]">Cash on Delivery Details</h3>
                <button
                  type="button"
                  onClick={() => setCheckoutOpen(false)}
                  className="text-xs font-medium text-[#1F4E46] hover:underline"
                >
                  Edit items
                </button>
              </div>
              {error && (
                <div className="p-2.5 rounded-lg bg-red-50 border border-red-200 text-xs text-[#B91C1C]">
                  {error}
                </div>
              )}
              <div>
                <label htmlFor="bag-name" className="block text-xs font-medium text-[#4A463F] mb-1">
                  Full Name *
                </label>
                <input
                  id="bag-name"
                  type="text"
                  required
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  className="w-full min-h-[40px] px-3 rounded-lg border border-[#E2DDD3] bg-[#F8F6F1] text-sm"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label htmlFor="bag-phone" className="block text-xs font-medium text-[#4A463F] mb-1">
                    Phone *
                  </label>
                  <input
                    id="bag-phone"
                    type="tel"
                    required
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    placeholder="+91 98XXXXXXXX"
                    className="w-full min-h-[40px] px-3 rounded-lg border border-[#E2DDD3] bg-[#F8F6F1] text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="bag-email" className="block text-xs font-medium text-[#4A463F] mb-1">
                    Email *
                  </label>
                  <input
                    id="bag-email"
                    type="email"
                    required
                    value={customerEmail}
                    onChange={(e) => setCustomerEmail(e.target.value)}
                    className="w-full min-h-[40px] px-3 rounded-lg border border-[#E2DDD3] bg-[#F8F6F1] text-sm"
                  />
                </div>
              </div>
              <div>
                <label htmlFor="bag-address" className="block text-xs font-medium text-[#4A463F] mb-1">
                  Delivery Address *
                </label>
                <textarea
                  id="bag-address"
                  rows={2}
                  required
                  value={deliveryAddress}
                  onChange={(e) => setDeliveryAddress(e.target.value)}
                  placeholder="House No., Street, Landmark"
                  className="w-full px-3 py-2 rounded-lg border border-[#E2DDD3] bg-[#F8F6F1] text-sm"
                />
              </div>
              <div className="grid grid-cols-3 gap-2">
                <input
                  aria-label="City"
                  type="text"
                  required
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="min-h-[38px] px-2.5 rounded-lg border border-[#E2DDD3] bg-[#F8F6F1] text-xs"
                />
                <input
                  aria-label="State"
                  type="text"
                  required
                  value={stateName}
                  onChange={(e) => setStateName(e.target.value)}
                  className="min-h-[38px] px-2.5 rounded-lg border border-[#E2DDD3] bg-[#F8F6F1] text-xs"
                />
                <input
                  aria-label="PIN Code"
                  type="text"
                  required
                  pattern="[1-9][0-9]{5}"
                  maxLength={6}
                  title="Enter a valid 6-digit Indian PIN code"
                  value={pincode}
                  onChange={(e) => setPincode(e.target.value)}
                  className="min-h-[38px] px-2.5 rounded-lg border border-[#E2DDD3] bg-[#F8F6F1] text-xs font-mono"
                />
              </div>
              <button
                type="submit"
                disabled={submitting}
                className="w-full min-h-[44px] rounded-xl bg-[#1F4E46] text-white text-sm font-semibold hover:bg-[#173B35] disabled:opacity-60 inline-flex items-center justify-center gap-2"
              >
                <Banknote className="w-4 h-4" />
                <span>{submitting ? 'Placing COD Order...' : `Confirm COD Bundle · ₹${subtotalInr}`}</span>
              </button>
            </form>
          ) : (
            <div className="space-y-3">
              {items.map(({ book, quantity }) => (
                <div
                  key={book.id}
                  className="flex items-center gap-3 p-3 bg-white border border-[#E2DDD3] rounded-xl"
                >
                  <div className="w-12 aspect-[3/4] rounded-lg overflow-hidden bg-[#EFECE5] shrink-0">
                    <ProtectedImage
                      src={book.coverUrl}
                      alt={book.title}
                      fallbackTitle={book.title}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="flex-1 min-w-0">
                    <Link
                      to={`/books/${book.slug}`}
                      onClick={closeDrawer}
                      className="font-serif text-sm font-semibold text-[#1A1917] hover:text-[#1F4E46] line-clamp-1"
                    >
                      {book.title}
                    </Link>
                    <p className="text-xs text-[#787268] truncate">{book.categoryName}</p>
                    <p className="mt-1 font-mono text-xs font-semibold text-[#1F4E46] tabular-nums">
                      ₹{(book.priceInr || 399) * quantity}
                    </p>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => updateQuantity(book.id, quantity - 1)}
                      aria-label={`Decrease quantity of ${book.title}`}
                      className="w-7 h-7 rounded-md border border-[#E2DDD3] flex items-center justify-center text-[#4A463F] hover:text-[#1A1917]"
                    >
                      <Minus className="w-3 h-3" />
                    </button>
                    <span className="w-6 text-center text-xs font-mono tabular-nums">{quantity}</span>
                    <button
                      type="button"
                      onClick={() => updateQuantity(book.id, quantity + 1)}
                      aria-label={`Increase quantity of ${book.title}`}
                      className="w-7 h-7 rounded-md border border-[#E2DDD3] flex items-center justify-center text-[#4A463F] hover:text-[#1A1917]"
                    >
                      <Plus className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => removeFromBag(book.id)}
                      aria-label={`Remove ${book.title} from bag`}
                      className="w-7 h-7 rounded-md flex items-center justify-center text-[#787268] hover:text-[#B91C1C]"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {items.length > 0 && !checkoutOpen && (
          <div className="p-5 bg-white border-t border-[#E2DDD3] space-y-3">
            <div className="flex items-center justify-between text-sm">
              <span className="text-[#4A463F]">Total Payable (Cash on Delivery)</span>
              <span className="font-mono text-lg font-semibold text-[#1A1917] tabular-nums">
                ₹{subtotalInr}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setPlacedOrderNumbers([]);
                  setCheckoutOpen(true);
                }}
                className="flex-1 min-h-[44px] px-4 rounded-xl bg-[#1F4E46] text-white text-sm font-semibold hover:bg-[#173B35] inline-flex items-center justify-center gap-2"
              >
                <Banknote className="w-4 h-4" />
                <span>Proceed to COD Order</span>
              </button>
              <button
                type="button"
                onClick={clearBag}
                className="min-h-[44px] px-3.5 rounded-xl border border-[#E2DDD3] text-xs font-medium text-[#4A463F] hover:text-[#1A1917]"
              >
                Clear
              </button>
            </div>
          </div>
        )}
      </aside>
    </div>
  );
};
