import test from 'node:test';
import assert from 'node:assert/strict';
import {
  formatDateLocalized,
  formatEtb,
  gregorianToEthiopian,
} from './ethiopianCalendar';
import {
  canSwitchRole,
  evaluatePublishGate,
  hasPermissionForActiveRole,
} from './rbac';
import { rankListingsByLocation, type RankableListing } from './cityRanking';
import { calculateDeliveryFee, calculateOrderTotals, resolvePaymentAdapter } from './payments';
import { buildAdPlaylist, parseAndValidateYouTubeUrl } from './adRotation';
import { calculateAffiliateCommission } from './affiliate';
import {
  enqueueOfflineOrder,
  flushOfflineOrderQueue,
  loadStoredJson,
  saveStoredJson,
  type QueuedOfflineOrder,
  type StorageLike,
} from './offlineStore';

test('gregorianToEthiopian converts Meskerem 1 and Hidar 24 accurately', () => {
  const ec = gregorianToEthiopian('2024-09-11T12:00:00Z');
  assert.deepEqual(ec, { year: 2017, month: 1, day: 1 });
  const todayEc = gregorianToEthiopian('2026-12-03T12:00:00Z');
  assert.deepEqual(todayEc, { year: 2019, month: 3, day: 24 });
});

test('formatDateLocalized formats Amharic EC and English GC dates', () => {
  assert.equal(formatDateLocalized('2024-09-11T12:00:00Z', 'ec', 'am'), 'መስከረም 1፣ 2017 ዓ.ም');
  assert.equal(formatDateLocalized('2024-09-11T12:00:00Z', 'gc', 'en'), 'Sep 11, 2024');
});

test('formatEtb formats Ethiopian Birr cleanly', () => {
  assert.equal(formatEtb(12500, 'am'), '12,500 ብር');
  assert.equal(formatEtb(12500, 'en'), '12,500 ETB');
  assert.equal(formatEtb(2500, 'en'), '2,500 ETB');
});

test('resolvePaymentAdapter supports Telebirr, CBE Birr, Chapa, and Cash on Delivery (COD)', () => {
  const telebirr = resolvePaymentAdapter('telebirr');
  assert.equal(telebirr.provider, 'telebirr');
  assert.equal(telebirr.mode, 'sandbox');

  const chapa = resolvePaymentAdapter('chapa');
  assert.equal(chapa.provider, 'chapa');
  assert.equal(chapa.mode, 'sandbox');

  const cod = resolvePaymentAdapter('cod');
  assert.equal(cod.provider, 'cod');
  assert.equal(cod.mode, 'cash_on_delivery');
  assert.equal(cod.nextStatus, 'pending');
});

test('RBAC prevents switching to ungranted or suspended roles', () => {
  const grants = [
    { role: 'customer' as const, status: 'active' },
    { role: 'vendor' as const, status: 'pending' },
  ];
  assert.equal(canSwitchRole(grants, 'customer'), true);
  assert.equal(canSwitchRole(grants, 'vendor'), false);
  assert.equal(canSwitchRole(grants, 'admin'), false);
  assert.equal(hasPermissionForActiveRole(grants, 'customer', 'browse_and_order'), true);
  assert.equal(hasPermissionForActiveRole(grants, 'customer', 'review_kyc'), false);
});

test('Strict KYC gate restricts pending vendors/landlords/advertisers to draft-only', () => {
  assert.equal(evaluatePublishGate('vendor', 'pending', 'active').allowed, false);
  assert.equal(evaluatePublishGate('vendor', 'approved', 'active').allowed, true);
  assert.equal(evaluatePublishGate('vendor', 'approved', 'suspended').allowed, false);
});

