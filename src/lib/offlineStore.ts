import type {
  BrandingSettings,
  CartItem,
  ComplianceItem,
  ListingItem,
  LocationItem,
  RankedListingItem,
} from './types';
import type { DeliveryMethod, PaymentProvider } from './payments';

export const STORAGE_KEYS = {
  cart: 'em_cart_v1',
  wishlist: 'em_wishlist_v1',
  recentlyViewed: 'em_recent_v1',
  offlineOrders: 'em_offline_orders_v1',
  dataSaver: 'em_data_saver_v1',
  bootstrapCache: 'em_bootstrap_cache_v1',
} as const;

export interface QueuedOfflineOrder {
  id: string;
  idempotencyKey: string;
  items: Array<{ listingId: number; quantity: number }>;
  deliveryMethod: DeliveryMethod;
  deliveryCity: string;
  deliveryAddress: string;
  provider: PaymentProvider;
  receiptRef?: string;
  affiliateCode?: string;
  totalEtb: number;
  createdAt: string;
}

export interface CachedBootstrapSnapshot {
  branding?: BrandingSettings;
  locations?: LocationItem[];
  listings?: RankedListingItem[];
  complianceChecklist?: ComplianceItem[];
  hasClaimedSuperAdmin?: boolean;
  savedAt: string;
}

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

function getBrowserStorage(): StorageLike | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export function loadStoredJson<T>(
  key: string,
  fallback: T,
  storage: StorageLike | null = getBrowserStorage()
): T {
  if (!storage) return fallback;
  try {
    const raw = storage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function saveStoredJson<T>(
  key: string,
  value: T,
  storage: StorageLike | null = getBrowserStorage()
): void {
  if (!storage) return;
  try {
    storage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function loadPersistedCart(storage?: StorageLike | null): CartItem[] {
  const items = loadStoredJson<CartItem[]>(STORAGE_KEYS.cart, [], storage);
  return Array.isArray(items) ? items.filter((i) => i && i.listing && typeof i.listing.id === 'number') : [];
}

export function loadPersistedWishlist(storage?: StorageLike | null): number[] {
  const ids = loadStoredJson<number[]>(STORAGE_KEYS.wishlist, [], storage);
  return Array.isArray(ids) ? ids.filter((id) => typeof id === 'number') : [];
}

export function loadPersistedRecentlyViewed(storage?: StorageLike | null): ListingItem[] {
  const list = loadStoredJson<ListingItem[]>(STORAGE_KEYS.recentlyViewed, [], storage);
  return Array.isArray(list) ? list.filter((x) => x && typeof x.id === 'number').slice(0, 6) : [];
}

export function loadOfflineOrders(storage?: StorageLike | null): QueuedOfflineOrder[] {
  const list = loadStoredJson<QueuedOfflineOrder[]>(STORAGE_KEYS.offlineOrders, [], storage);
  return Array.isArray(list) ? list : [];
}

export function enqueueOfflineOrder(
  currentQueue: QueuedOfflineOrder[],
  order: QueuedOfflineOrder
): QueuedOfflineOrder[] {
  if (currentQueue.some((q) => q.idempotencyKey === order.idempotencyKey)) {
    return currentQueue;
  }
  return [...currentQueue, order];
}

export interface SyncOrderResult {
  remaining: QueuedOfflineOrder[];
  syncedOrderNumbers: string[];
  failedErrors: string[];
}

export async function flushOfflineOrderQueue(
  queue: QueuedOfflineOrder[],
  token: string,
  submitFn: (order: QueuedOfflineOrder, token: string) => Promise<{ ok: boolean; orderNumber?: string; error?: string; networkError?: boolean }>
): Promise<SyncOrderResult> {
  if (!token || queue.length === 0) {
    return { remaining: queue, syncedOrderNumbers: [], failedErrors: [] };
  }

  const remaining: QueuedOfflineOrder[] = [];
  const syncedOrderNumbers: string[] = [];
  const failedErrors: string[] = [];

  for (const order of queue) {
    try {
      const outcome = await submitFn(order, token);
      if (outcome.ok) {
        if (outcome.orderNumber) syncedOrderNumbers.push(outcome.orderNumber);
      } else if (outcome.networkError) {
        remaining.push(order);
      } else {
        // Keep rejected orders only if transient; otherwise surface reason
        failedErrors.push(outcome.error || `Order ${order.id} failed`);
      }
    } catch {
      remaining.push(order);
    }
  }

  return { remaining, syncedOrderNumbers, failedErrors };
}
