import React, { useMemo, useState } from 'react';
import { Clock, CreditCard, Minus, Plus, ShoppingBag, Trash2, WifiOff, X } from 'lucide-react';
import { formatEtb, type LangCode } from '../lib/ethiopianCalendar';
import {
  calculateDeliveryFee,
  calculateOrderTotals,
  type DeliveryMethod,
  type PaymentProvider,
} from '../lib/payments';
import type { QueuedOfflineOrder } from '../lib/offlineStore';
import { COPY } from '../lib/i18n';
import type { CartItem, LocationItem, UserProfile } from '../lib/types';

interface CartCheckoutDrawerProps {
  open: boolean;
  onClose: () => void;
  lang: LangCode;
  items: CartItem[];
  locations: LocationItem[];
  selectedCity: string;
  initialAffiliateCode: string;
  initialResellerCode?: string;
  resellerInfo?: {
    shareCode: string;
    listingId: number;
    markupEtb: number;
  } | null;
  token: string | null;
  currentUser: UserProfile | null;
  isOnline: boolean;
  queuedOrdersCount?: number;
  onUpdateQty: (listingId: number, qty: number) => void;
  onRemoveItem: (listingId: number) => void;
  onClearCart: () => void;
  onQueueOfflineOrder: (order: QueuedOfflineOrder) => void;
  onRequireAuth: () => void;
  onOrderCompleted: () => void;
}

