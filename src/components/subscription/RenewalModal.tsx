import React, { useEffect, useState } from 'react';
import { CheckCircle2, CreditCard, ShieldCheck, Upload, X } from 'lucide-react';
import { formatEtb, type LangCode } from '../../lib/ethiopianCalendar';
import {
  type BillingCycle,
  type EthiopianSubPaymentMethod,
  type PlanTierId,
  type SubscriptionPlanConfig,
  getPlanCyclePrice,
} from '../../lib/subscriptions';

interface RenewalModalProps {
  open: boolean;
  onClose: () => void;
  lang: LangCode;
  plans: SubscriptionPlanConfig[];
  initialPlanId: PlanTierId;
  initialCycle: BillingCycle;
  vendorName: string;
  pausedProductCount: number;
  onSubmitRenewal: (payload: {
    planId: PlanTierId;
    cycle: BillingCycle;
    method: EthiopianSubPaymentMethod;
    reference: string;
    proofFileName?: string;
  }) => void;
}

export const RenewalModal: React.FC<RenewalModalProps> = ({
  open,
  onClose,
  lang,
  plans,
  initialPlanId,
  initialCycle,
  vendorName,
  pausedProductCount,
  onSubmitRenewal,
}) => {
  const [planId, setPlanId] = useState<PlanTierId>(initialPlanId);
  const [cycle, setCycle] = useState<BillingCycle>(initialCycle);
  const [method, setMethod] = useState<EthiopianSubPaymentMethod>('telebirr');
  const [reference, setReference] = useState('');
  const [proofFileName, setProofFileName] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setPlanId(initialPlanId);
      setCycle(initialCycle);
      setReference('');
      setProofFileName('');
      setError(null);
    }
  }, [open, initialPlanId, initialCycle]);

  if (!open) return null;

  const selectedPlan = plans.find((p) => p.id === planId) ?? plans[1] ?? plans[0];
  const priceInfo = getPlanCyclePrice(selectedPlan, cycle);

  const paymentOptions: Array<{
    id: EthiopianSubPaymentMethod;
    title: string;
    subAm: string;
    subEn: string;
  }> = [
    {
      id: 'telebirr',
      title: 'Telebirr',
      subAm: 'ፈጣን ራስ-ሰር ማረጋገጫ',
      subEn: 'Instant mobile activation',
    },
    {
      id: 'cbe_birr',
      title: 'CBE Birr',
      subAm: 'ንግድ ባንክ ሞባይል ገንዘብ',
      subEn: 'Instant CBE wallet verify',
    },
    {
      id: 'chapa_arifpay',
      title: 'Chapa / ArifPay',
      subAm: 'ካርድ እና የባንክ ጌትዌይ',
      subEn: 'Local Ethiopian gateway',
    },
    {
      id: 'bank_transfer',
      title: lang === 'am' ? 'የባንክ ዝውውር (ደረሰኝ)' : 'Bank Transfer (Receipt Upload)',
      subAm: 'Admin ካጸደቀ በኋላ ይነሳል',
      subEn: 'Requires Admin approval',
    },
  ];

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (priceInfo.priceEtb > 0 && method === 'bank_transfer' && !reference.trim() && !proofFileName) {
      setError(
        lang === 'am'
          ? 'ለባንክ ዝውውር የደረሰኝ ቁጥር ወይም ፋይል ያስገቡ።'
          : 'Please enter the bank reference number or attach a receipt screenshot.'
      );
      return;
    }

    onSubmitRenewal({
      planId,
      cycle,
      method,
      reference: reference.trim() || `${method.toUpperCase()}-${Math.floor(100000 + Math.random() * 899999)}`,
      proofFileName: proofFileName || undefined,
    });
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="renewal-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 overflow-y-auto"
    >
      <div className="w-full max-w-lg rounded-lg bg-white dark:bg-slate-900 border border-neutral-200 dark:border-slate-800 p-5 sm:p-6 my-8 space-y-4">
        <div className="flex items-center justify-between gap-3 pb-3 border-b border-neutral-200 dark:border-slate-800">
          <div>
            <h3 id="renewal-modal-title" className="text-base font-bold text-neutral-900 dark:text-white">
              {lang === 'am' ? 'የፓኬጅ እድሳት እና ክፍያ' : 'One-Click Plan Renewal & Upgrade'}
            </h3>
            <p className="text-xs text-neutral-500 mt-0.5">{vendorName}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={lang === 'am' ? 'መስኮቱን ዝጋ' : 'Close renewal modal'}
            className="p-1.5 rounded hover:bg-neutral-100 dark:hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {pausedProductCount > 0 && priceInfo.priceEtb > 0 && (
          <div className="rounded-md bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 p-3 text-xs text-emerald-900 dark:text-emerald-200 flex items-start gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" aria-hidden="true" />
            <span>
              {lang === 'am'
                ? `ክፍያዎ ሲረጋገጥ የታገዱ ${pausedProductCount} ምርቶችዎ ወዲያውኑ ወደ ገበያው ይመለሳሉ!`
                : `Once activated, all ${pausedProductCount} paused products will be restored live immediately!`}
            </span>
          </div>
        )}

        {error && (
          <div role="alert" className="rounded-md border border-red-300 bg-red-50 dark:bg-red-950/40 p-2.5 text-xs text-red-800 dark:text-red-200">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="ren-plan" className="block text-xs font-medium mb-1">
                {lang === 'am' ? 'ፓኬጅ ይምረጡ' : 'Select Plan'}
              </label>
              <select
                id="ren-plan"
                value={planId}
                onChange={(e) => setPlanId(e.target.value as PlanTierId)}
                className="w-full rounded-md border border-neutral-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs font-medium"
              >
                {plans.map((p) => (
                  <option key={p.id} value={p.id}>
                    {lang === 'am' ? p.nameAm : p.nameEn} (
                    {p.productLimit === null
                      ? lang === 'am'
                        ? 'ያልተገደበ'
                        : 'Unlimited'
                      : `${p.productLimit} items`}
                    )
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="ren-cycle" className="block text-xs font-medium mb-1">
                {lang === 'am' ? 'የክፍያ ጊዜ' : 'Billing Cycle'}
              </label>
              <select
                id="ren-cycle"
                value={cycle}
                onChange={(e) => setCycle(e.target.value as BillingCycle)}
                className="w-full rounded-md border border-neutral-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs font-medium"
              >
                <option value="monthly">{lang === 'am' ? 'በወር (1 ወር)' : 'Monthly (30 days)'}</option>
                <option value="quarterly">{lang === 'am' ? '3 ወር (-10%)' : 'Quarterly (3 Months, -10%)'}</option>
                <option value="annual">{lang === 'am' ? 'ዓመታዊ (2 ወር ነፃ!)' : 'Annual (2 Months Free!)'}</option>
              </select>
            </div>
          </div>

          {priceInfo.priceEtb > 0 && (
            <div>
              <span className="block text-xs font-medium mb-1.5">
                {lang === 'am' ? 'የኢትዮጵያ የክፍያ መንገድ' : 'Ethiopian Payment Method'}
              </span>
              <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Subscription payment method">
                {paymentOptions.map((opt) => {
                  const active = method === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      onClick={() => setMethod(opt.id)}
                      className={`rounded-md border p-2.5 text-left transition-colors ${
                        active
                          ? 'border-[var(--brand-primary)] bg-blue-50 dark:bg-blue-950/35 ring-1 ring-[var(--brand-primary)]'
                          : 'border-neutral-200 dark:border-slate-700 hover:bg-neutral-50 dark:hover:bg-slate-800'
                      }`}
                    >
                      <div className="text-xs font-bold text-neutral-900 dark:text-white">
                        {opt.title}
                      </div>
                      <div className="text-[10px] text-neutral-500 dark:text-slate-400 mt-0.5">
                        {lang === 'am' ? opt.subAm : opt.subEn}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {priceInfo.priceEtb > 0 && method === 'bank_transfer' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-md bg-neutral-50 dark:bg-slate-950 border border-neutral-200 dark:border-slate-800 p-3">
              <div>
                <label htmlFor="ren-ref" className="block text-[11px] font-medium mb-1">
                  {lang === 'am' ? 'የባንክ ደረሰኝ / FT ቁጥር *' : 'Transaction Reference (FT...) *'}
                </label>
                <input
                  id="ren-ref"
                  type="text"
                  value={reference}
                  onChange={(e) => setReference(e.target.value)}
                  placeholder="CBE-FT2633..."
                  className="w-full rounded border border-neutral-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs font-mono"
                />
              </div>
              <div>
                <label htmlFor="ren-proof" className="block text-[11px] font-medium mb-1">
                  {lang === 'am' ? 'ደረሰኝ ፎቶ/ፋይል ይጫኑ' : 'Upload Receipt Screenshot'}
                </label>
                <label
                  htmlFor="ren-proof"
                  className="flex items-center gap-1.5 rounded border border-dashed border-neutral-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs cursor-pointer hover:border-[var(--brand-primary)]"
                >
                  <Upload className="w-3.5 h-3.5 text-[var(--brand-primary)] shrink-0" aria-hidden="true" />
                  <span className="truncate">
                    {proofFileName || (lang === 'am' ? 'ፋይል ይምረጡ...' : 'Choose image/PDF...')}
                  </span>
                </label>
                <input
                  id="ren-proof"
                  type="file"
                  accept="image/*,.pdf"
                  onChange={(e) => setProofFileName(e.target.files?.[0]?.name || '')}
                  className="sr-only"
                />
              </div>
            </div>
          )}

          {/* Total Breakdown */}
          <div className="rounded-md bg-neutral-50 dark:bg-slate-950 border border-neutral-200 dark:border-slate-800 p-3 space-y-1.5 text-xs">
            <div className="flex justify-between">
              <span className="text-neutral-500">{lang === 'am' ? 'ኮሚሽን' : 'Sales Commission'}</span>
              <span className="font-bold text-emerald-700 dark:text-emerald-400">
                0% (Keep 100%)
              </span>
            </div>
            {priceInfo.savingsEtb > 0 && (
              <div className="flex justify-between">
                <span className="text-neutral-500">
                  {lang === 'am' ? priceInfo.savingsLabelAm : priceInfo.savingsLabelEn}
                </span>
                <span className="font-mono text-emerald-700 dark:text-emerald-400">
                  -{formatEtb(priceInfo.savingsEtb, lang)}
                </span>
              </div>
            )}
            <div className="flex justify-between font-bold text-sm pt-1.5 border-t border-neutral-200 dark:border-slate-800 font-mono tabular-nums">
              <span>{lang === 'am' ? 'ጠቅላላ ክፍያ' : 'Total Due'}</span>
              <span className="text-[var(--brand-primary)] dark:text-blue-400">
                {formatEtb(priceInfo.priceEtb, lang)}
              </span>
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="rounded-md border border-neutral-300 dark:border-slate-700 px-4 py-2 text-xs font-medium"
            >
              {lang === 'am' ? 'ተወው' : 'Cancel'}
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-md bg-[var(--brand-primary)] text-white px-4 py-2 text-xs font-bold hover:brightness-110"
            >
              {method === 'bank_transfer' && priceInfo.priceEtb > 0 ? (
                <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
              ) : (
                <CreditCard className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              <span>
                {priceInfo.priceEtb === 0
                  ? lang === 'am'
                    ? 'ወደ ነፃ ፓኬጅ ቀይር'
                    : 'Switch to Free Plan'
                  : method === 'bank_transfer'
                  ? lang === 'am'
                    ? 'ደረሰኝ ላክ (Admin ማረጋገጫ)'
                    : 'Submit Bank Proof for Approval'
                  : lang === 'am'
                  ? `በ${method === 'telebirr' ? 'Telebirr' : method === 'cbe_birr' ? 'CBE Birr' : 'Chapa'} ክፈል እና አድስ`
                  : `Pay ${formatEtb(priceInfo.priceEtb, lang)} & Activate Now`}
              </span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
