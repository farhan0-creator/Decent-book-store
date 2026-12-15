import React, { useEffect, useState } from 'react';
import { Banknote, CheckCircle2, Mail, MapPin, Phone, ShieldCheck, Truck, X } from 'lucide-react';
import type { Book, CodOrder } from '../types';
import { useAuth } from '../context/AuthContext';
import { apiFetch } from '../utils/api';
import { getGmailAccessToken } from '../utils/firebaseAuth';
import { ProtectedImage } from './ProtectedImage';

interface CodOrderModalProps {
  book: Book | null;
  open: boolean;
  onClose: () => void;
  initialQuantity?: number;
}

export const CodOrderModal: React.FC<CodOrderModalProps> = ({
  book,
  open,
  onClose,
  initialQuantity = 1,
}) => {
  const { user } = useAuth();
  const [quantity, setQuantity] = useState(initialQuantity);
  const [customerName, setCustomerName] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [city, setCity] = useState('Hyderabad');
  const [stateName, setStateName] = useState('Telangana');
  const [pincode, setPincode] = useState('500023');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [placedOrder, setPlacedOrder] = useState<CodOrder | null>(null);

  useEffect(() => {
    if (open) {
      setError('');
      setPlacedOrder(null);
      setQuantity(Math.max(1, Math.min(10, initialQuantity || 1)));
      if (user) {
        setCustomerName((prev) => prev || user.fullName || '');
        setCustomerEmail((prev) => prev || user.email || '');
      }
    }
  }, [open, user, book?.id, initialQuantity]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open || !book) return null;

  const maxSelectableQty = Math.max(1, Math.min(10, book.stockCount ?? 10));
  const inStock = book.isInStock !== false && (book.stockCount === undefined || book.stockCount > 0);
  const unitPrice = book.priceInr || 399;
  const totalPayable = unitPrice * quantity;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const headers: Record<string, string> = {};
      const gmailToken = getGmailAccessToken();
      if (gmailToken) {
        headers['X-Gmail-Token'] = gmailToken;
      }

      const res = await apiFetch<{ order: CodOrder }>('/api/orders', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          bookId: book.id,
          quantity,
          customerName,
          customerEmail,
          customerPhone,
          deliveryAddress,
          city,
          state: stateName,
          pincode,
          notes,
          paymentMethod: 'COD',
        }),
      });
      setPlacedOrder(res.order);
    } catch (err: any) {
      setError(err.message || 'Unable to place your Cash on Delivery order.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Order ${book.title} with Cash on Delivery`}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#1A1917]/55 backdrop-blur-sm modal-backdrop-in overflow-y-auto"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-xl bg-[#F8F6F1] border border-[#E2DDD3] rounded-2xl shadow-2xl overflow-hidden modal-pop-in my-auto max-h-[92vh] overflow-y-auto"
      >
        {/* Modal Header */}
        <div className="flex items-center justify-between px-5 sm:px-6 py-4 bg-white border-b border-[#E2DDD3]">
          <div className="flex items-center gap-2">
            <Banknote className="w-4 h-4 text-[#1F4E46]" />
            <h2 className="font-serif text-lg sm:text-xl font-semibold text-[#1A1917]">
              {placedOrder ? 'COD Order Confirmed' : 'Buy Book — Cash on Delivery'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close order modal"
            className="min-w-[36px] min-h-[36px] rounded-lg flex items-center justify-center text-[#787268] hover:text-[#1A1917] hover:bg-[#EFECE5]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {placedOrder ? (
          <div className="p-6 sm:p-7 space-y-5 bg-white">
            <div className="flex items-start gap-3 p-4 rounded-xl bg-[#1F4E46]/10 border border-[#1F4E46]/25">
              <CheckCircle2 className="w-6 h-6 text-[#1F4E46] shrink-0 mt-0.5" />
              <div>
                <p className="font-serif text-lg font-semibold text-[#1A1917]">
                  Thank you, {placedOrder.customerName}!
                </p>
                <p className="text-sm text-[#4A463F] mt-1">
                  Your Cash on Delivery order <span className="font-mono font-semibold text-[#1A1917]">{placedOrder.orderNumber}</span> has been placed.
                </p>
              </div>
            </div>

            <div className="bg-[#F8F6F1] border border-[#E2DDD3] rounded-xl p-4 space-y-2.5 text-sm">
              <div className="flex justify-between gap-4">
                <span className="text-[#787268]">Book</span>
                <span className="font-medium text-[#1A1917] text-right">
                  {placedOrder.bookTitle} × {placedOrder.quantity}
                </span>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-[#787268]">Payment Method</span>
                <span className="font-semibold text-[#1F4E46]">Cash on Delivery (COD)</span>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-[#787268]">Total Payable on Delivery</span>
                <span className="font-mono font-semibold text-[#1A1917]">₹{placedOrder.totalAmountInr}</span>
              </div>
              <div className="flex justify-between gap-4 pt-2 border-t border-[#E2DDD3]">
                <span className="text-[#787268]">Deliver To</span>
                <span className="text-right text-[#4A463F] max-w-xs">
                  {placedOrder.deliveryAddress}, {placedOrder.city}, {placedOrder.state} - {placedOrder.pincode}
                </span>
              </div>
            </div>

            <div className="space-y-2 text-xs text-[#4A463F] bg-[#EFECE5]/60 rounded-xl p-4">
              <div className="flex items-center gap-2 font-medium text-[#1A1917]">
                <ShieldCheck className="w-4 h-4 text-[#1F4E46]" />
                <span>Confirmation Email &amp; Admin Notification</span>
              </div>
              <p>
                Customer confirmation email to{' '}
                <span className="font-medium text-[#1A1917]">{placedOrder.customerEmail}</span>:{' '}
                <span className="font-mono text-[#1F4E46]">
                  {placedOrder.gmailCustomerStatus === 'sent_smtp'
                    ? 'Sent via SMTP'
                    : placedOrder.gmailCustomerStatus === 'sent_gmail_api'
                    ? 'Sent via Gmail'
                    : placedOrder.gmailCustomerStatus === 'smtp_failed'
                    ? 'SMTP delivery failed (queued in Admin Desk)'
                    : 'Queued for SMTP / Admin Dispatch'}
                </span>
              </p>
              <p>
                Store Admin Panel notified in real time. Alert to{' '}
                <span className="font-medium">mohammednizam7290@gmail.com</span>:{' '}
                <span className="font-mono text-[#1F4E46]">
                  {placedOrder.gmailAdminStatus === 'sent_smtp'
                    ? 'Sent via SMTP'
                    : placedOrder.gmailAdminStatus === 'sent_gmail_api'
                    ? 'Sent via Gmail'
                    : 'Queued in Admin Orders Desk'}
                </span>
              </p>
              <p className="flex items-center gap-1.5 text-[#787268]">
                <Phone className="w-3.5 h-3.5" />
                <span>Store Support: +91 8688251268</span>
              </p>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="w-full min-h-[44px] rounded-xl bg-[#1F4E46] text-white text-sm font-semibold hover:bg-[#173B35] transition-colors"
            >
              Done
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="p-5 sm:p-6 space-y-5">
            {/* Book Summary Banner */}
            <div className="flex items-center gap-4 p-3.5 bg-white border border-[#E2DDD3] rounded-xl">
              <div className="w-14 aspect-[3/4] rounded-lg overflow-hidden bg-[#EFECE5] shrink-0">
                <ProtectedImage
                  src={book.coverUrl}
                  alt={book.title}
                  fallbackTitle={book.title}
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-[11px] uppercase tracking-wider text-[#787268]">{book.categoryName}</p>
                <h3 className="font-serif text-base font-semibold text-[#1A1917] truncate">{book.title}</h3>
                <p className="text-xs text-[#4A463F]">By {book.authorName}</p>
                <div className="mt-1.5 flex items-center gap-3">
                  <span className="font-mono text-sm font-semibold text-[#1F4E46]">₹{unitPrice}</span>
                  <span className="text-[11px] text-[#787268]">Cash on Delivery</span>
                </div>
              </div>
              <div className="shrink-0">
                <label htmlFor="cod-qty" className="block text-[10px] uppercase tracking-wider text-[#787268] mb-1 text-center">
                  Qty
                </label>
                <select
                  id="cod-qty"
                  value={quantity}
                  disabled={!inStock}
                  onChange={(e) => setQuantity(Number(e.target.value))}
                  className="min-h-[38px] px-2.5 rounded-lg border border-[#E2DDD3] bg-[#F8F6F1] text-sm font-mono font-medium disabled:opacity-50"
                >
                  {Array.from({ length: maxSelectableQty }, (_, i) => i + 1).map((n) => (
                    <option key={n} value={n}>
                      {n}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {!inStock && (
              <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 font-medium">
                This edition is currently out of stock. Please choose another book or check back soon.
              </div>
            )}

            {/* COD-only locked notice */}
            <div className="flex items-center justify-between gap-3 px-4 py-3 rounded-xl bg-[#1F4E46]/10 border border-[#1F4E46]/25">
              <div className="flex items-center gap-2.5">
                <Truck className="w-4 h-4 text-[#1F4E46] shrink-0" />
                <div>
                  <p className="text-xs font-semibold text-[#1A1917]">Payment Mode: Cash on Delivery (COD) Only</p>
                  <p className="text-[11px] text-[#4A463F]">Pay ₹{totalPayable} in cash when the book is delivered to your address.</p>
                </div>
              </div>
              <span className="font-mono text-sm font-semibold text-[#1F4E46] shrink-0">₹{totalPayable}</span>
            </div>

            {error && (
              <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-[#B91C1C] font-medium">
                {error}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label htmlFor="cod-name" className="block text-xs font-medium text-[#4A463F] mb-1">
                  Full Name *
                </label>
                <input
                  id="cod-name"
                  type="text"
                  required
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="Recipient full name"
                  className="w-full min-h-[42px] px-3.5 rounded-xl border border-[#E2DDD3] bg-white text-sm"
                />
              </div>
              <div>
                <label htmlFor="cod-phone" className="block text-xs font-medium text-[#4A463F] mb-1">
                  Mobile Number *
                </label>
                <input
                  id="cod-phone"
                  type="tel"
                  required
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  placeholder="+91 98XXXXXXXX"
                  className="w-full min-h-[42px] px-3.5 rounded-xl border border-[#E2DDD3] bg-white text-sm"
                />
              </div>
            </div>

            <div>
              <label htmlFor="cod-email" className="block text-xs font-medium text-[#4A463F] mb-1">
                Email Address (for order confirmation) *
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-[#787268] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="cod-email"
                  type="email"
                  required
                  value={customerEmail}
                  onChange={(e) => setCustomerEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full min-h-[42px] pl-10 pr-3.5 rounded-xl border border-[#E2DDD3] bg-white text-sm"
                />
              </div>
            </div>

            <div>
              <label htmlFor="cod-address" className="block text-xs font-medium text-[#4A463F] mb-1">
                Shipping Street Address *
              </label>
              <div className="relative">
                <MapPin className="w-4 h-4 text-[#787268] absolute left-3.5 top-3 pointer-events-none" />
                <textarea
                  id="cod-address"
                  rows={2}
                  required
                  value={deliveryAddress}
                  onChange={(e) => setDeliveryAddress(e.target.value)}
                  placeholder="House / Flat No., Street, Landmark..."
                  className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-[#E2DDD3] bg-white text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label htmlFor="cod-city" className="block text-xs font-medium text-[#4A463F] mb-1">
                  City *
                </label>
                <input
                  id="cod-city"
                  type="text"
                  required
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="w-full min-h-[42px] px-3 rounded-xl border border-[#E2DDD3] bg-white text-sm"
                />
              </div>
              <div>
                <label htmlFor="cod-state" className="block text-xs font-medium text-[#4A463F] mb-1">
                  State *
                </label>
                <input
                  id="cod-state"
                  type="text"
                  required
                  value={stateName}
                  onChange={(e) => setStateName(e.target.value)}
                  className="w-full min-h-[42px] px-3 rounded-xl border border-[#E2DDD3] bg-white text-sm"
                />
              </div>
              <div>
                <label htmlFor="cod-pincode" className="block text-xs font-medium text-[#4A463F] mb-1">
                  PIN Code *
                </label>
                <input
                  id="cod-pincode"
                  type="text"
                  required
                  pattern="[1-9][0-9]{5}"
                  maxLength={6}
                  title="Enter a valid 6-digit Indian PIN code"
                  value={pincode}
                  onChange={(e) => setPincode(e.target.value)}
                  className="w-full min-h-[42px] px-3 rounded-xl border border-[#E2DDD3] bg-white text-sm font-mono"
                />
              </div>
            </div>

            <div>
              <label htmlFor="cod-notes" className="block text-xs font-medium text-[#4A463F] mb-1">
                Delivery Instructions (optional)
              </label>
              <input
                id="cod-notes"
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Preferred delivery hours or landmark..."
                className="w-full min-h-[40px] px-3.5 rounded-xl border border-[#E2DDD3] bg-white text-sm"
              />
            </div>

            <div className="pt-2 flex items-center justify-end gap-3 border-t border-[#E2DDD3]">
              <button
                type="button"
                onClick={onClose}
                className="min-h-[44px] px-4 rounded-xl border border-[#E2DDD3] bg-white text-sm font-medium text-[#4A463F] hover:text-[#1A1917]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting || !inStock}
                className="min-h-[44px] px-6 rounded-xl bg-[#1F4E46] text-white text-sm font-semibold hover:bg-[#173B35] disabled:opacity-60 transition-colors inline-flex items-center gap-2"
              >
                <Banknote className="w-4 h-4" />
                <span>{submitting ? 'Placing COD Order...' : !inStock ? 'Out of Stock' : `Confirm COD Order · ₹${totalPayable}`}</span>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
