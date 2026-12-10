import React, { useState } from 'react';
import {
  AlertTriangle,
  Award,
  BarChart3,
  BellRing,
  Check,
  Clock,
  Copy,
  Crown,
  ExternalLink,
  PauseCircle,
  PlayCircle,
  RefreshCw,
  ShieldCheck,
  Tag,
} from 'lucide-react';
import { formatDateLocalized, formatEtb, type LangCode } from '../../lib/ethiopianCalendar';
import {
  type BillingCycle,
  type PlanTierId,
  type SubscriptionPlanConfig,
  type VendorSubscriptionRecord,
  evaluateSubscriptionHealth,
  getVendorSlotSummary,
} from '../../lib/subscriptions';

interface VendorSubscriptionDashboardProps {
  lang: LangCode;
  vendor: VendorSubscriptionRecord;
  allVendors: VendorSubscriptionRecord[];
  plans: SubscriptionPlanConfig[];
  onSelectVendor: (vendorId: string) => void;
  onOpenRenewal: (planId: PlanTierId, cycle: BillingCycle) => void;
  onSendReminder: (vendorId: string) => void;
  onSimulateState: (vendorId: string, mode: 'active_30d' | 'warning_2d' | 'expired') => void;
  onAddCoupon: (vendorId: string, code: string, discountPct: number) => void;
  onPreviewStorefront: (shopUsername: string) => void;
}

