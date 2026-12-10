import React, { useState } from 'react';
import { ArrowLeft, Check, Copy, Crown, MapPin, ShieldCheck, Store, Tag } from 'lucide-react';
import { formatEtb, type LangCode } from '../../lib/ethiopianCalendar';
import {
  type SubscriptionPlanConfig,
  type VendorSubscriptionRecord,
  evaluateSubscriptionHealth,
} from '../../lib/subscriptions';

interface VendorStorefrontViewProps {
  lang: LangCode;
  vendor: VendorSubscriptionRecord;
  plans: SubscriptionPlanConfig[];
  onBack: () => void;
}

export const VendorStorefrontView: React.FC<VendorStorefrontViewProps> = ({
  lang,
  vendor,
  plans,
  onBack,
}) => {
  const [copied, setCopied] = useState(false);
  const plan = plans.find((p) => p.id === vendor.planId) ?? plans[0];
  const health = evaluateSubscriptionHealth(vendor);

  // Only active products are shown publicly (paused_by_expiry items stay hidden!)
  const visibleProducts = vendor.products.filter((p) => p.status === 'active');
  const hiddenCount = vendor.products.length - visibleProducts.length;
  const isVerified = plan.verifiedBadge && !health.isExpired;
  const isTopPlacement = plan.featuredPlacement && !health.isExpired;

  const fullUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/shop/${vendor.shopUsername}`
      : `https://ethiopiamarket.com/shop/${vendor.shopUsername}`;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-5">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--brand-primary)] dark:text-blue-400 hover:underline"
      >
        <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
        <span>{lang === 'am' ? 'ወደ ሻጭ ዳሽቦርድ / ገበያ ተመለስ' : 'Back to Subscription Console'}</span>
      </button>

      {/* Public Storefront Hero Banner */}
      <div className="rounded-lg bg-gradient-to-r from-[#124392] to-[#1B56B5] text-white p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-sm">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 rounded bg-white/15 px-2 py-0.5 text-[11px] font-mono">
              <Store className="w-3 h-3 text-[#FFCA18]" aria-hidden="true" />
              /shop/{vendor.shopUsername}
            </span>
            {isVerified && (
              <span className="inline-flex items-center gap-1 rounded bg-emerald-500 text-white px-2 py-0.5 text-[11px] font-bold">
                <ShieldCheck className="w-3 h-3" aria-hidden="true" />
                {lang === 'am' ? 'የተረጋገጠ ሻጭ' : 'Verified Seller'}
              </span>
            )}
            {isTopPlacement && (
              <span className="inline-flex items-center gap-1 rounded bg-[#FFCA18] text-[#111827] px-2 py-0.5 text-[11px] font-bold">
                <Crown className="w-3 h-3" aria-hidden="true" />
                {lang === 'am' ? 'ከፍተኛ ቦታ (Featured)' : 'Featured Pro Store'}
              </span>
            )}
          </div>

          <h1 className="text-xl sm:text-2xl font-extrabold">
            {lang === 'am' ? vendor.businessNameAm : vendor.businessNameEn}
          </h1>

          <div className="flex flex-wrap items-center gap-3 text-xs text-white/85">
            <span className="inline-flex items-center gap-1">
              <MapPin className="w-3.5 h-3.5 text-[#FFCA18]" aria-hidden="true" />
              {vendor.city}, Ethiopia
            </span>
            <span>·</span>
            <span>{vendor.telegramHandle}</span>
            <span>·</span>
            <span>{visibleProducts.length} active products</span>
          </div>
        </div>

        <button
          type="button"
          onClick={async () => {
            try {
              if (navigator.clipboard && window.isSecureContext) {
                await navigator.clipboard.writeText(fullUrl);
              }
            } catch {
              // ignore restricted clipboard permission in headless/sandboxed iframes
            }
            setCopied(true);
            window.setTimeout(() => setCopied(false), 2000);
          }}
          className="inline-flex items-center gap-1.5 self-start md:self-auto rounded bg-[#FFCA18] text-[#111827] px-4 py-2 text-xs font-bold hover:brightness-105"
        >
          {copied ? <Check className="w-3.5 h-3.5" aria-hidden="true" /> : <Copy className="w-3.5 h-3.5" aria-hidden="true" />}
          <span>{copied ? (lang === 'am' ? 'ተቀድቷል!' : 'Copied!') : lang === 'am' ? 'የሱቅ ሊንክ ቅዳ' : 'Copy Store Link'}</span>
        </button>
      </div>

      {hiddenCount > 0 && (
        <div className="rounded-md border border-amber-300 bg-amber-50 dark:bg-amber-950/35 p-3 text-xs text-amber-900 dark:text-amber-200">
          {lang === 'am'
            ? `ማሳሰቢያ፦ በፓኬጅ ማለቅ ምክንያት ${hiddenCount} ተጨማሪ ምርቶች ለገዢዎች ተደብቀዋል (የመጀመሪያዎቹ ${visibleProducts.length} ብቻ ይታያሉ)።`
            : `Note: ${hiddenCount} over-limit products are automatically hidden from buyers until the vendor renews their paid plan.`}
        </div>
      )}

      {/* Active Storefront Coupons */}
      {plan.discountCoupons && !health.isExpired && vendor.coupons.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="font-semibold text-neutral-600 dark:text-slate-300 inline-flex items-center gap-1">
            <Tag className="w-3.5 h-3.5 text-[#EE5A24]" aria-hidden="true" />
            {lang === 'am' ? 'የሱቅ ቅናሽ ኩፖኖች፦' : 'Store Promo Codes:'}
          </span>
          {vendor.coupons.map((c) => (
            <span
              key={c.code}
              className="rounded bg-[#FFCA18]/25 border border-[#FFCA18] px-2.5 py-0.5 font-mono font-bold text-neutral-900 dark:text-amber-200"
            >
              {c.code} (-{c.discountPct}%)
            </span>
          ))}
        </div>
      )}

      {/* Storefront Product Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
        {visibleProducts.map((prod) => (
          <article
            key={prod.id}
            className="rounded-md bg-white dark:bg-slate-900 border border-neutral-200 dark:border-slate-800 p-3.5 flex flex-col justify-between gap-2.5"
          >
            <div>
              <div className="text-[10px] font-mono uppercase text-neutral-500">{prod.category}</div>
              <h2 className="mt-1 text-xs sm:text-sm font-semibold text-neutral-900 dark:text-white line-clamp-2">
                {lang === 'am' ? prod.titleAm : prod.titleEn}
              </h2>
            </div>
            <div className="pt-2 border-t border-neutral-100 dark:border-slate-800 flex items-center justify-between gap-2">
              <span className="text-xs sm:text-sm font-bold font-mono tabular-nums text-[var(--brand-primary)] dark:text-blue-400">
                {formatEtb(prod.priceEtb, lang)}
              </span>
              <span className="text-[10px] text-neutral-500 font-mono">
                {prod.stock} in stock
              </span>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
};
