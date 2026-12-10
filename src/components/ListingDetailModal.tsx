import React, { useCallback, useEffect, useState } from 'react';
import {
  Building2,
  Flag,
  Heart,
  Link2,
  Lock,
  MessageSquare,
  PhoneCall,
  Scale,
  ShieldCheck,
  ShoppingCart,
  Star,
  Unlock,
  X,
} from 'lucide-react';
import { formatDateLocalized, formatEtb, type CalendarMode, type LangCode } from '../lib/ethiopianCalendar';
import { COPY } from '../lib/i18n';
import type { ListingItem, ReviewItem, UserProfile } from '../lib/types';

interface ListingDetailModalProps {
  listing: ListingItem | null;
  onClose: () => void;
  lang: LangCode;
  calendar: CalendarMode;
  lowDataMode: boolean;
  token: string | null;
  currentUser: UserProfile | null;
  isWishlisted: boolean;
  isCompared: boolean;
  onToggleWishlist: (listingId: number) => void;
  onToggleCompare: (listing: ListingItem) => void;
  onAddToCart: (listing: ListingItem, qty: number) => void;
  onOpenEarnHub?: () => void;
  onRequireAuth: () => void;
}

export const ListingDetailModal: React.FC<ListingDetailModalProps> = ({
  listing,
  onClose,
  lang,
  calendar,
  lowDataMode,
  token,
  currentUser,
  isWishlisted,
  isCompared,
  onToggleWishlist,
  onToggleCompare,
  onAddToCart,
  onOpenEarnHub,
  onRequireAuth,
}) => {
  const t = COPY[lang];
  const [reviews, setReviews] = useState<ReviewItem[]>([]);
  const [sellerInfo, setSellerInfo] = useState<{
    sellerName: string;
    displayPhone: string;
    phoneRevealed: boolean;
    isVerified: boolean;
  } | null>(null);
  const [qty, setQty] = useState(1);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  // Rental request state
  const [startDate, setStartDate] = useState('2026-12-15');
  const [endDate, setEndDate] = useState('2027-06-15');
  const [visitDate, setVisitDate] = useState('2026-12-10 10:00');
  const [rentalNotes, setRentalNotes] = useState('');

  // Review state
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');

  // Seller message & report state
  const [chatBody, setChatBody] = useState('');
  const [reportOpen, setReportOpen] = useState(false);
  const [reportType, setReportType] = useState<'listing_report' | 'copyright'>('listing_report');
  const [reportReason, setReportReason] = useState('');

  const loadDetails = useCallback(async () => {
    if (!listing) return;
    try {
      const headers: Record<string, string> = {};
      if (token) headers.Authorization = `Bearer ${token}`;
      const res = await fetch(`/api/listings/${listing.id}`, { headers });
      if (res.ok) {
        const data = await res.json();
        setReviews(data.reviews ?? []);
        setSellerInfo(data.sellerInfo ?? null);
      }
    } catch {
      // ignore transient
    }
  }, [listing, token]);

  useEffect(() => {
    setFeedback(null);
    setQty(1);
    setReportOpen(false);
    loadDetails();
  }, [listing, loadDetails]);

  if (!listing) return null;

  const activePrice = listing.discountPriceEtb ?? listing.priceEtb;

  const handleRentalBooking = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) {
      onRequireAuth();
      return;
    }
    setBusy(true);
    setFeedback(null);
    try {
      const res = await fetch(`/api/rentals/${listing.id}/book`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          startDate,
          endDate,
          visitRequestedAt: visitDate,
          notes: rentalNotes,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Booking failed.');
      setFeedback({
        type: 'ok',
        text:
          lang === 'am'
            ? `የኪራይ ጥያቄ #${data.booking.id} ተልኳል። በዳሽቦርድ ውስጥ መከታተል ይችላሉ።`
            : `Rental booking #${data.booking.id} submitted. Track status in your dashboard.`,
      });
      setRentalNotes('');
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof Error ? err.message : 'Failed.' });
    } finally {
      setBusy(false);
    }
  };

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) {
      onRequireAuth();
      return;
    }
    setBusy(true);
    setFeedback(null);
    try {
      const res = await fetch(`/api/listings/${listing.id}/reviews`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ rating, comment }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Review failed.');
      setComment('');
      await loadDetails();
      setFeedback({
        type: 'ok',
        text: lang === 'am' ? 'ግምገማዎ ተመዝግቧል።' : 'Verified purchase review submitted.',
      });
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof Error ? err.message : 'Review failed.' });
    } finally {
      setBusy(false);
    }
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) {
      onRequireAuth();
      return;
    }
    if (!chatBody.trim()) return;
    setBusy(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/messages', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          recipientId: listing.ownerId,
          listingId: listing.id,
          body: chatBody,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Message failed.');
      setChatBody('');
      setFeedback({
        type: 'ok',
        text: lang === 'am' ? 'መልዕክትዎ ለሻጩ ተልኳል።' : 'Message sent to seller.',
      });
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof Error ? err.message : 'Failed.' });
    } finally {
      setBusy(false);
    }
  };

  const handleSubmitReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) {
      onRequireAuth();
      return;
    }
    setBusy(true);
    try {
      const res = await fetch('/api/support/tickets', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          ticketType: reportType,
          targetListingId: listing.id,
          subject: `${reportType === 'copyright' ? 'Copyright Takedown' : 'Listing Report'}: ${listing.titleEn}`,
          description: reportReason,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Report failed.');
      setReportOpen(false);
      setReportReason('');
      setFeedback({
        type: 'ok',
        text:
          lang === 'am'
            ? `የድጋፍ/ቅሬታ ቲኬት #${data.ticket.id} ተከፍቷል።`
            : `Support ticket #${data.ticket.id} logged for moderation.`,
      });
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof Error ? err.message : 'Failed.' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="listing-detail-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 overflow-y-auto"
    >
      <div className="w-full max-w-3xl rounded-lg bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 my-8 overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-neutral-200 dark:border-neutral-800">
          <div className="text-xs text-neutral-500 flex flex-wrap items-center gap-2">
            <span>
              {listing.cityName}
              {listing.subCityName ? ` · ${listing.subCityName}` : ''}
              {listing.neighborhood ? ` · ${listing.neighborhood}` : ''}
            </span>
            <span aria-hidden="true">·</span>
            <span>{listing.category}</span>
            {listing.isVerifiedSeller && (
              <>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400">
                  <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                  {t.verifiedSeller}
                </span>
              </>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={lang === 'am' ? 'ዝጋ' : 'Close listing modal'}
            className="p-1.5 rounded-md hover:bg-neutral-100 dark:hover:bg-neutral-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 max-h-[78vh] overflow-y-auto space-y-6">
          {feedback && (
            <div
              role="status"
              className={`rounded-md border px-3 py-2 text-xs ${
                feedback.type === 'ok'
                  ? 'border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200'
                  : 'border-red-300 bg-red-50 text-red-900 dark:border-red-800 dark:bg-red-950/40 dark:text-red-200'
              }`}
            >
              {feedback.text}
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
            <div className="md:col-span-5">
              {!lowDataMode && listing.imageUrl ? (
                <img
                  src={listing.imageUrl}
                  alt={lang === 'am' ? listing.titleAm : listing.titleEn}
                  loading="lazy"
                  decoding="async"
                  referrerPolicy="no-referrer"
                  className="w-full h-56 object-cover rounded-lg border border-neutral-200 dark:border-neutral-800"
                />
              ) : (
                <div className="w-full h-56 rounded-lg bg-[#F2ECE1] dark:bg-neutral-800 p-4 flex flex-col justify-between">
                  <span className="text-xs font-mono text-neutral-500">{listing.listingType.toUpperCase()}</span>
                  <span className="font-semibold">{lang === 'am' ? listing.titleAm : listing.titleEn}</span>
                </div>
              )}

              <div className="mt-3 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => (token ? onToggleWishlist(listing.id) : onRequireAuth())}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border text-xs font-medium ${
                    isWishlisted
                      ? 'border-red-300 bg-red-50 text-red-700 dark:border-red-800 dark:bg-red-950/40'
                      : 'border-neutral-300 dark:border-neutral-700'
                  }`}
                >
                  <Heart className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{t.wishlistLabel}</span>
                </button>
                <button
                  type="button"
                  onClick={() => onToggleCompare(listing)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border text-xs font-medium ${
                    isCompared
                      ? 'border-[var(--brand-primary)] bg-emerald-50 text-[var(--brand-primary)] dark:bg-emerald-950/40'
                      : 'border-neutral-300 dark:border-neutral-700'
                  }`}
                >
                  <Scale className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{t.compareLabel}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setReportOpen((v) => !v)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-neutral-300 dark:border-neutral-700 text-xs font-medium text-neutral-600 dark:text-neutral-300"
                >
                  <Flag className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{lang === 'am' ? 'ሪፖርት / ቅጂ መብት' : 'Report'}</span>
                </button>
              </div>
            </div>

            <div className="md:col-span-7 space-y-3">
              <h2 id="listing-detail-title" className="text-xl font-bold">
                {lang === 'am' ? listing.titleAm : listing.titleEn}
              </h2>
              <p className="text-sm text-neutral-600 dark:text-neutral-300 leading-relaxed">
                {lang === 'am' ? listing.descriptionAm : listing.descriptionEn}
              </p>

              <div className="flex items-baseline gap-3">
                <span className="text-2xl font-bold font-mono tabular-nums text-[var(--brand-primary)] dark:text-emerald-400">
                  {formatEtb(activePrice, lang)}
                  {listing.listingType === 'rental' && listing.rentalPeriod
                    ? ` / ${listing.rentalPeriod}`
                    : ''}
                </span>
                {listing.discountPriceEtb && (
                  <span className="text-sm line-through text-neutral-400 font-mono tabular-nums">
                    {formatEtb(listing.priceEtb, lang)}
                  </span>
                )}
              </div>

              <div className="text-xs text-neutral-600 dark:text-neutral-400 grid grid-cols-2 gap-2 pt-2 border-t border-neutral-200 dark:border-neutral-800">
                <div>
                  {lang === 'am' ? 'ሁኔታ:' : 'Condition:'}{' '}
                  <span className="font-medium">{listing.condition || 'new'}</span>
                </div>
                {listing.sku && (
                  <div>
                    SKU: <span className="font-mono">{listing.sku}</span>
                  </div>
                )}
                {listing.listingType !== 'rental' && (
                  <div>
                    {lang === 'am' ? 'ክምችት:' : 'Stock:'}{' '}
                    <span className="font-mono tabular-nums">{listing.stockQty ?? 10}</span>
                  </div>
                )}
                {listing.listingType === 'rental' && (
                  <div>
                    {lang === 'am' ? 'ዋስትና (Deposit):' : 'Deposit:'}{' '}
                    <span className="font-mono tabular-nums">
                      {formatEtb(listing.depositEtb ?? listing.priceEtb, lang)}
                    </span>
                  </div>
                )}
                {listing.listingType === 'digital' && (
                  <div className="col-span-2 font-mono text-[11px]">
                    {lang === 'am' ? 'ዲጂታል ፋይል:' : 'File:'} {listing.digitalFileName || 'digital-bundle.zip'} (
                    {listing.digitalMaxDownloads ?? 5} downloads)
                  </div>
                )}
                <div className="col-span-2">
                  {lang === 'am' ? 'የመመለሻ ፖሊሲ:' : 'Return Policy:'}{' '}
                  <span>{listing.returnPolicy || '7-day verified defect return'}</span>
                </div>
                {listing.affiliateEnabled && (
                  <div className="col-span-2 text-emerald-700 dark:text-emerald-400 flex flex-wrap items-center justify-between gap-2">
                    <span>
                      {lang === 'am'
                        ? `አፊሊየት ኮሚሽን: ${listing.affiliateCommissionPct ?? 5}%`
                        : `Affiliate Program Opt-in: ${listing.affiliateCommissionPct ?? 5}% commission`}
                    </span>
                    {onOpenEarnHub && (
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onOpenEarnHub();
                        }}
                        className="inline-flex items-center gap-1 font-bold text-[#1B56B5] dark:text-blue-400 hover:underline"
                      >
                        <Link2 className="w-3 h-3" aria-hidden="true" />
                        <span>{lang === 'am' ? 'በEarn Hub አጋራ / ዳግም ሽጥ' : 'Resell or Share via Earn Hub'}</span>
                      </button>
                    )}
                  </div>
                )}
              </div>

              {/* Hidden Vendor Phone Privacy Card */}
              <div
                data-testid="vendor-phone-privacy-card"
                className="rounded-md border border-blue-200 dark:border-blue-900 bg-blue-50/60 dark:bg-blue-950/30 p-3 flex items-center justify-between gap-3 text-xs"
              >
                <div className="min-w-0">
                  <div className="font-bold text-neutral-900 dark:text-white flex items-center gap-1.5">
                    {sellerInfo?.phoneRevealed ? (
                      <Unlock className="w-3.5 h-3.5 text-emerald-600 shrink-0" aria-hidden="true" />
                    ) : (
                      <Lock className="w-3.5 h-3.5 text-[#1B56B5] shrink-0" aria-hidden="true" />
                    )}
                    <span className="truncate">{sellerInfo?.sellerName || (lang === 'am' ? 'የተረጋገጠ ሻጭ' : 'Verified Shop')}</span>
                  </div>
                  <div className="text-[11px] text-neutral-600 dark:text-neutral-300 mt-0.5">
                    {sellerInfo?.phoneRevealed
                      ? lang === 'am'
                        ? 'ትዕዛዝ ስለተረጋገጠ ሙሉ ስልክ ቁጥር ተከፍቷል'
                        : 'Order/Booking confirmed — direct contact unlocked'
                      : lang === 'am'
                      ? 'ትዕዛዝ ከመረጋገጡ በፊት ስልክ ቁጥር ይደበቃል (በውስጥ ይነጋገሩ)'
                      : 'Phone hidden until order confirmation — use built-in chat below'}
                  </div>
                </div>
                <div className="inline-flex items-center gap-1.5 font-mono font-bold text-neutral-900 dark:text-white shrink-0 bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-700 rounded px-2.5 py-1.5">
                  <PhoneCall className="w-3.5 h-3.5 text-[#1B56B5]" aria-hidden="true" />
                  <span>{sellerInfo?.displayPhone || '+251 9** *** **'}</span>
                </div>
              </div>

              {/* Primary CTA: Add to Cart OR Rental Booking */}
              {listing.listingType === 'rental' ? (
                <form
                  onSubmit={handleRentalBooking}
                  className="rounded-md border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-950 p-3.5 space-y-2.5"
                >
                  <div className="flex items-center gap-1.5 text-xs font-semibold">
                    <Building2 className="w-4 h-4 text-[var(--brand-primary)]" aria-hidden="true" />
                    <span>{t.requestRentalBtn}</span>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label htmlFor="rent-start" className="block text-[11px] mb-0.5">
                        {lang === 'am' ? 'መጀመሪያ ቀን' : 'Start Date'}
                      </label>
                      <input
                        id="rent-start"
                        type="date"
                        required
                        value={startDate}
                        onChange={(e) => setStartDate(e.target.value)}
                        className="w-full rounded border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 px-2 py-1 text-xs"
                      />
                    </div>
                    <div>
                      <label htmlFor="rent-end" className="block text-[11px] mb-0.5">
                        {lang === 'am' ? 'መጨረሻ ቀን' : 'End Date'}
                      </label>
                      <input
                        id="rent-end"
                        type="date"
                        required
                        value={endDate}
                        onChange={(e) => setEndDate(e.target.value)}
                        className="w-full rounded border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 px-2 py-1 text-xs"
                      />
                    </div>
                  </div>
                  <input
                    type="text"
                    value={visitDate}
                    onChange={(e) => setVisitDate(e.target.value)}
                    placeholder={lang === 'am' ? 'የጉብኝት ቀን/ሰዓት' : 'Preferred viewing date/time'}
                    aria-label="Preferred viewing date"
                    className="w-full rounded border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 px-2 py-1.5 text-xs"
                  />
                  <input
                    type="text"
                    value={rentalNotes}
                    onChange={(e) => setRentalNotes(e.target.value)}
                    placeholder={lang === 'am' ? 'ተጨማሪ ማስታወሻ...' : 'Notes for landlord...'}
                    aria-label="Rental notes"
                    className="w-full rounded border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 px-2 py-1.5 text-xs"
                  />
                  <button
                    type="submit"
                    disabled={busy}
                    className="w-full rounded-md bg-[var(--brand-primary)] text-white py-2 text-xs font-medium"
                  >
                    {t.requestRentalBtn}
                  </button>
                </form>
              ) : (
                <div className="flex items-center gap-3 pt-2">
                  <label htmlFor="detail-qty" className="sr-only">
                    Quantity
                  </label>
                  <input
                    id="detail-qty"
                    type="number"
                    min={1}
                    max={Math.max(1, listing.stockQty ?? 20)}
                    value={qty}
                    onChange={(e) => setQty(Math.max(1, Number(e.target.value) || 1))}
                    className="w-20 rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-950 px-3 py-2 text-sm font-mono tabular-nums"
                  />
                  <button
                    type="button"
                    disabled={(listing.stockQty ?? 1) <= 0}
                    onClick={() => {
                      onAddToCart(listing, qty);
                      onClose();
                    }}
                    className="flex-1 inline-flex items-center justify-center gap-2 rounded-md bg-[var(--brand-primary)] text-white px-4 py-2.5 text-xs font-medium hover:opacity-95"
                  >
                    <ShoppingCart className="w-4 h-4" aria-hidden="true" />
                    <span>{t.addToCartBtn}</span>
                  </button>
                </div>
              )}
            </div>
          </div>

          {reportOpen && (
            <form
              onSubmit={handleSubmitReport}
              className="rounded-md border border-amber-300 dark:border-amber-800 bg-amber-50/60 dark:bg-amber-950/30 p-4 space-y-2.5"
            >
              <div className="text-xs font-semibold">
                {lang === 'am' ? 'ይዘት ሪፖርት ወይም የቅጂ መብት ጥሰት አቤቱታ' : 'Report Listing or Copyright Infringement'}
              </div>
              <div className="flex flex-col sm:flex-row gap-2">
                <select
                  value={reportType}
                  onChange={(e) => setReportType(e.target.value as 'listing_report' | 'copyright')}
                  aria-label="Report type"
                  className="rounded border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 px-2.5 py-1.5 text-xs"
                >
                  <option value="listing_report">{lang === 'am' ? 'የፖስት ሪፖርት' : 'Listing Violation'}</option>
                  <option value="copyright">{lang === 'am' ? 'የቅጂ መብት (Copyright)' : 'Copyright Takedown'}</option>
                </select>
                <input
                  type="text"
                  required
                  value={reportReason}
                  onChange={(e) => setReportReason(e.target.value)}
                  placeholder={lang === 'am' ? 'ምክንያቱን ይግለጹ...' : 'Describe issue or copyright claim...'}
                  className="flex-1 rounded border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 px-2.5 py-1.5 text-xs"
                />
                <button
                  type="submit"
                  disabled={busy}
                  className="rounded bg-amber-700 text-white px-3 py-1.5 text-xs font-medium"
                >
                  {lang === 'am' ? 'ላክ' : 'Submit'}
                </button>
              </div>
            </form>
          )}

          {/* Buyer-Seller Direct Messaging + Verified Reviews */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-4 border-t border-neutral-200 dark:border-neutral-800">
            <form onSubmit={handleSendMessage} className="space-y-2.5">
              <div className="flex items-center gap-1.5 text-xs font-semibold">
                <MessageSquare className="w-4 h-4 text-[var(--brand-primary)]" aria-hidden="true" />
                <span>{lang === 'am' ? 'ለሻጩ / አከራዩ መልዕክት ላክ' : 'Message Seller / Landlord'}</span>
              </div>
              <textarea
                rows={2}
                value={chatBody}
                onChange={(e) => setChatBody(e.target.value)}
                placeholder={lang === 'am' ? 'ስለ ምርቱ ወይም መላኪያ ይጠይቁ...' : 'Ask about availability, specs, or viewing...'}
                className="w-full rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-950 px-3 py-2 text-xs"
              />
              <button
                type="submit"
                disabled={busy}
                className="rounded-md border border-neutral-300 dark:border-neutral-700 px-3 py-1.5 text-xs font-medium hover:bg-neutral-100 dark:hover:bg-neutral-800"
              >
                {currentUser
                  ? lang === 'am'
                    ? 'መልዕክት ላክ'
                    : 'Send Message'
                  : lang === 'am'
                  ? 'ለመላክ ይግቡ'
                  : 'Sign In to Message'}
              </button>
            </form>

            <div className="space-y-3">
              <div className="flex items-center gap-1.5 text-xs font-semibold">
                <Star className="w-4 h-4 text-amber-500" aria-hidden="true" />
                <span>
                  {lang === 'am' ? `የተረጋገጡ ግምገማዎች (${reviews.length})` : `Verified Reviews (${reviews.length})`}
                </span>
              </div>
              {reviews.length === 0 ? (
                <p className="text-xs text-neutral-500">
                  {lang === 'am' ? 'ገና ግምገማ የለም።' : 'No verified reviews yet.'}
                </p>
              ) : (
                <div className="space-y-2 max-h-32 overflow-y-auto">
                  {reviews.map((r) => (
                    <div key={r.id} className="rounded border border-neutral-200 dark:border-neutral-800 p-2 text-xs">
                      <div className="flex justify-between font-medium">
                        <span>{r.authorName}</span>
                        <span className="font-mono">{r.rating}/5</span>
                      </div>
                      <p className="text-neutral-600 dark:text-neutral-400 mt-0.5">{r.comment}</p>
                      <div className="text-[10px] text-neutral-400 mt-0.5">
                        {formatDateLocalized(r.createdAt, calendar, lang)}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <form onSubmit={handleReviewSubmit} className="flex gap-2">
                <select
                  value={rating}
                  onChange={(e) => setRating(Number(e.target.value))}
                  aria-label="Review rating"
                  className="rounded border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-950 px-2 py-1 text-xs"
                >
                  {[5, 4, 3, 2, 1].map((n) => (
                    <option key={n} value={n}>
                      {n} ★
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  placeholder={lang === 'am' ? 'የገዢ ግምገማ...' : 'Verified buyer review...'}
                  className="flex-1 rounded border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-950 px-2.5 py-1 text-xs"
                />
                <button
                  type="submit"
                  disabled={busy || !comment.trim()}
                  className="rounded bg-[var(--brand-primary)] text-white px-3 py-1 text-xs font-medium"
                >
                  {lang === 'am' ? 'አስገባ' : 'Post'}
                </button>
              </form>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
