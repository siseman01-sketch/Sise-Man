import React, { useCallback, useEffect, useState } from 'react';
import { formatEtb, type LangCode } from '../lib/ethiopianCalendar';
import type {
  AdCampaignItem,
  PackageItem,
  PaymentRecord,
  SupportTicketItem,
} from '../lib/types';

export type AdminOpsTab = 'payments' | 'packages' | 'payouts' | 'ads' | 'support';

interface AdminOpsPanelsProps {
  tab: AdminOpsTab;
  token: string;
  lang: LangCode;
  onFeedback: (fb: { type: 'ok' | 'err'; text: string }) => void;
  onRefreshOverview: () => void;
}

export const AdminOpsPanels: React.FC<AdminOpsPanelsProps> = ({
  tab,
  token,
  lang,
  onFeedback,
  onRefreshOverview,
}) => {
  const [paymentsList, setPaymentsList] = useState<
    Array<{ payment: PaymentRecord; payerName: string; payerContact: string | null }>
  >([]);
  const [packagesList, setPackagesList] = useState<PackageItem[]>([]);
  const [payoutsList, setPayoutsList] = useState<
    Array<{
      payout: {
        id: number;
        amountEtb: number;
        destinationMethod: string;
        destinationAccount: string;
        status: string;
      };
      userName: string;
      userContact: string | null;
    }>
  >([]);
  const [adsList, setAdsList] = useState<AdCampaignItem[]>([]);
  const [ticketsList, setTicketsList] = useState<SupportTicketItem[]>([]);
  const [busy, setBusy] = useState(false);

  // New Package form
  const [pkgNameAm, setPkgNameAm] = useState('');
  const [pkgNameEn, setPkgNameEn] = useState('');
  const [pkgRole, setPkgRole] = useState<'vendor' | 'landlord' | 'advertiser'>('vendor');
  const [pkgDays, setPkgDays] = useState('30');
  const [pkgPrice, setPkgPrice] = useState('900');

  const loadData = useCallback(async () => {
    const headers = { Authorization: `Bearer ${token}` };
    try {
      const [pmtRes, pkgRes, payRes, adsRes, tktRes] = await Promise.all([
        fetch('/api/admin/payments', { headers }),
        fetch('/api/packages'),
        fetch('/api/admin/affiliate/payouts', { headers }),
        fetch('/api/ads/mine', { headers }),
        fetch('/api/support/tickets', { headers }),
      ]);
      if (pmtRes.ok) setPaymentsList((await pmtRes.json()).payments ?? []);
      if (pkgRes.ok) setPackagesList((await pkgRes.json()).packages ?? []);
      if (payRes.ok) setPayoutsList((await payRes.json()).payouts ?? []);
      if (adsRes.ok) setAdsList((await adsRes.json()).campaigns ?? []);
      if (tktRes.ok) setTicketsList((await tktRes.json()).tickets ?? []);
    } catch {
      // silent
    }
  }, [token]);

  useEffect(() => {
    loadData();
  }, [loadData, tab]);

  const handleReconcile = async (paymentId: number, decision: 'paid' | 'failed') => {
    setBusy(true);
    try {
      const res = await fetch(`/api/admin/payments/${paymentId}/reconcile`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ decision, reason: `Admin bank verification (${decision})` }),
      });
      if (!res.ok) throw new Error('Reconciliation failed.');
      await loadData();
      onRefreshOverview();
      onFeedback({ type: 'ok', text: `Payment #${paymentId} -> ${decision}` });
    } catch (err) {
      onFeedback({ type: 'err', text: err instanceof Error ? err.message : 'Failed.' });
    } finally {
      setBusy(false);
    }
  };

  const handleRefund = async (paymentId: number) => {
    setBusy(true);
    try {
      const res = await fetch(`/api/admin/payments/${paymentId}/refund`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ reason: 'Admin verified refund' }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Refund failed.');
      await loadData();
      onRefreshOverview();
      onFeedback({ type: 'ok', text: `Payment #${paymentId} refunded.` });
    } catch (err) {
      onFeedback({ type: 'err', text: err instanceof Error ? err.message : 'Failed.' });
    } finally {
      setBusy(false);
    }
  };

  const handleCreatePackage = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await fetch('/api/admin/packages', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          nameAm: pkgNameAm,
          nameEn: pkgNameEn || pkgNameAm,
          targetRole: pkgRole,
          durationDays: Number(pkgDays),
          priceEtb: Number(pkgPrice),
        }),
      });
      if (!res.ok) throw new Error('Failed to create package.');
      setPkgNameAm('');
      setPkgNameEn('');
      await loadData();
      onFeedback({ type: 'ok', text: lang === 'am' ? 'አዲስ ፓኬጅ ታክሏል።' : 'Package created.' });
    } catch (err) {
      onFeedback({ type: 'err', text: err instanceof Error ? err.message : 'Failed.' });
    } finally {
      setBusy(false);
    }
  };

  const handlePayoutDecision = async (id: number, decision: 'paid' | 'rejected') => {
    setBusy(true);
    try {
      const res = await fetch(`/api/admin/affiliate/payouts/${id}/decision`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ decision }),
      });
      if (!res.ok) throw new Error('Failed.');
      await loadData();
      onFeedback({ type: 'ok', text: `Payout #${id} -> ${decision}` });
    } catch (err) {
      onFeedback({ type: 'err', text: err instanceof Error ? err.message : 'Failed.' });
    } finally {
      setBusy(false);
    }
  };

  const handleTicketDecision = async (id: number, status: 'investigating' | 'resolved' | 'dismissed') => {
    setBusy(true);
    try {
      const res = await fetch(`/api/support/tickets/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ status, resolutionNote: `Admin marked ${status}` }),
      });
      if (!res.ok) throw new Error('Failed.');
      await loadData();
      onRefreshOverview();
      onFeedback({ type: 'ok', text: `Ticket #${id} -> ${status}` });
    } catch (err) {
      onFeedback({ type: 'err', text: err instanceof Error ? err.message : 'Failed.' });
    } finally {
      setBusy(false);
    }
  };

  const handleAdDecision = async (id: number, decision: 'active' | 'paused') => {
    setBusy(true);
    try {
      const res = await fetch(`/api/admin/ads/${id}/decision`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ decision }),
      });
      if (!res.ok) throw new Error('Ad update failed.');
      await loadData();
      onRefreshOverview();
      onFeedback({ type: 'ok', text: `Ad Campaign #${id} -> ${decision}` });
    } catch (err) {
      onFeedback({ type: 'err', text: err instanceof Error ? err.message : 'Failed.' });
    } finally {
      setBusy(false);
    }
  };

  if (tab === 'payments') {
    return (
      <div className="rounded-lg bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 p-5 space-y-3">
        <h2 className="text-base font-semibold">
          {lang === 'am' ? 'የክፍያ ማረጋገጫ፣ የባንክ ዝውውር እና ተመላሽ ወረፋ' : 'Payments, Manual Bank Reconciliation & Refunds'}
        </h2>
        {paymentsList.length === 0 ? (
          <p className="text-xs text-neutral-500 py-4">{lang === 'am' ? 'ምንም ክፍያ የለም።' : 'No payments recorded.'}</p>
        ) : (
          <div className="divide-y divide-neutral-200 dark:divide-neutral-800">
            {paymentsList.map(({ payment: p, payerName }) => (
              <div key={p.id} className="py-3 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <div className="font-mono font-semibold">
                    {p.invoiceNumber} · {p.provider.toUpperCase()} ({p.mode}) · {p.status.toUpperCase()}
                  </div>
                  <div className="text-neutral-500 mt-0.5">
                    {payerName} · {formatEtb(p.amountEtb, lang)} (VAT {formatEtb(p.vatEtb, lang)})
                    {p.receiptRef ? ` · Ref: ${p.receiptRef}` : ''}
                  </div>
                </div>
                <div className="flex gap-2">
                  {p.status === 'pending_verification' && (
                    <>
                      <button type="button" disabled={busy} onClick={() => handleReconcile(p.id, 'paid')} className="px-3 py-1 rounded bg-[var(--brand-primary)] text-white">
                        {lang === 'am' ? 'አጽድቅ' : 'Verify Paid'}
                      </button>
                      <button type="button" disabled={busy} onClick={() => handleReconcile(p.id, 'failed')} className="px-3 py-1 rounded border border-red-300 text-red-700">
                        {lang === 'am' ? 'ውድቅ' : 'Reject'}
                      </button>
                    </>
                  )}
                  {p.status === 'paid' && (
                    <button type="button" disabled={busy} onClick={() => handleRefund(p.id)} className="px-3 py-1 rounded border border-amber-400 text-amber-800 dark:text-amber-300">
                      {lang === 'am' ? 'ተመላሽ' : 'Refund'}
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }

  if (tab === 'packages') {
    return (
      <div className="space-y-4">
        <form onSubmit={handleCreatePackage} className="rounded-lg bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 p-5 space-y-3">
          <h2 className="text-base font-semibold">{lang === 'am' ? 'አዲስ ፓኬጅ ፍጠር' : 'Create Pricing Package'}</h2>
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
            <input type="text" required value={pkgNameAm} onChange={(e) => setPkgNameAm(e.target.value)} placeholder="ስም (አማርኛ)" className="rounded border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-950 px-2.5 py-1.5 text-xs" />
            <input type="text" value={pkgNameEn} onChange={(e) => setPkgNameEn(e.target.value)} placeholder="Name (English)" className="rounded border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-950 px-2.5 py-1.5 text-xs" />
            <select value={pkgRole} onChange={(e) => setPkgRole(e.target.value as typeof pkgRole)} aria-label="Target role" className="rounded border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-950 px-2.5 py-1.5 text-xs">
              <option value="vendor">vendor</option>
              <option value="landlord">landlord</option>
              <option value="advertiser">advertiser</option>
            </select>
            <div className="flex gap-2">
              <input type="number" min={1} value={pkgDays} onChange={(e) => setPkgDays(e.target.value)} placeholder="Days" className="w-16 rounded border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-950 px-2 py-1.5 text-xs font-mono" />
              <input type="number" min={50} value={pkgPrice} onChange={(e) => setPkgPrice(e.target.value)} placeholder="ETB" className="flex-1 rounded border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-950 px-2 py-1.5 text-xs font-mono" />
            </div>
          </div>
          <button type="submit" disabled={busy} className="rounded bg-[var(--brand-primary)] text-white px-4 py-1.5 text-xs font-medium">
            {lang === 'am' ? 'ፓኬጅ አክል' : 'Add Package'}
          </button>
        </form>

        <div className="rounded-lg bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 p-5 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          {packagesList.map((pkg) => (
            <div key={pkg.id} className="rounded border border-neutral-200 dark:border-neutral-800 p-3 flex justify-between items-center">
              <div>
                <div className="font-semibold">{lang === 'am' ? pkg.nameAm : pkg.nameEn}</div>
                <div className="text-neutral-500 font-mono">{pkg.code} · {pkg.targetRole} · {pkg.durationDays}d</div>
              </div>
              <span className="font-mono font-bold">{formatEtb(pkg.priceEtb, lang)}</span>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (tab === 'payouts') {
    return (
      <div className="rounded-lg bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 p-5 space-y-3">
        <h2 className="text-base font-semibold">{lang === 'am' ? 'የአፊሊየት ክፍያ ጥያቄዎች' : 'Affiliate Payout Approvals'}</h2>
        {payoutsList.length === 0 ? (
          <p className="text-xs text-neutral-500 py-4">{lang === 'am' ? 'የክፍያ ጥያቄ የለም።' : 'No payout requests yet.'}</p>
        ) : (
          payoutsList.map(({ payout, userName }) => (
            <div key={payout.id} className="rounded border border-neutral-200 dark:border-neutral-800 p-3 text-xs flex justify-between items-center gap-2">
              <div>
                <div className="font-semibold">{userName} · {formatEtb(payout.amountEtb, lang)}</div>
                <div className="font-mono text-neutral-500">{payout.destinationMethod}: {payout.destinationAccount} · {payout.status.toUpperCase()}</div>
              </div>
              {payout.status === 'requested' && (
                <div className="flex gap-2">
                  <button type="button" disabled={busy} onClick={() => handlePayoutDecision(payout.id, 'paid')} className="px-3 py-1 rounded bg-[var(--brand-primary)] text-white">
                    Pay
                  </button>
                  <button type="button" disabled={busy} onClick={() => handlePayoutDecision(payout.id, 'rejected')} className="px-3 py-1 rounded border border-red-300 text-red-700">
                    Reject
                  </button>
                </div>
              )}
            </div>
          ))
        )}
      </div>
    );
  }

  if (tab === 'ads') {
    return (
      <div className="rounded-lg bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 p-5 space-y-3">
        <h2 className="text-base font-semibold">{lang === 'am' ? 'ሁሉም የማስታወቂያ ዘመቻዎች' : 'Platform Ad Campaigns & Analytics'}</h2>
        {adsList.map((c) => {
          const ctr = c.impressionsCount > 0 ? ((c.clicksCount / c.impressionsCount) * 100).toFixed(1) : '0.0';
          return (
            <div key={c.id} className="rounded border border-neutral-200 dark:border-neutral-800 p-3 text-xs flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="font-semibold">{lang === 'am' ? c.titleAm : c.titleEn}</div>
                <div className="font-mono text-neutral-500">
                  {c.adType} · {c.targetCity} · {c.targetCategory || 'All'} · {c.status.toUpperCase()}
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <div className="font-mono tabular-nums flex gap-3">
                  <span>Imp: {c.impressionsCount}</span>
                  <span>Views: {c.validViewsCount}</span>
                  <span>Clicks: {c.clicksCount}</span>
                  <span>CTR: {ctr}%</span>
                </div>
                <div className="flex gap-1.5">
                  {c.status !== 'active' && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleAdDecision(c.id, 'active')}
                      className="px-2.5 py-1 rounded bg-[#1B56B5] text-white font-semibold"
                    >
                      {lang === 'am' ? 'አጽድቅ' : 'Approve'}
                    </button>
                  )}
                  {c.status === 'active' && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleAdDecision(c.id, 'paused')}
                      className="px-2.5 py-1 rounded border border-amber-400 text-amber-800 dark:text-amber-300 font-semibold"
                    >
                      {lang === 'am' ? 'አቁም' : 'Pause'}
                    </button>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    );
  }

  return (
    <div className="rounded-lg bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 p-5 space-y-3">
      <h2 className="text-base font-semibold">{lang === 'am' ? 'የድጋፍ፣ ሪፖርት እና ክርክር ወረፋ' : 'Support, Reports & Dispute Moderation'}</h2>
      {ticketsList.length === 0 ? (
        <p className="text-xs text-neutral-500 py-4">{lang === 'am' ? 'ምንም ቲኬት የለም።' : 'No support tickets.'}</p>
      ) : (
        ticketsList.map((tkt) => (
          <div key={tkt.id} className="rounded border border-neutral-200 dark:border-neutral-800 p-3 text-xs space-y-2">
            <div className="flex justify-between font-semibold">
              <span>#{tkt.id} {tkt.subject} ({tkt.ticketType})</span>
              <span className="font-mono">{tkt.status.toUpperCase()}</span>
            </div>
            <p className="text-neutral-600 dark:text-neutral-400">{tkt.description}</p>
            <div className="flex gap-2">
              <button type="button" disabled={busy} onClick={() => handleTicketDecision(tkt.id, 'investigating')} className="px-2.5 py-1 rounded border border-neutral-300 dark:border-neutral-700">
                Investigate
              </button>
              <button type="button" disabled={busy} onClick={() => handleTicketDecision(tkt.id, 'resolved')} className="px-2.5 py-1 rounded bg-[var(--brand-primary)] text-white">
                Resolve
              </button>
              <button type="button" disabled={busy} onClick={() => handleTicketDecision(tkt.id, 'dismissed')} className="px-2.5 py-1 rounded border border-red-300 text-red-700">
                Dismiss
              </button>
            </div>
          </div>
        ))
      )}
    </div>
  );
};