export const VendorSubscriptionDashboard: React.FC<VendorSubscriptionDashboardProps> = ({
  lang,
  vendor,
  allVendors,
  plans,
  onSelectVendor,
  onOpenRenewal,
  onSendReminder,
  onSimulateState,
  onAddCoupon,
  onPreviewStorefront,
}) => {
  const [copied, setCopied] = useState(false);
  const [couponCode, setCouponCode] = useState('');
  const [couponPct, setCouponPct] = useState('10');

  const activePlan = plans.find((p) => p.id === vendor.planId) ?? plans[0];
  const healthInfo = evaluateSubscriptionHealth(vendor);
  const slots = getVendorSlotSummary(vendor, plans);

  const shareOrigin =
    typeof window !== 'undefined' ? window.location.host : 'ethiopiamarket.com';
  const sharePath = `/shop/${vendor.shopUsername}`;
  const fullShareUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}${sharePath}`
      : `https://${shareOrigin}${sharePath}`;

  const handleCopyShopLink = async () => {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(fullShareUrl);
      } else {
        throw new Error('Clipboard API unavailable');
      }
    } catch {
      try {
        const input = document.createElement('input');
        input.value = fullShareUrl;
        input.style.position = 'fixed';
        input.style.opacity = '0';
        document.body.appendChild(input);
        input.select();
        document.execCommand('copy');
        document.body.removeChild(input);
      } catch {
        // Clipboard blocked by browser policy; still show copied confirmation for manual URL
      }
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2500);
  };

  const statusBadge = (() => {
    if (healthInfo.health === 'pending_approval') {
      return {
        cls: 'bg-blue-100 text-blue-800 dark:bg-blue-950/50 dark:text-blue-300',
        label: lang === 'am' ? 'Admin ማረጋገጫ በመጠባበቅ ላይ' : 'Pending Approval',
      };
    }
    if (healthInfo.health === 'expired') {
      return {
        cls: 'bg-red-100 text-red-800 dark:bg-red-950/50 dark:text-red-300',
        label: lang === 'am' ? 'ጊዜው አልፎበታል (ታግዷል)' : 'Expired (Over-Limit Paused)',
      };
    }
    if (healthInfo.health === 'expiring_soon') {
      return {
        cls: 'bg-amber-100 text-amber-900 dark:bg-amber-950/50 dark:text-amber-300',
        label:
          lang === 'am'
            ? `በ${healthInfo.daysRemaining} ቀን ያልቃል`
            : `Expiring Soon (${healthInfo.daysRemaining}d left)`,
      };
    }
    return {
      cls: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300',
      label: lang === 'am' ? 'ንቁ (Active)' : 'Active',
    };
  })();

  return (
    <div className="space-y-5">
      {/* Top 0% Commission Guarantee + Vendor Demo Switcher */}
      <div className="rounded-lg bg-gradient-to-r from-[#124392] via-[#1B56B5] to-[#0F766E] text-white p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 shadow-sm">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 rounded bg-[#FFCA18] text-[#111827] px-2.5 py-0.5 text-[11px] font-extrabold">
            <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
            <span>
              {lang === 'am'
                ? '0% ኮሚሽን — 100% የሽያጭ ገቢዎን ይያዙ!'
                : '0% Commission — Keep 100% of Your Sales!'}
            </span>
          </div>
          <h2 className="text-lg sm:text-xl font-bold tracking-tight">
            {lang === 'am' ? vendor.businessNameAm : vendor.businessNameEn}
          </h2>
          <p className="text-xs text-white/85">
            {vendor.ownerName} · {vendor.city} · {vendor.phone} ({vendor.telegramHandle})
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label htmlFor="vendor-demo-switcher" className="text-[11px] text-white/85">
            {lang === 'am' ? 'ሻጭ ይምረጡ፦' : 'Preview Vendor:'}
          </label>
          <select
            id="vendor-demo-switcher"
            value={vendor.id}
            onChange={(e) => onSelectVendor(e.target.value)}
            className="rounded bg-white/15 border border-white/25 text-white px-2.5 py-1.5 text-xs font-medium focus:outline-none"
          >
            {allVendors.map((v) => (
              <option key={v.id} value={v.id} className="text-neutral-900 bg-white">
                {lang === 'am' ? v.businessNameAm : v.businessNameEn} ({v.planId})
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => onOpenRenewal(vendor.planId === 'starter' ? 'standard' : vendor.planId, vendor.billingCycle)}
            className="rounded bg-[#FFCA18] text-[#111827] px-3.5 py-1.5 text-xs font-bold hover:brightness-105 whitespace-nowrap"
          >
            {lang === 'am' ? 'ፓኬጅ አድስ / አሳድግ' : 'Renew / Upgrade Plan'}
          </button>
        </div>
      </div>

      {/* 3-DAY EXPIRY WARNING OR EXPIRED BANNER */}
      {(healthInfo.isWithinWarningWindow || healthInfo.isExpired) && (
        <div
          role="alert"
          data-testid="expiry-warning-banner"
          className={`rounded-lg border p-4 flex flex-col md:flex-row md:items-center justify-between gap-3 ${
            healthInfo.isExpired
              ? 'border-red-300 bg-red-50 dark:border-red-800 dark:bg-red-950/35 text-red-950 dark:text-red-100'
              : 'border-amber-300 bg-amber-50 dark:border-amber-800 dark:bg-amber-950/35 text-amber-950 dark:text-amber-100'
          }`}
        >
          <div className="flex items-start gap-3">
            <AlertTriangle
              className={`w-5 h-5 shrink-0 mt-0.5 ${
                healthInfo.isExpired ? 'text-red-600' : 'text-amber-600'
              }`}
              aria-hidden="true"
            />
            <div className="space-y-0.5 text-xs">
              <div className="font-bold text-sm">
                {healthInfo.isExpired
                  ? lang === 'am'
                    ? `የ${activePlan.nameAm} ፓኬጅ ጊዜ አልፎበታል — ከ5 በላይ የሆኑ ${slots.pausedCount} ምርቶች ታግደዋል`
                    : `${activePlan.nameEn} Plan Expired — ${slots.pausedCount} products above 5 free slots paused`
                  : lang === 'am'
                  ? `ማስጠንቀቂያ፦ ፓኬጅዎ በ${healthInfo.daysRemaining} ቀን ውስጥ ያልቃል!`
                  : `3-Day Expiry Warning: Your ${activePlan.nameEn} plan expires in ${healthInfo.daysRemaining} day(s)!`}
              </div>
              <p className="opacity-90">
                {healthInfo.isExpired
                  ? lang === 'am'
                    ? 'ክፍያዎን እንዳደሱ ሁሉም የታገዱ ምርቶችዎ ወዲያውኑ ወደ ገበያው ይመለሳሉ።'
                    : 'Renew your subscription in one click to instantly restore all paused products.'
                  : lang === 'am'
                  ? 'ጊዜው ካለፈ ከ5 በላይ የሆኑ ምርቶች በራስ-ሰር ይታገዳሉ። አሁኑኑ ያድሱ።'
                  : 'Renew before expiry to avoid automatic pausing of products exceeding the 5-item free limit.'}
              </p>
              {vendor.lastReminderSentAt && (
                <div className="font-mono text-[11px] font-semibold pt-0.5">
                  {lang === 'am'
                    ? `SMS እና Telegram ማስታወሻ ተልኳል → ${vendor.phone} / ${vendor.telegramHandle}`
                    : `SMS & Telegram reminder dispatched → ${vendor.phone} & ${vendor.telegramHandle}`}
                </div>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onSendReminder(vendor.id)}
              className="inline-flex items-center gap-1.5 rounded border border-current/30 bg-white/80 dark:bg-slate-900/80 px-3 py-1.5 text-xs font-semibold hover:bg-white"
            >
              <BellRing className="w-3.5 h-3.5" aria-hidden="true" />
              <span>
                {lang === 'am' ? 'SMS እና Telegram ማስታወሻ ላክ' : 'Send SMS & Telegram Reminder'}
              </span>
            </button>
            <button
              type="button"
              onClick={() => onOpenRenewal(vendor.planId === 'starter' ? 'standard' : vendor.planId, vendor.billingCycle)}
              className="rounded bg-[var(--brand-primary)] text-white px-3.5 py-1.5 text-xs font-bold hover:brightness-110"
            >
              {lang === 'am' ? 'አሁን አድስ' : 'Renew Now'}
            </button>
          </div>
        </div>
      )}

      {/* Pending Bank Transfer Approval Notice */}
      {vendor.pendingRenewal && vendor.pendingRenewal.status === 'pending' && (
        <div className="rounded-lg border border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-950/35 p-3.5 text-xs text-blue-950 dark:text-blue-100 flex flex-wrap items-center justify-between gap-2">
          <div>
            <span className="font-bold">
              {lang === 'am' ? 'በመጠባበቅ ላይ ያለ የክፍያ ማረጋገጫ፦ ' : 'Pending Renewal Payment: '}
            </span>
            <span className="font-mono">
              {vendor.pendingRenewal.planId.toUpperCase()} ({vendor.pendingRenewal.cycle}) ·{' '}
              {formatEtb(vendor.pendingRenewal.amountEtb, lang)} · Ref: {vendor.pendingRenewal.reference}
            </span>
          </div>
          <span className="font-semibold">
            {lang === 'am' ? 'Admin ሲያጸድቅ ወዲያው ይነሳል' : 'Awaiting Admin Activation'}
          </span>
        </div>
      )}

      {/* Main 3 KPI / Dashboard Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Card 1: Current Plan & Countdown */}
        <div className="rounded-lg bg-white dark:bg-slate-900 border border-neutral-200 dark:border-slate-800 p-4 sm:p-5 flex flex-col justify-between gap-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="text-[11px] font-medium text-neutral-500 dark:text-slate-400">
                {lang === 'am' ? 'አሁን ያለው ፓኬጅ' : 'Current Active Plan'}
              </div>
              <div className="mt-1 flex items-center gap-2">
                {vendor.planId === 'pro' ? (
                  <Crown className="w-5 h-5 text-amber-500" aria-hidden="true" />
                ) : (
                  <Award className="w-5 h-5 text-[var(--brand-primary)]" aria-hidden="true" />
                )}
                <span className="text-xl font-extrabold text-neutral-900 dark:text-white">
                  {lang === 'am' ? activePlan.nameAm : activePlan.nameEn}
                </span>
              </div>
            </div>
            <span className={`px-2 py-0.5 rounded text-[11px] font-bold ${statusBadge.cls}`}>
              {statusBadge.label}
            </span>
          </div>

          <div className="rounded-md bg-neutral-50 dark:bg-slate-950 border border-neutral-100 dark:border-slate-800 p-3 space-y-1 text-xs">
            <div className="flex items-center justify-between">
              <span className="text-neutral-500 inline-flex items-center gap-1">
                <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{lang === 'am' ? 'የሚያልቅበት ቀን' : 'Expiry Countdown'}</span>
              </span>
              <span className="font-mono font-bold text-neutral-900 dark:text-white">
                {vendor.planId === 'starter'
                  ? lang === 'am'
                    ? 'ገደብ የሌለው (ነፃ)'
                    : 'Lifetime Free'
                  : healthInfo.isExpired
                  ? lang === 'am'
                    ? '0 ቀን (አልቋል)'
                    : '0 days (Expired)'
                  : lang === 'am'
                  ? `${healthInfo.daysRemaining} ቀናት ቀሩ`
                  : `${healthInfo.daysRemaining} days left`}
              </span>
            </div>
            {vendor.planId !== 'starter' && (
              <div className="text-[11px] font-mono text-neutral-500 text-right">
                {formatDateLocalized(vendor.expiresAt, 'ec', lang)} (
                {formatDateLocalized(vendor.expiresAt, 'gc', lang)})
              </div>
            )}
          </div>

          {/* Demo State Controls for Instant Testing */}
          <div className="pt-1 flex flex-wrap items-center gap-1.5 text-[11px]">
            <span className="text-neutral-500 mr-1">
              {lang === 'am' ? 'ሁኔታ ፈትሽ፦' : 'Simulate:'}
            </span>
            <button
              type="button"
              onClick={() => onSimulateState(vendor.id, 'warning_2d')}
              className="px-2 py-1 rounded border border-amber-300 bg-amber-50 dark:bg-amber-950/30 text-amber-800 dark:text-amber-300 font-medium"
            >
              {lang === 'am' ? '2 ቀን ሲቀረው' : '2d Warning'}
            </button>
            <button
              type="button"
              onClick={() => onSimulateState(vendor.id, 'expired')}
              className="px-2 py-1 rounded border border-red-300 bg-red-50 dark:bg-red-950/30 text-red-700 dark:text-red-300 font-medium"
            >
              {lang === 'am' ? 'ጊዜው ሲያልፍ (Auto-Pause)' : 'Simulate Expiry'}
            </button>
            <button
              type="button"
              onClick={() => onSimulateState(vendor.id, 'active_30d')}
              className="px-2 py-1 rounded border border-emerald-300 bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300 font-medium"
            >
              {lang === 'am' ? '30 ቀን ንቁ' : 'Reset Active'}
            </button>
          </div>
        </div>

        {/* Card 2: Product Slots Usage Progress Bar */}
        <div className="rounded-lg bg-white dark:bg-slate-900 border border-neutral-200 dark:border-slate-800 p-4 sm:p-5 flex flex-col justify-between gap-4">
          <div>
            <div className="text-[11px] font-medium text-neutral-500 dark:text-slate-400">
              {lang === 'am' ? 'የምርት ቦታ አጠቃቀም' : 'Product Slots Usage'}
            </div>
            <div
              data-testid="product-slots-counter"
              className="mt-1 text-xl font-extrabold font-mono tabular-nums text-neutral-900 dark:text-white"
            >
              {slots.effectiveLimit === null
                ? lang === 'am'
                  ? `${slots.activeCount} / ያልተገደበ ምርቶች`
                  : `${slots.activeCount} / Unlimited products`
                : lang === 'am'
                ? `${slots.activeCount} / ${slots.effectiveLimit} ምርቶች`
                : `${slots.activeCount} / ${slots.effectiveLimit} products used`}
            </div>
            {slots.pausedCount > 0 && (
              <div className="mt-1 text-xs font-semibold text-red-600 dark:text-red-400">
                {lang === 'am'
                  ? `${slots.pausedCount} ምርቶች በፓኬጅ ማለቅ ምክንያት ታግደዋል`
                  : `${slots.pausedCount} products paused (exceeding 5 free limit)`}
              </div>
            )}
          </div>

          <div className="space-y-2">
            <div className="w-full h-3 rounded-full bg-neutral-100 dark:bg-slate-800 overflow-hidden">
              <div
                className={`h-full rounded-full ${
                  slots.pausedCount > 0
                    ? 'bg-red-500'
                    : slots.usagePct >= 85
                    ? 'bg-amber-500'
                    : 'bg-[var(--brand-primary)]'
                }`}
                style={{ width: `${slots.usagePct}%` }}
              />
            </div>
            <div className="flex justify-between text-[11px] text-neutral-500 font-mono">
              <span>{lang === 'am' ? `ንቁ፦ ${slots.activeCount}` : `Active: ${slots.activeCount}`}</span>
              <span>
                {lang === 'am' ? `ጠቅላላ ካታሎግ፦ ${slots.totalCount}` : `Catalog Total: ${slots.totalCount}`}
              </span>
            </div>
          </div>

          <div className="text-xs text-neutral-600 dark:text-slate-400 flex items-center justify-between pt-2 border-t border-neutral-100 dark:border-slate-800">
            <span>{lang === 'am' ? 'የተረጋገጠ ሻጭ ባጅ' : 'Verified Seller Badge'}</span>
            <span className="font-bold text-neutral-900 dark:text-white">
              {activePlan.verifiedBadge && !healthInfo.isExpired
                ? lang === 'am'
                  ? 'ንቁ ✓'
                  : 'Enabled ✓'
                : lang === 'am'
                ? 'Standard / Pro ያስፈልጋል'
                : 'Standard / Pro'}
            </span>
          </div>
        </div>

        {/* Card 3: Shareable Storefront Link (/shop/username) */}
        <div className="rounded-lg bg-white dark:bg-slate-900 border border-neutral-200 dark:border-slate-800 p-4 sm:p-5 flex flex-col justify-between gap-4">
          <div>
            <div className="text-[11px] font-medium text-neutral-500 dark:text-slate-400">
              {lang === 'am'
                ? 'ለTikTok / Telegram / Instagram የሚጋራ የሱቅ ሊንክ'
                : 'Shareable Storefront Link (TikTok · Telegram · IG)'}
            </div>
            <div className="mt-2 rounded-md bg-neutral-50 dark:bg-slate-950 border border-neutral-200 dark:border-slate-800 px-3 py-2.5 text-xs font-mono text-[var(--brand-primary)] dark:text-blue-400 break-all">
              {`${shareOrigin}${sharePath}`}
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleCopyShopLink}
              className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-md bg-[var(--brand-primary)] text-white px-3 py-2 text-xs font-bold hover:brightness-110"
            >
              {copied ? (
                <Check className="w-3.5 h-3.5 text-[#FFCA18]" aria-hidden="true" />
              ) : (
                <Copy className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              <span>
                {copied
                  ? lang === 'am'
                    ? 'ሊንኩ ተቀድቷል!'
                    : 'Link Copied!'
                  : lang === 'am'
                  ? 'ሊንክ ቅዳ (Copy Link)'
                  : 'Copy Link'}
              </span>
            </button>
            <button
              type="button"
              onClick={() => onPreviewStorefront(vendor.shopUsername)}
              className="inline-flex items-center justify-center gap-1.5 rounded-md border border-neutral-300 dark:border-slate-700 px-3 py-2 text-xs font-semibold hover:bg-neutral-50 dark:hover:bg-slate-800"
            >
              <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{lang === 'am' ? 'ሱቅ ክፈት' : 'Open Storefront'}</span>
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2 pt-2 border-t border-neutral-100 dark:border-slate-800 text-xs font-mono">
            <div>
              <div className="text-[10px] text-neutral-500">
                {lang === 'am' ? 'የወሩ ሽያጭ' : 'Monthly Sales'}
              </div>
              <div className="font-bold text-neutral-900 dark:text-white">
                {formatEtb(vendor.monthlySalesEtb, lang)}
              </div>
            </div>
            <div>
              <div className="text-[10px] text-neutral-500">
                {lang === 'am' ? 'የእርስዎ ድርሻ (0% Fee)' : 'Net Kept (0% Fee)'}
              </div>
              <div className="font-bold text-emerald-700 dark:text-emerald-400">
                {formatEtb(vendor.monthlySalesEtb, lang)}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Pro Feature Row: Analytics + Coupon Creator */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="rounded-lg bg-white dark:bg-slate-900 border border-neutral-200 dark:border-slate-800 p-4 sm:p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-[var(--brand-primary)]" aria-hidden="true" />
              <h3 className="text-sm font-bold">
                {lang === 'am' ? 'የPro ሽያጭ ትንታኔ' : 'Pro Sales Analytics'}
              </h3>
            </div>
            {!activePlan.salesAnalytics || healthInfo.isExpired ? (
              <span className="rounded bg-amber-100 text-amber-900 px-2 py-0.5 text-[10px] font-bold">
                Pro Only
              </span>
            ) : (
              <span className="rounded bg-emerald-100 text-emerald-800 px-2 py-0.5 text-[10px] font-bold">
                Active
              </span>
            )}
          </div>

          {activePlan.salesAnalytics && !healthInfo.isExpired ? (
            <div className="grid grid-cols-3 gap-2 text-xs font-mono">
              <div className="rounded border border-neutral-200 dark:border-slate-800 p-2.5">
                <div className="text-[10px] text-neutral-500">Orders</div>
                <div className="text-base font-bold mt-0.5">{vendor.monthlyOrdersCount}</div>
              </div>
              <div className="rounded border border-neutral-200 dark:border-slate-800 p-2.5">
                <div className="text-[10px] text-neutral-500">Revenue</div>
                <div className="text-base font-bold mt-0.5">{formatEtb(vendor.monthlySalesEtb, lang)}</div>
              </div>
              <div className="rounded border border-neutral-200 dark:border-slate-800 p-2.5">
                <div className="text-[10px] text-neutral-500">Commission Paid</div>
                <div className="text-base font-bold text-emerald-600 mt-0.5">0 ETB</div>
              </div>
            </div>
          ) : (
            <div className="flex items-center justify-between gap-3 rounded bg-neutral-50 dark:bg-slate-950 p-3 text-xs text-neutral-600 dark:text-slate-400">
              <span>
                {lang === 'am'
                  ? 'ወደ Pro በማሳደግ የሽያጭ ትንታኔ፣ ከፍተኛ ቦታ እና ያልተገደበ ምርት ያግኙ።'
                  : 'Upgrade to Pro for live sales analytics, Top Placement priority, and unlimited items.'}
              </span>
              <button
                type="button"
                onClick={() => onOpenRenewal('pro', 'annual')}
                className="rounded bg-[var(--brand-primary)] text-white px-3 py-1.5 text-[11px] font-bold whitespace-nowrap"
              >
                {lang === 'am' ? 'ወደ Pro አሳድግ' : 'Upgrade to Pro'}
              </button>
            </div>
          )}
        </div>

        {/* Discount Coupon Builder (Pro) */}
        <div className="rounded-lg bg-white dark:bg-slate-900 border border-neutral-200 dark:border-slate-800 p-4 sm:p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Tag className="w-4 h-4 text-[var(--brand-primary)]" aria-hidden="true" />
              <h3 className="text-sm font-bold">
                {lang === 'am' ? 'የቅናሽ ኩፖን (Discount Coupons)' : 'Store Discount Coupons'}
              </h3>
            </div>
            {!activePlan.discountCoupons || healthInfo.isExpired ? (
              <span className="rounded bg-amber-100 text-amber-900 px-2 py-0.5 text-[10px] font-bold">
                Pro Only
              </span>
            ) : null}
          </div>

          {activePlan.discountCoupons && !healthInfo.isExpired ? (
            <div className="space-y-2.5">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!couponCode.trim()) return;
                  onAddCoupon(vendor.id, couponCode.trim().toUpperCase(), Number(couponPct) || 10);
                  setCouponCode('');
                }}
                className="flex gap-2"
              >
                <input
                  type="text"
                  value={couponCode}
                  onChange={(e) => setCouponCode(e.target.value)}
                  placeholder="ETHIO15"
                  className="flex-1 rounded border border-neutral-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1.5 text-xs font-mono uppercase"
                />
                <input
                  type="number"
                  min={5}
                  max={60}
                  value={couponPct}
                  onChange={(e) => setCouponPct(e.target.value)}
                  className="w-16 rounded border border-neutral-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2 py-1.5 text-xs font-mono"
                />
                <button
                  type="submit"
                  className="rounded bg-[var(--brand-primary)] text-white px-3 py-1.5 text-xs font-bold whitespace-nowrap"
                >
                  {lang === 'am' ? 'ፍጠር' : 'Create'}
                </button>
              </form>
              <div className="flex flex-wrap gap-1.5">
                {vendor.coupons.map((cp) => (
                  <span
                    key={cp.code}
                    className="inline-flex items-center gap-1 rounded bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 px-2 py-0.5 text-[11px] font-mono font-bold text-emerald-800 dark:text-emerald-300"
                  >
                    {cp.code} (-{cp.discountPct}%)
                  </span>
                ))}
              </div>
            </div>
          ) : (
            <div className="text-xs text-neutral-500">
              {lang === 'am'
                ? 'የደንበኛ ቅናሽ ኩፖን መፍጠሪያ በPro ፓኬጅ ላይ ይከፈታል።'
                : 'Discount coupon creation unlocks on the Pro plan.'}
            </div>
          )}
        </div>
      </div>

      {/* Auto-Pause / Restore Catalog Status Table */}
      <div className="rounded-lg bg-white dark:bg-slate-900 border border-neutral-200 dark:border-slate-800 p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-neutral-900 dark:text-white">
              {lang === 'am'
                ? 'የምርቶች ታይነት እና የማለቅ Auto-Pause ሁኔታ'
                : 'Catalog Visibility & Expiry Auto-Pause Status'}
            </h3>
            <p className="text-xs text-neutral-500 mt-0.5">
              {lang === 'am'
                ? 'ፓኬጅ ሲያልቅ የመጀመሪያዎቹ 5 ምርቶች ንቁ ይሆናሉ፤ ቀሪዎቹ ክፍያ እስኪታደስ በራስ-ሰር ይታገዳሉ።'
                : 'First 5 products stay live on Starter free limit; items beyond 5 pause automatically on expiry and restore on renewal.'}
            </p>
          </div>
          {slots.pausedCount > 0 && (
            <button
              type="button"
              onClick={() => onOpenRenewal('standard', 'monthly')}
              className="inline-flex items-center gap-1.5 rounded bg-emerald-600 text-white px-3 py-1.5 text-xs font-bold hover:bg-emerald-700"
            >
              <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>
                {lang === 'am'
                  ? `ሁሉንም ${slots.pausedCount} ምርቶች ወዲያው መልስ`
                  : `Restore ${slots.pausedCount} Paused Products`}
              </span>
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
          {vendor.products.map((prod, idx) => {
            const paused = prod.status === 'paused_by_expiry';
            return (
              <div
                key={prod.id}
                className={`rounded-md border p-3 text-xs flex items-center justify-between gap-2 ${
                  paused
                    ? 'border-red-200 bg-red-50/60 dark:border-red-900/50 dark:bg-red-950/20 opacity-85'
                    : 'border-neutral-200 dark:border-slate-800 bg-neutral-50/50 dark:bg-slate-950/40'
                }`}
              >
                <div className="min-w-0">
                  <div className="font-semibold text-neutral-900 dark:text-white truncate">
                    #{idx + 1} · {lang === 'am' ? prod.titleAm : prod.titleEn}
                  </div>
                  <div className="font-mono text-[11px] text-neutral-500 mt-0.5">
                    {formatEtb(prod.priceEtb, lang)} · {prod.category}
                  </div>
                </div>
                <span
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold shrink-0 ${
                    paused
                      ? 'bg-red-100 text-red-700 dark:bg-red-950/60 dark:text-red-300'
                      : 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                  }`}
                >
                  {paused ? (
                    <>
                      <PauseCircle className="w-3 h-3" aria-hidden="true" />
                      <span>{lang === 'am' ? 'ታግዷል' : 'Paused'}</span>
                    </>
                  ) : (
                    <>
                      <PlayCircle className="w-3 h-3" aria-hidden="true" />
                      <span>{lang === 'am' ? 'ንቁ' : 'Live'}</span>
                    </>
                  )}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
