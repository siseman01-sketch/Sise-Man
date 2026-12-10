export function calculateAffiliateCommission(params: {
  lineSubtotalEtb: number;
  commissionPct: number;
  affiliateEnabled: boolean;
  isSelfReferral: boolean;
}): number {
  if (!params.affiliateEnabled || params.isSelfReferral) {
    return 0;
  }
  const pct = Math.max(0, Math.min(50, params.commissionPct));
  return Math.round((Math.max(0, params.lineSubtotalEtb) * pct) / 100);
}
