import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { signOut } from 'firebase/auth';
import {
  ArrowRight,
  Building2,
  Calendar,
  Car,
  ChevronRight,
  Coins,
  FileText,
  Flame,
  Heart,
  Home,
  LayoutGrid,
  MapPin,
  Megaphone,
  Menu,
  MessageCircle,
  Moon,
  Navigation,
  PartyPopper,
  PhoneCall,
  QrCode,
  Scale,
  Search,
  Send,
  ShieldCheck,
  ShoppingBag,
  ShoppingCart,
  Smartphone,
  Star,
  Sun,
  Tag,
  User,
  Utensils,
  Wifi,
  Wrench,
  X,
} from 'lucide-react';
import { auth } from './lib/firebase';
import {
  type CalendarMode,
  type LangCode,
  formatDateLocalized,
  formatEtb,
} from './lib/ethiopianCalendar';
import { rankListingsByLocation } from './lib/cityRanking';
import { filterRentalsHierarchical } from './lib/ecosystem';
import { COPY } from './lib/i18n';
import {
  STORAGE_KEYS,
  type CachedBootstrapSnapshot,
  type QueuedOfflineOrder,
  enqueueOfflineOrder,
  flushOfflineOrderQueue,
  loadOfflineOrders,
  loadPersistedCart,
  loadPersistedRecentlyViewed,
  loadPersistedWishlist,
  loadStoredJson,
  saveStoredJson,
} from './lib/offlineStore';
import type {
  BrandingSettings,
  CartItem,
  ComplianceItem,
  ListingItem,
  LocationItem,
  RankedListingItem,
  UserProfile,
} from './lib/types';
import { AdPlaylistBanner } from './components/AdPlaylistBanner';
import { AuthModal } from './components/AuthModal';
import { BusinessAdsPortalView } from './components/BusinessAdsPortalView';
import { CartCheckoutDrawer } from './components/CartCheckoutDrawer';
import { DashboardWorkspace } from './components/DashboardWorkspace';
import { EarnHubView } from './components/EarnHubView';
import { ListingDetailModal } from './components/ListingDetailModal';
import { OfflineIndicator, PWAInstallButton } from './components/PWAInstallButton';
import { TopDealHeroAndTrust } from './components/TopDealHeroAndTrust';
import {
  DEFAULT_SUBSCRIPTION_PLANS,
  type SubscriptionPlanConfig,
  type VendorSubscriptionRecord,
  createSeedVendorSubscriptions,
} from './lib/subscriptions';
import { VendorBillingModule } from './components/subscription/VendorBillingModule';
import { VendorStorefrontView } from './components/subscription/VendorStorefrontView';