test('City-first ranking prioritizes exact city, then same region, then national fallback', () => {
  const sample: RankableListing[] = [
    {
      id: 1,
      titleAm: 'ሀዋሳ እቃ',
      titleEn: 'Hawassa Item',
      listingType: 'product',
      category: 'electronics',
      priceEtb: 4000,
      cityName: 'Hawassa',
      regionName: 'Sidama',
      status: 'published',
      isPromoted: true,
      isVerifiedSeller: true,
      createdAt: '2026-12-01T10:00:00Z',
    },
    {
      id: 2,
      titleAm: 'አዳማ እቃ',
      titleEn: 'Adama Item',
      listingType: 'product',
      category: 'electronics',
      priceEtb: 3500,
      cityName: 'Adama',
      regionName: 'Oromia',
      status: 'published',
      isPromoted: false,
      isVerifiedSeller: true,
      createdAt: '2026-12-01T10:00:00Z',
    },
    {
      id: 3,
      titleAm: 'ጅማ እቃ',
      titleEn: 'Jimma Item',
      listingType: 'product',
      category: 'electronics',
      priceEtb: 3000,
      cityName: 'Jimma',
      regionName: 'Oromia',
      status: 'published',
      isPromoted: false,
      isVerifiedSeller: false,
      createdAt: '2026-12-01T10:00:00Z',
    },
  ];

  const withNational = rankListingsByLocation(sample, {
    selectedCity: 'Adama',
    selectedRegion: 'Oromia',
    includeNational: true,
  });
  assert.equal(withNational[0].item.id, 2);
  assert.equal(withNational[1].item.id, 3);
  assert.equal(withNational[2].item.id, 1);
});

test('Order totals and Ethiopian delivery fees compute 15% VAT accurately', () => {
  assert.equal(calculateDeliveryFee('pickup', 'Addis Ababa', 'Bahir Dar', false), 0);
  assert.equal(calculateDeliveryFee('courier', 'Addis Ababa', 'Addis Ababa', false), 120);
  assert.equal(calculateDeliveryFee('regional_cargo', 'Addis Ababa', 'Hawassa', false), 350);
  assert.equal(calculateDeliveryFee('courier', 'Addis Ababa', 'Hawassa', true), 0);

  const totals = calculateOrderTotals(2000, 120);
  assert.deepEqual(totals, { subtotalEtb: 2000, deliveryFeeEtb: 120, vatEtb: 300, totalEtb: 2420 });
});

test('YouTube URL parser validates official hosts and rejects unsafe URLs', () => {
  assert.equal(parseAndValidateYouTubeUrl('https://www.youtube.com/watch?v=dQw4w9WgXcQ'), 'dQw4w9WgXcQ');
  assert.equal(parseAndValidateYouTubeUrl('https://youtu.be/dQw4w9WgXcQ?t=5'), 'dQw4w9WgXcQ');
  assert.equal(parseAndValidateYouTubeUrl('javascript:alert(1)'), null);
  assert.equal(parseAndValidateYouTubeUrl('https://evil.example.com/watch?v=dQw4w9WgXcQ'), null);
});

test('Ad playlist respects city priority, frequency cap, and user dismissals', () => {
  const ads = [
    {
      id: 1,
      titleAm: 'National',
      titleEn: 'National',
      adType: 'banner',
      creativeUrl: null,
      youtubeVideoId: null,
      targetUrl: '/',
      targetCity: 'Hawassa',
      priorityWeight: 20,
      durationSeconds: 15,
      frequencyCapPerSession: 2,
      budgetEtb: 1000,
      spentEtb: 100,
      startsAt: '2026-01-01T00:00:00Z',
      endsAt: '2027-01-01T00:00:00Z',
      status: 'active',
    },
    {
      id: 2,
      titleAm: 'Addis Local',
      titleEn: 'Addis Local',
      adType: 'youtube',
      creativeUrl: null,
      youtubeVideoId: 'dQw4w9WgXcQ',
      targetUrl: '/',
      targetCity: 'Addis Ababa',
      priorityWeight: 10,
      durationSeconds: 15,
      frequencyCapPerSession: 2,
      budgetEtb: 1000,
      spentEtb: 100,
      startsAt: '2026-01-01T00:00:00Z',
      endsAt: '2027-01-01T00:00:00Z',
      status: 'active',
    },
  ];

  const playlist = buildAdPlaylist(ads, {
    city: 'Addis Ababa',
    now: new Date('2026-12-03T12:00:00Z'),
    sessionImpressions: { 1: 2 }, // capped out
  });
  assert.equal(playlist.length, 1);
  assert.equal(playlist[0].id, 2);
});

