export interface RankableListing {
  id: number;
  titleAm: string;
  titleEn: string;
  listingType: string;
  category: string;
  priceEtb: number;
  cityName: string;
  regionName: string;
  status: string;
  isPromoted: boolean;
  isVerifiedSeller: boolean;
  createdAt: string | Date;
  imageUrl?: string | null;
}

export type CityTier = 'selected_city' | 'same_region' | 'national';

export interface RankedListing<T extends RankableListing = RankableListing> {
  item: T;
  tier: CityTier;
  score: number;
}

function normalizePlace(value: string | null | undefined): string {
  return (value ?? '').trim().toLowerCase();
}

/**
 * Ranks published listings using Ethiopian city-first priority:
 * Tier 1: Exact selected city (+1000)
 * Tier 2: Same region / nearby cities (+500)
 * Tier 3: National Ethiopia fallback (+100, toggleable via includeNational)
 * Plus Verified Seller (+120) and Promoted Placement (+150).
 */
export function rankListingsByLocation<T extends RankableListing>(
  items: T[],
  options: {
    selectedCity: string;
    selectedRegion: string;
    includeNational: boolean;
    searchQuery?: string;
    listingType?: string;
  }
): RankedListing<T>[] {
  const targetCity = normalizePlace(options.selectedCity);
  const targetRegion = normalizePlace(options.selectedRegion);
  const query = normalizePlace(options.searchQuery);
  const typeFilter = normalizePlace(options.listingType);

  const ranked: RankedListing<T>[] = [];

  for (const item of items) {
    if (item.status !== 'published') continue;

    if (typeFilter && typeFilter !== 'all' && normalizePlace(item.listingType) !== typeFilter) {
      continue;
    }

    if (query) {
      const haystack = `${item.titleAm} ${item.titleEn} ${item.category} ${item.cityName} ${item.regionName}`.toLowerCase();
      if (!haystack.includes(query)) continue;
    }

    const itemCity = normalizePlace(item.cityName);
    const itemRegion = normalizePlace(item.regionName);

    let tier: CityTier = 'national';
    let baseScore = 100;

    if (targetCity && itemCity === targetCity) {
      tier = 'selected_city';
      baseScore = 1000;
    } else if (targetRegion && itemRegion === targetRegion) {
      tier = 'same_region';
      baseScore = 500;
    } else if (!options.includeNational && targetCity) {
      continue;
    }

    const trustBoost = item.isVerifiedSeller ? 120 : 0;
    const promoBoost = item.isPromoted ? 150 : 0;

    ranked.push({
      item,
      tier,
      score: baseScore + trustBoost + promoBoost,
    });
  }

  ranked.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    const timeA = new Date(a.item.createdAt).getTime();
    const timeB = new Date(b.item.createdAt).getTime();
    return timeB - timeA;
  });

  return ranked;
}
