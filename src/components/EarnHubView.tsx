import React, { useCallback, useEffect, useState } from 'react';
import {
  Bike,
  Check,
  Copy,
  Link2,
  PackagePlus,
  Share2,
  Sparkles,
  Tag,
  TrendingUp,
  UserPlus,
  Wallet,
  Wrench,
} from 'lucide-react';
import { formatEtb, type LangCode } from '../lib/ethiopianCalendar';
import type {
  ListingItem,
  LocationItem,
  MicroServiceItem,
  ResellerMarkupItem,
  UserProfile,
  WalletItem,
  WalletTransactionItem,
} from '../lib/types';

interface EarnHubViewProps {
  lang: LangCode;
  token: string | null;
  currentUser: UserProfile | null;
  listings: ListingItem[];
  locations: LocationItem[];
  selectedCity: string;
  onRequireAuth: () => void;
  onBackHome: () => void;
}

type EarnSection = 'resell' | 'affiliate' | 'referrals' | 'services' | 'wallet';

export const EarnHubView: React.FC<EarnHubViewProps> = ({
  lang,
  token,
  currentUser,
  listings,
  locations,
  selectedCity,
  onRequireAuth,
  onBackHome,
}) => {
  const [section, setSection] = useState<EarnSection>('resell');
  const [services, setServices] = useState<MicroServiceItem[]>([]);
  const [serviceFilter, setServiceFilter] = useState<'all' | 'micro_service' | 'delivery_runner'>('all');
  const [wallet, setWallet] = useState<WalletItem | null>(null);
  const [transactions, setTransactions] = useState<WalletTransactionItem[]>([]);
  const [referralCode, setReferralCode] = useState<string>('');
  const [resellerMarkups, setResellerMarkups] = useState<ResellerMarkupItem[]>([]);
  const [vendorReferrals, setVendorReferrals] = useState<
    Array<{ id: number; status: string; pkgNameEn: string; pkgPriceEtb: number; createdAt: string }>
  >([]);

  // Reseller composer
  const resellableProducts = listings.filter((l) => l.listingType !== 'rental' && l.status === 'published');
  const [resellListingId, setResellListingId] = useState<number>(resellableProducts[0]?.id ?? 0);
  const [resellMarkupEtb, setResellMarkupEtb] = useState<string>('250');

  // Micro-service / Delivery Runner composer
  const [svcType, setSvcType] = useState<'micro_service' | 'delivery_runner'>('delivery_runner');
  const [svcTitleAm, setSvcTitleAm] = useState('');
  const [svcTitleEn, setSvcTitleEn] = useState('');
  const [svcCity, setSvcCity] = useState(selectedCity || 'Addis Ababa');
  const [svcSubCity, setSvcSubCity] = useState('Bole');
  const [svcRate, setSvcRate] = useState('180');

  // Wallet withdrawal
  const [withdrawMethod, setWithdrawMethod] = useState<'telebirr' | 'cbe_birr'>('telebirr');
  const [withdrawAccount, setWithdrawAccount] = useState(currentUser?.phone || '+2519');
  const [withdrawAmt, setWithdrawAmt] = useState('150');

  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const loadPublicServices = useCallback(async () => {
    try {
      const res = await fetch('/api/earn/services');
      if (res.ok) {
        const data = await res.json();
        setServices(data.services ?? []);
      }
    } catch {
      // silent offline
    }
  }, []);

  const loadProtectedOverview = useCallback(async () => {
    if (!token) return;
    try {
      const res = await fetch('/api/earn/overview', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data = await res.json();
        setWallet(data.wallet ?? null);
        setTransactions(data.transactions ?? []);
        setReferralCode(data.affiliateProfile?.referralCode || '');
        setResellerMarkups(data.resellerMarkups ?? []);
        setVendorReferrals(data.vendorReferrals ?? []);
      }
    } catch {
      // silent
    }
  }, [token]);

  useEffect(() => {
    loadPublicServices();
    loadProtectedOverview();
  }, [loadPublicServices, loadProtectedOverview]);

  useEffect(() => {
    if (resellListingId === 0 && resellableProducts[0]?.id) {
      setResellListingId(resellableProducts[0].id);
    }
  }, [resellListingId, resellableProducts]);

  const copyLink = async (id: string, url: string) => {
    try {
      await navigator.clipboard.writeText(url);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1800);
    } catch {
      setFeedback({ type: 'ok', text: url });
    }
  };

  const handleCreateResell = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) {
      onRequireAuth();
      return;
    }
    setBusy(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/earn/resell', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          listingId: resellListingId,
          markupEtb: Number(resellMarkupEtb),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to create reseller link.');
      await loadProtectedOverview();
      setFeedback({
        type: 'ok',
        text:
          lang === 'am'
            ? `የመሸጫ ሊንክ ተፈጥሯል (${data.markup.shareCode}) — ሲሸጥ የትርፍ ልዩነትዎ ወደ ዋሌት ይገባል።`
            : `Reseller link created (${data.markup.shareCode}). Profit margin credits automatically on sale!`,
      });
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof Error ? err.message : 'Failed.' });
    } finally {
      setBusy(false);
    }
  };

  const handleCreateService = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) {
      onRequireAuth();
      return;
    }
    setBusy(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/earn/services', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          serviceType: svcType,
          titleAm: svcTitleAm,
          titleEn: svcTitleEn || svcTitleAm,
          cityName: svcCity,
          subCityName: svcSubCity,
          rateEtb: Number(svcRate),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to post service.');
      setSvcTitleAm('');
      setSvcTitleEn('');
      await Promise.all([loadPublicServices(), loadProtectedOverview()]);
      setFeedback({
        type: 'ok',
        text: lang === 'am' ? 'አገልግሎትዎ በቀጥታ ተመዝግቧል።' : 'Your local service / runner listing is live!',
      });
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof Error ? err.message : 'Failed.' });
    } finally {
      setBusy(false);
    }
  };

  const handleWithdraw = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) {
      onRequireAuth();
      return;
    }
    setBusy(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/earn/wallet/withdraw', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          amountEtb: Number(withdrawAmt),
          destinationMethod: withdrawMethod,
          destinationAccount: withdrawAccount,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Withdrawal failed.');
      await loadProtectedOverview();
      setFeedback({
        type: 'ok',
        text:
          lang === 'am'
            ? `የETB ${withdrawAmt} ማውጫ ጥያቄ በ${withdrawMethod.toUpperCase()} ተልኳል።`
            : `Withdrawal request for ${formatEtb(Number(withdrawAmt), lang)} via ${withdrawMethod.toUpperCase()} submitted.`,
      });
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof Error ? err.message : 'Withdrawal failed.' });
    } finally {
      setBusy(false);
    }
  };

  const originUrl = typeof window !== 'undefined' ? window.location.origin : 'https://marketplace.et';
  const distinctCities = Array.from(new Set(locations.map((l) => l.cityEn)));
  const visibleServices = services.filter((s) => serviceFilter === 'all' || s.serviceType === serviceFilter);
  const selectedResellProduct = resellableProducts.find((p) => p.id === resellListingId) ?? resellableProducts[0];

  return (
    <div className="max-w-7xl mx-auto px-4 py-6 space-y-5" data-testid="earn-hub-view">
      {/* Header Banner */}
      <div className="rounded-xl bg-[#1B56B5] text-white p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#FFCA18]">
            <Sparkles className="w-4 h-4" aria-hidden="true" />
            <span>
              {lang === 'am'
                ? 'ያለ ካፒታል እና በተሰጥኦ ገቢ ማግኛ ማዕከል (ETB)'
                : 'Ethiopian Income Ecosystem — Zero-Capital Reselling, Affiliates & Local Gigs'}
            </span>
          </div>
          <h1 className="text-xl sm:text-2xl font-extrabold">
            {lang === 'am' ? 'ገቢ ማግኛ ማዕከል (Earn Hub)' : 'Earn Hub — Build ETB Income'}
          </h1>
          <p className="text-xs sm:text-sm text-blue-100 max-w-2xl">
            {lang === 'am'
              ? 'የሻጮችን ምርት የራስዎን ትርፍ ጨምረው ይሽጡ፣ በአፊሊዬት ኮሚሽን ያግኙ፣ ሻጮችን ጋብዘው 25% ቦነስ ይውሰዱ ወይም የአካባቢ መልዕክተኛ ይሁኑ።'
              : 'Earn ETB daily through affiliate links, zero-capital reselling markups, 20%–50% vendor subscription referrals, and local delivery runner or micro-service gigs.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {!currentUser ? (
            <button
              type="button"
              onClick={onRequireAuth}
              className="rounded-md bg-[#FFCA18] text-[#111827] px-4 py-2.5 text-xs font-extrabold hover:brightness-105"
            >
              {lang === 'am' ? 'ገቢ ለመጀመር ይግቡ' : 'Sign In to Start Earning'}
            </button>
          ) : (
            <div className="rounded-lg bg-white/10 border border-white/20 px-4 py-2 text-right">
              <div className="text-[11px] text-blue-100">{lang === 'am' ? 'የሚወጣ ቀሪ ሂሳብ' : 'Available ETB Wallet'}</div>
              <div className="text-lg font-extrabold tabular-nums text-[#FFCA18]">
                {formatEtb(wallet?.availableEtb ?? 0, lang)}
              </div>
            </div>
          )}
          <button
            type="button"
            onClick={onBackHome}
            className="rounded-md border border-white/30 px-3 py-2 text-xs font-semibold hover:bg-white/10"
          >
            {lang === 'am' ? 'ወደ ገበያ ተመለስ' : 'Back to Marketplace'}
          </button>
        </div>
      </div>

      {/* Sub-Navigation Pills */}
      <div className="flex flex-wrap gap-2">
        {[
          { id: 'resell', icon: PackagePlus, am: 'ያለ ካፒታል ዳግም ሽያጭ', en: 'Zero-Capital Reselling' },
          { id: 'affiliate', icon: Link2, am: 'አፊሊዬት ሊንኮች (?ref)', en: 'Affiliate Marketing' },
          { id: 'referrals', icon: UserPlus, am: 'የሻጭ ግብዣ (25% ቦነስ)', en: 'Vendor Referrals (20–50%)' },
          { id: 'services', icon: Bike, am: 'አገልግሎት እና መልዕክተኛ', en: 'Micro-Services & Runners' },
          { id: 'wallet', icon: Wallet, am: 'ETB ዋሌት እና ማውጫ', en: 'Wallet & Telebirr Payout' },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = section === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              data-testid={`earn-tab-${tab.id}`}
              onClick={() => setSection(tab.id as EarnSection)}
              className={`inline-flex items-center gap-1.5 rounded-md px-3.5 py-2 text-xs font-bold border transition-colors ${
                active
                  ? 'bg-[#1B56B5] text-white border-[#1B56B5]'
                  : 'bg-white dark:bg-neutral-900 border-neutral-200 dark:border-neutral-800 text-neutral-700 dark:text-neutral-200 hover:border-[#1B56B5]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{lang === 'am' ? tab.am : tab.en}</span>
            </button>
          );
        })}
      </div>

      {feedback && (
        <div
          role={feedback.type === 'err' ? 'alert' : 'status'}
          className={`rounded-md border px-4 py-2.5 text-xs font-medium ${
            feedback.type === 'err'
              ? 'border-red-300 bg-red-50 text-red-800 dark:bg-red-950/30 dark:text-red-200'
              : 'border-emerald-300 bg-emerald-50 text-emerald-800 dark:bg-emerald-950/30 dark:text-emerald-200'
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* SECTION 1: ZERO-CAPITAL RESELLING */}
      {section === 'resell' && (
        <div className="grid grid-cols-1 lg:grid-cols-[400px_1fr] gap-5">
          <form
            onSubmit={handleCreateResell}
            className="rounded-lg bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 p-5 space-y-3"
          >
            <div className="flex items-center gap-2 text-sm font-bold">
              <Tag className="w-4 h-4 text-[#1B56B5]" aria-hidden="true" />
              <span>{lang === 'am' ? 'ያለ ካፒታል ምርት መርጠው ትርፍ ይጨምሩ' : 'Pick Product & Set Your ETB Markup'}</span>
            </div>
            <p className="text-xs text-neutral-500">
              {lang === 'am'
                ? 'ያለ ምንም የቅድሚያ ገንዘብ የሻጭ ምርት ይምረጡ፣ የራስዎን ትርፍ ጨምረው በTikTok/Telegram ያጋሩ። ሲገዛ ትርፍዎ ወዲያውኑ ወደ ዋሌትዎ ይገባል።'
                : 'Zero upfront inventory required. Pick any shop product, add your ETB margin, and share your custom checkout link.'}
            </p>

            <div>
              <label htmlFor="resell-product" className="block text-xs font-medium mb-1">
                {lang === 'am' ? 'ምርት ይምረጡ' : 'Select Vendor Product'}
              </label>
              <select
                id="resell-product"
                value={resellListingId}
                onChange={(e) => setResellListingId(Number(e.target.value))}
                className="w-full rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-950 px-3 py-2 text-xs"
              >
                {resellableProducts.map((p) => (
                  <option key={p.id} value={p.id}>
                    {lang === 'am' ? p.titleAm : p.titleEn} — {formatEtb(p.discountPriceEtb ?? p.priceEtb, lang)}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="resell-markup" className="block text-xs font-medium mb-1">
                {lang === 'am' ? 'የእርስዎ ትርፍ (ETB Markup)' : 'Your Markup Profit (ETB)'}
              </label>
              <input
                id="resell-markup"
                type="number"
                min={20}
                required
                value={resellMarkupEtb}
                onChange={(e) => setResellMarkupEtb(e.target.value)}
                className="w-full rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-950 px-3 py-2 text-sm font-mono"
              />
            </div>

            {selectedResellProduct && (
              <div className="rounded-md bg-neutral-50 dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 p-3 text-xs space-y-1">
                <div className="flex justify-between">
                  <span className="text-neutral-500">{lang === 'am' ? 'የሻጭ ዋጋ፡' : 'Vendor Base Price:'}</span>
                  <span className="font-mono">{formatEtb(selectedResellProduct.discountPriceEtb ?? selectedResellProduct.priceEtb, lang)}</span>
                </div>
                <div className="flex justify-between text-emerald-700 dark:text-emerald-400 font-semibold">
                  <span>{lang === 'am' ? 'የእርስዎ ትርፍ፡' : 'Your Profit Margin:'}</span>
                  <span className="font-mono">+{formatEtb(Number(resellMarkupEtb) || 0, lang)}</span>
                </div>
                <div className="flex justify-between border-t border-neutral-200 dark:border-neutral-800 pt-1 font-bold">
                  <span>{lang === 'am' ? 'ለደንበኛ የሚታይ ዋጋ፡' : 'Customer Price:'}</span>
                  <span className="font-mono">
                    {formatEtb((selectedResellProduct.discountPriceEtb ?? selectedResellProduct.priceEtb) + (Number(resellMarkupEtb) || 0), lang)}
                  </span>
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={busy}
              data-testid="create-resell-btn"
              className="w-full rounded-md bg-[#1B56B5] text-white py-2.5 text-xs font-bold hover:brightness-110"
            >
              {lang === 'am' ? 'የመሸጫ ሊንክ ፍጠር' : 'Create Zero-Capital Resell Link'}
            </button>
          </form>

          <div className="rounded-lg bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 p-5 space-y-3">
            <h2 className="text-sm font-bold">
              {lang === 'am' ? `የእርስዎ የዳግም ሽያጭ ሊንኮች (${resellerMarkups.length})` : `Your Active Reseller Links (${resellerMarkups.length})`}
            </h2>
            {!currentUser ? (
              <p className="text-xs text-neutral-500 py-4">
                {lang === 'am' ? 'የዳግም ሽያጭ ሊንኮችዎን ለማየት ይግቡ።' : 'Sign in to create and track your reseller markup links.'}
              </p>
            ) : resellerMarkups.length === 0 ? (
              <p className="text-xs text-neutral-500 py-4">
                {lang === 'am' ? 'ምርት መርጠው የመጀመሪያውን የመሸጫ ሊንክ ይፍጠሩ።' : 'No reseller links yet — pick any product on the left to start.'}
              </p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {resellerMarkups.map((item) => {
                  const link = `${originUrl}/?resell=${encodeURIComponent(item.shareCode)}`;
                  return (
                    <div
                      key={item.id}
                      className="rounded-md border border-neutral-200 dark:border-neutral-800 p-3 text-xs space-y-1.5"
                    >
                      <div className="font-bold text-neutral-900 dark:text-white truncate">
                        {lang === 'am' ? item.listingTitleAm : item.listingTitleEn}
                      </div>
                      <div className="flex justify-between text-neutral-500">
                        <span>{lang === 'am' ? 'ትርፍ' : 'Markup'}: <strong className="text-emerald-600">+{formatEtb(item.markupEtb, lang)}</strong></span>
                        <span>{lang === 'am' ? 'ሽያጭ' : 'Sales'}: {item.salesCount}</span>
                      </div>
                      <div className="flex items-center gap-2 pt-1">
                        <code className="flex-1 truncate rounded bg-neutral-100 dark:bg-neutral-950 px-2 py-1 text-[11px] font-mono">
                          ?resell={item.shareCode}
                        </code>
                        <button
                          type="button"
                          onClick={() => copyLink(`rsl-${item.id}`, link)}
                          className="inline-flex items-center gap-1 rounded bg-[#1B56B5] text-white px-2.5 py-1 text-[11px] font-bold"
                        >
                          {copiedId === `rsl-${item.id}` ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                          <span>{lang === 'am' ? 'ቅዳ' : 'Copy'}</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* SECTION 2: AFFILIATE MARKETING (?ref=username) */}
      {section === 'affiliate' && (
        <div className="rounded-lg bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold">
                {lang === 'am' ? 'የአፊሊዬት ገቢ ማግኛ (?ref ሊንኮች)' : 'Affiliate Marketing — Share Products & Earn Commission'}
              </h2>
              <p className="text-xs text-neutral-500">
                {lang === 'am'
                  ? 'ማንኛውንም አካላዊ ወይም ዲጂታል ምርት በራስዎ ?ref= ሊንክ ሲያጋሩ ከተረጋገጠ ሽያጭ እስከ 12% ኮሚሽን ያገኛሉ።'
                  : 'Generate your unique ?ref= tracking link for any physical or digital product and earn instant ETB commissions on verified sales.'}
              </p>
            </div>
            {referralCode && (
              <div className="flex items-center gap-2 rounded-md border border-blue-200 bg-blue-50/70 dark:bg-blue-950/30 dark:border-blue-900 px-3 py-2 text-xs">
                <span className="font-mono font-bold text-[#1B56B5] dark:text-blue-300">?ref={referralCode}</span>
                <button
                  type="button"
                  onClick={() => copyLink('aff-root', `${originUrl}/?ref=${encodeURIComponent(referralCode)}`)}
                  className="rounded bg-[#1B56B5] text-white px-2.5 py-1 text-[11px] font-bold"
                >
                  {copiedId === 'aff-root' ? (lang === 'am' ? 'ተቀድቷል' : 'Copied') : lang === 'am' ? 'ሊንክ ቅዳ' : 'Copy Root Link'}
                </button>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {resellableProducts
              .filter((p) => p.affiliateEnabled !== false)
              .slice(0, 9)
              .map((p) => {
                const code = referralCode || 'guest';
                const productRefLink = `${originUrl}/?ref=${encodeURIComponent(code)}&item=${p.id}`;
                const estEarn = Math.round(((p.discountPriceEtb ?? p.priceEtb) * (p.affiliateCommissionPct ?? 5)) / 100);
                return (
                  <div
                    key={p.id}
                    className="rounded-md border border-neutral-200 dark:border-neutral-800 p-3 text-xs space-y-2"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="font-bold text-neutral-900 dark:text-white line-clamp-2">
                        {lang === 'am' ? p.titleAm : p.titleEn}
                      </span>
                      <span className="rounded bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 px-1.5 py-0.5 text-[10px] font-bold shrink-0">
                        {p.affiliateCommissionPct ?? 5}%
                      </span>
                    </div>
                    <div className="text-neutral-500">
                      {formatEtb(p.discountPriceEtb ?? p.priceEtb, lang)} ·{' '}
                      <span className="text-emerald-700 dark:text-emerald-400 font-semibold">
                        +{formatEtb(estEarn, lang)} / {lang === 'am' ? 'ሽያጭ' : 'sale'}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        currentUser
                          ? copyLink(`aff-${p.id}`, productRefLink)
                          : onRequireAuth()
                      }
                      className="w-full inline-flex items-center justify-center gap-1.5 rounded border border-[#1B56B5] text-[#1B56B5] dark:text-blue-300 py-1.5 font-bold hover:bg-blue-50 dark:hover:bg-blue-950/30"
                    >
                      <Share2 className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>
                        {copiedId === `aff-${p.id}`
                          ? lang === 'am'
                            ? 'ተቀድቷል!'
                            : 'Link Copied!'
                          : lang === 'am'
                          ? 'አፊሊዬት ሊንክ ቅዳ'
                          : 'Copy ?ref Product Link'}
                      </span>
                    </button>
                  </div>
                );
              })}
          </div>
        </div>
      )}

      {/* SECTION 3: VENDOR & LANDLORD REFERRAL PROGRAM (20%-50% BONUS) */}
      {section === 'referrals' && (
        <div className="rounded-lg bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 p-5 space-y-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700 dark:text-emerald-400">
                <TrendingUp className="w-4 h-4" aria-hidden="true" />
                <span>{lang === 'am' ? '20% – 50% የደንበኝነት ቦነስ' : '20% – 50% Subscription Referral Bonus'}</span>
              </div>
              <h2 className="text-base font-bold">
                {lang === 'am' ? 'ሻጮችንና አከራዮችን ጋብዘው ከፓኬጅ ክፍያ 25% ያግኙ' : 'Invite Vendors & Landlords — Earn 25% of Paid Plans'}
              </h2>
              <p className="text-xs text-neutral-500 max-w-2xl">
                {lang === 'am'
                  ? 'የጋበዙት ሻጭ ወይም አከራይ Standard ወይም Pro ፓኬጅ ሲከፍል 25% ቦነስ ወዲያውኑ ወደ ETB ዋሌትዎ ይገባል።'
                  : 'Share your referral code with Ethiopian shops and landlords. When they subscribe to Standard (490–4,900 ETB) or Pro (1,290–12,900 ETB), you earn 25% instantly!'}
              </p>
            </div>
            {referralCode ? (
              <button
                type="button"
                onClick={() => copyLink('vnd-ref', `${originUrl}/?vendor_ref=${encodeURIComponent(referralCode)}`)}
                className="rounded-md bg-[#FFCA18] text-[#111827] px-4 py-2.5 text-xs font-extrabold whitespace-nowrap"
              >
                {copiedId === 'vnd-ref'
                  ? lang === 'am'
                    ? 'የግብዣ ኮድ ተቀድቷል!'
                    : 'Invite Link Copied!'
                  : `${lang === 'am' ? 'የግብዣ ኮድ ቅዳ' : 'Copy Invite Code'}: ${referralCode}`}
              </button>
            ) : (
              <button
                type="button"
                onClick={onRequireAuth}
                className="rounded-md bg-[#1B56B5] text-white px-4 py-2 text-xs font-bold"
              >
                {lang === 'am' ? 'ኮድ ለማግኘት ይግቡ' : 'Sign In for Referral Code'}
              </button>
            )}
          </div>

          <div className="border-t border-neutral-200 dark:border-neutral-800 pt-3">
            <h3 className="text-xs font-bold mb-2">
              {lang === 'am' ? `የተጋበዙ ሻጮች ታሪክ (${vendorReferrals.length})` : `Referred Vendor Subscriptions (${vendorReferrals.length})`}
            </h3>
            {vendorReferrals.length === 0 ? (
              <p className="text-xs text-neutral-500">
                {lang === 'am' ? 'እስካሁን በግብዣዎ የገባ የፓኬጅ ክፍያ የለም።' : 'No referred paid subscriptions yet.'}
              </p>
            ) : (
              <div className="divide-y divide-neutral-200 dark:divide-neutral-800 text-xs">
                {vendorReferrals.map((r) => (
                  <div key={r.id} className="py-2 flex justify-between">
                    <span>{r.pkgNameEn} ({r.status})</span>
                    <span className="font-mono font-bold text-emerald-700">
                      +{formatEtb(Math.round(r.pkgPriceEtb * 0.25), lang)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* SECTION 4: MICRO-SERVICES & DELIVERY RUNNERS */}
      {section === 'services' && (
        <div className="grid grid-cols-1 lg:grid-cols-[380px_1fr] gap-5">
          <form
            onSubmit={handleCreateService}
            className="rounded-lg bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 p-5 space-y-3"
          >
            <div className="flex items-center gap-2 text-sm font-bold">
              <Wrench className="w-4 h-4 text-[#1B56B5]" aria-hidden="true" />
              <span>{lang === 'am' ? 'አገልግሎት ወይም የአካባቢ መልዕክተኛ ይመዝገቡ' : 'Post Micro-Service or Join as Delivery Runner'}</span>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setSvcType('delivery_runner')}
                className={`rounded border py-2 text-xs font-bold ${
                  svcType === 'delivery_runner'
                    ? 'border-[#1B56B5] bg-blue-50 text-[#1B56B5] dark:bg-blue-950/30 dark:text-blue-300'
                    : 'border-neutral-200 dark:border-neutral-700'
                }`}
              >
                {lang === 'am' ? 'መልዕክተኛ (Runner)' : 'Delivery Runner'}
              </button>
              <button
                type="button"
                onClick={() => setSvcType('micro_service')}
                className={`rounded border py-2 text-xs font-bold ${
                  svcType === 'micro_service'
                    ? 'border-[#1B56B5] bg-blue-50 text-[#1B56B5] dark:bg-blue-950/30 dark:text-blue-300'
                    : 'border-neutral-200 dark:border-neutral-700'
                }`}
              >
                {lang === 'am' ? 'ጥገና / ማስተማር / ፍሪላንስ' : 'Freelance / Repair'}
              </button>
            </div>

            <input
              type="text"
              required
              value={svcTitleAm}
              onChange={(e) => setSvcTitleAm(e.target.value)}
              placeholder={lang === 'am' ? 'ርዕስ (አማርኛ) — ለምሳሌ፡ በቦሌ ፈጣን መልዕክተኛ' : 'Title (Amharic or main)'}
              className="w-full rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-950 px-3 py-2 text-xs"
            />
            <input
              type="text"
              value={svcTitleEn}
              onChange={(e) => setSvcTitleEn(e.target.value)}
              placeholder="Title (English)"
              className="w-full rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-950 px-3 py-2 text-xs"
            />
            <div className="grid grid-cols-2 gap-2">
              <select
                value={svcCity}
                onChange={(e) => setSvcCity(e.target.value)}
                aria-label="Service city"
                className="rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-950 px-2.5 py-2 text-xs"
              >
                {(distinctCities.length > 0 ? distinctCities : ['Addis Ababa', 'Adama', 'Hawassa', 'Bahir Dar']).map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
              <input
                type="text"
                value={svcSubCity}
                onChange={(e) => setSvcSubCity(e.target.value)}
                placeholder={lang === 'am' ? 'ክፍለ ከተማ / ሰፈር' : 'Sub-city / Area'}
                className="rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-950 px-2.5 py-2 text-xs"
              />
            </div>
            <div>
              <label htmlFor="svc-rate" className="block text-xs font-medium mb-1">
                {lang === 'am' ? 'ክፍያ (ETB)' : 'Rate (ETB)'}
              </label>
              <input
                id="svc-rate"
                type="number"
                min={50}
                required
                value={svcRate}
                onChange={(e) => setSvcRate(e.target.value)}
                className="w-full rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-950 px-3 py-2 text-xs font-mono"
              />
            </div>

            <button
              type="submit"
              disabled={busy}
              data-testid="post-service-btn"
              className="w-full rounded-md bg-[#1B56B5] text-white py-2.5 text-xs font-bold"
            >
              {lang === 'am' ? 'አገልግሎት መዝግብ' : 'Publish Service / Runner'}
            </button>
          </form>

          <div className="rounded-lg bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-bold">
                {lang === 'am' ? `የአካባቢ አገልግሎቶች እና መልዕክተኞች (${visibleServices.length})` : `Local Micro-Services & Delivery Runners (${visibleServices.length})`}
              </h2>
              <div className="flex gap-1.5 text-xs">
                {[
                  { id: 'all', am: 'ሁሉም', en: 'All' },
                  { id: 'delivery_runner', am: 'መልዕክተኞች', en: 'Runners' },
                  { id: 'micro_service', am: 'ፍሪላንስ/ጥገና', en: 'Services' },
                ].map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setServiceFilter(f.id as typeof serviceFilter)}
                    className={`px-2.5 py-1 rounded text-xs font-medium ${
                      serviceFilter === f.id
                        ? 'bg-[#1B56B5] text-white'
                        : 'bg-neutral-100 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300'
                    }`}
                  >
                    {lang === 'am' ? f.am : f.en}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {visibleServices.map((svc) => (
                <div
                  key={svc.id}
                  className="rounded-md border border-neutral-200 dark:border-neutral-800 p-3.5 text-xs space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="rounded bg-blue-50 text-[#1B56B5] dark:bg-blue-950/40 dark:text-blue-300 px-2 py-0.5 text-[10px] font-bold">
                      {svc.serviceType === 'delivery_runner'
                        ? lang === 'am'
                          ? 'የሰፈር መልዕክተኛ'
                          : 'Delivery Runner'
                        : svc.category}
                    </span>
                    <span className="font-mono font-bold text-neutral-900 dark:text-white">
                      {formatEtb(svc.rateEtb, lang)} / {svc.rateUnit}
                    </span>
                  </div>
                  <div className="font-bold text-sm text-neutral-900 dark:text-white">
                    {lang === 'am' ? svc.titleAm : svc.titleEn}
                  </div>
                  <p className="text-neutral-500 line-clamp-2">
                    {lang === 'am' ? svc.descriptionAm : svc.descriptionEn}
                  </p>
                  <div className="text-[11px] text-neutral-500 pt-1 flex justify-between">
                    <span>
                      {svc.cityName}
                      {svc.subCityName ? ` · ${svc.subCityName}` : ''}
                      {svc.neighborhood ? ` · ${svc.neighborhood}` : ''}
                    </span>
                    <span className="font-semibold text-neutral-700 dark:text-neutral-300">{svc.providerName}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* SECTION 5: ETB WALLET & PAYOUTS */}
      {section === 'wallet' && (
        <div className="grid grid-cols-1 lg:grid-cols-[360px_1fr] gap-5">
          <form
            onSubmit={handleWithdraw}
            className="rounded-lg bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 p-5 space-y-3"
          >
            <h2 className="text-sm font-bold">
              {lang === 'am' ? 'በTelebirr / CBE Birr ገንዘብ አውጣ' : 'Withdraw ETB via Telebirr / CBE Birr'}
            </h2>
            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="rounded bg-neutral-50 dark:bg-neutral-950 p-2.5 border border-neutral-200 dark:border-neutral-800">
                <div className="text-neutral-500">{lang === 'am' ? 'በመጠባበቅ ላይ' : 'Pending'}</div>
                <div className="font-mono font-bold text-sm">{formatEtb(wallet?.pendingEtb ?? 0, lang)}</div>
              </div>
              <div className="rounded bg-emerald-50 dark:bg-emerald-950/30 p-2.5 border border-emerald-200 dark:border-emerald-900">
                <div className="text-emerald-700 dark:text-emerald-300">{lang === 'am' ? 'የሚወጣ ቀሪ' : 'Available'}</div>
                <div className="font-mono font-bold text-sm text-emerald-800 dark:text-emerald-200">
                  {formatEtb(wallet?.availableEtb ?? 0, lang)}
                </div>
              </div>
            </div>

            <select
              value={withdrawMethod}
              onChange={(e) => setWithdrawMethod(e.target.value as 'telebirr' | 'cbe_birr')}
              aria-label="Withdrawal provider"
              className="w-full rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-950 px-3 py-2 text-xs"
            >
              <option value="telebirr">Telebirr (ቴሌብር)</option>
              <option value="cbe_birr">CBE Birr (ሲቢኢ ብር)</option>
            </select>
            <input
              type="text"
              required
              value={withdrawAccount}
              onChange={(e) => setWithdrawAccount(e.target.value)}
              placeholder="+251911000000"
              className="w-full rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-950 px-3 py-2 text-xs font-mono"
            />
            <input
              type="number"
              min={100}
              required
              value={withdrawAmt}
              onChange={(e) => setWithdrawAmt(e.target.value)}
              placeholder="Amount ETB (min 100)"
              className="w-full rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-950 px-3 py-2 text-xs font-mono"
            />
            <button
              type="submit"
              disabled={busy}
              className="w-full rounded-md bg-[#1B56B5] text-white py-2.5 text-xs font-bold"
            >
              {lang === 'am' ? 'ክፍያ ጠይቅ (Min 100 ETB)' : 'Request Withdrawal'}
            </button>
          </form>

          <div className="rounded-lg bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 p-5 space-y-3">
            <h3 className="text-sm font-bold">
              {lang === 'am' ? `የዋሌት እንቅስቃሴ ታሪክ (${transactions.length})` : `ETB Wallet Transactions (${transactions.length})`}
            </h3>
            {transactions.length === 0 ? (
              <p className="text-xs text-neutral-500 py-4">
                {lang === 'am' ? 'እስካሁን የተመዘገበ የዋሌት እንቅስቃሴ የለም።' : 'No wallet transactions recorded yet.'}
              </p>
            ) : (
              <div className="divide-y divide-neutral-200 dark:divide-neutral-800 text-xs">
                {transactions.map((tx) => (
                  <div key={tx.id} className="py-2.5 flex items-center justify-between gap-2">
                    <div>
                      <div className="font-semibold text-neutral-900 dark:text-white">
                        {tx.txType.replace(/_/g, ' ').toUpperCase()} · {tx.status}
                      </div>
                      <div className="text-[11px] text-neutral-500">{tx.note || tx.referenceId}</div>
                    </div>
                    <span
                      className={`font-mono font-bold ${
                        tx.txType === 'withdrawal' ? 'text-amber-700' : 'text-emerald-700 dark:text-emerald-400'
                      }`}
                    >
                      {tx.txType === 'withdrawal' ? '-' : '+'}
                      {formatEtb(tx.amountEtb, lang)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