export const CartCheckoutDrawer: React.FC<CartCheckoutDrawerProps> = ({
  open,
  onClose,
  lang,
  items,
  locations,
  selectedCity,
  initialAffiliateCode,
  initialResellerCode = '',
  resellerInfo = null,
  token,
  currentUser,
  isOnline,
  queuedOrdersCount = 0,
  onUpdateQty,
  onRemoveItem,
  onClearCart,
  onQueueOfflineOrder,
  onRequireAuth,
  onOrderCompleted,
}) => {
  const t = COPY[lang];
  const [deliveryMethod, setDeliveryMethod] = useState<DeliveryMethod>('courier');
  const [deliveryCity, setDeliveryCity] = useState(selectedCity);
  const [deliveryAddress, setDeliveryAddress] = useState('Bole Sub-city, Woreda 03');
  const [provider, setProvider] = useState<PaymentProvider>('telebirr');
  const [receiptRef, setReceiptRef] = useState('');
  const [affiliateCode, setAffiliateCode] = useState(initialAffiliateCode);
  const [resellerCode, setResellerCode] = useState(initialResellerCode);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [queuedNotice, setQueuedNotice] = useState<string | null>(null);
  const [confirmed, setConfirmed] = useState<{
    orderNumber: string;
    invoiceNumber: string;
    totalEtb: number;
    mode: string;
    status: string;
  } | null>(null);

  const uniqueCities = useMemo(() => {
    const seen = new Set<string>();
    return locations.filter((l) => {
      if (seen.has(l.cityEn)) return false;
      seen.add(l.cityEn);
      return true;
    });
  }, [locations]);

  const subtotalEtb = useMemo(
    () =>
      items.reduce((sum, ci) => {
        const baseUnit = ci.listing.discountPriceEtb ?? ci.listing.priceEtb;
        const markup =
          resellerInfo &&
          resellerCode.trim().toUpperCase() === resellerInfo.shareCode.toUpperCase() &&
          resellerInfo.listingId === ci.listing.id
            ? resellerInfo.markupEtb
            : 0;
        return sum + (baseUnit + markup) * ci.quantity;
      }, 0),
    [items, resellerInfo, resellerCode]
  );

  const allDigital = items.length > 0 && items.every((ci) => ci.listing.listingType === 'digital');
  const firstSellerCity = items.find((ci) => ci.listing.listingType !== 'digital')?.listing.cityName || deliveryCity;
  const deliveryFee = items.length > 0 ? calculateDeliveryFee(deliveryMethod, firstSellerCity, deliveryCity, allDigital) : 0;
  const totals = calculateOrderTotals(subtotalEtb, deliveryFee);

  if (!open) return null;

  const saveToOfflineQueue = (orderIdempotencyKey: string) => {
    const queued: QueuedOfflineOrder = {
      id: `off-${Date.now()}`,
      idempotencyKey: orderIdempotencyKey,
      items: items.map((i) => ({ listingId: i.listing.id, quantity: i.quantity })),
      deliveryMethod,
      deliveryCity,
      deliveryAddress,
      provider,
      receiptRef: provider === 'bank_transfer' ? receiptRef : undefined,
      affiliateCode: affiliateCode.trim() || undefined,
      totalEtb: totals.totalEtb,
      createdAt: new Date().toISOString(),
    };
    onQueueOfflineOrder(queued);
    onClearCart();
    setQueuedNotice(
      lang === 'am'
        ? 'ከመስመር ውጭ ነዎት። ትዕዛዝዎ በመሳሪያዎ ላይ ተቀምጧል፤ ኢንተርኔት ሲመለስ በራስ-ሰር ይላካል።'
        : 'You are offline. Your order is saved and will be sent automatically once your connection returns'
    );
  };

  const handleCheckout = async (e: React.FormEvent) => {
    e.preventDefault();
    const idempotencyKey = `web-${currentUser?.id ?? 'guest'}-${items
      .map((i) => `${i.listing.id}x${i.quantity}`)
      .join('_')}-${Date.now()}`;

    if (!isOnline || (typeof navigator !== 'undefined' && !navigator.onLine)) {
      setError(null);
      saveToOfflineQueue(idempotencyKey);
      return;
    }

    if (!token || !currentUser) {
      onRequireAuth();
      return;
    }

    setBusy(true);
    setError(null);
    setQueuedNotice(null);
    try {
      const res = await fetch('/api/orders/checkout', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          items: items.map((i) => ({ listingId: i.listing.id, quantity: i.quantity })),
          deliveryMethod,
          deliveryCity,
          deliveryAddress,
          provider,
          receiptRef: provider === 'bank_transfer' ? receiptRef : undefined,
          affiliateCode: affiliateCode.trim() || undefined,
          resellerCode: resellerCode.trim() || undefined,
          idempotencyKey,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Checkout failed.');
      setConfirmed({
        orderNumber: data.order.orderNumber,
        invoiceNumber: data.payment.invoiceNumber,
        totalEtb: data.order.totalEtb,
        mode: data.adapter?.mode || data.payment.mode,
        status: data.order.status,
      });
      onClearCart();
      onOrderCompleted();
    } catch (err) {
      const isNetworkFailure =
        err instanceof TypeError ||
        (typeof navigator !== 'undefined' && !navigator.onLine);
      if (isNetworkFailure) {
        saveToOfflineQueue(idempotencyKey);
      } else {
        setError(err instanceof Error ? err.message : 'Checkout error.');
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="cart-drawer-title"
      className="fixed inset-0 z-50 flex justify-end bg-black/50"
    >
      <div className="w-full max-w-md bg-white dark:bg-neutral-900 h-full flex flex-col border-l border-neutral-200 dark:border-neutral-800">
        <div className="px-5 py-4 border-b border-neutral-200 dark:border-neutral-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ShoppingBag className="w-4 h-4 text-[var(--brand-primary)]" aria-hidden="true" />
            <h2 id="cart-drawer-title" className="text-base font-semibold">
              {t.cartLabel} ({items.reduce((s, i) => s + i.quantity, 0)})
            </h2>
          </div>
          <button
            type="button"
            onClick={() => {
              setConfirmed(null);
              setQueuedNotice(null);
              onClose();
            }}
            aria-label={lang === 'am' ? 'ጋሪውን ዝጋ' : 'Close cart drawer'}
            className="p-1.5 rounded-md hover:bg-neutral-100 dark:hover:bg-neutral-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {!isOnline && (
            <div className="rounded-md border border-amber-300 bg-amber-50 dark:bg-amber-950/40 dark:border-amber-800 p-3 text-xs text-amber-900 dark:text-amber-200 flex items-start gap-2">
              <WifiOff className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>
                {lang === 'am'
                  ? 'ከመስመር ውጭ ነዎት — ጋሪዎ ተቀምጧል። ትዕዛዝ ሲያስገቡ ኢንተርኔት እስኪመለስ በወረፋ ይቀመጣል።'
                  : 'Offline mode — Your cart is saved locally. Submitting checkout queues your order to auto-sync once online.'}
              </span>
            </div>
          )}

          {queuedOrdersCount > 0 && !queuedNotice && (
            <div className="rounded-md border border-blue-200 bg-blue-50 dark:bg-blue-950/35 dark:border-blue-800 p-3 text-xs text-blue-900 dark:text-blue-200 flex items-center gap-2">
              <Clock className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>
                {lang === 'am'
                  ? `${queuedOrdersCount} ከመስመር ውጭ የተቀመጠ ትዕዛዝ ኢንተርኔት ሲመለስ ለመላክ በመጠበቅ ላይ ነው።`
                  : `${queuedOrdersCount} offline order(s) queued to send automatically once online.`}
              </span>
            </div>
          )}

          {error && (
            <div role="alert" className="rounded-md border border-red-300 bg-red-50 dark:bg-red-950/40 dark:border-red-900 p-3 text-xs text-red-800 dark:text-red-200">
              {error}
            </div>
          )}

          {queuedNotice ? (
            <div
              role="status"
              className="rounded-lg border border-amber-300 bg-amber-50 dark:border-amber-800 dark:bg-amber-950/40 p-5 space-y-3 text-xs"
            >
              <div className="flex items-center gap-2 text-sm font-bold text-amber-900 dark:text-amber-200">
                <Clock className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{lang === 'am' ? 'ትዕዛዝ በመጠበቅ ወረፋ ተቀምጧል' : 'Order Saved in Offline Queue'}</span>
              </div>
              <p className="text-amber-900 dark:text-amber-100 leading-relaxed">{queuedNotice}</p>
              <button
                type="button"
                onClick={() => {
                  setQueuedNotice(null);
                  onClose();
                }}
                className="rounded-md bg-[var(--brand-primary)] text-white px-4 py-2 text-xs font-medium"
              >
                {lang === 'am' ? 'እሺ / ዝጋ' : 'Done'}
              </button>
            </div>
          ) : confirmed ? (
            <div className="rounded-lg border border-emerald-300 bg-emerald-50 dark:border-emerald-800 dark:bg-emerald-950/40 p-5 space-y-2.5 text-xs">
              <div className="text-sm font-bold text-emerald-900 dark:text-emerald-200">
                {lang === 'am' ? 'ትዕዛዝዎ እና ደረሰኝዎ ተረጋግጧል!' : 'Order & VAT Invoice Recorded!'}
              </div>
              <div className="font-mono">Order: {confirmed.orderNumber}</div>
              <div className="font-mono">Invoice: {confirmed.invoiceNumber}</div>
              <div className="font-mono">
                Total (inc. 15% VAT): {formatEtb(confirmed.totalEtb, lang)}
              </div>
              <div>
                Status: <span className="font-semibold">{confirmed.status}</span> ({confirmed.mode})
              </div>
              <button
                type="button"
                onClick={() => {
                  setConfirmed(null);
                  onClose();
                }}
                className="mt-2 rounded-md bg-[var(--brand-primary)] text-white px-4 py-2 text-xs font-medium"
              >
                {lang === 'am' ? 'ወደ ዳሽቦርድ / ገበያ' : 'Done'}
              </button>
            </div>
          ) : items.length === 0 ? (
            <p className="text-sm text-neutral-500 text-center py-12">
              {lang === 'am' ? 'ጋሪዎ ባዶ ነው። ምርቶችን ወይም ዲጂታል እቃዎችን ይምረጡ።' : 'Your cart is empty.'}
            </p>
          ) : (
            <>
              <div className="divide-y divide-neutral-200 dark:divide-neutral-800">
                {items.map((ci) => {
                  const unit = ci.listing.discountPriceEtb ?? ci.listing.priceEtb;
                  return (
                    <div key={ci.listing.id} className="py-3 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="text-xs font-semibold truncate">
                          {lang === 'am' ? ci.listing.titleAm : ci.listing.titleEn}
                        </div>
                        <div className="text-[11px] text-neutral-500 font-mono tabular-nums mt-0.5">
                          {formatEtb(unit, lang)} · {ci.listing.listingType}
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => onUpdateQty(ci.listing.id, ci.quantity - 1)}
                          aria-label="Decrease quantity"
                          className="p-1 rounded border border-neutral-300 dark:border-neutral-700"
                        >
                          <Minus className="w-3 h-3" />
                        </button>
                        <span className="w-6 text-center text-xs font-mono tabular-nums">{ci.quantity}</span>
                        <button
                          type="button"
                          onClick={() => onUpdateQty(ci.listing.id, ci.quantity + 1)}
                          aria-label="Increase quantity"
                          className="p-1 rounded border border-neutral-300 dark:border-neutral-700"
                        >
                          <Plus className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onRemoveItem(ci.listing.id)}
                          aria-label="Remove item"
                          className="p-1 rounded text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              <form onSubmit={handleCheckout} className="space-y-3 pt-3 border-t border-neutral-200 dark:border-neutral-800">
                {!allDigital && (
                  <>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label htmlFor="chk-delivery-method" className="block text-[11px] font-medium mb-1">
                          {lang === 'am' ? 'የመላኪያ መንገድ' : 'Delivery Method'}
                        </label>
                        <select
                          id="chk-delivery-method"
                          value={deliveryMethod}
                          onChange={(e) => setDeliveryMethod(e.target.value as DeliveryMethod)}
                          className="w-full rounded border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-950 px-2.5 py-1.5 text-xs"
                        >
                          <option value="courier">{lang === 'am' ? 'ከተማ መላኪያ (Courier)' : 'City Courier'}</option>
                          <option value="pickup">{lang === 'am' ? 'ከሱቅ መውሰድ (Pickup)' : 'Store Pickup (Free)'}</option>
                          <option value="regional_cargo">{lang === 'am' ? 'ክልላዊ ካርጎ' : 'Regional Cargo'}</option>
                        </select>
                      </div>
                      <div>
                        <label htmlFor="chk-delivery-city" className="block text-[11px] font-medium mb-1">
                          {lang === 'am' ? 'መድረሻ ከተማ' : 'Destination City'}
                        </label>
                        <select
                          id="chk-delivery-city"
                          value={deliveryCity}
                          onChange={(e) => setDeliveryCity(e.target.value)}
                          className="w-full rounded border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-950 px-2.5 py-1.5 text-xs"
                        >
                          {uniqueCities.map((l) => (
                            <option key={l.code} value={l.cityEn}>
                              {lang === 'am' ? l.cityAm : l.cityEn}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                    <div>
                      <label htmlFor="chk-address" className="block text-[11px] font-medium mb-1">
                        {lang === 'am' ? 'ዝርዝር አድራሻ' : 'Street / Woreda Address'}
                      </label>
                      <input
                        id="chk-address"
                        type="text"
                        required
                        value={deliveryAddress}
                        onChange={(e) => setDeliveryAddress(e.target.value)}
                        className="w-full rounded border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-950 px-2.5 py-1.5 text-xs"
                      />
                    </div>
                  </>
                )}

                <div>
                  <span className="block text-[11px] font-medium mb-1.5">
                    {lang === 'am' ? 'የኢትዮጵያ የክፍያ አማራጭ ይምረጡ' : 'Ethiopian Payment Method'}
                  </span>
                  <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label={lang === 'am' ? 'የክፍያ አማራጭ' : 'Payment Provider'}>
                    {(
                      [
                        {
                          id: 'telebirr' as const,
                          titleAm: 'Telebirr',
                          titleEn: 'Telebirr',
                          subAm: 'ፈጣን የሞባይል ገንዘብ',
                          subEn: 'Instant mobile wallet',
                        },
                        {
                          id: 'cbe_birr' as const,
                          titleAm: 'CBE Birr',
                          titleEn: 'CBE Birr',
                          subAm: 'ንግድ ባንክ ሞባይል',
                          subEn: 'Commercial Bank mobile',
                        },
                        {
                          id: 'chapa' as const,
                          titleAm: 'Chapa',
                          titleEn: 'Chapa',
                          subAm: 'ብሔራዊ የክፍያ ጌትዌይ',
                          subEn: 'ETB local gateway',
                        },
                        {
                          id: 'cod' as const,
                          titleAm: 'ሲደርስ ክፍያ (COD)',
                          titleEn: 'Cash on Delivery (COD)',
                          subAm: 'እቃው ሲደርስ ይክፈሉ',
                          subEn: 'Pay courier on arrival',
                        },
                        {
                          id: 'bank_transfer' as const,
                          titleAm: 'የባንክ ዝውውር',
                          titleEn: 'Bank Transfer',
                          subAm: 'ደረሰኝ ቁጥር ያስገቡ',
                          subEn: 'Manual ref verification',
                        },
                      ] as const
                    ).map((opt) => {
                      const active = provider === opt.id;
                      const disabledCod = opt.id === 'cod' && allDigital;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          role="radio"
                          aria-checked={active}
                          disabled={disabledCod}
                          onClick={() => setProvider(opt.id)}
                          className={`rounded-md border p-2.5 text-left transition-colors ${
                            opt.id === 'bank_transfer' ? 'col-span-2' : ''
                          } ${
                            active
                              ? 'border-[var(--brand-primary)] bg-blue-50 dark:bg-blue-950/35 ring-1 ring-[var(--brand-primary)]'
                              : 'border-neutral-200 dark:border-neutral-700 hover:bg-neutral-50 dark:hover:bg-neutral-800/60'
                          } ${disabledCod ? 'opacity-45 cursor-not-allowed' : ''}`}
                        >
                          <div className="text-xs font-bold text-neutral-900 dark:text-white">
                            {lang === 'am' ? opt.titleAm : opt.titleEn}
                          </div>
                          <div className="text-[10px] text-neutral-500 dark:text-neutral-400 mt-0.5">
                            {lang === 'am' ? opt.subAm : opt.subEn}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {provider === 'bank_transfer' && (
                  <div>
                    <label htmlFor="chk-receipt" className="block text-[11px] font-medium mb-1">
                      {lang === 'am' ? 'የባንክ ደረሰኝ ቁጥር *' : 'Bank Transfer Receipt Reference *'}
                    </label>
                    <input
                      id="chk-receipt"
                      type="text"
                      required
                      value={receiptRef}
                      onChange={(e) => setReceiptRef(e.target.value)}
                      placeholder="FT26337..."
                      className="w-full rounded border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-950 px-2.5 py-1.5 text-xs font-mono"
                    />
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <div>
                    <label htmlFor="chk-aff" className="block text-[11px] font-medium mb-1">
                      {lang === 'am' ? 'የአፊሊየት ኮድ (አማራጭ)' : 'Affiliate Code (Optional)'}
                    </label>
                    <input
                      id="chk-aff"
                      type="text"
                      value={affiliateCode}
                      onChange={(e) => setAffiliateCode(e.target.value)}
                      placeholder="AFF-..."
                      className="w-full rounded border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-950 px-2.5 py-1.5 text-xs font-mono"
                    />
                  </div>
                  <div>
                    <label htmlFor="chk-resell" className="block text-[11px] font-medium mb-1">
                      {lang === 'am' ? 'የዳግም ሽያጭ ኮድ (አማራጭ)' : 'Reseller Code (Optional)'}
                    </label>
                    <input
                      id="chk-resell"
                      type="text"
                      value={resellerCode}
                      onChange={(e) => setResellerCode(e.target.value)}
                      placeholder="RSL-..."
                      className="w-full rounded border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-950 px-2.5 py-1.5 text-xs font-mono"
                    />
                  </div>
                </div>

                {/* Live VAT 15% & ETB Breakdown */}
                <div className="rounded-md bg-neutral-50 dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 p-3 space-y-1 text-xs font-mono tabular-nums">
                  <div className="flex justify-between">
                    <span>{lang === 'am' ? 'ንዑስ ድምር' : 'Subtotal'}</span>
                    <span>{formatEtb(totals.subtotalEtb, lang)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>{lang === 'am' ? 'መላኪያ' : 'Delivery'}</span>
                    <span>{formatEtb(totals.deliveryFeeEtb, lang)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>VAT (15%)</span>
                    <span>{formatEtb(totals.vatEtb, lang)}</span>
                  </div>
                  <div className="flex justify-between font-bold text-sm pt-1 border-t border-neutral-200 dark:border-neutral-800">
                    <span>{lang === 'am' ? 'ጠቅላላ ክፍያ' : 'Total'}</span>
                    <span>{formatEtb(totals.totalEtb, lang)}</span>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={busy}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-md bg-[var(--brand-primary)] text-white py-2.5 text-xs font-medium hover:opacity-95"
                >
                  <CreditCard className="w-4 h-4" aria-hidden="true" />
                  <span>
                    {!isOnline
                      ? lang === 'am'
                        ? 'ትዕዛዝ ከመስመር ውጭ አስቀምጥ'
                        : 'Save Order Offline'
                      : currentUser
                      ? lang === 'am'
                        ? 'ትዕዛዝ አረጋግጥ እና ክፈል'
                        : 'Place Order & Pay'
                      : lang === 'am'
                      ? 'ለመክፈል ይግቡ'
                      : 'Sign In to Checkout'}
                  </span>
                </button>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
