import React, { useCallback, useEffect, useState } from 'react';
import {
  BarChart3,
  Copy,
  Link2,
  Megaphone,
  PackageCheck,
  RefreshCw,
  Share2,
  ShieldAlert,
} from 'lucide-react';
import { formatEtb, type LangCode } from '../lib/ethiopianCalendar';
import type {
  AdCampaignItem,
  AffiliateState,
  LocationItem,
  PackageItem,
  RentalBookingRow,
  SellerOrderRow,
  SocialState,
  SubscriptionRow,
  SupportTicketItem,
  UserProfile,
} from '../lib/types';

interface BusinessWorkspacePanelsProps {
  token: string;
  user: UserProfile;
  lang: LangCode;
  locations: LocationItem[];
  onFeedback: (fb: { type: 'ok' | 'err'; text: string }) => void;
}

export const BusinessWorkspacePanels: React.FC<BusinessWorkspacePanelsProps> = ({
  token,
  user,
  lang,
  locations,
  onFeedback,
}) => {
  const [packagesList, setPackagesList] = useState<PackageItem[]>([]);
  const [subscriptions, setSubscriptions] = useState<SubscriptionRow[]>([]);
  const [sellerOrders, setSellerOrders] = useState<SellerOrderRow[]>([]);
  const [bookings, setBookings] = useState<RentalBookingRow[]>([]);
  const [campaigns, setCampaigns] = useState<AdCampaignItem[]>([]);
  const [affiliate, setAffiliate] = useState<AffiliateState | null>(null);
  const [social, setSocial] = useState<SocialState>({ accounts: [], queue: [] });
  const [modTickets, setModTickets] = useState<SupportTicketItem[]>([]);

  // Package purchase state
  const [pkgProvider, setPkgProvider] = useState<'telebirr' | 'cbe_birr' | 'chapa' | 'bank_transfer'>('telebirr');
  const [pkgReceipt, setPkgReceipt] = useState('');
  const [pkgReferralCode, setPkgReferralCode] = useState('');

  // Ad composer state
  const [adTitleAm, setAdTitleAm] = useState('');
  const [adTitleEn, setAdTitleEn] = useState('');
  const [adType, setAdType] = useState<'banner' | 'video_post' | 'sponsored_listing'>('video_post');
  const [adYoutubeUrl, setAdYoutubeUrl] = useState('');
  const [adCreativeUrl, setAdCreativeUrl] = useState('');
  const [adTargetCity, setAdTargetCity] = useState('Addis Ababa');
  const [adBudget, setAdBudget] = useState('2500');

  // Affiliate payout state
  const [payoutAmt, setPayoutAmt] = useState('150');
  const [payoutAcct, setPayoutAcct] = useState('+251911000000');

  // Social connect & queue state
  const [socialPlatform, setSocialPlatform] = useState<'telegram_channel' | 'facebook_page' | 'instagram_pro'>('telegram_channel');
  const [socialHandle, setSocialHandle] = useState('@ethiopiamarket');
  const [socialAcctId, setSocialAcctId] = useState<number>(0);
  const [socialMsg, setSocialMsg] = useState('');

  const [busy, setBusy] = useState(false);

  const loadBusinessData = useCallback(async () => {
    const headers = { Authorization: `Bearer ${token}` };
    try {
      const [pkgRes, subRes, ordRes, rentRes, adsRes, affRes, socRes, tktRes] = await Promise.all([
        fetch('/api/packages'),
        fetch('/api/subscriptions/mine', { headers }),
        fetch('/api/orders/mine', { headers }),
        fetch('/api/rentals/bookings', { headers }),
        fetch('/api/ads/mine', { headers }),
        fetch('/api/affiliate/me', { headers }),
        fetch('/api/social/state', { headers }),
        fetch('/api/support/tickets', { headers }),
      ]);
      if (pkgRes.ok) setPackagesList((await pkgRes.json()).packages ?? []);
      if (subRes.ok) setSubscriptions((await subRes.json()).subscriptions ?? []);
      if (ordRes.ok) setSellerOrders((await ordRes.json()).sellerOrders ?? []);
      if (rentRes.ok) setBookings((await rentRes.json()).bookings ?? []);
      if (adsRes.ok) setCampaigns((await adsRes.json()).campaigns ?? []);
      if (affRes.ok) setAffiliate(await affRes.json());
      if (socRes.ok) {
        const s = await socRes.json();
        setSocial(s);
        if (s.accounts?.[0]?.id && socialAcctId === 0) setSocialAcctId(s.accounts[0].id);
      }
      if (tktRes.ok) setModTickets((await tktRes.json()).tickets ?? []);
    } catch {
      // silent
    }
  }, [token, socialAcctId]);

  useEffect(() => {
    loadBusinessData();
  }, [loadBusinessData]);

  const handleSubscribe = async (packageId: number) => {
    setBusy(true);
    try {
      const res = await fetch('/api/packages/subscribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          packageId,
          provider: pkgProvider,
          receiptRef: pkgProvider === 'bank_transfer' ? pkgReceipt : undefined,
          referralCode: pkgReferralCode.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Subscription failed.');
      await loadBusinessData();
      onFeedback({
        type: 'ok',
        text: `${data.payment.invoiceNumber}: ${data.subscription.status} (${data.adapter.mode})`,
      });
    } catch (err) {
      onFeedback({ type: 'err', text: err instanceof Error ? err.message : 'Failed.' });
    } finally {
      setBusy(false);
    }
  };

  const handleSellerOrderStatus = async (orderId: number, status: string) => {
    setBusy(true);
    try {
      const res = await fetch(`/api/orders/${orderId}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ status }),
      });
      if (!res.ok) throw new Error('Update failed.');
      await loadBusinessData();
      onFeedback({ type: 'ok', text: `Order #${orderId} -> ${status}` });
    } catch (err) {
      onFeedback({ type: 'err', text: err instanceof Error ? err.message : 'Failed.' });
    } finally {
      setBusy(false);
    }
  };

  const handleBookingDecision = async (bookingId: number, status: string) => {
    setBusy(true);
    try {
      const res = await fetch(`/api/rentals/bookings/${bookingId}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ status }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed.');
      await loadBusinessData();
      onFeedback({ type: 'ok', text: `Booking #${bookingId} -> ${status}` });
    } catch (err) {
      onFeedback({ type: 'err', text: err instanceof Error ? err.message : 'Failed.' });
    } finally {
      setBusy(false);
    }
  };

  const handleCreateAd = async (publish: boolean) => {
    setBusy(true);
    try {
      const res = await fetch('/api/ads', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          titleAm: adTitleAm,
          titleEn: adTitleEn || adTitleAm,
          adType,
          youtubeUrl: adYoutubeUrl || undefined,
          creativeUrl: adCreativeUrl || undefined,
          targetCity: adTargetCity,
          budgetEtb: Number(adBudget),
          publish,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(lang === 'am' && data.errorAm ? data.errorAm : data.error || 'Failed.');
      setAdTitleAm('');
      setAdTitleEn('');
      setAdYoutubeUrl('');
      await loadBusinessData();
      onFeedback({ type: 'ok', text: `Campaign "${data.campaign.titleEn}" (${data.campaign.status})` });
    } catch (err) {
      onFeedback({ type: 'err', text: err instanceof Error ? err.message : 'Failed.' });
    } finally {
      setBusy(false);
    }
  };

  const handleRequestPayout = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await fetch('/api/affiliate/payout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          amountEtb: Number(payoutAmt),
          destinationMethod: 'telebirr',
          destinationAccount: payoutAcct,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Payout request failed.');
      await loadBusinessData();
      onFeedback({ type: 'ok', text: `Payout #${data.payout.id} requested (${formatEtb(data.payout.amountEtb, lang)})` });
    } catch (err) {
      onFeedback({ type: 'err', text: err instanceof Error ? err.message : 'Failed.' });
    } finally {
      setBusy(false);
    }
  };

  const handleConnectSocial = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await fetch('/api/social/connect', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ platform: socialPlatform, accountHandle: socialHandle }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Connect failed.');
      setSocialAcctId(data.account.id);
      await loadBusinessData();
      onFeedback({ type: 'ok', text: `Connected ${data.account.platform} (${data.account.connectionMode})` });
    } catch (err) {
      onFeedback({ type: 'err', text: err instanceof Error ? err.message : 'Failed.' });
    } finally {
      setBusy(false);
    }
  };

  const handleQueueSocial = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await fetch('/api/social/queue', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ socialAccountId: socialAcctId, messageText: socialMsg }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Queue failed.');
      setSocialMsg('');
      await loadBusinessData();
      onFeedback({ type: 'ok', text: `Social Post #${data.item.id}: ${data.item.status}` });
    } catch (err) {
      onFeedback({ type: 'err', text: err instanceof Error ? err.message : 'Failed.' });
    } finally {
      setBusy(false);
    }
  };

  const handleRetrySocial = async (id: number) => {
    await fetch(`/api/social/queue/${id}/retry`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
    });
    await loadBusinessData();
  };

  const handleResolveTicket = async (id: number, status: 'investigating' | 'resolved' | 'dismissed') => {
    const res = await fetch(`/api/support/tickets/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ status, resolutionNote: `Moderator updated status -> ${status}` }),
    });
    if (res.ok) {
      await loadBusinessData();
      onFeedback({ type: 'ok', text: `Ticket #${id} -> ${status}` });
    }
  };

  const hasAdvertiserRole =
    user.activeRole === 'advertiser' || user.roles.some((r) => r.role === 'advertiser');
  const hasAffiliateRole =
    user.activeRole === 'affiliate' || user.roles.some((r) => r.role === 'affiliate');
  const isBusiness =
    user.activeRole === 'vendor' ||
    user.activeRole === 'landlord' ||
    user.activeRole === 'advertiser' ||
    user.roles.some((r) => ['vendor', 'landlord', 'advertiser'].includes(r.role));

  return (
    <div className="space-y-6">
      {/* SUPPORT / MODERATOR QUEUE */}
      {user.activeRole === 'support' && (
        <div className="rounded-lg bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 p-5 space-y-3">
          <div className="flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 text-[var(--brand-primary)]" aria-hidden="true" />
            <h2 className="text-base font-semibold">
              {lang === 'am' ? 'የደንበኛ ድጋፍ፣ ሪፖርት እና ክርክር ወረፋ' : 'Support, Reports & Dispute Queue'}
            </h2>
          </div>
          {modTickets.map((tkt) => (
            <div key={tkt.id} className="rounded border border-neutral-200 dark:border-neutral-800 p-3 text-xs space-y-2">
              <div className="flex justify-between font-semibold">
                <span>#{tkt.id} {tkt.subject} ({tkt.ticketType})</span>
                <span className="font-mono">{tkt.status.toUpperCase()}</span>
              </div>
              <p className="text-neutral-600 dark:text-neutral-400">{tkt.description}</p>
              <div className="flex gap-2">
                <button type="button" onClick={() => handleResolveTicket(tkt.id, 'investigating')} className="px-2.5 py-1 rounded border border-neutral-300 dark:border-neutral-700">
                  Investigate
                </button>
                <button type="button" onClick={() => handleResolveTicket(tkt.id, 'resolved')} className="px-2.5 py-1 rounded bg-[var(--brand-primary)] text-white">
                  Resolve
                </button>
                <button type="button" onClick={() => handleResolveTicket(tkt.id, 'dismissed')} className="px-2.5 py-1 rounded border border-red-300 text-red-700">
                  Dismiss
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* INCOMING SELLER ORDERS */}
      {sellerOrders.length > 0 && (
        <div className="rounded-lg bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 p-5 space-y-3">
          <div className="flex items-center gap-2">
            <PackageCheck className="w-4 h-4 text-[var(--brand-primary)]" aria-hidden="true" />
            <h2 className="text-base font-semibold">
              {lang === 'am' ? 'የገቡ የሻጭ ትዕዛዞች' : 'Incoming Vendor Orders'}
            </h2>
          </div>
          {sellerOrders.map((row) => (
            <div key={row.orderItem.id} className="rounded border border-neutral-200 dark:border-neutral-800 p-3 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <div className="font-semibold">
                  {row.order.orderNumber} · {row.orderItem.titleSnapshot} (×{row.orderItem.quantity})
                </div>
                <div className="text-neutral-500 font-mono">
                  {formatEtb(row.orderItem.lineTotalEtb, lang)} · {row.order.deliveryCity} · {row.order.status.toUpperCase()}
                </div>
              </div>
              <div className="flex gap-1.5">
                {['processing', 'shipped', 'delivered'].map((st) => (
                  <button
                    key={st}
                    type="button"
                    disabled={busy}
                    onClick={() => handleSellerOrderStatus(row.order.id, st)}
                    className="px-2.5 py-1 rounded border border-neutral-300 dark:border-neutral-700 hover:bg-neutral-100 dark:hover:bg-neutral-800"
                  >
                    {st}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* LANDLORD RENTAL REQUESTS */}
      {(user.activeRole === 'landlord' || bookings.some((b) => b.booking.landlordId === user.id)) && (
        <div className="rounded-lg bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 p-5 space-y-3">
          <h2 className="text-base font-semibold">
            {lang === 'am' ? 'የተከራዮች የኪራይና የጉብኝት ጥያቄዎች' : 'Landlord Rental & Viewing Requests'}
          </h2>
          {bookings.filter((b) => b.booking.landlordId === user.id).length === 0 ? (
            <p className="text-xs text-neutral-500">
              {lang === 'am' ? 'ገና የኪራይ ጥያቄ አልገባም።' : 'No incoming tenant requests yet.'}
            </p>
          ) : (
            bookings
              .filter((b) => b.booking.landlordId === user.id)
              .map((b) => (
                <div key={b.booking.id} className="rounded border border-neutral-200 dark:border-neutral-800 p-3 text-xs space-y-2">
                  <div className="flex justify-between font-semibold">
                    <span>{lang === 'am' ? b.listingTitleAm : b.listingTitleEn}</span>
                    <span className="font-mono">{b.booking.status.toUpperCase()}</span>
                  </div>
                  <div className="text-neutral-500 font-mono">
                    {b.booking.startDate} → {b.booking.endDate} · Visit: {b.booking.visitRequestedAt || 'N/A'}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {['viewing_scheduled', 'approved', 'active_lease', 'completed'].map((st) => (
                      <button
                        key={st}
                        type="button"
                        disabled={busy}
                        onClick={() => handleBookingDecision(b.booking.id, st)}
                        className="px-2.5 py-1 rounded border border-neutral-300 dark:border-neutral-700 hover:bg-neutral-100"
                      >
                        {st}
                      </button>
                    ))}
                  </div>
                </div>
              ))
          )}
        </div>
      )}

      {/* ADVERTISER CAMPAIGN COMPOSER & LIVE ANALYTICS */}
      {hasAdvertiserRole && (
        <div className="rounded-lg bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 p-5 space-y-4">
          <div className="flex items-center gap-2">
            <Megaphone className="w-4 h-4 text-[var(--brand-primary)]" aria-hidden="true" />
            <h2 className="text-base font-semibold">
              {lang === 'am' ? 'የማስታወቂያ ዘመቻ እና YouTube ቪዲዮ ማስገቢያ' : 'Ads Manager & YouTube Campaign Builder'}
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <input
              type="text"
              value={adTitleAm}
              onChange={(e) => setAdTitleAm(e.target.value)}
              placeholder={lang === 'am' ? 'የማስታወቂያ ርዕስ (አማርኛ)' : 'Campaign Title (Amharic)'}
              className="rounded border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-950 px-3 py-2 text-xs"
            />
            <input
              type="text"
              value={adTitleEn}
              onChange={(e) => setAdTitleEn(e.target.value)}
              placeholder={lang === 'am' ? 'ርዕስ (English)' : 'Campaign Title (English)'}
              className="rounded border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-950 px-3 py-2 text-xs"
            />
            <select
              value={adType}
              onChange={(e) => setAdType(e.target.value as typeof adType)}
              aria-label="Ad type"
              className="rounded border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-950 px-3 py-2 text-xs"
            >
              <option value="video_post">Video Post (YouTube)</option>
              <option value="banner">Banner Ad</option>
              <option value="sponsored_listing">Sponsored Listing</option>
            </select>
            <select
              value={adTargetCity}
              onChange={(e) => setAdTargetCity(e.target.value)}
              aria-label="Target city"
              className="rounded border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-950 px-3 py-2 text-xs"
            >
              {locations.map((l) => (
                <option key={l.id} value={l.cityEn}>
                  {lang === 'am' ? l.cityAm : l.cityEn}
                </option>
              ))}
            </select>
            <input
              type="url"
              value={adYoutubeUrl}
              onChange={(e) => setAdYoutubeUrl(e.target.value)}
              placeholder="https://www.youtube.com/watch?v=..."
              className="rounded border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-950 px-3 py-2 text-xs font-mono"
            />
            <input
              type="number"
              min={500}
              value={adBudget}
              onChange={(e) => setAdBudget(e.target.value)}
              placeholder="Budget (ETB)"
              className="rounded border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-950 px-3 py-2 text-xs font-mono"
            />
            <input
              type="text"
              value={adCreativeUrl}
              onChange={(e) => setAdCreativeUrl(e.target.value)}
              placeholder="Image URL (optional for banner)"
              className="sm:col-span-2 rounded border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-950 px-3 py-2 text-xs"
            />
          </div>

          <div className="flex gap-2">
            <button
              type="button"
              disabled={busy || !adTitleAm.trim()}
              onClick={() => handleCreateAd(false)}
              className="rounded border border-neutral-300 dark:border-neutral-700 px-3 py-1.5 text-xs font-medium"
            >
              {lang === 'am' ? 'ረቂቅ አስቀምጥ' : 'Save Ad Draft'}
            </button>
            <button
              type="button"
              disabled={busy || !adTitleAm.trim()}
              onClick={() => handleCreateAd(true)}
              className="rounded bg-[var(--brand-primary)] text-white px-3 py-1.5 text-xs font-medium"
            >
              {lang === 'am' ? 'ዘመቻ አስጀምር' : 'Launch Campaign'}
            </button>
          </div>

          {campaigns.length > 0 && (
            <div className="space-y-2 pt-2 border-t border-neutral-200 dark:border-neutral-800">
              {campaigns.map((c) => {
                const ctr = c.impressionsCount > 0 ? ((c.clicksCount / c.impressionsCount) * 100).toFixed(1) : '0.0';
                return (
                  <div key={c.id} className="rounded border border-neutral-200 dark:border-neutral-800 p-2.5 text-xs flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="font-semibold">{lang === 'am' ? c.titleAm : c.titleEn}</div>
                      <div className="text-neutral-500 font-mono">
                        {c.targetCity} · {c.status.toUpperCase()} · {formatEtb(c.spentEtb, lang)}/{formatEtb(c.budgetEtb, lang)}
                      </div>
                    </div>
                    <div className="flex items-center gap-3 font-mono tabular-nums">
                      <span>Imp: {c.impressionsCount}</span>
                      <span>Views: {c.validViewsCount}</span>
                      <span>Clicks: {c.clicksCount}</span>
                      <span>CTR: {ctr}%</span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* PACKAGES & SUBSCRIPTIONS (PHASE 3) */}
      {isBusiness && (
        <div className="rounded-lg bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-[var(--brand-primary)]" aria-hidden="true" />
              <h2 className="text-base font-semibold">
                {lang === 'am' ? 'የሻጭ / አከራይ / ማስታወቂያ ፓኬጆች' : 'Paid Listing & Growth Packages'}
              </h2>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="text"
                value={pkgReferralCode}
                onChange={(e) => setPkgReferralCode(e.target.value)}
                placeholder={lang === 'am' ? 'የጋባዥ ኮድ (አማራጭ)' : 'Inviter Referral Code'}
                aria-label="Vendor referral code"
                className="w-36 rounded border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-950 px-2 py-1 text-xs font-mono"
              />
              <select
                value={pkgProvider}
                onChange={(e) => setPkgProvider(e.target.value as typeof pkgProvider)}
                aria-label="Package payment provider"
                className="rounded border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-950 px-2 py-1 text-xs"
              >
                <option value="telebirr">Telebirr</option>
                <option value="cbe_birr">CBE Birr</option>
                <option value="chapa">Chapa</option>
                <option value="bank_transfer">Bank Transfer</option>
              </select>
              {pkgProvider === 'bank_transfer' && (
                <input
                  type="text"
                  value={pkgReceipt}
                  onChange={(e) => setPkgReceipt(e.target.value)}
                  placeholder="Receipt Ref"
                  className="w-28 rounded border border-neutral-300 dark:border-neutral-700 px-2 py-1 text-xs font-mono"
                />
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {packagesList.map((pkg) => (
              <div key={pkg.id} className="rounded border border-neutral-200 dark:border-neutral-800 p-3 text-xs flex flex-col justify-between gap-2">
                <div>
                  <div className="font-semibold">{lang === 'am' ? pkg.nameAm : pkg.nameEn}</div>
                  <div className="text-neutral-500 mt-0.5">
                    {pkg.targetRole} · {pkg.durationDays}d · {pkg.maxListings} listings
                  </div>
                </div>
                <div className="flex items-center justify-between pt-2 border-t border-neutral-100 dark:border-neutral-800">
                  <span className="font-mono font-bold">{formatEtb(pkg.priceEtb, lang)}</span>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleSubscribe(pkg.id)}
                    className="rounded bg-[var(--brand-primary)] text-white px-2.5 py-1 font-medium"
                  >
                    {lang === 'am' ? 'ይግዙ' : 'Subscribe'}
                  </button>
                </div>
              </div>
            ))}
          </div>

          {subscriptions.length > 0 && (
            <div className="text-xs space-y-1 pt-2 border-t border-neutral-200 dark:border-neutral-800">
              <div className="font-semibold text-neutral-500">{lang === 'am' ? 'የእርስዎ ፓኬጆች' : 'Active & Pending Subscriptions'}</div>
              {subscriptions.map((s) => (
                <div key={s.subscription.id} className="flex justify-between font-mono">
                  <span>{lang === 'am' ? s.pkg.nameAm : s.pkg.nameEn}</span>
                  <span>{s.subscription.status.toUpperCase()}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* AFFILIATE DASHBOARD (PHASE 5) */}
      {(hasAffiliateRole || user.activeRole === 'customer') && affiliate && (
        <div className="rounded-lg bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 p-5 space-y-4">
          <div className="flex items-center gap-2">
            <Link2 className="w-4 h-4 text-[var(--brand-primary)]" aria-hidden="true" />
            <h2 className="text-base font-semibold">
              {lang === 'am' ? 'የአፊሊየት ሪፈራል እና ኮሚሽን ዳሽቦርድ' : 'Affiliate Referral & Commission Dashboard'}
            </h2>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 rounded bg-neutral-50 dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 p-3 text-xs">
            <div className="font-mono">
              {lang === 'am' ? 'የእርስዎ ሊንክ:' : 'Referral Link:'}{' '}
              <span className="font-bold">{`${window.location.origin}/?ref=${affiliate.profile.referralCode}`}</span>
            </div>
            <button
              type="button"
              onClick={() => {
                navigator.clipboard?.writeText(`${window.location.origin}/?ref=${affiliate.profile.referralCode}`);
                onFeedback({ type: 'ok', text: lang === 'am' ? 'ሊንኩ ተቀድቷል።' : 'Referral link copied.' });
              }}
              className="inline-flex items-center gap-1 rounded border border-neutral-300 dark:border-neutral-700 px-2.5 py-1 font-medium"
            >
              <Copy className="w-3 h-3" aria-hidden="true" />
              <span>{lang === 'am' ? 'ቅዳ' : 'Copy'}</span>
            </button>
          </div>

          <div className="grid grid-cols-3 gap-3 text-xs font-mono tabular-nums">
            <div className="rounded border border-neutral-200 dark:border-neutral-800 p-3">
              <div className="text-neutral-500">Clicks</div>
              <div className="text-lg font-bold mt-1">{affiliate.profile.totalClicks}</div>
            </div>
            <div className="rounded border border-neutral-200 dark:border-neutral-800 p-3">
              <div className="text-neutral-500">Earned</div>
              <div className="text-lg font-bold mt-1">{formatEtb(affiliate.profile.approvedCommissionEtb, lang)}</div>
            </div>
            <div className="rounded border border-neutral-200 dark:border-neutral-800 p-3">
              <div className="text-neutral-500">Paid Out</div>
              <div className="text-lg font-bold mt-1">{formatEtb(affiliate.profile.paidOutEtb, lang)}</div>
            </div>
          </div>

          <form onSubmit={handleRequestPayout} className="flex flex-wrap gap-2">
            <input
              type="number"
              min={100}
              value={payoutAmt}
              onChange={(e) => setPayoutAmt(e.target.value)}
              placeholder="ETB >= 100"
              className="w-28 rounded border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-950 px-2.5 py-1.5 text-xs font-mono"
            />
            <input
              type="text"
              required
              value={payoutAcct}
              onChange={(e) => setPayoutAcct(e.target.value)}
              placeholder="Telebirr / Bank Account"
              className="flex-1 rounded border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-950 px-2.5 py-1.5 text-xs"
            />
            <button type="submit" disabled={busy} className="rounded bg-[var(--brand-primary)] text-white px-3 py-1.5 text-xs font-medium">
              {lang === 'am' ? 'ክፍያ ጠይቅ' : 'Request Payout'}
            </button>
          </form>
        </div>
      )}

      {/* SOCIAL MEDIA AUTO-SHARE QUEUE (PHASE 5) */}
      {isBusiness && (
        <div className="rounded-lg bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 p-5 space-y-4">
          <div className="flex items-center gap-2">
            <Share2 className="w-4 h-4 text-[var(--brand-primary)]" aria-hidden="true" />
            <h2 className="text-base font-semibold">
              {lang === 'am' ? 'ማህበራዊ ሚዲያ አውቶማቲክ ማጋሪያ (Facebook / Instagram / Telegram)' : 'Official Social Account & Post Queue'}
            </h2>
          </div>

          <form onSubmit={handleConnectSocial} className="flex flex-wrap gap-2">
            <select
              value={socialPlatform}
              onChange={(e) => setSocialPlatform(e.target.value as typeof socialPlatform)}
              aria-label="Social platform"
              className="rounded border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-950 px-2.5 py-1.5 text-xs"
            >
              <option value="telegram_channel">Telegram Channel</option>
              <option value="facebook_page">Facebook Page</option>
              <option value="instagram_pro">Instagram Professional</option>
            </select>
            <input
              type="text"
              required
              value={socialHandle}
              onChange={(e) => setSocialHandle(e.target.value)}
              placeholder="@handle"
              className="flex-1 rounded border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-950 px-2.5 py-1.5 text-xs"
            />
            <button type="submit" disabled={busy} className="rounded border border-neutral-300 dark:border-neutral-700 px-3 py-1.5 text-xs font-medium">
              {lang === 'am' ? 'አገናኝ' : 'Connect'}
            </button>
          </form>

          {social.accounts.length > 0 && (
            <form onSubmit={handleQueueSocial} className="flex flex-wrap gap-2">
              <select
                value={socialAcctId}
                onChange={(e) => setSocialAcctId(Number(e.target.value))}
                aria-label="Connected social account"
                className="rounded border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-950 px-2.5 py-1.5 text-xs"
              >
                {social.accounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.platform}: {a.accountHandle} ({a.connectionMode})
                  </option>
                ))}
              </select>
              <input
                type="text"
                required
                value={socialMsg}
                onChange={(e) => setSocialMsg(e.target.value)}
                placeholder={lang === 'am' ? 'የሚጋራ መልዕክት...' : 'Post text to auto-share...'}
                className="flex-1 rounded border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-950 px-2.5 py-1.5 text-xs"
              />
              <button type="submit" disabled={busy} className="rounded bg-[var(--brand-primary)] text-white px-3 py-1.5 text-xs font-medium">
                {lang === 'am' ? 'ወደ ወረፋ ጨምር' : 'Queue Post'}
              </button>
            </form>
          )}

          {social.queue.length > 0 && (
            <div className="space-y-1.5 text-xs">
              {social.queue.slice(0, 6).map((q) => (
                <div key={q.id} className="rounded border border-neutral-200 dark:border-neutral-800 p-2 flex items-center justify-between gap-2">
                  <span className="truncate">{q.messageText}</span>
                  <div className="flex items-center gap-2 shrink-0 font-mono">
                    <span>{q.status.toUpperCase()}</span>
                    <button type="button" onClick={() => handleRetrySocial(q.id)} aria-label="Retry post" className="p-1 rounded hover:bg-neutral-100">
                      <RefreshCw className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
