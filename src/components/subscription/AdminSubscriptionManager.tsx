import React, { useEffect, useState } from 'react';
import {
  BellRing,
  CheckCircle2,
  FileText,
  Save,
  ShieldCheck,
  Sliders,
  XCircle,
} from 'lucide-react';
import { formatDateLocalized, formatEtb, type LangCode } from '../../lib/ethiopianCalendar';
import {
  type SubscriptionHealth,
  type SubscriptionPlanConfig,
  type VendorSubscriptionRecord,
  evaluateSubscriptionHealth,
  getVendorSlotSummary,
} from '../../lib/subscriptions';

interface AdminSubscriptionManagerProps {
  lang: LangCode;
  vendors: VendorSubscriptionRecord[];
  plans: SubscriptionPlanConfig[];
  onApproveRenewal: (vendorId: string) => void;
  onRejectRenewal: (vendorId: string) => void;
  onSendManualReminder: (vendorId: string) => void;
  onUpdatePlans: (nextPlans: SubscriptionPlanConfig[]) => void;
}

export const AdminSubscriptionManager: React.FC<AdminSubscriptionManagerProps> = ({
  lang,
  vendors,
  plans,
  onApproveRenewal,
  onRejectRenewal,
  onSendManualReminder,
  onUpdatePlans,
}) => {
  const [statusFilter, setStatusFilter] = useState<'all' | SubscriptionHealth>('all');
  const [draftPlans, setDraftPlans] = useState<SubscriptionPlanConfig[]>(plans);
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    setDraftPlans(plans);
  }, [plans]);

  const enriched = vendors.map((v) => ({
    vendor: v,
    plan: plans.find((p) => p.id === v.planId) ?? plans[0],
    health: evaluateSubscriptionHealth(v),
    slots: getVendorSlotSummary(v, plans),
  }));

  const filtered = enriched.filter((row) =>
    statusFilter === 'all' ? true : row.health.health === statusFilter
  );

  const kpis = {
    active: enriched.filter((r) => r.health.health === 'active').length,
    expiring: enriched.filter((r) => r.health.health === 'expiring_soon').length,
    expired: enriched.filter((r) => r.health.health === 'expired').length,
    pending: enriched.filter((r) => r.health.health === 'pending_approval').length,
  };

  const handlePlanField = (
    planId: SubscriptionPlanConfig['id'],
    field: 'monthlyPriceEtb' | 'quarterlyPriceEtb' | 'annualPriceEtb' | 'productLimit',
    rawValue: string
  ) => {
    setDraftPlans((prev) =>
      prev.map((p) => {
        if (p.id !== planId) return p;
        if (field === 'productLimit') {
          const parsed = rawValue.trim() === '' || Number(rawValue) <= 0 ? null : Number(rawValue);
          return { ...p, productLimit: parsed };
        }
        return { ...p, [field]: Math.max(0, Number(rawValue) || 0) };
      })
    );
  };

  return (
    <div className="space-y-6">
      {/* KPI Summary Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          {
            key: 'active' as const,
            am: 'ንቁ ሻጮች',
            en: 'Active Vendors',
            val: kpis.active,
            cls: 'text-emerald-700 dark:text-emerald-400',
          },
          {
            key: 'expiring_soon' as const,
            am: 'በ3 ቀን የሚያልቅ',
            en: 'Expiring <= 3 Days',
            val: kpis.expiring,
            cls: 'text-amber-700 dark:text-amber-400',
          },
          {
            key: 'expired' as const,
            am: 'ጊዜው ያለፈባቸው',
            en: 'Expired / Auto-Paused',
            val: kpis.expired,
            cls: 'text-red-700 dark:text-red-400',
          },
          {
            key: 'pending_approval' as const,
            am: 'ማረጋገጫ የሚጠብቁ',
            en: 'Pending Payment Proofs',
            val: kpis.pending,
            cls: 'text-[var(--brand-primary)] dark:text-blue-400',
          },
        ].map((k) => (
          <button
            key={k.key}
            type="button"
            onClick={() => setStatusFilter((prev) => (prev === k.key ? 'all' : k.key))}
            className={`rounded-lg bg-white dark:bg-slate-900 border p-4 text-left transition-all ${
              statusFilter === k.key
                ? 'border-[var(--brand-primary)] ring-1 ring-[var(--brand-primary)]'
                : 'border-neutral-200 dark:border-slate-800 hover:border-neutral-300'
            }`}
          >
            <div className="text-xs text-neutral-500">{lang === 'am' ? k.am : k.en}</div>
            <div className={`mt-1.5 text-2xl font-extrabold font-mono tabular-nums ${k.cls}`}>
              {k.val}
            </div>
          </button>
        ))}
      </div>

      {/* Vendor Subscriptions Management Table */}
      <div className="rounded-lg bg-white dark:bg-slate-900 border border-neutral-200 dark:border-slate-800 p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-bold text-neutral-900 dark:text-white">
              {lang === 'am' ? 'የሁሉም ሻጮች የምዝገባ እና ክፍያ ቁጥጥር' : 'Vendor Subscriptions & Renewal Approvals'}
            </h3>
            <p className="text-xs text-neutral-500 mt-0.5">
              {lang === 'am'
                ? 'የTelebirr እና የባንክ ዝውውር ደረሰኞችን ያጽድቁ፤ ወይም የSMS/Telegram ማስታወሻ ይላኩ።'
                : 'Approve pending Telebirr/Bank Transfer renewals, inspect proofs, and send manual reminders.'}
            </p>
          </div>

          <div className="flex items-center gap-1.5 text-xs">
            <label htmlFor="admin-sub-filter" className="text-neutral-500">
              {lang === 'am' ? 'አጣራ፦' : 'Filter:'}
            </label>
            <select
              id="admin-sub-filter"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)}
              className="rounded border border-neutral-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1.5 text-xs"
            >
              <option value="all">{lang === 'am' ? 'ሁሉም' : 'All Vendors'}</option>
              <option value="pending_approval">{lang === 'am' ? 'ማረጋገጫ የሚጠብቁ' : 'Pending Approval'}</option>
              <option value="expiring_soon">{lang === 'am' ? 'በ3 ቀን የሚያልቅ' : 'Expiring Soon'}</option>
              <option value="expired">{lang === 'am' ? 'ጊዜው ያለፈበት' : 'Expired'}</option>
              <option value="active">{lang === 'am' ? 'ንቁ' : 'Active'}</option>
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-neutral-200 dark:border-slate-800 text-neutral-500">
                <th className="py-2.5 pr-3">{lang === 'am' ? 'ሻጭ / ሱቅ' : 'Vendor'}</th>
                <th className="py-2.5 pr-3">{lang === 'am' ? 'ፓኬጅ' : 'Plan'}</th>
                <th className="py-2.5 pr-3">{lang === 'am' ? 'ሁኔታ' : 'Status'}</th>
                <th className="py-2.5 pr-3">{lang === 'am' ? 'የሚያልቅበት ቀን' : 'Expiry Date'}</th>
                <th className="py-2.5 pr-3">{lang === 'am' ? 'የክፍያ ማስረጃ' : 'Payment Proof'}</th>
                <th className="py-2.5 text-right">{lang === 'am' ? 'እርምጃ' : 'Actions'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100 dark:divide-slate-800/70">
              {filtered.map(({ vendor, plan, health, slots }) => {
                const proof = vendor.pendingRenewal ?? vendor.lastPaymentProof;
                return (
                  <tr key={vendor.id} data-testid={`admin-vendor-row-${vendor.id}`}>
                    <td className="py-3 pr-3 align-top">
                      <div className="font-bold text-neutral-900 dark:text-white">
                        {lang === 'am' ? vendor.businessNameAm : vendor.businessNameEn}
                      </div>
                      <div className="font-mono text-[11px] text-neutral-500">
                        /shop/{vendor.shopUsername} · {slots.activeCount}/{slots.totalCount} active
                      </div>
                    </td>

                    <td className="py-3 pr-3 align-top">
                      <div className="font-semibold">{lang === 'am' ? plan.nameAm : plan.nameEn}</div>
                      <div className="text-[11px] text-neutral-500 font-mono">
                        {vendor.billingCycle} · 0% fee
                      </div>
                    </td>

                    <td className="py-3 pr-3 align-top">
                      <span
                        className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold uppercase whitespace-nowrap ${
                          health.health === 'pending_approval'
                            ? 'bg-blue-100 text-blue-800 dark:bg-blue-950/60 dark:text-blue-300'
                            : health.health === 'expired'
                            ? 'bg-red-100 text-red-700 dark:bg-red-950/60 dark:text-red-300'
                            : health.health === 'expiring_soon'
                            ? 'bg-amber-100 text-amber-900 dark:bg-amber-950/60 dark:text-amber-300'
                            : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                        }`}
                      >
                        {health.health.replace('_', ' ')}
                      </span>
                    </td>

                    <td className="py-3 pr-3 align-top font-mono tabular-nums whitespace-nowrap">
                      {vendor.planId === 'starter'
                        ? lang === 'am'
                          ? 'ነፃ (ገደብ የሌለው)'
                          : 'Free Tier'
                        : formatDateLocalized(vendor.expiresAt, 'gc', lang)}
                      {vendor.planId !== 'starter' && (
                        <div className="text-[10px] text-neutral-500">
                          {health.isExpired ? '0d left' : `${health.daysRemaining}d left`}
                        </div>
                      )}
                    </td>

                    <td className="py-3 pr-3 align-top">
                      {proof ? (
                        <div className="space-y-0.5 font-mono text-[11px]">
                          <div className="font-semibold">
                            {proof.method.toUpperCase()} · {formatEtb(proof.amountEtb, lang)}
                          </div>
                          <div className="text-neutral-500">Ref: {proof.reference}</div>
                          {proof.proofFileName && (
                            <div className="inline-flex items-center gap-1 text-[var(--brand-primary)] dark:text-blue-400">
                              <FileText className="w-3 h-3" aria-hidden="true" />
                              <span>{proof.proofFileName}</span>
                            </div>
                          )}
                        </div>
                      ) : (
                        <span className="text-neutral-400">—</span>
                      )}
                    </td>

                    <td className="py-3 align-top text-right">
                      <div className="inline-flex flex-wrap justify-end gap-1.5">
                        {vendor.pendingRenewal && vendor.pendingRenewal.status === 'pending' && (
                          <>
                            <button
                              type="button"
                              onClick={() => onApproveRenewal(vendor.id)}
                              className="inline-flex items-center gap-1 rounded bg-emerald-600 text-white px-2.5 py-1 text-[11px] font-bold hover:bg-emerald-700 whitespace-nowrap"
                            >
                              <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                              <span>{lang === 'am' ? 'አጽድቅ እና አንቃ' : 'Approve & Activate'}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => onRejectRenewal(vendor.id)}
                              className="inline-flex items-center gap-1 rounded border border-red-300 text-red-700 dark:border-red-800 dark:text-red-300 px-2 py-1 text-[11px] font-medium whitespace-nowrap"
                            >
                              <XCircle className="w-3 h-3" aria-hidden="true" />
                              <span>{lang === 'am' ? 'ውድቅ' : 'Reject'}</span>
                            </button>
                          </>
                        )}
                        <button
                          type="button"
                          onClick={() => onSendManualReminder(vendor.id)}
                          className="inline-flex items-center gap-1 rounded border border-neutral-300 dark:border-slate-700 px-2.5 py-1 text-[11px] font-medium hover:bg-neutral-50 dark:hover:bg-slate-800 whitespace-nowrap"
                        >
                          <BellRing className="w-3 h-3 text-[var(--brand-primary)]" aria-hidden="true" />
                          <span>{lang === 'am' ? 'ማስታወሻ ላክ' : 'Send Reminder'}</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Admin Plan Prices & Product Limits Editor */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          onUpdatePlans(draftPlans);
          setSavedNotice(true);
          window.setTimeout(() => setSavedNotice(false), 3000);
        }}
        className="rounded-lg bg-white dark:bg-slate-900 border border-neutral-200 dark:border-slate-800 p-4 sm:p-5 space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Sliders className="w-4 h-4 text-[var(--brand-primary)]" aria-hidden="true" />
            <h3 className="text-base font-bold text-neutral-900 dark:text-white">
              {lang === 'am' ? 'የፓኬጅ ዋጋ እና የምርት ገደብ ማስተካከያ (Admin)' : 'Edit Plan Prices & Product Limits'}
            </h3>
          </div>
          {savedNotice && (
            <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700 dark:text-emerald-400">
              <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{lang === 'am' ? 'ዋጋዎች ተቀምጠዋል!' : 'Plan pricing updated!'}</span>
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
          {draftPlans.map((plan) => (
            <div
              key={plan.id}
              className="rounded-md border border-neutral-200 dark:border-slate-800 p-3 space-y-2.5 bg-neutral-50/50 dark:bg-slate-950/40"
            >
              <div className="font-bold text-sm text-neutral-900 dark:text-white">
                {lang === 'am' ? plan.nameAm : plan.nameEn}
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label
                    htmlFor={`edit-mo-${plan.id}`}
                    className="block text-[10px] text-neutral-500 mb-0.5"
                  >
                    {lang === 'am' ? 'ወርሃዊ (ETB)' : 'Monthly (ETB)'}
                  </label>
                  <input
                    id={`edit-mo-${plan.id}`}
                    type="number"
                    min={0}
                    disabled={plan.id === 'starter'}
                    value={plan.monthlyPriceEtb}
                    onChange={(e) => handlePlanField(plan.id, 'monthlyPriceEtb', e.target.value)}
                    className="w-full rounded border border-neutral-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1 font-mono"
                  />
                </div>
                <div>
                  <label
                    htmlFor={`edit-qt-${plan.id}`}
                    className="block text-[10px] text-neutral-500 mb-0.5"
                  >
                    {lang === 'am' ? '3-ወር (ETB)' : '3-Month (ETB)'}
                  </label>
                  <input
                    id={`edit-qt-${plan.id}`}
                    type="number"
                    min={0}
                    disabled={plan.id === 'starter'}
                    value={plan.quarterlyPriceEtb}
                    onChange={(e) => handlePlanField(plan.id, 'quarterlyPriceEtb', e.target.value)}
                    className="w-full rounded border border-neutral-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1 font-mono"
                  />
                </div>
                <div>
                  <label
                    htmlFor={`edit-yr-${plan.id}`}
                    className="block text-[10px] text-neutral-500 mb-0.5"
                  >
                    {lang === 'am' ? 'ዓመታዊ (ETB)' : 'Annual (ETB)'}
                  </label>
                  <input
                    id={`edit-yr-${plan.id}`}
                    type="number"
                    min={0}
                    disabled={plan.id === 'starter'}
                    value={plan.annualPriceEtb}
                    onChange={(e) => handlePlanField(plan.id, 'annualPriceEtb', e.target.value)}
                    className="w-full rounded border border-neutral-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1 font-mono"
                  />
                </div>
                <div>
                  <label
                    htmlFor={`edit-lim-${plan.id}`}
                    className="block text-[10px] text-neutral-500 mb-0.5"
                  >
                    {lang === 'am' ? 'የምርት ገደብ (0=ያልተገደበ)' : 'Max Products (0=∞)'}
                  </label>
                  <input
                    id={`edit-lim-${plan.id}`}
                    type="number"
                    min={0}
                    value={plan.productLimit ?? 0}
                    onChange={(e) => handlePlanField(plan.id, 'productLimit', e.target.value)}
                    className="w-full rounded border border-neutral-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1 font-mono"
                  />
                </div>
              </div>
            </div>
          ))}
        </div>

        <button
          type="submit"
          className="inline-flex items-center gap-1.5 rounded-md bg-[var(--brand-primary)] text-white px-4 py-2 text-xs font-bold hover:brightness-110"
        >
          <Save className="w-3.5 h-3.5" aria-hidden="true" />
          <span>{lang === 'am' ? 'ለውጦችን አስቀምጥ' : 'Save Plan Pricing & Limits'}</span>
        </button>
      </form>
    </div>
  );
};