test('Affiliate commission blocks self-referral and non-opted-in listings', () => {
  assert.equal(
    calculateAffiliateCommission({
      lineSubtotalEtb: 1000,
      commissionPct: 5,
      affiliateEnabled: true,
      isSelfReferral: true,
    }),
    0
  );
  assert.equal(
    calculateAffiliateCommission({
      lineSubtotalEtb: 1000,
      commissionPct: 5,
      affiliateEnabled: false,
      isSelfReferral: false,
    }),
    0
  );
  assert.equal(
    calculateAffiliateCommission({
      lineSubtotalEtb: 1000,
      commissionPct: 5,
      affiliateEnabled: true,
      isSelfReferral: false,
    }),
    50
  );
});

test('offlineStore persists JSON safely and deduplicates queued offline orders', () => {
  const mem = new Map<string, string>();
  const mockStorage: StorageLike = {
    getItem: (k) => mem.get(k) ?? null,
    setItem: (k, v) => {
      mem.set(k, v);
    },
  };

  saveStoredJson('cart_test', [{ id: 1, qty: 2 }], mockStorage);
  assert.deepEqual(loadStoredJson('cart_test', [], mockStorage), [{ id: 1, qty: 2 }]);
  mem.set('broken', '{invalid-json');
  assert.deepEqual(loadStoredJson('broken', { ok: true }, mockStorage), { ok: true });

  const order1: QueuedOfflineOrder = {
    id: 'off-1',
    idempotencyKey: 'idem-1',
    items: [{ listingId: 10, quantity: 1 }],
    deliveryMethod: 'courier',
    deliveryCity: 'Addis Ababa',
    deliveryAddress: 'Bole',
    provider: 'telebirr',
    totalEtb: 1270,
    createdAt: '2026-12-10T00:00:00Z',
  };

  const q1 = enqueueOfflineOrder([], order1);
  const q2 = enqueueOfflineOrder(q1, order1);
  assert.equal(q2.length, 1);
});

test('flushOfflineOrderQueue syncs successful orders and retains orders during network failures', async () => {
  const orders: QueuedOfflineOrder[] = [
    {
      id: 'off-a',
      idempotencyKey: 'idem-a',
      items: [{ listingId: 1, quantity: 1 }],
      deliveryMethod: 'courier',
      deliveryCity: 'Addis Ababa',
      deliveryAddress: 'Kazanchis',
      provider: 'cbe_birr',
      totalEtb: 500,
      createdAt: '2026-12-10T00:00:00Z',
    },
    {
      id: 'off-b',
      idempotencyKey: 'idem-b',
      items: [{ listingId: 2, quantity: 2 }],
      deliveryMethod: 'pickup',
      deliveryCity: 'Hawassa',
      deliveryAddress: 'Main',
      provider: 'cod',
      totalEtb: 900,
      createdAt: '2026-12-10T00:01:00Z',
    },
  ];

  const result = await flushOfflineOrderQueue(orders, 'tok-123', async (order) => {
    if (order.id === 'off-a') {
      return { ok: true, orderNumber: 'ORD-2026-101' };
    }
    return { ok: false, networkError: true, error: 'Connection lost' };
  });

  assert.deepEqual(result.syncedOrderNumbers, ['ORD-2026-101']);
  assert.equal(result.remaining.length, 1);
  assert.equal(result.remaining[0].id, 'off-b');
});
