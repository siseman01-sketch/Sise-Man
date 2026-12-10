import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateResellerOrderPricing,
  calculateVendorReferralBonus,
  canPublishWithinSubscriptionLimit,
  filterRentalsHierarchical,
  maskVendorPhoneBeforeConfirmation,
} from './ecosystem';

test('maskVendorPhoneBeforeConfirmation hides vendor phone until order is confirmed', () => {
  const hidden = maskVendorPhoneBeforeConfirmation('+251911203040', false);
  assert.equal(hidden.isRevealed, false);
  assert.equal(hidden.displayPhone, '+251 9** *** **40');

  const revealed = maskVendorPhoneBeforeConfirmation('+251911203040', true);
  assert.equal(revealed.isRevealed, true);
  assert.equal(revealed.displayPhone, '+251911203040');
});

test('calculateResellerOrderPricing computes customer price and reseller wallet margin', () => {
  const pricing = calculateResellerOrderPricing({
    basePriceEtb: 2500,
    markupEtb: 400,
    qty: 3,
  });
  assert.equal(pricing.unitFinalPriceEtb, 2900);
  assert.equal(pricing.vendorSubtotalEtb, 7500);
  assert.equal(pricing.resellerProfitEtb, 1200);
  assert.equal(pricing.customerLineTotalEtb, 8700);
});

test('calculateVendorReferralBonus clamps bonus between 20% and 50%', () => {
  assert.deepEqual(calculateVendorReferralBonus({ subscriptionAmountEtb: 4900 }), {
    bonusPct: 25,
    bonusEtb: 1225,
  });
  assert.deepEqual(calculateVendorReferralBonus({ subscriptionAmountEtb: 1000, bonusPct: 10 }), {
    bonusPct: 20,
    bonusEtb: 200,
  });
  assert.deepEqual(calculateVendorReferralBonus({ subscriptionAmountEtb: 1000, bonusPct: 75 }), {
    bonusPct: 50,
    bonusEtb: 500,
  });
});

test('filterRentalsHierarchical supports City -> Sub-City -> Neighborhood and Near Me', () => {
  const sample = [
    { listingType: 'rental' as const, cityName: 'Addis Ababa', subCityName: 'Bole', neighborhood: 'CMC' },
    { listingType: 'rental' as const, cityName: 'Addis Ababa', subCityName: 'Bole', neighborhood: 'Sarbet' },
    { listingType: 'rental' as const, cityName: 'Addis Ababa', subCityName: 'Kirkos', neighborhood: 'Kazanchis' },
    { listingType: 'product' as const, cityName: 'Addis Ababa', subCityName: 'Bole', neighborhood: 'CMC' },
  ];

  const cmcOnly = filterRentalsHierarchical(sample, {
    city: 'Addis Ababa',
    subCity: 'Bole',
    neighborhood: 'CMC',
  });
  assert.equal(cmcOnly.length, 1);

  const nearMe = filterRentalsHierarchical(sample, {
    nearMeOnly: true,
    userCity: 'Addis Ababa',
    userSubCity: 'Bole',
  });
  assert.equal(nearMe.length, 2);
});

test('canPublishWithinSubscriptionLimit enforces Starter 5, Standard 50, Pro Unlimited, and expired auto-cap', () => {
  assert.equal(
    canPublishWithinSubscriptionLimit({ currentPublishedCount: 5, planCode: 'starter' }).allowed,
    false
  );
  assert.equal(
    canPublishWithinSubscriptionLimit({ currentPublishedCount: 12, planCode: 'standard' }).allowed,
    true
  );
  assert.equal(
    canPublishWithinSubscriptionLimit({ currentPublishedCount: 12, planCode: 'standard', isExpired: true }).allowed,
    false
  );
  assert.equal(
    canPublishWithinSubscriptionLimit({ currentPublishedCount: 250, planCode: 'pro', maxListings: null }).allowed,
    true
  );
});
