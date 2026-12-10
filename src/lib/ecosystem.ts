import type { ListingItem } from './types';

/**
 * Masks vendor phone numbers before an order is confirmed/paid by the buyer.
 * Protects vendor/platform trust and prevents off-platform bypass before confirmation.
 */
export function maskVendorPhoneBeforeConfirmation(
  rawPhone: string | null | undefined,
  hasConfirmedOrder: boolean
): { displayPhone: string; isRevealed: boolean } {
  const clean = (rawPhone || '').trim();
  if (!clean) {
    return {
      displayPhone: hasConfirmedOrder ? 'Verified Shop Contact' : '+251 9** *** ***',
      isRevealed: hasConfirmedOrder,
    };
  }
  if (hasConfirmedOrder) {
    return { displayPhone: clean, isRevealed: true };
  }
  const digits = clean.replace(/[^\d+]/g, '');
  const tail = digits.slice(-2) || '**';
  const prefix = digits.startsWith('+251') ? '+251 9** *** **' : '*** *** **';
  return {
    displayPhone: `${prefix}${tail}`,
    isRevealed: false,
  };
}

/**
 * Computes customer checkout pricing & reseller profit margin for zero-capital dropshipping.
 */
export function calculateResellerOrderPricing(input: {
  basePriceEtb: number;
  markupEtb: number;
  qty: number;
}): {
  unitFinalPriceEtb: number;
  vendorSubtotalEtb: number;
  resellerProfitEtb: number;
  customerLineTotalEtb: number;
} {
  const base = Math.max(0, Math.round(input.basePriceEtb));
  const markup = Math.max(0, Math.round(input.markupEtb));
  const qty = Math.max(1, Math.round(input.qty));
  const unitFinalPriceEtb = base + markup;
  return {
    unitFinalPriceEtb,
    vendorSubtotalEtb: base * qty,
    resellerProfitEtb: markup * qty,
    customerLineTotalEtb: unitFinalPriceEtb * qty,
  };
}

/**
 * Calculates vendor/landlord referral bonus (enforces 20%-50% tier bounds; default 25%).
 */
export function calculateVendorReferralBonus(input: {
  subscriptionAmountEtb: number;
  bonusPct?: number;
}): { bonusPct: number; bonusEtb: number } {
  const pct = Math.min(50, Math.max(20, Math.round(input.bonusPct ?? 25)));
  const amount = Math.max(0, Math.round(input.subscriptionAmountEtb));
  return {
    bonusPct: pct,
    bonusEtb: Math.round((amount * pct) / 100),
  };
}

/**
 * Hierarchical filtering for Local Rentals:
 * City -> Sub-City -> Neighborhood, plus quick "Near Me" matching.
 */
export function filterRentalsHierarchical<T extends Pick<ListingItem, 'listingType' | 'cityName' | 'subCityName' | 'neighborhood'>>(
  items: T[],
  filters: {
    city?: string;
    subCity?: string;
    neighborhood?: string;
    nearMeOnly?: boolean;
    userCity?: string;
    userSubCity?: string | null;
  }
): T[] {
  return items.filter((item) => {
    if (item.listingType !== 'rental') return false;

    if (filters.nearMeOnly) {
      const targetCity = (filters.userCity || filters.city || '').trim().toLowerCase();
      if (targetCity && item.cityName.toLowerCase() !== targetCity) return false;
      if (filters.userSubCity && item.subCityName) {
        if (item.subCityName.toLowerCase() !== filters.userSubCity.trim().toLowerCase()) {
          return false;
        }
      }
    }

    if (filters.city && filters.city !== 'ALL') {
      if (item.cityName.toLowerCase() !== filters.city.trim().toLowerCase()) return false;
    }

    if (filters.subCity && filters.subCity !== 'ALL') {
      if ((item.subCityName || '').toLowerCase() !== filters.subCity.trim().toLowerCase()) {
        return false;
      }
    }

    if (filters.neighborhood && filters.neighborhood !== 'ALL') {
      if ((item.neighborhood || '').toLowerCase() !== filters.neighborhood.trim().toLowerCase()) {
        return false;
      }
    }

    return true;
  });
}

/**
 * Enforces subscription tier listing limits (Starter 5, Standard 50, Pro Unlimited)
 * and auto-falls back to 5-listing cap if a paid subscription is expired.
 */
export function canPublishWithinSubscriptionLimit(input: {
  currentPublishedCount: number;
  planCode?: string | null;
  maxListings?: number | null;
  isExpired?: boolean;
}): { allowed: boolean; effectiveLimit: number | null; reasonEn?: string; reasonAm?: string } {
  const effectiveLimit = input.isExpired
    ? 5
    : input.maxListings !== undefined
    ? input.maxListings
    : input.planCode === 'pro'
    ? null
    : input.planCode === 'standard'
    ? 50
    : 5;

  if (effectiveLimit === null) {
    return { allowed: true, effectiveLimit: null };
  }

  if (input.currentPublishedCount >= effectiveLimit) {
    return {
      allowed: false,
      effectiveLimit,
      reasonEn: `Plan limit reached (${effectiveLimit} published listings). Upgrade to Standard (50) or Pro (Unlimited) at 0% commission.`,
      reasonAm: `የፓኬጅ ገደብ (${effectiveLimit} የታተሙ ዝርዝሮች) ተሞልቷል። በ0% ኮሚሽን ወደ Standard (50) ወይም Pro (ያልተገደበ) ያሳድጉ።`,
    };
  }

  return { allowed: true, effectiveLimit };
}
