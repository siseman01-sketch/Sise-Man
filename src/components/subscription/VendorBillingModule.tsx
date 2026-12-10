import React, { useState } from 'react';
import { Award, CheckCircle2, CreditCard, ShieldCheck, Users } from 'lucide-react';
import type { LangCode } from '../../lib/ethiopianCalendar';
import {
  type BillingCycle,
  type EthiopianSubPaymentMethod,
  type PlanTierId,
  type SubscriptionPlanConfig,
  type VendorSubscriptionRecord,
  applyProductLimitsForPlan,
  enforceSubscriptionExpiryOnVendor,
  getCycleDays,
  renewOrUpgradeVendorSubscription,
} from '../../lib/subscriptions';
import { AdminSubscriptionManager } from './AdminSubscriptionManager';
import { PlanPricingGrid } from './PlanPricingGrid';
import { RenewalModal } from './RenewalModal';
import { VendorStorefrontView } from './VendorStorefrontView';
import { VendorSubscriptionDashboard } from './VendorSubscriptionDashboard';

interface VendorBillingModuleProps {
  lang: LangCode;
  onChangeLang?: (lang: LangCode) => void;
  plans: SubscriptionPlanConfig[];
  onPlansChange: (nextPlans: SubscriptionPlanConfig[]) => void;
  vendors: VendorSubscriptionRecord[];
  onVendorsChange: (nextVendors: VendorSubscriptionRecord[]) => void;
  activeVendorId: string;
  onActiveVendorChange: (vendorId: string) => void;
  initialSubTab?: 'dashboard' | 'plans' | 'admin';
  onOpenStorefrontRoute?: (shopUsername: string) => void;
}

