import React from 'react';
import { Award, Check, Crown, ShieldCheck, Sparkles } from 'lucide-react';
import { formatEtb, type LangCode } from '../../lib/ethiopianCalendar';
import {
  type BillingCycle,
  type PlanTierId,
  type SubscriptionPlanConfig,
  getPlanCyclePrice,
} from '../../lib/subscriptions';

interface PlanPricingGridProps {
  lang: LangCode;
  plans: SubscriptionPlanConfig[];
  selectedCycle: BillingCycle;
  onSelectCycle: (cycle: BillingCycle) => void;
  currentPlanId: PlanTierId;
  onChoosePlan: (planId: PlanTierId, cycle: BillingCycle) => void;
}

export const PlanPricingGrid: React.FC<PlanPricingGridProps> = ({
  lang,
  plans,
  selectedCycle,
  onSelectCycle,
  currentPlanId,
  onChoosePlan,
}) => {
  const cycles: Array<{
    id: BillingCycle;
    labelEn: string;
    labelAm: string;
    badgeEn?: string;
    badgeAm?: string;
  }> = [
    { id: 'monthly', labelEn: 'Monthly', labelAm: 'በወር' },
    { id: 'quarterly', labelEn: '3 Months', labelAm: 'ለ3 ወር', badgeEn: '-10%', badgeAm: '-10%' },
    {
      id: 'annual',
      labelEn: 'Annual',
      labelAm: 'ዓመታዊ',
      badgeEn: '2 Months Free',
      badgeAm: '2 ወር ነፃ',
    },
  ];

  return (
    <div className="space-y-5">
      {/* Header + Billing Cycle Toggle */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 rounded-lg bg-white dark:bg-slate-900 border border-neutral-200 dark:border-slate-800 p-4 sm:p-5">
        <div>
          <div className="inline-flex items-center gap-1.5 rounded bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 px-2.5 py-0.5 text-[11px] font-bold">
            <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
            <span>
              {lang === 'am'
                ? '0% ኮሚሽን — 100% የሽያጭ ገቢዎን ይያዙ'
                : '0% Commission — Keep 100% of Your Sales'}
            </span>
          </div>
          <h3 className="mt-2 text-base sm:text-lg font-bold text-neutral-900 dark:text-white">
            {lang === 'am'
              ? 'ግልጽ የሻጭ ወርሃዊ/ዓመታዊ ፓኬጆች (በብር)'
              : 'Transparent Ethiopian Vendor Plans (in ETB)'}
          </h3>
          <p className="text-xs text-neutral-500 dark:text-slate-400 mt-0.5">
            {lang === 'am'
              ? 'በወርሃዊ፣ በ3-ወር ወይም 2 ወር ነፃ በሚያስገኘው ዓመታዊ ክፍያ ይምረጡ።'
              : 'Choose Monthly, 3-Month, or Annual billing with 2 Months Free automatically applied.'}
          </p>
        </div>

        <div
          role="group"
          aria-label={lang === 'am' ? 'የክፍያ ጊዜ ምርጫ' : 'Billing Cycle'}
          className="inline-flex flex-wrap items-center gap-1 p-1 rounded-md bg-neutral-100 dark:bg-slate-800 self-start"
        >
          {cycles.map((c) => {
            const active = selectedCycle === c.id;
            return (
              <button
                key={c.id}
                type="button"
                aria-pressed={active}
                onClick={() => onSelectCycle(c.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-2 rounded text-xs font-semibold transition-all whitespace-nowrap ${
                  active
                    ? 'bg-[var(--brand-primary)] text-white shadow-sm'
                    : 'text-neutral-700 dark:text-slate-300 hover:bg-white/60 dark:hover:bg-slate-700'
                }`}
              >
                <span>{lang === 'am' ? c.labelAm : c.labelEn}</span>
                {(c.badgeEn || c.badgeAm) && (
                  <span
                    className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                      active
                        ? 'bg-[#FFCA18] text-[#111827]'
                        : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                    }`}
                  >
                    {lang === 'am' ? c.badgeAm : c.badgeEn}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* 3 Tiered Plan Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-stretch">
        {plans.map((plan) => {
          const pricing = getPlanCyclePrice(plan, selectedCycle);
          const isCurrent = currentPlanId === plan.id;
          const isPro = plan.id === 'pro';
          const isStandard = plan.id === 'standard';

          const features = [
            plan.productLimit === null
              ? lang === 'am'
                ? 'ያልተገደበ የምርት ብዛት'
                : 'Unlimited products'
              : lang === 'am'
              ? `እስከ ${plan.productLimit} ምርቶች`
              : `Up to ${plan.productLimit} products`,
            lang === 'am'
              ? '0% የሽያጭ ኮሚሽን (100% ለእርስዎ)'
              : '0% commission on all sales',
            lang === 'am'
              ? 'የግል ሱቅ ሊንክ (/shop/username)'
              : 'Shareable storefront (/shop/username)',
            plan.verifiedBadge
              ? lang === 'am'
                ? '"የተረጋገጠ ሻጭ" (Verified Seller) ባጅ'
                : '"Verified Seller" trust badge'
              : null,
            plan.orderManagement
              ? lang === 'am'
                ? 'በመድረኩ ውስጥ የትዕዛዝ አስተዳደር'
                : 'In-app order management'
              : null,
            plan.featuredPlacement
              ? lang === 'am'
                ? 'ቅድሚያ / ከፍተኛ ቦታ (Featured Placement)'
                : 'Featured / Top Placement priority'
              : null,
            plan.salesAnalytics
              ? lang === 'am'
                ? 'ዝርዝር የሽያጭ ትንታኔ'
                : 'Sales analytics & reports'
              : null,
            plan.discountCoupons
              ? lang === 'am'
                ? 'የቅናሽ ኩፖን (Coupon) መፍጠሪያ'
                : 'Discount coupon creation'
              : null,
          ].filter(Boolean) as string[];

          return (
            <div
              key={plan.id}
              data-testid={`plan-card-${plan.id}`}
              className={`rounded-lg bg-white dark:bg-slate-900 border flex flex-col justify-between p-5 transition-shadow ${
                isStandard
                  ? 'border-[var(--brand-primary)] ring-1 ring-[var(--brand-primary)] shadow-md'
                  : isPro
                  ? 'border-[#FFCA18] ring-1 ring-[#FFCA18]/60 shadow-sm'
                  : 'border-neutral-200 dark:border-slate-800'
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <div className="inline-flex items-center gap-1.5">
                    {isPro ? (
                      <Crown className="w-4 h-4 text-amber-500" aria-hidden="true" />
                    ) : isStandard ? (
                      <Award className="w-4 h-4 text-[var(--brand-primary)]" aria-hidden="true" />
                    ) : (
                      <Sparkles className="w-4 h-4 text-neutral-500" aria-hidden="true" />
                    )}
                    <h4 className="text-base font-bold text-neutral-900 dark:text-white">
                      {lang === 'am' ? plan.nameAm : plan.nameEn}
                    </h4>
                  </div>

                  {plan.popular && (
                    <span className="rounded bg-[var(--brand-primary)] text-white px-2 py-0.5 text-[10px] font-bold uppercase">
                      {lang === 'am' ? 'ተመራጭ' : 'Popular'}
                    </span>
                  )}
                  {isPro && (
                    <span className="rounded bg-[#FFCA18] text-[#111827] px-2 py-0.5 text-[10px] font-bold uppercase">
                      {lang === 'am' ? 'ከፍተኛ' : 'Top Rank'}
                    </span>
                  )}
                </div>

                <p className="mt-1.5 text-xs text-neutral-500 dark:text-slate-400">
                  {lang === 'am' ? plan.taglineAm : plan.taglineEn}
                </p>

                <div className="mt-4 pb-4 border-b border-neutral-100 dark:border-slate-800">
                  <div className="flex items-baseline gap-2 flex-wrap">
                    <span className="text-2xl font-extrabold font-mono tabular-nums text-[var(--brand-primary)] dark:text-blue-400">
                      {pricing.priceEtb === 0
                        ? lang === 'am'
                          ? 'ነፃ (0 ብር)'
                          : 'Free (0 ETB)'
                        : formatEtb(pricing.priceEtb, lang)}
                    </span>
                    {pricing.priceEtb > 0 && (
                      <span className="text-xs text-neutral-500">
                        /{' '}
                        {selectedCycle === 'monthly'
                          ? lang === 'am'
                            ? 'በወር'
                            : 'mo'
                          : selectedCycle === 'quarterly'
                          ? lang === 'am'
                            ? '3 ወር'
                            : '3 mos'
                          : lang === 'am'
                          ? 'ዓመት'
                          : 'yr'}
                      </span>
                    )}
                  </div>

                  {pricing.savingsEtb > 0 && (
                    <div className="mt-1 flex items-center gap-2 text-[11px]">
                      <span className="line-through font-mono text-neutral-400">
                        {formatEtb(pricing.regularPriceEtb, lang)}
                      </span>
                      <span className="rounded bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 px-1.5 py-0.5 font-bold">
                        {lang === 'am' ? pricing.savingsLabelAm : pricing.savingsLabelEn} (-
                        {formatEtb(pricing.savingsEtb, lang)})
                      </span>
                    </div>
                  )}
                </div>

                <ul className="mt-4 space-y-2 text-xs text-neutral-700 dark:text-slate-300">
                  {features.map((feat) => (
                    <li key={feat} className="flex items-start gap-2">
                      <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" aria-hidden="true" />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <button
                type="button"
                onClick={() => onChoosePlan(plan.id, selectedCycle)}
                className={`mt-6 w-full rounded-md py-2.5 px-4 text-xs font-bold transition-all ${
                  isCurrent
                    ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                    : isPro
                    ? 'bg-[#FFCA18] text-[#111827] hover:brightness-105'
                    : 'bg-[var(--brand-primary)] text-white hover:brightness-110'
                }`}
              >
                {isCurrent
                  ? lang === 'am'
                    ? 'ንቁ ፓኬጅ — አሁን አድስ'
                    : 'Current Plan — Renew Now'
                  : plan.id === 'starter'
                  ? lang === 'am'
                    ? 'ወደ ነፃ ፓኬጅ ቀይር'
                    : 'Switch to Starter'
                  : lang === 'am'
                  ? 'ይህን ፓኬጅ ምረጥ'
                  : `Choose ${plan.nameEn}`}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
};