function parseShopSlugFromPath(pathname: string): string | null {
  const match = pathname.match(/^\/shop\/([^/?#]+)/);
  return match ? decodeURIComponent(match[1]) : null;
}

const FALLBACK_BRANDING: BrandingSettings = {
  siteNameEn: 'MarakiGebeya',
  siteNameAm: 'ማራኪገበያ',
  primaryColor: '#1B56B5',
  accentColor: '#FFCA18',
  surfaceColor: '#F4F5F7',
  crimsonDotColor: '#EE5A24',
  defaultLanguage: 'am',
  requireEmailOnRegister: false,
};

interface QuickCategoryDef {
  id: string;
  labelAm: string;
  labelEn: string;
  targetType: 'product' | 'digital' | 'rental';
  matchKeyword: string;
  icon: React.ComponentType<{ className?: string }>;
}

const QUICK_CATEGORIES: QuickCategoryDef[] = [
  { id: 'electronics', labelAm: 'ኤሌክትሮኒክስ', labelEn: 'Electronics', targetType: 'product', matchKeyword: 'Electronics', icon: Smartphone },
  { id: 'fashion', labelAm: 'ፋሽን እና ሀበሻ ልብስ', labelEn: 'Fashion & Habesha', targetType: 'product', matchKeyword: 'Fashion', icon: ShoppingBag },
  { id: 'home', labelAm: 'ቆዳ እና የቤት እቃ', labelEn: 'Leather & Home', targetType: 'product', matchKeyword: 'Leather', icon: Home },
  { id: 'food', labelAm: 'ምግብ እና ቅመማ ቅመም', labelEn: 'Food & Honey', targetType: 'product', matchKeyword: 'Agriculture', icon: Utensils },
  { id: 'digital', labelAm: 'ዲጂታል ምርቶች', labelEn: 'Digital Goods', targetType: 'digital', matchKeyword: 'Digital', icon: FileText },
  { id: 'houses', labelAm: 'ቤቶች እና አፓርትመንቶች', labelEn: 'Houses & Offices', targetType: 'rental', matchKeyword: 'Apartments', icon: Building2 },
  { id: 'cars', labelAm: 'መኪናዎች', labelEn: 'Cars & 4x4', targetType: 'rental', matchKeyword: 'Cars', icon: Car },
  { id: 'events', labelAm: 'የሰርግ እና ፕሮግራም እቃ', labelEn: 'Event Gear', targetType: 'rental', matchKeyword: 'Event', icon: PartyPopper },
  { id: 'machinery', labelAm: 'ማሽነሪዎች', labelEn: 'Machinery', targetType: 'rental', matchKeyword: 'Machinery', icon: Wrench },
  { id: 'offices', labelAm: 'ቢሮዎች እና መደብሮች', labelEn: 'Offices & Retail', targetType: 'rental', matchKeyword: 'Offices', icon: Building2 },
];

export default function App() {
  const initialSnapshot = useMemo(
    () => loadStoredJson<CachedBootstrapSnapshot | null>(STORAGE_KEYS.bootstrapCache, null),
    []
  );

  const [lang, setLang] = useState<LangCode>(() => {
    const saved = typeof window !== 'undefined' ? window.localStorage.getItem('em_lang') : null;
    return saved === 'en' ? 'en' : 'am';
  });
  const [calendar, setCalendar] = useState<CalendarMode>('ec');
  const [darkMode, setDarkMode] = useState(false);
  const [lowDataMode, setLowDataMode] = useState<boolean>(() =>
    loadStoredJson<boolean>(STORAGE_KEYS.dataSaver, false)
  );
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  const [view, setView] = useState<'home' | 'earn' | 'ads' | 'dashboard' | 'billing' | 'shop'>(() => {
    if (typeof window !== 'undefined' && parseShopSlugFromPath(window.location.pathname)) {
      return 'shop';
    }
    return 'home';
  });
  const [shopUsernameRoute, setShopUsernameRoute] = useState<string | null>(() =>
    typeof window !== 'undefined' ? parseShopSlugFromPath(window.location.pathname) : null
  );
  const [billingInitialSubTab, setBillingInitialSubTab] = useState<'dashboard' | 'plans' | 'admin'>('dashboard');
  const [subPlans, setSubPlans] = useState<SubscriptionPlanConfig[]>(() =>
    loadStoredJson<SubscriptionPlanConfig[]>('em_sub_plans_v1', DEFAULT_SUBSCRIPTION_PLANS)
  );
  const [subVendors, setSubVendors] = useState<VendorSubscriptionRecord[]>(() =>
    loadStoredJson<VendorSubscriptionRecord[]>('em_sub_vendors_v1', createSeedVendorSubscriptions())
  );
  const [activeVendorId, setActiveVendorId] = useState<string>(() =>
    loadStoredJson<string>('em_sub_active_vendor_v1', 'vnd-abebe')
  );
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [legalModal, setLegalModal] = useState<'privacy' | 'terms' | 'seller' | null>(null);
  const [cartOpen, setCartOpen] = useState(false);
  const [pendingCartResume, setPendingCartResume] = useState(false);
  const [selectedListing, setSelectedListing] = useState<ListingItem | null>(null);

  // Offline-first persisted interactive storefront states
  const [cartItems, setCartItems] = useState<CartItem[]>(() => loadPersistedCart());
  const [wishlistIds, setWishlistIds] = useState<number[]>(() => loadPersistedWishlist());
  const [compareItems, setCompareItems] = useState<ListingItem[]>([]);
  const [recentlyViewed, setRecentlyViewed] = useState<ListingItem[]>(() =>
    loadPersistedRecentlyViewed()
  );
  const [offlineOrders, setOfflineOrders] = useState<QueuedOfflineOrder[]>(() =>
    loadOfflineOrders()
  );
  const [syncingQueue, setSyncingQueue] = useState(false);
  const [syncMessage, setSyncMessage] = useState<string | null>(null);
  const syncingRef = useRef(false);
  const [capturedAffiliateCode, setCapturedAffiliateCode] = useState<string>('');
  const [capturedResellerCode, setCapturedResellerCode] = useState<string>('');
  const [resellerBannerInfo, setResellerBannerInfo] = useState<{
    shareCode: string;
    listingId: number;
    markupEtb: number;
    finalPriceEtb: number;
    listing: ListingItem;
  } | null>(null);

  // In-memory auth session token (never stored in localStorage)
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [currentUser, setCurrentUser] = useState<UserProfile | null>(null);

  // Bootstrap data from Cloud SQL (with instant cached snapshot fallback for offline-first boot)
  const [loading, setLoading] = useState<boolean>(
    !(initialSnapshot?.listings && initialSnapshot.listings.length > 0)
  );
  const [branding, setBranding] = useState<BrandingSettings>(() => {
    const cached = initialSnapshot?.branding;
    if (!cached) return FALLBACK_BRANDING;
    return {
      ...cached,
      siteNameEn:
        cached.siteNameEn === 'Ethiopia Marketplace' ? 'MarakiGebeya' : cached.siteNameEn,
      siteNameAm:
        cached.siteNameAm === 'የኢትዮጵያ ብሔራዊ ገበያ' ? 'ማራኪገበያ' : cached.siteNameAm,
    };
  });
  const [locations, setLocations] = useState<LocationItem[]>(
    initialSnapshot?.locations ?? []
  );
  const [rawRankedListings, setRawRankedListings] = useState<RankedListingItem[]>(
    initialSnapshot?.listings ?? []
  );
  const [complianceChecklist, setComplianceChecklist] = useState<ComplianceItem[]>(
    initialSnapshot?.complianceChecklist ?? []
  );
  const [hasClaimedSuperAdmin, setHasClaimedSuperAdmin] = useState(
    Boolean(initialSnapshot?.hasClaimedSuperAdmin)
  );
  const [serverNow, setServerNow] = useState<string>(new Date().toISOString());

  // City-First Discovery & Search State
  const [selectedCity, setSelectedCity] = useState<string>(() => {
    return (typeof window !== 'undefined' && window.localStorage.getItem('em_city')) || 'Addis Ababa';
  });
  const [includeNational, setIncludeNational] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | 'product' | 'digital' | 'rental'>('all');
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [rentalSubCity, setRentalSubCity] = useState<string>('ALL');
  const [rentalNeighborhood, setRentalNeighborhood] = useState<string>('ALL');
  const [rentalNearMe, setRentalNearMe] = useState<boolean>(false);

  const t = COPY[lang];

  // Track browser online / offline events
  useEffect(() => {
    const goOnline = () => setIsOnline(true);
    const goOffline = () => setIsOnline(false);
    window.addEventListener('online', goOnline);
    window.addEventListener('offline', goOffline);
    return () => {
      window.removeEventListener('online', goOnline);
      window.removeEventListener('offline', goOffline);
    };
  }, []);

  // Persist cart, wishlist, recently viewed, offline queue, and Data Saver setting
  useEffect(() => {
    saveStoredJson(STORAGE_KEYS.dataSaver, lowDataMode);
  }, [lowDataMode]);

  useEffect(() => {
    saveStoredJson(STORAGE_KEYS.cart, cartItems);
  }, [cartItems]);

  useEffect(() => {
    saveStoredJson(STORAGE_KEYS.wishlist, wishlistIds);
  }, [wishlistIds]);

  useEffect(() => {
    saveStoredJson(STORAGE_KEYS.recentlyViewed, recentlyViewed);
  }, [recentlyViewed]);

  useEffect(() => {
    saveStoredJson(STORAGE_KEYS.offlineOrders, offlineOrders);
  }, [offlineOrders]);

  useEffect(() => {
    saveStoredJson('em_sub_plans_v1', subPlans);
  }, [subPlans]);

  useEffect(() => {
    saveStoredJson('em_sub_vendors_v1', subVendors);
  }, [subVendors]);

  useEffect(() => {
    saveStoredJson('em_sub_active_vendor_v1', activeVendorId);
  }, [activeVendorId]);

  useEffect(() => {
    const onPopState = () => {
      const slug = parseShopSlugFromPath(window.location.pathname);
      if (slug) {
        setShopUsernameRoute(slug);
        setView('shop');
      } else {
        setShopUsernameRoute(null);
        setView((prev) => (prev === 'shop' ? 'home' : prev));
      }
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  // Capture ?ref=CODE affiliate and ?resell=CODE reseller attribution on page load
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const ref = (params.get('ref') || params.get('aff') || '').trim();
    if (ref) {
      setCapturedAffiliateCode(ref);
      fetch('/api/affiliate/click', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ referralCode: ref }),
      }).catch(() => undefined);
    }
    const resell = params.get('resell')?.trim();
    if (resell) {
      setCapturedResellerCode(resell);
      fetch(`/api/earn/resell/${encodeURIComponent(resell)}`)
        .then((r) => (r.ok ? r.json() : null))
        .then((data) => {
          if (data?.markup && data?.listing) {
            setResellerBannerInfo({
              shareCode: data.markup.shareCode,
              listingId: data.markup.listingId,
              markupEtb: data.markup.markupEtb,
              finalPriceEtb: data.finalPriceEtb,
              listing: data.listing,
            });
          }
        })
        .catch(() => undefined);
    }
  }, []);

  // Apply Admin Branding CSS variables
  useEffect(() => {
    const root = document.documentElement;
    root.style.setProperty('--brand-primary', branding.primaryColor);
    root.style.setProperty('--brand-accent', branding.accentColor);
    root.style.setProperty('--brand-surface', branding.surfaceColor);
    root.style.setProperty('--brand-crimson', branding.crimsonDotColor);
    document.title = lang === 'am' ? branding.siteNameAm : branding.siteNameEn;
  }, [branding, lang]);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
  }, [darkMode]);

  useEffect(() => {
    window.localStorage.setItem('em_lang', lang);
    document.documentElement.lang = lang;
  }, [lang]);

  useEffect(() => {
    window.localStorage.setItem('em_city', selectedCity);
    setRentalSubCity('ALL');
    setRentalNeighborhood('ALL');
  }, [selectedCity]);

  const selectedLocationObj = useMemo(
    () => locations.find((l) => l.cityEn === selectedCity) ?? locations[0],
    [locations, selectedCity]
  );

  const loadBootstrap = useCallback(async () => {
    try {
      const headers: Record<string, string> = {};
      if (authToken) headers.Authorization = `Bearer ${authToken}`;
      const res = await fetch(
        `/api/bootstrap?city=${encodeURIComponent(selectedCity)}&includeNational=true`,
        { headers }
      );
      if (!res.ok) throw new Error('Bootstrap failed');
      const data = await res.json();
      if (data.branding) setBranding(data.branding);
      if (data.locations) setLocations(data.locations);
      if (data.listings) setRawRankedListings(data.listings);
      if (data.complianceChecklist) setComplianceChecklist(data.complianceChecklist);
      setHasClaimedSuperAdmin(Boolean(data.hasClaimedSuperAdmin));
      if (data.serverUtcNow) setServerNow(data.serverUtcNow);
      if (data.currentUser) setCurrentUser(data.currentUser);

      // Save fresh storefront snapshot for offline-first restarts
      saveStoredJson<CachedBootstrapSnapshot>(STORAGE_KEYS.bootstrapCache, {
        branding: data.branding,
        locations: data.locations,
        listings: data.listings,
        complianceChecklist: data.complianceChecklist,
        hasClaimedSuperAdmin: Boolean(data.hasClaimedSuperAdmin),
        savedAt: new Date().toISOString(),
      });
    } catch (err) {
      console.error('Failed to load bootstrap (using cached snapshot if available):', err);
    } finally {
      setLoading(false);
    }
  }, [authToken, selectedCity]);

  useEffect(() => {
    loadBootstrap();
  }, [loadBootstrap]);

  // Automatic Offline Order Queue synchronization when back online
  useEffect(() => {
    if (!isOnline || !authToken || offlineOrders.length === 0 || syncingRef.current) {
      return;
    }
    let cancelled = false;
    syncingRef.current = true;
    setSyncingQueue(true);

    flushOfflineOrderQueue(offlineOrders, authToken, async (order, token) => {
      try {
        const res = await fetch('/api/orders/checkout', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            items: order.items,
            deliveryMethod: order.deliveryMethod,
            deliveryCity: order.deliveryCity,
            deliveryAddress: order.deliveryAddress,
            provider: order.provider,
            receiptRef: order.receiptRef,
            affiliateCode: order.affiliateCode,
            idempotencyKey: order.idempotencyKey,
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          return { ok: false, error: data.error || 'Sync failed', networkError: res.status >= 500 };
        }
        return { ok: true, orderNumber: data.order?.orderNumber };
      } catch {
        return { ok: false, networkError: true };
      }
    })
      .then((res) => {
        if (cancelled) return;
        setOfflineOrders(res.remaining);
        if (res.syncedOrderNumbers.length > 0) {
          const msg =
            lang === 'am'
              ? `ኢንተርኔት ተመልሷል — ${res.syncedOrderNumbers.length} የተቀመጠ ትዕዛዝ ተልኳል (${res.syncedOrderNumbers.join(', ')})`
              : `Back online — Sent ${res.syncedOrderNumbers.length} saved order(s): ${res.syncedOrderNumbers.join(', ')}`;
          setSyncMessage(msg);
          loadBootstrap();
          window.setTimeout(() => setSyncMessage(null), 7000);
        } else if (res.failedErrors.length > 0) {
          setSyncMessage(res.failedErrors[0]);
          window.setTimeout(() => setSyncMessage(null), 7000);
        }
      })
      .finally(() => {
        syncingRef.current = false;
        if (!cancelled) setSyncingQueue(false);
      });

    return () => {
      cancelled = true;
    };
  }, [isOnline, authToken, offlineOrders, lang, loadBootstrap]);

  // Distinct city choices for City-First Selector
  const uniqueCities = useMemo(() => {
    const seen = new Set<string>();
    const list: LocationItem[] = [];
    for (const loc of locations) {
      if (!seen.has(loc.cityEn)) {
        seen.add(loc.cityEn);
        list.push(loc);
      }
    }
    return list;
  }, [locations]);

  // Hierarchical Rental Filter options for selected city
  const rentalHierarchyOptions = useMemo(() => {
    const rentals = rawRankedListings
      .map((r) => r.item)
      .filter((item) => item.listingType === 'rental');
    const cityRentals = rentals.filter(
      (item) => item.cityName.toLowerCase() === selectedCity.toLowerCase()
    );
    const subCities = Array.from(
      new Set(cityRentals.map((r) => r.subCityName).filter((v): v is string => Boolean(v)))
    );
    const neighborhoods = Array.from(
      new Set(
        cityRentals
          .filter((r) => rentalSubCity === 'ALL' || r.subCityName === rentalSubCity)
          .map((r) => r.neighborhood)
          .filter((v): v is string => Boolean(v))
      )
    );
    return { subCities, neighborhoods };
  }, [rawRankedListings, selectedCity, rentalSubCity]);

  // Client-side instant City-First ranking over loaded published listings
  const displayedListings = useMemo(() => {
    const items: ListingItem[] = rawRankedListings.map((r) => r.item);
    let ranked = rankListingsByLocation(items, {
      selectedCity,
      selectedRegion: selectedLocationObj?.regionEn ?? 'Addis Ababa',
      includeNational,
      searchQuery,
      listingType: typeFilter,
    });
    if (typeFilter === 'rental' && (rentalSubCity !== 'ALL' || rentalNeighborhood !== 'ALL' || rentalNearMe)) {
      const userCityName =
        (currentUser?.locationId && locations.find((l) => l.id === currentUser.locationId)?.cityEn) ||
        selectedCity;
      const allowedSet = new Set(
        filterRentalsHierarchical(
          ranked.map((r) => r.item),
          {
            city: rentalNearMe ? userCityName : selectedCity,
            subCity: rentalSubCity,
            neighborhood: rentalNeighborhood,
            nearMeOnly: rentalNearMe,
            userCity: userCityName,
            userSubCity: currentUser?.subCity || undefined,
          }
        ).map((item) => item.id)
      );
      ranked = ranked.filter(({ item }) => allowedSet.has(item.id));
    }
    if (!selectedCategory) return ranked;
    const kw = selectedCategory.toLowerCase();
    return ranked.filter(
      ({ item }) =>
        item.category.toLowerCase().includes(kw) ||
        item.titleEn.toLowerCase().includes(kw) ||
        item.descriptionEn.toLowerCase().includes(kw)
    );
  }, [
    rawRankedListings,
    selectedCity,
    selectedLocationObj,
    includeNational,
    searchQuery,
    typeFilter,
    selectedCategory,
    rentalSubCity,
    rentalNeighborhood,
    rentalNearMe,
    currentUser,
  ]);

  const featuredProducts = useMemo(
    () => displayedListings.filter(({ item }) => item.listingType === 'product' || item.listingType === 'digital'),
    [displayedListings]
  );

  const featuredRentals = useMemo(
    () => displayedListings.filter(({ item }) => item.listingType === 'rental'),
    [displayedListings]
  );

  const loadWishlist = useCallback(async () => {
    if (!authToken || !isOnline) {
      return;
    }
    try {
      const res = await fetch('/api/wishlist', { headers: { Authorization: `Bearer ${authToken}` } });
      if (res.ok) {
        const d = await res.json();
        const serverIds = (d.items ?? []).map((i: ListingItem) => i.id);
        setWishlistIds((prev) => Array.from(new Set([...prev, ...serverIds])));
      }
    } catch {
      // Keep locally saved wishlist intact offline
    }
  }, [authToken, isOnline]);

  useEffect(() => {
    loadWishlist();
  }, [loadWishlist]);

  const handleOpenListing = (item: ListingItem) => {
    setSelectedListing(item);
    setRecentlyViewed((prev) => [item, ...prev.filter((x) => x.id !== item.id)].slice(0, 6));
  };

  const handleAddToCart = (listing: ListingItem, qty = 1) => {
    setCartItems((prev) => {
      const existing = prev.find((i) => i.listing.id === listing.id);
      if (existing) {
        return prev.map((i) =>
          i.listing.id === listing.id ? { ...i, quantity: i.quantity + qty } : i
        );
      }
      return [...prev, { listing, quantity: qty }];
    });
    setCartOpen(true);
  };

  const handleToggleWishlist = async (listingId: number) => {
    const toggleLocal = () =>
      setWishlistIds((prev) =>
        prev.includes(listingId) ? prev.filter((id) => id !== listingId) : [...prev, listingId]
      );

    if (!authToken || !isOnline) {
      toggleLocal();
      return;
    }

    try {
      const res = await fetch(`/api/wishlist/${listingId}`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${authToken}` },
      });
      if (res.ok) {
        const data = await res.json();
        setWishlistIds((prev) =>
          data.saved ? Array.from(new Set([...prev, listingId])) : prev.filter((id) => id !== listingId)
        );
      } else {
        toggleLocal();
      }
    } catch {
      toggleLocal();
    }
  };

  const handleToggleCompare = (listing: ListingItem) => {
    setCompareItems((prev) => {
      if (prev.some((i) => i.id === listing.id)) {
        return prev.filter((i) => i.id !== listing.id);
      }
      return [...prev, listing].slice(0, 3);
    });
  };

  const handleSignOut = async () => {
    try {
      await signOut(auth);
    } catch {
      // ignore if local session only
    }
    setAuthToken(null);
    setCurrentUser(null);
    setView('home');
  };

  const clearShopUrlIfNeeded = useCallback(() => {
    if (typeof window !== 'undefined' && window.location.pathname.startsWith('/shop/')) {
      window.history.pushState({}, '', '/');
    }
  }, []);

  const openBillingView = useCallback(
    (subTab: 'dashboard' | 'plans' | 'admin' = 'dashboard') => {
      setBillingInitialSubTab(subTab);
      setView('billing');
      setMobileMenuOpen(false);
      clearShopUrlIfNeeded();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [clearShopUrlIfNeeded]
  );

  const openStorefrontRoute = useCallback((slug: string) => {
    setShopUsernameRoute(slug);
    setView('shop');
    setMobileMenuOpen(false);
    if (typeof window !== 'undefined' && window.location.pathname !== `/shop/${slug}`) {
      window.history.pushState({ view: 'shop', slug }, '', `/shop/${slug}`);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleNavClick = (
    section: 'market' | 'digital' | 'rentals' | 'earn' | 'ads' | 'dashboard' | 'billing'
  ) => {
    clearShopUrlIfNeeded();
    setMobileMenuOpen(false);
    if (section === 'billing') {
      openBillingView('dashboard');
      return;
    }
    if (section === 'earn') {
      setView('earn');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    if (section === 'ads') {
      setView('ads');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    if (section === 'dashboard') {
      if (currentUser) {
        setView('dashboard');
      } else {
        setAuthModalOpen(true);
      }
      return;
    }

    setView('home');
    setSelectedCategory(null);
    if (section === 'rentals') {
      setTypeFilter('rental');
    } else if (section === 'digital') {
      setTypeFilter('digital');
    } else {
      setTypeFilter('product');
    }
    window.setTimeout(() => {
      document.getElementById('catalog-explorer')?.scrollIntoView({ behavior: 'smooth' });
    }, 60);
  };

  const tierLabel = (tier: RankedListingItem['tier']) => {
    if (tier === 'selected_city') return t.tierSelectedCity;
    if (tier === 'same_region') return t.tierSameRegion;
    return t.tierNational;
  };

  const renderListingCard = ({ item, tier }: RankedListingItem) => {
    const isSaved = wishlistIds.includes(item.id);
    const isCmp = compareItems.some((c) => c.id === item.id);
    const discountPct =
      item.discountPriceEtb && item.priceEtb > item.discountPriceEtb
        ? Math.round(((item.priceEtb - item.discountPriceEtb) / item.priceEtb) * 100)
        : 0;
    return (
      <article
        key={item.id}
        className="rounded-md bg-white dark:bg-slate-900 border border-neutral-200 dark:border-slate-800 overflow-hidden flex flex-col transition-all duration-150 hover:-translate-y-0.5 hover:shadow-md"
      >
        <button
          type="button"
          onClick={() => handleOpenListing(item)}
          className="relative text-left focus:outline-none block w-full"
        >
          {!lowDataMode && item.imageUrl ? (
            <div className="aspect-[4/3] bg-neutral-100 dark:bg-slate-800 overflow-hidden">
              <img
                src={item.imageUrl}
                alt={lang === 'am' ? item.titleAm : item.titleEn}
                loading="lazy"
                decoding="async"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
          ) : (
            <div className="bg-slate-50 dark:bg-slate-800/70 border-b border-neutral-100 dark:border-slate-800 px-3 py-2 flex items-center justify-between gap-2">
              <span className="text-[10px] font-mono uppercase tracking-wider text-neutral-500 dark:text-slate-400 truncate">
                {item.category}
              </span>
              {discountPct > 0 ? (
                <span className="rounded bg-[#EE5A24] text-white px-1.5 py-0.5 text-[10px] font-bold font-mono tabular-nums shrink-0">
                  -{discountPct}%
                </span>
              ) : item.isPromoted ? (
                <span className="rounded bg-[#16A34A] text-white px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide shrink-0">
                  {t.promotedLabel}
                </span>
              ) : null}
            </div>
          )}

          {!lowDataMode && discountPct > 0 ? (
            <span className="absolute top-2 right-2 rounded bg-[#EE5A24] text-white px-1.5 sm:px-2 py-0.5 text-[10px] sm:text-[11px] font-bold font-mono tabular-nums shadow-sm">
              -{discountPct}%
            </span>
          ) : !lowDataMode && item.isPromoted ? (
            <span className="absolute top-2 left-2 rounded bg-[#16A34A] text-white px-1.5 sm:px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide shadow-sm">
              {t.promotedLabel}
            </span>
          ) : null}
        </button>

        <div className="p-2.5 sm:p-3.5 flex-1 flex flex-col justify-between gap-2.5 sm:gap-3">
          <div>
            <div className="text-[10px] sm:text-[11px] text-neutral-500 dark:text-slate-400 flex flex-wrap items-center gap-1">
              <span>
                {item.cityName}
                {item.subCityName ? ` · ${item.subCityName}` : ''}
                {item.neighborhood ? ` · ${item.neighborhood}` : ''}
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-medium text-[var(--brand-primary)] dark:text-blue-400">
                {tierLabel(tier)}
              </span>
              {item.isVerifiedSeller && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-0.5 text-emerald-700 dark:text-emerald-400 font-medium">
                    <ShieldCheck className="w-3 h-3" aria-hidden="true" />
                    <span className="hidden sm:inline">{t.verifiedSeller}</span>
                  </span>
                </>
              )}
            </div>

            <h3 className="mt-1 text-xs sm:text-sm font-semibold leading-snug text-neutral-900 dark:text-white line-clamp-2">
              <button
                type="button"
                onClick={() => handleOpenListing(item)}
                className="text-left hover:text-[var(--brand-primary)] dark:hover:text-blue-400 hover:underline"
              >
                {lang === 'am' ? item.titleAm : item.titleEn}
              </button>
            </h3>

            <div className="mt-1 flex items-center gap-0.5 text-[#FFCA18]" aria-label="Verified listing rating">
              {[0, 1, 2, 3, 4].map((starIdx) => (
                <Star
                  key={starIdx}
                  className={`w-3 h-3 ${starIdx < 4 || item.isVerifiedSeller ? 'fill-current' : 'text-neutral-300 dark:text-slate-700'}`}
                  aria-hidden="true"
                />
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <div className="pt-2 border-t border-neutral-100 dark:border-slate-800 flex items-baseline justify-between gap-1.5 flex-wrap">
              <div className="flex items-baseline gap-1.5 flex-wrap">
                <span className="text-xs sm:text-sm font-bold font-mono tabular-nums text-[var(--brand-primary)] dark:text-blue-400">
                  {formatEtb(item.discountPriceEtb ?? item.priceEtb, lang)}
                  {item.listingType === 'rental' && item.rentalPeriod ? ` / ${item.rentalPeriod}` : ''}
                </span>
                {item.discountPriceEtb && (
                  <span className="text-[10px] sm:text-[11px] line-through text-neutral-400 font-mono tabular-nums">
                    {formatEtb(item.priceEtb, lang)}
                  </span>
                )}
              </div>
              <span className="hidden sm:inline text-[10px] text-neutral-400 font-mono tabular-nums shrink-0">
                {formatDateLocalized(item.createdAt, calendar, lang)}
              </span>
            </div>

            <div className="flex flex-wrap sm:flex-nowrap items-center gap-1.5">
              <button
                type="button"
                onClick={() =>
                  item.listingType === 'rental'
                    ? handleOpenListing(item)
                    : handleAddToCart(item, 1)
                }
                className="basis-full sm:basis-auto sm:flex-1 min-h-[40px] sm:min-h-[36px] rounded bg-[var(--brand-primary)] text-white px-2.5 py-2 sm:py-1.5 text-xs font-semibold hover:brightness-110 transition-all whitespace-nowrap"
              >
                {item.listingType === 'rental' ? t.requestRentalBtn : t.addToCartBtn}
              </button>
              <button
                type="button"
                onClick={() => handleToggleWishlist(item.id)}
                aria-label={t.wishlistLabel}
                className={`flex-1 sm:flex-none inline-flex items-center justify-center min-h-[34px] p-1.5 rounded border ${
                  isSaved
                    ? 'border-red-300 bg-red-50 text-red-600 dark:border-red-800 dark:bg-red-950/30'
                    : 'border-neutral-200 dark:border-slate-700 text-neutral-600 dark:text-slate-300 hover:bg-neutral-50 dark:hover:bg-slate-800'
                }`}
              >
                <Heart className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => handleToggleCompare(item)}
                aria-label={t.compareLabel}
                className={`flex-1 sm:flex-none inline-flex items-center justify-center min-h-[34px] p-1.5 rounded border ${
                  isCmp
                    ? 'border-[var(--brand-primary)] bg-blue-50 text-[var(--brand-primary)] dark:bg-blue-950/30 dark:text-blue-400'
                    : 'border-neutral-200 dark:border-slate-700 text-neutral-600 dark:text-slate-300 hover:bg-neutral-50 dark:hover:bg-slate-800'
                }`}
              >
                <Scale className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      </article>
    );
  };

  const cartTotalCount = cartItems.reduce((s, i) => s + i.quantity, 0);
  const cartTotalEtb = cartItems.reduce(
    (s, i) => s + (i.listing.discountPriceEtb ?? i.listing.priceEtb) * i.quantity,
    0
  );

  return (
    <div className="min-h-screen flex flex-col bg-[var(--brand-surface)] dark:bg-[#0F1420] text-[#1F2937] dark:text-slate-100 transition-colors pb-16 md:pb-0">
      {/* TOP DEAL INSPIRED COBALT HEADER SYSTEM */}
      <header className="relative z-40">
        {/* Layer 1: Deep Navy Utility + Support Quick-Actions Strip */}
        <div className="bg-[var(--brand-deep)] text-white/95 border-b border-white/10 text-[11px]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-1.5 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-3 min-w-0">
              <div className="flex items-center gap-1.5 truncate">
                <MapPin className="w-3.5 h-3.5 text-[#FFCA18] shrink-0" aria-hidden="true" />
                <span className="truncate">{t.topBannerPromo}</span>
              </div>

              {/* Support Quick-Actions (Desktop Header) */}
              <div className="hidden lg:flex items-center gap-1.5 pl-2 border-l border-white/15 shrink-0">
                <a
                  href="https://t.me/ethiopiamarketplace"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-white/10 hover:bg-white/20 text-white whitespace-nowrap"
                >
                  <Send className="w-3 h-3 text-[#FFCA18]" aria-hidden="true" />
                  <span>{t.supportTelegram}</span>
                </a>
                <a
                  href="https://wa.me/251911000000"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-white/10 hover:bg-white/20 text-white whitespace-nowrap"
                >
                  <MessageCircle className="w-3 h-3 text-[#4ADE80]" aria-hidden="true" />
                  <span>{t.supportWhatsApp}</span>
                </a>
                <a
                  href="tel:+251911000000"
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-white/10 hover:bg-white/20 text-white font-mono whitespace-nowrap"
                >
                  <PhoneCall className="w-3 h-3 text-[#FFCA18]" aria-hidden="true" />
                  <span>{t.supportCall}</span>
                </a>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 sm:gap-2.5 shrink-0">
              {/* City-First Selector */}
              <div className="flex items-center gap-1">
                <label htmlFor="city-selector" className="sr-only">
                  {t.selectedCityLabel}
                </label>
                <select
                  id="city-selector"
                  value={selectedCity}
                  onChange={(e) => setSelectedCity(e.target.value)}
                  className="rounded bg-[#0E3576] border border-white/20 text-white px-2 py-0.5 text-[11px] font-medium focus:outline-none"
                >
                  {uniqueCities.map((loc) => (
                    <option key={loc.code} value={loc.cityEn} className="text-neutral-900 bg-white">
                      {lang === 'am' ? loc.cityAm : loc.cityEn}
                    </option>
                  ))}
                </select>
              </div>

              <label className="hidden sm:inline-flex items-center gap-1 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={includeNational}
                  onChange={(e) => setIncludeNational(e.target.checked)}
                  className="accent-[#FFCA18]"
                />
                <span className="whitespace-nowrap">{t.allEthiopiaToggle}</span>
              </label>

              {/* Language Switcher */}
              <div className="inline-flex rounded border border-white/25 overflow-hidden">
                <button
                  type="button"
                  onClick={() => setLang('am')}
                  aria-pressed={lang === 'am'}
                  className={`px-2 py-0.5 font-semibold whitespace-nowrap ${
                    lang === 'am'
                      ? 'bg-[#FFCA18] text-[#111827]'
                      : 'bg-transparent text-white/90 hover:bg-white/10'
                  }`}
                >
                  አማ
                </button>
                <button
                  type="button"
                  onClick={() => setLang('en')}
                  aria-pressed={lang === 'en'}
                  className={`px-2 py-0.5 font-semibold whitespace-nowrap ${
                    lang === 'en'
                      ? 'bg-[#FFCA18] text-[#111827]'
                      : 'bg-transparent text-white/90 hover:bg-white/10'
                  }`}
                >
                  EN
                </button>
              </div>

              {/* EC / GC Toggle */}
              <button
                type="button"
                onClick={() => setCalendar((c) => (c === 'ec' ? 'gc' : 'ec'))}
                className="hidden md:inline-flex items-center gap-1 px-2 py-0.5 rounded bg-white/10 hover:bg-white/20 whitespace-nowrap font-mono tabular-nums"
                title="Toggle Ethiopian / Gregorian Calendar"
              >
                <Calendar className="w-3 h-3 text-[#FFCA18]" aria-hidden="true" />
                <span>{formatDateLocalized(serverNow, calendar, lang)}</span>
              </button>

              <button
                type="button"
                onClick={() => setLowDataMode((v) => !v)}
                aria-pressed={lowDataMode}
                data-testid="data-saver-toggle"
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded whitespace-nowrap transition-colors ${
                  lowDataMode
                    ? 'bg-[#FFCA18] text-[#111827] font-bold shadow-sm'
                    : 'bg-white/10 hover:bg-white/20 text-white'
                }`}
              >
                <Wifi className="w-3 h-3 shrink-0" aria-hidden="true" />
                <span>{t.lowDataMode}</span>
              </button>

              <PWAInstallButton lang={lang} compact />

              <button
                type="button"
                onClick={() => setDarkMode((d) => !d)}
                aria-label={darkMode ? 'Switch to light theme' : 'Switch to dark theme'}
                className="hidden sm:inline-flex p-1 rounded bg-white/10 hover:bg-white/20"
              >
                {darkMode ? <Sun className="w-3 h-3 text-[#FFCA18]" /> : <Moon className="w-3 h-3" />}
              </button>

              {currentUser ? (
                <div className="inline-flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setView(view === 'dashboard' ? 'home' : 'dashboard')}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#FFCA18] text-[#111827] font-bold whitespace-nowrap"
                  >
                    <User className="w-3 h-3" aria-hidden="true" />
                    <span>
                      {view === 'dashboard'
                        ? lang === 'am'
                          ? 'ገበያ'
                          : 'Storefront'
                        : `${t.navDashboard} (${currentUser.activeRole})`}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={handleSignOut}
                    className="hover:underline text-white/90 whitespace-nowrap"
                  >
                    {t.signOut}
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setAuthModalOpen(true)}
                  className="inline-flex items-center gap-1 font-semibold hover:text-[#FFCA18] whitespace-nowrap"
                >
                  <User className="w-3 h-3" aria-hidden="true" />
                  <span>{t.signIn}</span>
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Layer 2: Main Cobalt Search & Cart Header (Mobile-First Thumb-Friendly Collapsing) */}
        <div className="bg-[var(--brand-primary)] text-white">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-2.5 sm:py-3 flex flex-wrap lg:flex-nowrap items-center justify-between gap-2.5 sm:gap-4">
            <div className="flex items-center gap-2 min-w-0">
              {/* Mobile Hamburger / Category Menu Trigger */}
              <button
                type="button"
                onClick={() => setMobileMenuOpen((v) => !v)}
                aria-expanded={mobileMenuOpen}
                aria-controls="mobile-nav-drawer"
                aria-label={lang === 'am' ? 'ምድቦች እና ድጋፍ ክፈት' : 'Toggle menu and categories'}
                className="md:hidden inline-flex items-center justify-center w-10 h-10 rounded bg-white/10 hover:bg-white/20 text-white shrink-0"
              >
                {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
              </button>

              {/* Brand Wordmark */}
              <a
                href="#top"
                onClick={(e) => {
                  e.preventDefault();
                  clearShopUrlIfNeeded();
                  setView('home');
                  setMobileMenuOpen(false);
                }}
                className="flex items-center gap-1.5 sm:gap-2 text-base sm:text-xl font-extrabold tracking-tight text-white whitespace-nowrap shrink-0"
              >
                <span className="font-display">
                  {lang === 'am' ? branding.siteNameAm : branding.siteNameEn}
                </span>
                <Tag className="w-4 h-4 text-[#FFCA18] shrink-0" aria-hidden="true" />
              </a>
            </div>

            {/* Integrated White Search Bar with Category Selector + Yellow Search Button */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                setView('home');
                setMobileMenuOpen(false);
                document.getElementById('catalog-explorer')?.scrollIntoView({ behavior: 'smooth' });
              }}
              className="order-3 lg:order-2 w-full lg:flex-1 lg:max-w-2xl flex items-stretch rounded overflow-hidden bg-white text-neutral-900 shadow-sm"
            >
              <label htmlFor="header-type-filter" className="sr-only">
                {t.allCategoriesOption}
              </label>
              <select
                id="header-type-filter"
                value={typeFilter}
                onChange={(e) => {
                  setSelectedCategory(null);
                  setTypeFilter(e.target.value as 'all' | 'product' | 'digital' | 'rental');
                }}
                className="hidden sm:block bg-neutral-50 border-r border-neutral-200 px-3 py-2.5 text-xs font-medium text-neutral-700 focus:outline-none"
              >
                <option value="all">{t.allCategoriesOption}</option>
                <option value="product">{t.filterProducts}</option>
                <option value="digital">{t.filterDigital}</option>
                <option value="rental">{t.filterRentals}</option>
              </select>
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t.searchPlaceholder}
                aria-label={t.searchPlaceholder}
                className="flex-1 min-w-0 px-3.5 py-2.5 min-h-[42px] text-xs sm:text-sm text-neutral-900 placeholder:text-neutral-500 focus:outline-none"
              />
              <button
                type="submit"
                className="bg-[#FFCA18] text-[#111827] px-4 sm:px-5 py-2.5 min-h-[42px] text-xs sm:text-sm font-bold hover:brightness-105 transition-all whitespace-nowrap shrink-0 inline-flex items-center gap-1.5"
              >
                <Search className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{t.searchButton}</span>
              </button>
            </form>

            {/* Right Header Utility Icons & Yellow Cart Button */}
            <div className="order-2 lg:order-3 flex items-center gap-2 sm:gap-3 shrink-0">
              <button
                type="button"
                onClick={() => document.getElementById('compare-panel')?.scrollIntoView({ behavior: 'smooth' })}
                aria-label={t.compareLabel}
                className="hidden sm:inline-flex items-center gap-1 p-2 rounded hover:bg-white/10 text-white/95"
                title={t.compareLabel}
              >
                <Scale className="w-4 h-4" aria-hidden="true" />
                {compareItems.length > 0 && (
                  <span className="text-[11px] font-mono font-bold text-[#FFCA18]">
                    {compareItems.length}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => (currentUser ? setView('dashboard') : setAuthModalOpen(true))}
                aria-label={t.wishlistLabel}
                className="hidden sm:inline-flex items-center gap-1 p-2 rounded hover:bg-white/10 text-white/95"
                title={t.wishlistLabel}
              >
                <Heart className="w-4 h-4" aria-hidden="true" />
                {wishlistIds.length > 0 && (
                  <span className="text-[11px] font-mono font-bold text-[#FFCA18]">
                    {wishlistIds.length}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => setCartOpen(true)}
                aria-label={t.cartLabel}
                className="inline-flex items-center gap-2 rounded px-2 py-1 hover:bg-white/10 transition-colors whitespace-nowrap"
              >
                <span className="w-9 h-9 rounded bg-[#FFCA18] text-[#111827] flex items-center justify-center shrink-0">
                  <ShoppingCart className="w-4 h-4" aria-hidden="true" />
                </span>
                <span className="text-left leading-tight">
                  <span className="block text-xs font-bold text-white">
                    {t.cartLabel} ({cartTotalCount})
                  </span>
                  <span className="hidden sm:block text-[10px] font-mono tabular-nums text-white/85">
                    {formatEtb(cartTotalEtb, lang)}
                  </span>
                </span>
              </button>
            </div>
          </div>
        </div>

        {/* Collapsible Mobile Category, Preferences & Support Drawer */}
        {mobileMenuOpen && (
          <div
            id="mobile-nav-drawer"
            className="md:hidden bg-[#124392] text-white border-t border-white/15 px-4 py-4 space-y-4 shadow-lg"
          >
            <div className="grid grid-cols-2 gap-2">
              {(
                [
                  ['all', t.filterAll],
                  ['product', t.filterProducts],
                  ['digital', t.filterDigital],
                  ['rental', t.filterRentals],
                ] as const
              ).map(([val, label]) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => {
                    setView('home');
                    setSelectedCategory(null);
                    setTypeFilter(val);
                    setMobileMenuOpen(false);
                    document.getElementById('catalog-explorer')?.scrollIntoView({ behavior: 'smooth' });
                  }}
                  className={`min-h-[40px] rounded px-3 py-2 text-xs font-semibold text-left ${
                    typeFilter === val && !selectedCategory
                      ? 'bg-[#FFCA18] text-[#111827]'
                      : 'bg-white/10 text-white hover:bg-white/20'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-2 pt-2 border-t border-white/15">
              {QUICK_CATEGORIES.slice(0, 6).map((cat) => {
                const Icon = cat.icon;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => {
                      setView('home');
                      setSelectedCategory(cat.matchKeyword);
                      setTypeFilter(cat.targetType);
                      setMobileMenuOpen(false);
                      document.getElementById('catalog-explorer')?.scrollIntoView({ behavior: 'smooth' });
                    }}
                    className="min-h-[40px] rounded bg-white/10 hover:bg-white/20 px-3 py-2 text-xs flex items-center gap-2 text-left"
                  >
                    <Icon className="w-4 h-4 text-[#FFCA18] shrink-0" aria-hidden="true" />
                    <span className="truncate">{lang === 'am' ? cat.labelAm : cat.labelEn}</span>
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-white/15 text-xs">
              <label className="inline-flex items-center gap-1.5 bg-white/10 px-3 py-2 rounded">
                <input
                  type="checkbox"
                  checked={includeNational}
                  onChange={(e) => setIncludeNational(e.target.checked)}
                  className="accent-[#FFCA18]"
                />
                <span>{t.allEthiopiaToggle}</span>
              </label>
              <button
                type="button"
                onClick={() => setLowDataMode((v) => !v)}
                className={`px-3 py-2 rounded inline-flex items-center gap-1.5 ${
                  lowDataMode ? 'bg-[#FFCA18] text-[#111827] font-bold' : 'bg-white/10'
                }`}
              >
                <Wifi className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{t.lowDataMode}</span>
              </button>
              <div className="w-full grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => handleNavClick('earn')}
                  className="min-h-[40px] rounded bg-emerald-500 text-white px-3 py-2 text-xs font-bold flex items-center justify-center gap-1.5"
                >
                  <Coins className="w-4 h-4" aria-hidden="true" />
                  <span>{t.navEarn}</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleNavClick('ads')}
                  className="min-h-[40px] rounded bg-white/15 text-white px-3 py-2 text-xs font-bold flex items-center justify-center gap-1.5"
                >
                  <Megaphone className="w-4 h-4 text-[#FFCA18]" aria-hidden="true" />
                  <span>{t.navAds}</span>
                </button>
              </div>
              <button
                type="button"
                onClick={() => handleNavClick('dashboard')}
                className="w-full min-h-[40px] rounded bg-white/15 text-white px-3 py-2 text-xs font-bold flex items-center justify-center gap-1.5"
              >
                <User className="w-4 h-4 text-[#FFCA18]" aria-hidden="true" />
                <span>{t.navDashboard}</span>
              </button>
              <button
                type="button"
                onClick={() => openBillingView('dashboard')}
                data-testid="mobile-nav-billing-btn"
                className="w-full min-h-[40px] rounded bg-[#FFCA18] text-[#111827] px-3 py-2 text-xs font-bold flex items-center justify-center gap-1.5"
              >
                <ShieldCheck className="w-4 h-4" aria-hidden="true" />
                <span>{lang === 'am' ? '0% ፓኬጆች እና ክፍያ (Vendor Billing)' : '0% Plans & Vendor Billing'}</span>
              </button>

              <button
                type="button"
                onClick={() => setDarkMode((d) => !d)}
                className="px-3 py-2 rounded bg-white/10 inline-flex items-center gap-1.5"
              >
                {darkMode ? <Sun className="w-3.5 h-3.5 text-[#FFCA18]" /> : <Moon className="w-3.5 h-3.5" />}
                <span>{darkMode ? (lang === 'am' ? 'ብርሃን' : 'Light') : (lang === 'am' ? 'ጨለማ' : 'Dark')}</span>
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-white/15">
              <a
                href="https://t.me/ethiopiamarketplace"
                target="_blank"
                rel="noopener noreferrer"
                className="flex-1 min-h-[40px] inline-flex items-center justify-center gap-1.5 rounded bg-white/15 text-white text-xs font-bold px-3"
              >
                <Send className="w-3.5 h-3.5 text-[#FFCA18]" aria-hidden="true" />
                <span>{t.supportTelegram}</span>
              </a>
              <a
                href="https://wa.me/251911000000"
                target="_blank"
                rel="noopener noreferrer"
                className="flex-1 min-h-[40px] inline-flex items-center justify-center gap-1.5 rounded bg-white/15 text-white text-xs font-bold px-3"
              >
                <MessageCircle className="w-3.5 h-3.5 text-[#4ADE80]" aria-hidden="true" />
                <span>{t.supportWhatsApp}</span>
              </a>
              <a
                href="tel:+251911000000"
                className="basis-full min-h-[40px] inline-flex items-center justify-center gap-1.5 rounded bg-[#FFCA18] text-[#111827] text-xs font-bold px-3 font-mono"
              >
                <PhoneCall className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{t.supportCall}</span>
              </a>
            </div>
          </div>
        )}

        {/* Layer 3: 5-Hub Primary Navigation Strip (Desktop) */}
        <nav
          aria-label="Primary navigation"
          className="hidden md:block bg-[#164AA1] text-white border-t border-white/10 shadow-sm"
        >
          <div className="max-w-7xl mx-auto px-4 sm:px-6 h-10 flex items-center justify-between gap-4 text-xs font-medium overflow-x-auto">
            <div className="flex items-center gap-3 lg:gap-4 shrink-0">
              <button
                type="button"
                onClick={() => {
                  clearShopUrlIfNeeded();
                  setView('home');
                  setSelectedCategory(null);
                  setTypeFilter('all');
                  document.getElementById('catalog-explorer')?.scrollIntoView({ behavior: 'smooth' });
                }}
                className="inline-flex items-center gap-1.5 font-bold tracking-wide text-[#FFCA18] whitespace-nowrap shrink-0"
              >
                <LayoutGrid className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{t.allCategoriesBtn}</span>
              </button>
              <button
                type="button"
                data-testid="nav-hub-market"
                onClick={() => handleNavClick('market')}
                className={`px-2 py-1 rounded whitespace-nowrap shrink-0 ${
                  view === 'home' && (typeFilter === 'all' || typeFilter === 'product')
                    ? 'bg-white/15 text-[#FFCA18] font-bold'
                    : 'hover:text-[#FFCA18]'
                }`}
              >
                {t.navMarket}
              </button>
              <button
                type="button"
                data-testid="nav-hub-digital"
                onClick={() => handleNavClick('digital')}
                className={`px-2 py-1 rounded whitespace-nowrap shrink-0 ${
                  view === 'home' && typeFilter === 'digital'
                    ? 'bg-white/15 text-[#FFCA18] font-bold'
                    : 'hover:text-[#FFCA18]'
                }`}
              >
                {t.navDigital}
              </button>
              <button
                type="button"
                data-testid="nav-hub-rentals"
                onClick={() => handleNavClick('rentals')}
                className={`px-2 py-1 rounded whitespace-nowrap shrink-0 ${
                  view === 'home' && typeFilter === 'rental'
                    ? 'bg-white/15 text-[#FFCA18] font-bold'
                    : 'hover:text-[#FFCA18]'
                }`}
              >
                {t.navRentals}
              </button>
              <button
                type="button"
                data-testid="nav-hub-earn"
                onClick={() => handleNavClick('earn')}
                className={`inline-flex items-center gap-1 px-2 py-1 rounded whitespace-nowrap shrink-0 ${
                  view === 'earn'
                    ? 'bg-[#FFCA18] text-[#111827] font-bold'
                    : 'hover:text-[#FFCA18]'
                }`}
              >
                <Coins className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{t.navEarn}</span>
              </button>
              <button
                type="button"
                data-testid="nav-hub-ads"
                onClick={() => handleNavClick('ads')}
                className={`inline-flex items-center gap-1 px-2 py-1 rounded whitespace-nowrap shrink-0 ${
                  view === 'ads'
                    ? 'bg-[#FFCA18] text-[#111827] font-bold'
                    : 'hover:text-[#FFCA18]'
                }`}
              >
                <Megaphone className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{t.navAds}</span>
              </button>
              <button
                type="button"
                data-testid="nav-billing-btn"
                onClick={() => handleNavClick('billing')}
                className={`inline-flex items-center gap-1 whitespace-nowrap shrink-0 px-2 py-1 rounded ${
                  view === 'billing'
                    ? 'bg-[#FFCA18] text-[#111827] font-bold'
                    : 'text-white hover:text-[#FFCA18]'
                }`}
              >
                <ShieldCheck
                  className={`w-3.5 h-3.5 ${view === 'billing' ? 'text-[#111827]' : 'text-[#FFCA18]'}`}
                  aria-hidden="true"
                />
                <span>{lang === 'am' ? '0% ፓኬጆች' : '0% Plans'}</span>
              </button>
            </div>

            <div className="flex items-center gap-4 shrink-0">
              <button
                type="button"
                onClick={() => handleNavClick('dashboard')}
                className="text-white/95 hover:text-[#FFCA18] whitespace-nowrap font-semibold"
              >
                {t.navDashboard}
              </button>
              <button
                type="button"
                onClick={() => (currentUser ? setView('dashboard') : setAuthModalOpen(true))}
                className="text-[#FFCA18] font-semibold hover:underline whitespace-nowrap"
              >
                {t.heroBtnStartSelling}
              </button>
            </div>
          </div>
        </nav>
      </header>

      {/* MAIN CONTENT */}
      <main id="top" className="flex-1">
        {view === 'shop' ? (
          (() => {
            const matchedVendor = subVendors.find((v) => v.shopUsername === shopUsernameRoute);
            if (!matchedVendor) {
              return (
                <div className="max-w-3xl mx-auto px-4 sm:px-6 py-12 text-center space-y-4">
                  <h1 className="text-xl font-bold text-neutral-900 dark:text-white">
                    {lang === 'am' ? 'የሻጭ ሱቅ አልተገኘም' : 'Vendor Storefront Not Found'}
                  </h1>
                  <p className="text-xs text-neutral-600 dark:text-slate-400">
                    /shop/{shopUsernameRoute}
                  </p>
                  <button
                    type="button"
                    onClick={() => openBillingView('dashboard')}
                    className="rounded bg-[var(--brand-primary)] text-white px-4 py-2 text-xs font-bold"
                  >
                    {lang === 'am' ? 'ወደ ሻጭ ዳሽቦርድ ተመለስ' : 'Go to Vendor Billing Console'}
                  </button>
                </div>
              );
            }
            return (
              <VendorStorefrontView
                lang={lang}
                vendor={matchedVendor}
                plans={subPlans}
                onBack={() => openBillingView('dashboard')}
              />
            );
          })()
        ) : view === 'billing' ? (
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6">
            <VendorBillingModule
              key={billingInitialSubTab}
              lang={lang}
              onChangeLang={setLang}
              plans={subPlans}
              onPlansChange={setSubPlans}
              vendors={subVendors}
              onVendorsChange={setSubVendors}
              activeVendorId={activeVendorId}
              onActiveVendorChange={setActiveVendorId}
              initialSubTab={billingInitialSubTab}
              onOpenStorefrontRoute={openStorefrontRoute}
            />
          </div>
        ) : view === 'dashboard' && currentUser && authToken ? (
          <DashboardWorkspace
            token={authToken}
            user={currentUser}
            lang={lang}
            calendar={calendar}
            branding={branding}
            locations={locations}
            complianceChecklist={complianceChecklist}
            hasClaimedSuperAdmin={hasClaimedSuperAdmin}
            onUserUpdated={(u) => setCurrentUser(u)}
            onBrandingUpdated={(b) => setBranding(b)}
            onLocationsChanged={loadBootstrap}
            onSuperAdminClaimed={() => setHasClaimedSuperAdmin(true)}
            onOpenBillingConsole={openBillingView}
            onOpenEarnHub={() => setView('earn')}
            onSelectListing={(item) => {
              setView('home');
              handleOpenListing(item);
            }}
          />
        ) : view === 'earn' ? (
          <EarnHubView
            lang={lang}
            token={authToken}
            currentUser={currentUser}
            listings={rawRankedListings.map((r) => r.item)}
            locations={locations}
            selectedCity={selectedCity}
            onRequireAuth={() => setAuthModalOpen(true)}
            onBackHome={() => setView('home')}
          />
        ) : view === 'ads' ? (
          <BusinessAdsPortalView
            lang={lang}
            token={authToken}
            currentUser={currentUser}
            locations={locations}
            onRequireAuth={() => setAuthModalOpen(true)}
            onBackHome={() => setView('home')}
          />
        ) : (
          <>
            {/* SECTION 1: TOPDEAL HERO MOSAIC + 5-COL TRUST BAR + 6-CIRCLE CATEGORIES */}
            <TopDealHeroAndTrust
              lang={lang}
              lowDataMode={lowDataMode}
              loading={loading}
              cityLabel={lang === 'am' ? selectedLocationObj?.cityAm ?? 'አዲስ አበባ' : selectedCity}
              selectedCategory={selectedCategory}
              onSelectCategory={(kw, targetType) => {
                setSelectedCategory(kw);
                setTypeFilter(targetType);
              }}
              onStartSelling={() => (currentUser ? setView('dashboard') : setAuthModalOpen(true))}
            />

            {/* SECTION 2: 2-COLUMN COMMERCE WORKSPACE (LEFT SIDEBAR + RIGHT DEALS & CATALOG) */}
            <section
              id="discovery-section"
              className="max-w-7xl mx-auto px-4 sm:px-6 py-6 grid grid-cols-1 lg:grid-cols-12 gap-5 items-start"
            >
              {/* LEFT SIDEBAR (Matches TopDeal Reference Left Rail) */}
              <aside className="lg:col-span-3 space-y-5 order-2 lg:order-1">
                {/* Mobile / Low-Data Order Tracking Info Card */}
                <div className="rounded-md bg-white dark:bg-slate-900 border border-neutral-200 dark:border-slate-800 p-3.5 flex items-center gap-3">
                  <span className="w-11 h-11 rounded bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-[var(--brand-primary)] dark:text-blue-400 shrink-0">
                    <QrCode className="w-6 h-6" aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-neutral-900 dark:text-white leading-snug">
                      {t.mobileAccessTitle}
                    </div>
                    <div className="text-[11px] text-neutral-500 dark:text-slate-400">
                      {t.mobileAccessSub}
                    </div>
                  </div>
                </div>

                {/* Special Items Cobalt Box */}
                <div className="rounded-md bg-white dark:bg-slate-900 border border-neutral-200 dark:border-slate-800 overflow-hidden">
                  <div className="bg-[var(--brand-primary)] text-white px-3.5 py-2.5 text-xs font-bold flex items-center gap-2">
                    <User className="w-3.5 h-3.5 text-[#FFCA18]" aria-hidden="true" />
                    <span>{t.specialItemsTitle}</span>
                  </div>
                  <div className="divide-y divide-neutral-100 dark:divide-slate-800">
                    {loading
                      ? [1, 2, 3, 4].map((idx) => (
                          <div key={idx} className="p-2.5 flex items-center gap-3 animate-pulse" aria-hidden="true">
                            <div className="w-14 h-14 rounded bg-slate-200 dark:bg-slate-800 shrink-0" />
                            <div className="flex-1 space-y-2">
                              <div className="h-3 w-5/6 rounded bg-slate-200 dark:bg-slate-800" />
                              <div className="h-3 w-1/2 rounded bg-slate-200 dark:bg-slate-800" />
                            </div>
                          </div>
                        ))
                      : featuredProducts.slice(0, 5).map(({ item }) => (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => handleOpenListing(item)}
                            className="w-full p-2.5 flex items-center gap-3 text-left hover:bg-neutral-50 dark:hover:bg-slate-800/60 transition-colors"
                          >
                            <div className="w-14 h-14 rounded bg-neutral-100 dark:bg-slate-800 overflow-hidden shrink-0">
                              {!lowDataMode && item.imageUrl ? (
                                <img
                                  src={item.imageUrl}
                                  alt=""
                                  aria-hidden="true"
                                  loading="lazy"
                                  decoding="async"
                                  referrerPolicy="no-referrer"
                                  className="w-full h-full object-cover"
                                />
                              ) : (
                                <div className="w-full h-full flex items-center justify-center text-[10px] font-mono text-neutral-400">
                                  ETB
                                </div>
                              )}
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="text-xs font-medium text-neutral-800 dark:text-slate-200 line-clamp-2 leading-snug">
                                {lang === 'am' ? item.titleAm : item.titleEn}
                              </div>
                              <div className="mt-1 flex items-baseline gap-1.5">
                                <span className="text-xs font-bold font-mono tabular-nums text-[var(--brand-primary)] dark:text-blue-400">
                                  {formatEtb(item.discountPriceEtb ?? item.priceEtb, lang)}
                                </span>
                                {item.discountPriceEtb && (
                                  <span className="text-[10px] line-through text-neutral-400 font-mono tabular-nums">
                                    {formatEtb(item.priceEtb, lang)}
                                  </span>
                                )}
                              </div>
                            </div>
                          </button>
                        ))}
                  </div>
                </div>

                {/* Vertical KYC Seller & Marketplace Highlight Banner */}
                <div className="relative rounded-md overflow-hidden bg-[#123828] text-white min-h-[250px] p-5 flex flex-col justify-between shadow-sm">
                  {!lowDataMode && (
                    <img
                      src="/src/assets/images/showcase_artisan_goods_1796287357837.jpg"
                      alt=""
                      aria-hidden="true"
                      loading="lazy"
                      decoding="async"
                      referrerPolicy="no-referrer"
                      className="absolute inset-0 w-full h-full object-cover opacity-35"
                    />
                  )}
                  <div
                    aria-hidden="true"
                    className="absolute inset-0 bg-gradient-to-t from-[#0D291D] via-[#123828]/80 to-transparent"
                  />
                  <div className="relative z-10 space-y-2">
                    <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#FFCA18]">
                      <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Strict KYC Verified</span>
                    </span>
                    <h3 className="font-display text-lg font-bold leading-snug text-white">
                      {t.roleVendorCardTitle}
                    </h3>
                    <p className="text-xs text-white/85 leading-relaxed">
                      {t.roleVendorCardDesc}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => (currentUser ? setView('dashboard') : setAuthModalOpen(true))}
                    className="relative z-10 self-start rounded bg-[#FFCA18] text-[#111827] px-3.5 py-2 text-xs font-bold hover:brightness-105"
                  >
                    {t.joinBusinessCta}
                  </button>
                </div>

                {/* Recommended Items / Rentals Cobalt Box */}
                <div className="rounded-md bg-white dark:bg-slate-900 border border-neutral-200 dark:border-slate-800 overflow-hidden">
                  <div className="bg-[var(--brand-primary)] text-white px-3.5 py-2.5 text-xs font-bold flex items-center gap-2">
                    <Star className="w-3.5 h-3.5 text-[#FFCA18] fill-current" aria-hidden="true" />
                    <span>{t.recommendedTitle}</span>
                  </div>
                  <div className="divide-y divide-neutral-100 dark:divide-slate-800">
                    {loading
                      ? [1, 2, 3].map((idx) => (
                          <div key={idx} className="p-2.5 flex items-center gap-3 animate-pulse" aria-hidden="true">
                            <div className="w-14 h-14 rounded bg-slate-200 dark:bg-slate-800 shrink-0" />
                            <div className="flex-1 space-y-2">
                              <div className="h-3 w-5/6 rounded bg-slate-200 dark:bg-slate-800" />
                              <div className="h-3 w-1/2 rounded bg-slate-200 dark:bg-slate-800" />
                            </div>
                          </div>
                        ))
                      : featuredRentals.slice(0, 3).map(({ item }) => (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => handleOpenListing(item)}
                            className="w-full p-2.5 flex items-center gap-3 text-left hover:bg-neutral-50 dark:hover:bg-slate-800/60 transition-colors"
                          >
                            <div className="w-14 h-14 rounded bg-neutral-100 dark:bg-slate-800 overflow-hidden shrink-0">
                              {!lowDataMode && item.imageUrl ? (
                                <img
                                  src={item.imageUrl}
                                  alt=""
                                  aria-hidden="true"
                                  loading="lazy"
                                  decoding="async"
                                  referrerPolicy="no-referrer"
                                  className="w-full h-full object-cover"
                                />
                              ) : (
                                <div className="w-full h-full flex items-center justify-center text-[10px] font-mono text-neutral-400">
                                  RNT
                                </div>
                              )}
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="text-xs font-medium text-neutral-800 dark:text-slate-200 line-clamp-2 leading-snug">
                                {lang === 'am' ? item.titleAm : item.titleEn}
                              </div>
                              <div className="mt-1 text-xs font-bold font-mono tabular-nums text-[var(--brand-primary)] dark:text-blue-400">
                                {formatEtb(item.priceEtb, lang)}
                                {item.rentalPeriod ? ` / ${item.rentalPeriod}` : ''}
                              </div>
                            </div>
                          </button>
                        ))}
                  </div>
                </div>
              </aside>

              {/* RIGHT MAIN COLUMN (Hot Deals -> Coral Ad Showcase -> Category Icon Bar & Catalog Grid) */}
              <div className="lg:col-span-9 space-y-6 order-1 lg:order-2 min-w-0">
                {/* HOT DEAL SECTION */}
                <div id="hot-deals" className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-neutral-200 dark:border-slate-800">
                    <div className="flex items-center gap-2">
                      <Flame className="w-4 h-4 text-[#EE5A24]" aria-hidden="true" />
                      <h2 className="text-sm sm:text-base font-extrabold tracking-wide uppercase text-neutral-900 dark:text-white">
                        {t.hotDealsTitle}
                      </h2>
                    </div>

                    <div className="inline-flex items-center gap-2 rounded bg-[var(--brand-primary)] text-white px-3 py-1 text-[11px] font-mono tabular-nums">
                      <span>{lang === 'am' ? selectedLocationObj?.cityAm ?? 'አዲስ አበባ' : selectedCity}</span>
                      <span aria-hidden="true">·</span>
                      <span>{formatDateLocalized(serverNow, calendar, lang)}</span>
                    </div>
                  </div>

                  {loading ? (
                    <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3.5" aria-hidden="true">
                      {[1, 2, 3, 4].map((n) => (
                        <div
                          key={n}
                          className="rounded-md border border-neutral-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden animate-pulse"
                        >
                          <div className="aspect-[4/3] bg-slate-200 dark:bg-slate-800" />
                          <div className="p-3 space-y-2">
                            <div className="h-3 w-1/2 rounded bg-slate-200 dark:bg-slate-800" />
                            <div className="h-4 w-5/6 rounded bg-slate-200 dark:bg-slate-800" />
                            <div className="h-4 w-2/3 rounded bg-slate-200 dark:bg-slate-800" />
                            <div className="h-9 w-full rounded bg-slate-200 dark:bg-slate-800 mt-2" />
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3.5">
                      {featuredProducts.slice(0, 4).map(renderListingCard)}
                    </div>
                  )}
                </div>

                {/* MID-PAGE CORAL PROMOTIONAL BANNER (LIVE PHASE 4 AD ROTATION) */}
                <AdPlaylistBanner
                  city={selectedCity}
                  lang={lang}
                  lowDataMode={lowDataMode}
                  onExploreMarket={() =>
                    document.getElementById('catalog-explorer')?.scrollIntoView({ behavior: 'smooth' })
                  }
                />

                {/* CATALOG EXPLORER: CATEGORY ICON BAR + FULL LISTINGS & RENTALS */}
                <div id="catalog-explorer" className="space-y-4">
                  {/* Section Title Bar with Type Filter Tabs */}
                  <div className="rounded-md bg-white dark:bg-slate-900 border border-neutral-200 dark:border-slate-800 overflow-hidden">
                    <div className="px-4 py-3 flex flex-wrap items-center justify-between gap-3 border-b border-neutral-100 dark:border-slate-800">
                      <div className="flex items-center gap-2">
                        <ShoppingBag className="w-4 h-4 text-[var(--brand-primary)] dark:text-blue-400" aria-hidden="true" />
                        <h2 className="text-sm sm:text-base font-extrabold tracking-wide uppercase text-neutral-900 dark:text-white">
                          {t.catalogExplorerTitle}
                        </h2>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <div className="inline-flex items-center gap-1 p-1 rounded bg-neutral-100 dark:bg-slate-800">
                          {(
                            [
                              ['all', t.filterAll],
                              ['product', t.filterProducts],
                              ['digital', t.filterDigital],
                              ['rental', t.filterRentals],
                            ] as const
                          ).map(([val, label]) => (
                            <button
                              key={val}
                              type="button"
                              onClick={() => {
                                setSelectedCategory(null);
                                setTypeFilter(val);
                              }}
                              className={`px-3 py-1 rounded text-xs font-medium transition-colors whitespace-nowrap ${
                                typeFilter === val && !selectedCategory
                                  ? 'bg-[var(--brand-primary)] text-white shadow-sm'
                                  : 'text-neutral-700 dark:text-slate-300 hover:text-neutral-950 dark:hover:text-white'
                              }`}
                            >
                              {label}
                            </button>
                          ))}
                        </div>

                        {selectedCategory && (
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedCategory(null);
                              setTypeFilter('all');
                            }}
                            className="text-xs font-semibold text-[#EE5A24] hover:underline whitespace-nowrap"
                          >
                            {t.clearCategoryBtn}
                          </button>
                        )}
                      </div>
                    </div>

                    {/* 10-Tile Horizontal Category Icon Strip */}
                    <div className="grid grid-cols-2 sm:grid-cols-5 lg:grid-cols-10 divide-y sm:divide-y-0 sm:divide-x divide-neutral-100 dark:divide-slate-800">
                      {QUICK_CATEGORIES.map((cat) => {
                        const Icon = cat.icon;
                        const active = selectedCategory === cat.matchKeyword;
                        return (
                          <button
                            key={cat.id}
                            type="button"
                            onClick={() => {
                              if (active) {
                                setSelectedCategory(null);
                                setTypeFilter('all');
                              } else {
                                setSelectedCategory(cat.matchKeyword);
                                setTypeFilter(cat.targetType);
                              }
                            }}
                            className={`p-3 flex flex-col items-center justify-center gap-1.5 text-center transition-colors ${
                              active
                                ? 'bg-blue-50 dark:bg-slate-800 text-[var(--brand-primary)] dark:text-blue-400 font-semibold'
                                : 'hover:bg-neutral-50 dark:hover:bg-slate-800/50 text-neutral-700 dark:text-slate-300'
                            }`}
                          >
                            <Icon className="w-5 h-5" aria-hidden="true" />
                            <span className="text-[10px] leading-tight line-clamp-2">
                              {lang === 'am' ? cat.labelAm : cat.labelEn}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Reseller Link Active Attribution Banner */}
                  {resellerBannerInfo && (
                    <div className="rounded-md border border-emerald-300 bg-emerald-50 dark:border-emerald-800 dark:bg-emerald-950/35 p-3.5 flex flex-wrap items-center justify-between gap-3 text-xs">
                      <div>
                        <div className="font-bold text-emerald-900 dark:text-emerald-200">
                          {lang === 'am'
                            ? `የዳግም ሽያጭ ልዩ አቅርቦት (${resellerBannerInfo.shareCode})`
                            : `Verified Reseller Offer (${resellerBannerInfo.shareCode})`}
                        </div>
                        <div className="text-emerald-800 dark:text-emerald-300">
                          {lang === 'am' ? resellerBannerInfo.listing.titleAm : resellerBannerInfo.listing.titleEn} ·{' '}
                          <strong className="font-mono">{formatEtb(resellerBannerInfo.finalPriceEtb, lang)}</strong>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleAddToCart(resellerBannerInfo.listing, 1)}
                        className="rounded bg-[#1B56B5] text-white px-3.5 py-2 font-bold"
                      >
                        {t.addToCartBtn}
                      </button>
                    </div>
                  )}

                  {/* Hierarchical Local Rentals Discovery Bar (City -> Sub-City -> Neighborhood + Near Me) */}
                  {typeFilter === 'rental' && (
                    <div
                      data-testid="rentals-hierarchical-filters"
                      className="rounded-md bg-white dark:bg-slate-900 border border-blue-200 dark:border-blue-900 p-3.5 flex flex-wrap items-end gap-2.5 text-xs"
                    >
                      <div className="min-w-[140px] flex-1">
                        <label htmlFor="rental-city-filter" className="block text-[11px] font-semibold text-neutral-500 mb-1">
                          {lang === 'am' ? '1. ከተማ (City)' : '1. City'}
                        </label>
                        <select
                          id="rental-city-filter"
                          value={selectedCity}
                          onChange={(e) => setSelectedCity(e.target.value)}
                          className="w-full rounded border border-neutral-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1.5 text-xs"
                        >
                          {uniqueCities.map((loc) => (
                            <option key={loc.code} value={loc.cityEn}>
                              {lang === 'am' ? loc.cityAm : loc.cityEn}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="min-w-[140px] flex-1">
                        <label htmlFor="rental-subcity-filter" className="block text-[11px] font-semibold text-neutral-500 mb-1">
                          {lang === 'am' ? '2. ክፍለ ከተማ (Sub-City)' : '2. Sub-City'}
                        </label>
                        <select
                          id="rental-subcity-filter"
                          value={rentalSubCity}
                          onChange={(e) => {
                            setRentalSubCity(e.target.value);
                            setRentalNeighborhood('ALL');
                          }}
                          className="w-full rounded border border-neutral-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1.5 text-xs"
                        >
                          <option value="ALL">{lang === 'am' ? 'ሁሉም ክፍለ ከተማ' : 'All Sub-Cities'}</option>
                          {rentalHierarchyOptions.subCities.map((sc) => (
                            <option key={sc} value={sc}>
                              {sc}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="min-w-[140px] flex-1">
                        <label htmlFor="rental-neighborhood-filter" className="block text-[11px] font-semibold text-neutral-500 mb-1">
                          {lang === 'am' ? '3. ሰፈር / አካባቢ (Neighborhood)' : '3. Neighborhood'}
                        </label>
                        <select
                          id="rental-neighborhood-filter"
                          value={rentalNeighborhood}
                          onChange={(e) => setRentalNeighborhood(e.target.value)}
                          className="w-full rounded border border-neutral-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1.5 text-xs"
                        >
                          <option value="ALL">{lang === 'am' ? 'ሁሉም ሰፈሮች' : 'All Neighborhoods'}</option>
                          {rentalHierarchyOptions.neighborhoods.map((nb) => (
                            <option key={nb} value={nb}>
                              {nb}
                            </option>
                          ))}
                        </select>
                      </div>

                      <button
                        type="button"
                        data-testid="rental-near-me-btn"
                        aria-pressed={rentalNearMe}
                        onClick={() => setRentalNearMe((v) => !v)}
                        className={`inline-flex items-center gap-1.5 rounded px-3 py-2 font-bold whitespace-nowrap ${
                          rentalNearMe
                            ? 'bg-[#FFCA18] text-[#111827]'
                            : 'bg-[#1B56B5] text-white hover:brightness-110'
                        }`}
                      >
                        <Navigation className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{lang === 'am' ? 'በአቅራቢያዬ (Near Me)' : 'Near Me'}</span>
                      </button>
                    </div>
                  )}

                  {/* Filtered or Full City-First Grid */}
                  {loading ? (
                    <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-2.5 sm:gap-4" aria-hidden="true">
                      {[1, 2, 3, 4].map((n) => (
                        <div
                          key={n}
                          className="rounded-md border border-neutral-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden animate-pulse"
                        >
                          <div className="aspect-[4/3] bg-slate-200 dark:bg-slate-800" />
                          <div className="p-3 space-y-2">
                            <div className="h-3 w-1/2 rounded bg-slate-200 dark:bg-slate-800" />
                            <div className="h-4 w-5/6 rounded bg-slate-200 dark:bg-slate-800" />
                            <div className="h-4 w-2/3 rounded bg-slate-200 dark:bg-slate-800" />
                            <div className="h-9 w-full rounded bg-slate-200 dark:bg-slate-800 mt-2" />
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : displayedListings.length === 0 ? (
                    <div className="rounded-md border border-neutral-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 text-center">
                      <p className="text-sm text-neutral-600 dark:text-slate-400">
                        {t.emptyListings}
                      </p>
                      <div className="mt-4 flex flex-wrap justify-center gap-2">
                        {selectedCategory && (
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedCategory(null);
                              setTypeFilter('all');
                            }}
                            className="rounded border border-neutral-300 dark:border-slate-700 px-4 py-2 text-xs font-medium"
                          >
                            {t.clearCategoryBtn}
                          </button>
                        )}
                        {!includeNational && (
                          <button
                            type="button"
                            onClick={() => setIncludeNational(true)}
                            className="rounded bg-[var(--brand-primary)] text-white px-4 py-2 text-xs font-medium"
                          >
                            {t.showNationalAction}
                          </button>
                        )}
                      </div>
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-2.5 sm:gap-4">
                      {displayedListings.map(renderListingCard)}
                    </div>
                  )}

                  {/* SIDE-BY-SIDE PRODUCT COMPARE PANEL */}
                  {compareItems.length > 0 && (
                    <div
                      id="compare-panel"
                      className="rounded-md bg-white dark:bg-slate-900 border border-neutral-200 dark:border-slate-800 p-4 space-y-3"
                    >
                      <div className="flex items-center justify-between">
                        <h3 className="text-sm font-bold">
                          {t.compareLabel} ({compareItems.length}/3)
                        </h3>
                        <button
                          type="button"
                          onClick={() => setCompareItems([])}
                          className="text-xs text-neutral-500 hover:underline"
                        >
                          {lang === 'am' ? 'አጽዳ' : 'Clear'}
                        </button>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                        {compareItems.map((c) => (
                          <div key={c.id} className="rounded border border-neutral-200 dark:border-slate-800 p-3 space-y-1">
                            <div className="font-semibold">{lang === 'am' ? c.titleAm : c.titleEn}</div>
                            <div className="font-mono font-bold text-[var(--brand-primary)] dark:text-blue-400">
                              {formatEtb(c.discountPriceEtb ?? c.priceEtb, lang)}
                            </div>
                            <div className="text-neutral-500">
                              {c.cityName} · {c.listingType} · {c.condition || 'new'}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* RECENTLY VIEWED ITEMS */}
                  {recentlyViewed.length > 0 && (
                    <div className="text-xs space-y-2">
                      <div className="font-semibold text-neutral-500">{t.recentlyViewedLabel}</div>
                      <div className="flex flex-wrap gap-2">
                        {recentlyViewed.map((rv) => (
                          <button
                            key={rv.id}
                            type="button"
                            onClick={() => handleOpenListing(rv)}
                            className="rounded border border-neutral-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3 py-1.5 hover:border-[var(--brand-primary)]"
                          >
                            {lang === 'am' ? rv.titleAm : rv.titleEn}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </section>

            {/* SECTION 3: ROLE ONBOARDING & STRICT KYC */}
            <section
              id="roles-section"
              className="max-w-7xl mx-auto px-4 sm:px-6 pb-10 pt-4 space-y-6"
            >
              <div className="rounded-md bg-white dark:bg-slate-900 border border-neutral-200 dark:border-slate-800 p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                  <h2 className="font-display text-xl font-bold tracking-tight text-neutral-900 dark:text-white">
                    {t.sectionRolesTitle}
                  </h2>
                  <p className="mt-1 text-xs sm:text-sm text-neutral-600 dark:text-slate-400">
                    {t.sectionRolesSub}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2 self-start md:self-auto">
                  <button
                    type="button"
                    onClick={() => openBillingView('plans')}
                    className="inline-flex items-center gap-1.5 rounded bg-[#FFCA18] text-[#111827] px-4 py-2 text-xs font-bold hover:brightness-105 whitespace-nowrap"
                  >
                    <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{lang === 'am' ? '0% ኮሚሽን ፓኬጆች' : '0% Commission Plans'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => (currentUser ? setView('dashboard') : setAuthModalOpen(true))}
                    className="inline-flex items-center gap-1.5 rounded bg-[var(--brand-primary)] text-white px-4 py-2 text-xs font-bold hover:brightness-110 whitespace-nowrap"
                  >
                    <span>{t.joinBusinessCta}</span>
                    <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <div className="rounded-md bg-white dark:bg-slate-900 border border-neutral-200 dark:border-slate-800 overflow-hidden grid grid-cols-1 sm:grid-cols-12">
                  {!lowDataMode && (
                    <div className="sm:col-span-5 bg-neutral-100 dark:bg-slate-800">
                      <img
                        src="/src/assets/images/showcase_artisan_goods_1796287357837.jpg"
                        alt={t.roleVendorCardTitle}
                        loading="lazy"
                        decoding="async"
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover min-h-[160px]"
                      />
                    </div>
                  )}
                  <div className={`${lowDataMode ? 'sm:col-span-12' : 'sm:col-span-7'} p-5 flex flex-col justify-between gap-3`}>
                    <div>
                      <h3 className="text-sm font-bold">{t.roleVendorCardTitle}</h3>
                      <p className="mt-1.5 text-xs text-neutral-600 dark:text-slate-400 leading-relaxed">
                        {t.roleVendorCardDesc}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => (currentUser ? setView('dashboard') : setAuthModalOpen(true))}
                      className="self-start inline-flex items-center gap-1 text-xs font-bold text-[var(--brand-primary)] dark:text-blue-400 hover:underline"
                    >
                      <span>{t.joinBusinessCta}</span>
                      <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>

                <div className="rounded-md bg-white dark:bg-slate-900 border border-neutral-200 dark:border-slate-800 overflow-hidden grid grid-cols-1 sm:grid-cols-12">
                  {!lowDataMode && (
                    <div className="sm:col-span-5 bg-neutral-100 dark:bg-slate-800">
                      <img
                        src="/src/assets/images/showcase_addis_rentals_1796287358324.jpg"
                        alt={t.roleLandlordCardTitle}
                        loading="lazy"
                        decoding="async"
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover min-h-[160px]"
                      />
                    </div>
                  )}
                  <div className={`${lowDataMode ? 'sm:col-span-12' : 'sm:col-span-7'} p-5 flex flex-col justify-between gap-3`}>
                    <div>
                      <h3 className="text-sm font-bold">{t.roleLandlordCardTitle}</h3>
                      <p className="mt-1.5 text-xs text-neutral-600 dark:text-slate-400 leading-relaxed">
                        {t.roleLandlordCardDesc}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => (currentUser ? setView('dashboard') : setAuthModalOpen(true))}
                      className="self-start inline-flex items-center gap-1 text-xs font-bold text-[var(--brand-primary)] dark:text-blue-400 hover:underline"
                    >
                      <span>{t.joinBusinessCta}</span>
                      <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </div>

              {/* Ethiopian Customer Support Desk (Telegram, WhatsApp, Direct Phone) */}
              <div
                id="support-section"
                className="rounded-md bg-white dark:bg-slate-900 border border-neutral-200 dark:border-slate-800 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div>
                  <h3 className="text-sm font-bold text-neutral-900 dark:text-white">
                    {t.trust2Title}
                  </h3>
                  <p className="text-xs text-neutral-600 dark:text-slate-400 mt-0.5">
                    {lang === 'am'
                      ? 'በትዕዛዝ፣ በኪራይ ወይም በTelebirr/CBE Birr/Chapa ክፍያ ድጋፍ ከፈለጉ በቀጥታ ያግኙን።'
                      : 'Need help with delivery, verified rentals, or Telebirr / CBE Birr / Chapa / COD checkout? Reach our Ethiopian support desk.'}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <a
                    href="https://t.me/ethiopiamarketplace"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded bg-[#229ED9] text-white px-3 py-2 text-xs font-bold hover:brightness-105 whitespace-nowrap"
                  >
                    <Send className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{t.supportTelegram}</span>
                  </a>
                  <a
                    href="https://wa.me/251911000000"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded bg-[#16A34A] text-white px-3 py-2 text-xs font-bold hover:brightness-105 whitespace-nowrap"
                  >
                    <MessageCircle className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{t.supportWhatsApp}</span>
                  </a>
                  <a
                    href="tel:+251911000000"
                    className="inline-flex items-center gap-1.5 rounded bg-[var(--brand-primary)] text-white px-3 py-2 text-xs font-mono font-bold hover:brightness-110 whitespace-nowrap"
                  >
                    <PhoneCall className="w-3.5 h-3.5 text-[#FFCA18]" aria-hidden="true" />
                    <span>{t.supportCall}</span>
                  </a>
                </div>
              </div>
            </section>
          </>
        )}
      </main>

      {/* DEEP COBALT-NAVY FOOTER */}
      <footer className="bg-[var(--brand-deep)] text-white/90 border-t-4 border-[#FFCA18]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-7 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs">
          <div>
            <span className="font-display font-bold text-base text-white">
              {lang === 'am' ? branding.siteNameAm : branding.siteNameEn}
            </span>
            <span aria-hidden="true" className="mx-2 text-[#FFCA18]">·</span>
            <span className="text-white/80">{t.footerRights}</span>
          </div>

          <div className="flex flex-wrap items-center justify-center sm:justify-end gap-4">
            <a
              href="https://t.me/ethiopiamarketplace"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-[#FFCA18] hover:underline inline-flex items-center gap-1"
            >
              <Send className="w-3 h-3" aria-hidden="true" />
              <span>{t.supportTelegram}</span>
            </a>
            <a
              href="https://wa.me/251911000000"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-[#FFCA18] hover:underline inline-flex items-center gap-1"
            >
              <MessageCircle className="w-3 h-3" aria-hidden="true" />
              <span>{t.supportWhatsApp}</span>
            </a>
            <a
              href="tel:+251911000000"
              className="hover:text-[#FFCA18] hover:underline inline-flex items-center gap-1 font-mono"
            >
              <PhoneCall className="w-3 h-3" aria-hidden="true" />
              <span>{t.supportCall}</span>
            </a>
            <button type="button" onClick={() => setLegalModal('privacy')} className="hover:text-[#FFCA18] hover:underline">
              {t.footerPrivacy}
            </button>
            <button type="button" onClick={() => setLegalModal('terms')} className="hover:text-[#FFCA18] hover:underline">
              {t.footerTerms}
            </button>
            <button type="button" onClick={() => setLegalModal('seller')} className="hover:text-[#FFCA18] hover:underline">
              {t.footerSellerRules}
            </button>
            <PWAInstallButton lang={lang} />
          </div>
        </div>
      </footer>

      <AuthModal
        open={authModalOpen}
        onClose={() => {
          setAuthModalOpen(false);
          setPendingCartResume(false);
        }}
        lang={lang}
        locations={locations}
        requireEmailOnRegister={branding.requireEmailOnRegister}
        onAuthenticated={(token, user) => {
          setAuthToken(token);
          setCurrentUser(user);
          if (pendingCartResume) {
            setPendingCartResume(false);
            setView('home');
            setCartOpen(true);
          } else {
            setView('dashboard');
          }
        }}
      />

      {legalModal && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4"
        >
          <div className="w-full max-w-md rounded-lg bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 p-6 space-y-3">
            <h3 className="text-base font-semibold">
              {legalModal === 'privacy'
                ? t.footerPrivacy
                : legalModal === 'terms'
                ? t.footerTerms
                : t.footerSellerRules}
            </h3>
            <p className="text-xs leading-relaxed text-neutral-600 dark:text-neutral-300">
              {lang === 'am'
                ? 'ይህ መድረክ የኢትዮጵያ የንግድ፣ የግል መረጃ ጥበቃ፣ የሸማቾች ጥበቃ እና የዲጂታል ክፍያ ደንቦችን መሰረት አድርጎ የተዘጋጀ ሲሆን ከህግ ባለሙያ ጋር የሚረጋገጡ ፖሊሲዎችን ይዟል።'
                : 'This platform enforces strict seller/landlord KYC verification, consent-driven data protection, and transparent ETB pricing. Final regulatory compliance notices are marked for Ethiopian legal counsel review.'}
            </p>
            <button
              type="button"
              onClick={() => setLegalModal(null)}
              className="rounded-md bg-[var(--brand-primary)] text-white px-4 py-2 text-xs font-medium"
            >
              {lang === 'am' ? 'ዝጋ' : 'Close'}
            </button>
          </div>
        </div>
      )}

      <ListingDetailModal
        listing={selectedListing}
        onClose={() => setSelectedListing(null)}
        lang={lang}
        calendar={calendar}
        lowDataMode={lowDataMode}
        token={authToken}
        currentUser={currentUser}
        isWishlisted={selectedListing ? wishlistIds.includes(selectedListing.id) : false}
        isCompared={selectedListing ? compareItems.some((c) => c.id === selectedListing.id) : false}
        onToggleWishlist={handleToggleWishlist}
        onToggleCompare={handleToggleCompare}
        onAddToCart={handleAddToCart}
        onOpenEarnHub={() => setView('earn')}
        onRequireAuth={() => {
          setSelectedListing(null);
          setAuthModalOpen(true);
        }}
      />

      <CartCheckoutDrawer
        open={cartOpen}
        onClose={() => setCartOpen(false)}
        lang={lang}
        items={cartItems}
        locations={locations}
        selectedCity={selectedCity}
        initialAffiliateCode={capturedAffiliateCode}
        initialResellerCode={capturedResellerCode}
        resellerInfo={resellerBannerInfo}
        token={authToken}
        currentUser={currentUser}
        isOnline={isOnline}
        queuedOrdersCount={offlineOrders.length}
        onUpdateQty={(listingId, qty) => {
          if (qty <= 0) {
            setCartItems((prev) => prev.filter((i) => i.listing.id !== listingId));
          } else {
            setCartItems((prev) =>
              prev.map((i) => (i.listing.id === listingId ? { ...i, quantity: qty } : i))
            );
          }
        }}
        onRemoveItem={(listingId) =>
          setCartItems((prev) => prev.filter((i) => i.listing.id !== listingId))
        }
        onClearCart={() => setCartItems([])}
        onQueueOfflineOrder={(order) =>
          setOfflineOrders((prev) => enqueueOfflineOrder(prev, order))
        }
        onRequireAuth={() => {
          setPendingCartResume(true);
          setCartOpen(false);
          setAuthModalOpen(true);
        }}
        onOrderCompleted={() => loadBootstrap()}
      />

      <OfflineIndicator
        lang={lang}
        isOnline={isOnline}
        queuedOrderCount={offlineOrders.length}
        syncingQueue={syncingQueue}
        syncMessage={syncMessage}
        needsAuthToSync={isOnline && offlineOrders.length > 0 && !authToken}
        onRequestAuthForSync={() => setAuthModalOpen(true)}
      />

      {/* STICKY MOBILE 5-HUB BOTTOM NAVIGATION BAR (MARKET / DIGITAL / RENTALS / EARN / ADS) */}
      <nav
        aria-label={lang === 'am' ? 'የሞባይል ዋና 5 መዳረሻዎች' : 'Mobile 5-Hub Bottom Navigation'}
        className="md:hidden fixed bottom-0 inset-x-0 z-40 h-14 bg-white dark:bg-slate-900 border-t border-neutral-200 dark:border-slate-800 shadow-[0_-2px_10px_rgba(0,0,0,0.06)] grid grid-cols-5"
      >
        <button
          type="button"
          onClick={() => handleNavClick('market')}
          className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold px-1 ${
            view === 'home' && (typeFilter === 'all' || typeFilter === 'product')
              ? 'text-[var(--brand-primary)] dark:text-blue-400'
              : 'text-neutral-600 dark:text-slate-400'
          }`}
        >
          <ShoppingBag className="w-4 h-4" aria-hidden="true" />
          <span className="truncate max-w-full">{t.navMarket}</span>
        </button>

        <button
          type="button"
          onClick={() => handleNavClick('digital')}
          className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold px-1 ${
            view === 'home' && typeFilter === 'digital'
              ? 'text-[var(--brand-primary)] dark:text-blue-400'
              : 'text-neutral-600 dark:text-slate-400'
          }`}
        >
          <FileText className="w-4 h-4" aria-hidden="true" />
          <span className="truncate max-w-full">{t.navDigital}</span>
        </button>

        <button
          type="button"
          onClick={() => handleNavClick('rentals')}
          className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold px-1 ${
            view === 'home' && typeFilter === 'rental'
              ? 'text-[var(--brand-primary)] dark:text-blue-400'
              : 'text-neutral-600 dark:text-slate-400'
          }`}
        >
          <Building2 className="w-4 h-4" aria-hidden="true" />
          <span className="truncate max-w-full">{t.navRentals}</span>
        </button>

        <button
          type="button"
          onClick={() => handleNavClick('earn')}
          className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold px-1 ${
            view === 'earn'
              ? 'text-[var(--brand-primary)] dark:text-blue-400'
              : 'text-neutral-600 dark:text-slate-400'
          }`}
        >
          <Coins className="w-4 h-4" aria-hidden="true" />
          <span className="truncate max-w-full">{t.navEarn}</span>
        </button>

        <button
          type="button"
          onClick={() => handleNavClick('ads')}
          className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold px-1 ${
            view === 'ads'
              ? 'text-[var(--brand-primary)] dark:text-blue-400'
              : 'text-neutral-600 dark:text-slate-400'
          }`}
        >
          <Megaphone className="w-4 h-4" aria-hidden="true" />
          <span className="truncate max-w-full">{t.navAds}</span>
        </button>
      </nav>
    </div>
  );
}