export const VendorBillingModule: React.FC<VendorBillingModuleProps> = ({
  lang,
  onChangeLang,
  plans,
  onPlansChange,
  vendors,
  onVendorsChange,
  activeVendorId,
  onActiveVendorChange,
  initialSubTab = 'dashboard',
  onOpenStorefrontRoute,
}) => {
  const [subTab, setSubTab] = useState<'dashboard' | 'plans' | 'admin'>(initialSubTab);
  const [selectedCycle, setSelectedCycle] = useState<BillingCycle>('annual');
  const [renewalModal, setRenewalModal] = useState<{
    open: boolean;
    planId: PlanTierId;
    cycle: BillingCycle;
  }>({ open: false, planId: 'standard', cycle: 'monthly' });
  const [previewShopSlug, setPreviewShopSlug] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const activeVendor = vendors.find((v) => v.id === activeVendorId) ?? vendors[0];

  const notify = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 5000);
  };

  const handleOpenRenewal = (planId: PlanTierId, cycle: BillingCycle) => {
    setRenewalModal({ open: true, planId, cycle });
  };

  const handleSubmitRenewal = (payload: {
    planId: PlanTierId;
    cycle: BillingCycle;
    method: EthiopianSubPaymentMethod;
    reference: string;
    proofFileName?: string;
  }) => {
    const updatedList = vendors.map((v) => {
      if (v.id !== activeVendor.id) return v;
      return renewOrUpgradeVendorSubscription(
        v,
        payload.planId,
        payload.cycle,
        payload.method,
        payload.reference,
        plans,
        { proofFileName: payload.proofFileName }
      );
    });
    onVendorsChange(updatedList);

    if (payload.method === 'bank_transfer' && payload.planId !== 'starter') {
      notify(
        lang === 'am'
          ? `የባንክ ደረሰኝ (${payload.reference}) ለAdmin ማረጋገጫ ተልኳል።`
          : `Bank transfer proof (${payload.reference}) submitted for Admin approval.`
      );
    } else {
      notify(
        lang === 'am'
          ? `የ${payload.planId.toUpperCase()} ፓኬጅዎ በተሳካ ሁኔታ ተነስቷል! የታገዱ ምርቶች ወዲያውኑ ተመልሰዋል።`
          : `${payload.planId.toUpperCase()} subscription activated! All eligible products are now live.`
      );
    }
  };

  const handleSendReminder = (vendorId: string) => {
    const target = vendors.find((v) => v.id === vendorId);
    onVendorsChange(
      vendors.map((v) =>
        v.id === vendorId ? { ...v, lastReminderSentAt: new Date().toISOString() } : v
      )
    );
    if (target) {
      notify(
        lang === 'am'
          ? `የእድሳት ማስታወሻ በSMS (${target.phone}) እና Telegram (${target.telegramHandle}) ተልኳል።`
          : `SMS (${target.phone}) & Telegram (${target.telegramHandle}) renewal reminder dispatched.`
      );
    }
  };

  const handleSimulateState = (
    vendorId: string,
    mode: 'active_30d' | 'warning_2d' | 'expired'
  ) => {
    const now = new Date();
    onVendorsChange(
      vendors.map((v) => {
        if (v.id !== vendorId) return v;
        if (mode === 'expired') {
          const pastIso = new Date(now.getTime() - 2 * 24 * 60 * 60 * 1000).toISOString();
          const basePlan = v.planId === 'starter' ? 'standard' : v.planId;
          return enforceSubscriptionExpiryOnVendor(
            { ...v, planId: basePlan, expiresAt: pastIso, pendingRenewal: null },
            plans,
            now
          );
        }
        if (mode === 'warning_2d') {
          const warnIso = new Date(now.getTime() + 2 * 24 * 60 * 60 * 1000).toISOString();
          const basePlan = v.planId === 'starter' ? 'standard' : v.planId;
          const targetPlan = plans.find((p) => p.id === basePlan) ?? plans[1];
          return {
            ...v,
            planId: basePlan,
            expiresAt: warnIso,
            pendingRenewal: null,
            products: applyProductLimitsForPlan(v.products, targetPlan.productLimit),
          };
        }
        const activeIso = new Date(
          now.getTime() + getCycleDays(v.billingCycle) * 24 * 60 * 60 * 1000
        ).toISOString();
        const basePlan = v.planId === 'starter' ? 'standard' : v.planId;
        const targetPlan = plans.find((p) => p.id === basePlan) ?? plans[1];
        return {
          ...v,
          planId: basePlan,
          expiresAt: activeIso,
          pendingRenewal: null,
          products: applyProductLimitsForPlan(v.products, targetPlan.productLimit),
        };
      })
    );
  };

  const handleApproveRenewal = (vendorId: string) => {
    onVendorsChange(
      vendors.map((v) => {
        if (v.id !== vendorId || !v.pendingRenewal) return v;
        return renewOrUpgradeVendorSubscription(
          v,
          v.pendingRenewal.planId,
          v.pendingRenewal.cycle,
          v.pendingRenewal.method,
          v.pendingRenewal.reference,
          plans,
          { proofFileName: v.pendingRenewal.proofFileName, forceApprove: true }
        );
      })
    );
    notify(
      lang === 'am'
        ? 'የክፍያ ማስረጃው ጸድቋል፤ የሻጩ ፓኬጅ እና ምርቶች በሙሉ ተነስተዋል።'
        : 'Renewal approved & activated! Vendor products exceeding free slots have been restored.'
    );
  };

  const handleRejectRenewal = (vendorId: string) => {
    onVendorsChange(
      vendors.map((v) =>
        v.id === vendorId && v.pendingRenewal
          ? {
              ...v,
              lastPaymentProof: { ...v.pendingRenewal, status: 'rejected' },
              pendingRenewal: null,
            }
          : v
      )
    );
    notify(lang === 'am' ? 'የክፍያ ማስረጃው ውድቅ ተደርጓል።' : 'Pending payment proof rejected.');
  };

  const handleAddCoupon = (vendorId: string, code: string, discountPct: number) => {
    onVendorsChange(
      vendors.map((v) =>
        v.id === vendorId
          ? { ...v, coupons: [{ code, discountPct, active: true }, ...v.coupons] }
          : v
      )
    );
    notify(lang === 'am' ? `ኩፖን ${code} ተፈጥሯል።` : `Coupon ${code} (-${discountPct}%) created.`);
  };

  if (previewShopSlug) {
    const shopVendor =
      vendors.find((v) => v.shopUsername === previewShopSlug) ?? activeVendor;
    return (
      <VendorStorefrontView
        lang={lang}
        vendor={shopVendor}
        plans={plans}
        onBack={() => setPreviewShopSlug(null)}
      />
    );
  }

  return (
    <section className="space-y-5">
      {/* Sub-Header & Language Toggle + Module Navigation */}
      <div className="rounded-lg bg-white dark:bg-slate-900 border border-neutral-200 dark:border-slate-800 p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {[
            {
              id: 'dashboard' as const,
              icon: Award,
              am: 'የሻጭ ዳሽቦርድ',
              en: 'Vendor Dashboard',
            },
            {
              id: 'plans' as const,
              icon: CreditCard,
              am: 'ፓኬጆች እና ዋጋ',
              en: 'Subscription Plans',
            },
            {
              id: 'admin' as const,
              icon: Users,
              am: 'የAdmin ቁጥጥር',
              en: 'Admin Management',
            },
          ].map((tabItem) => {
            const Icon = tabItem.icon;
            const active = subTab === tabItem.id;
            return (
              <button
                key={tabItem.id}
                type="button"
                onClick={() => setSubTab(tabItem.id)}
                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-2 text-xs font-bold ${
                  active
                    ? 'bg-[var(--brand-primary)] text-white shadow-sm'
                    : 'bg-neutral-100 dark:bg-slate-800 text-neutral-700 dark:text-slate-300 hover:bg-neutral-200 dark:hover:bg-slate-700'
                }`}
              >
                <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{lang === 'am' ? tabItem.am : tabItem.en}</span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-3 self-start md:self-auto">
          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 dark:text-emerald-400">
            <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{lang === 'am' ? '0% ኮሚሽን ሞዴል' : '0% Commission Model'}</span>
          </span>

          {onChangeLang && (
            <div className="inline-flex rounded border border-neutral-300 dark:border-slate-700 overflow-hidden text-xs">
              <button
                type="button"
                onClick={() => onChangeLang('am')}
                aria-pressed={lang === 'am'}
                className={`px-2.5 py-1 font-bold ${
                  lang === 'am'
                    ? 'bg-[#FFCA18] text-[#111827]'
                    : 'bg-white dark:bg-slate-900 text-neutral-700 dark:text-slate-300'
                }`}
              >
                አማርኛ
              </button>
              <button
                type="button"
                onClick={() => onChangeLang('en')}
                aria-pressed={lang === 'en'}
                className={`px-2.5 py-1 font-bold ${
                  lang === 'en'
                    ? 'bg-[#FFCA18] text-[#111827]'
                    : 'bg-white dark:bg-slate-900 text-neutral-700 dark:text-slate-300'
                }`}
              >
                EN
              </button>
            </div>
          )}
        </div>
      </div>

      {toast && (
        <div
          role="status"
          className="rounded-md border border-emerald-300 bg-emerald-50 dark:border-emerald-800 dark:bg-emerald-950/40 px-4 py-2.5 text-xs font-medium text-emerald-900 dark:text-emerald-200 flex items-center gap-2"
        >
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" aria-hidden="true" />
          <span>{toast}</span>
        </div>
      )}

      {subTab === 'dashboard' && (
        <VendorSubscriptionDashboard
          lang={lang}
          vendor={activeVendor}
          allVendors={vendors}
          plans={plans}
          onSelectVendor={onActiveVendorChange}
          onOpenRenewal={handleOpenRenewal}
          onSendReminder={handleSendReminder}
          onSimulateState={handleSimulateState}
          onAddCoupon={handleAddCoupon}
          onPreviewStorefront={(slug) =>
            onOpenStorefrontRoute ? onOpenStorefrontRoute(slug) : setPreviewShopSlug(slug)
          }
        />
      )}

      {subTab === 'plans' && (
        <PlanPricingGrid
          lang={lang}
          plans={plans}
          selectedCycle={selectedCycle}
          onSelectCycle={setSelectedCycle}
          currentPlanId={activeVendor.planId}
          onChoosePlan={handleOpenRenewal}
        />
      )}

      {subTab === 'admin' && (
        <AdminSubscriptionManager
          lang={lang}
          vendors={vendors}
          plans={plans}
          onApproveRenewal={handleApproveRenewal}
          onRejectRenewal={handleRejectRenewal}
          onSendManualReminder={handleSendReminder}
          onUpdatePlans={onPlansChange}
        />
      )}

      <RenewalModal
        open={renewalModal.open}
        onClose={() => setRenewalModal((prev) => ({ ...prev, open: false }))}
        lang={lang}
        plans={plans}
        initialPlanId={renewalModal.planId}
        initialCycle={renewalModal.cycle}
        vendorName={lang === 'am' ? activeVendor.businessNameAm : activeVendor.businessNameEn}
        pausedProductCount={
          activeVendor.products.filter((p) => p.status === 'paused_by_expiry').length
        }
        onSubmitRenewal={handleSubmitRenewal}
      />
    </section>
  );
};
