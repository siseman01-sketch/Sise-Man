import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_SUBSCRIPTION_PLANS,
  createSeedVendorSubscriptions,
  enforceSubscriptionExpiryOnVendor,
  evaluateSubscriptionHealth,
  getPlanCyclePrice,
  getVendorSlotSummary,
  renewOrUpgradeVendorSubscription,
} from './subscriptions';

test('Annual plans automatically apply 2 Months Free discount with 0% commission', () => {
  const standard = DEFAULT_SUBSCRIPTION_PLANS.find((p) => p.id === 'standard')!;
  const annual = getPlanCyclePrice(standard, 'annual');
  assert.equal(standard.commissionPct, 0);
  assert.equal(annual.regularPriceEtb, 490 * 12);
  assert.equal(annual.priceEtb, 490 * 10);
  assert.equal(annual.savingsEtb, 490 * 2);
  assert.equal(annual.savingsLabelEn, '2 Months Free');
});

test('3-day expiry warning triggers cleanly when subscription expires within 3 days', () => {
  const now = new Date('2026-12-10T12:00:00Z');
  const vendors = createSeedVendorSubscriptions(now);
  const abebe = vendors.find((v) => v.id === 'vnd-abebe')!;
  const health = evaluateSubscriptionHealth(abebe, now);
  assert.equal(health.health, 'expiring_soon');
  assert.equal(health.isWithinWarningWindow, true);
  assert.equal(health.daysRemaining, 2);
});

test('Auto-pause hides products exceeding 5 free slots on expiry and restores them instantly on renewal', () => {
  const now = new Date('2026-12-10T12:00:00Z');
  const vendors = createSeedVendorSubscriptions(now);
  const abebe = vendors.find((v) => v.id === 'vnd-abebe')!;
  assert.equal(abebe.products.length, 12);

  // Force expiry
  const expiredVendor = enforceSubscriptionExpiryOnVendor(
    { ...abebe, expiresAt: new Date(now.getTime() - 3600_000).toISOString() },
    DEFAULT_SUBSCRIPTION_PLANS,
    now
  );
  const expiredSummary = getVendorSlotSummary(expiredVendor, DEFAULT_SUBSCRIPTION_PLANS, now);
  assert.equal(expiredSummary.activeCount, 5);
  assert.equal(expiredSummary.pausedCount, 7);

  // Instant renewal via Telebirr restores all 12 products!
  const renewedVendor = renewOrUpgradeVendorSubscription(
    expiredVendor,
    'standard',
    'monthly',
    'telebirr',
    'TLB-551900',
    DEFAULT_SUBSCRIPTION_PLANS,
    { now }
  );
  const renewedSummary = getVendorSlotSummary(renewedVendor, DEFAULT_SUBSCRIPTION_PLANS, now);
  assert.equal(renewedSummary.activeCount, 12);
  assert.equal(renewedSummary.pausedCount, 0);
  assert.equal(renewedSummary.effectiveLimit, 50);
});

test('Bank Transfer renewal creates pending Admin approval and manual approval activates plan & restores paused products', () => {
  const now = new Date('2026-12-10T12:00:00Z');
  const vendors = createSeedVendorSubscriptions(now);
  const yirga = vendors.find((v) => v.id === 'vnd-yirga')!;

  // Initially expired with 5 active / 4 paused and pending Bank Transfer proof
  const beforeSummary = getVendorSlotSummary(yirga, DEFAULT_SUBSCRIPTION_PLANS, now);
  assert.equal(beforeSummary.activeCount, 5);
  assert.equal(beforeSummary.pausedCount, 4);
  assert.equal(evaluateSubscriptionHealth(yirga, now).health, 'pending_approval');

  // Admin approves pending renewal
  const approved = renewOrUpgradeVendorSubscription(
    yirga,
    'pro',
    'annual',
    'bank_transfer',
    yirga.pendingRenewal!.reference,
    DEFAULT_SUBSCRIPTION_PLANS,
    { now, forceApprove: true }
  );
  const afterSummary = getVendorSlotSummary(approved, DEFAULT_SUBSCRIPTION_PLANS, now);
  assert.equal(approved.pendingRenewal, null);
  assert.equal(afterSummary.activeCount, 9);
  assert.equal(afterSummary.pausedCount, 0);
  assert.equal(afterSummary.effectiveLimit, null);
});
