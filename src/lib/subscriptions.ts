export type PlanTierId = 'starter' | 'standard' | 'pro';
export type BillingCycle = 'monthly' | 'quarterly' | 'annual';
export type SubscriptionHealth = 'active' | 'expiring_soon' | 'expired' | 'pending_approval';
export type VendorProductStatus = 'active' | 'paused_by_expiry';
export type EthiopianSubPaymentMethod = 'telebirr' | 'cbe_birr' | 'chapa_arifpay' | 'bank_transfer';

export interface SubscriptionPlanConfig {
  id: PlanTierId;
  nameEn: string;
  nameAm: string;
  taglineEn: string;
  taglineAm: string;
  monthlyPriceEtb: number;
  quarterlyPriceEtb: number;
  annualPriceEtb: number;
  productLimit: number | null; // null = Unlimited
  commissionPct: 0;
  verifiedBadge: boolean;
  featuredPlacement: boolean;
  orderManagement: boolean;
  salesAnalytics: boolean;
  discountCoupons: boolean;
  popular?: boolean;
}

export interface VendorProductItem {
  id: string;
  titleEn: string;
  titleAm: string;
  category: string;
  priceEtb: number;
  stock: number;
  status: VendorProductStatus;
  createdAt: string;
}

export interface VendorPaymentProof {
  id: string;
  method: EthiopianSubPaymentMethod;
  planId: PlanTierId;
  cycle: BillingCycle;
  amountEtb: number;
  reference: string;
  proofFileName?: string;
  submittedAt: string;
  status: 'approved' | 'pending' | 'rejected';
}

export interface VendorSubscriptionRecord {
  id: string;
  shopUsername: string;
  businessNameEn: string;
  businessNameAm: string;
  ownerName: string;
  phone: string;
  telegramHandle: string;
  city: string;
  planId: PlanTierId;
  billingCycle: BillingCycle;
  expiresAt: string; // ISO date string
  pendingRenewal: VendorPaymentProof | null;
  lastReminderSentAt: string | null;
  lastPaymentProof: VendorPaymentProof | null;
  products: VendorProductItem[];
  coupons: Array<{ code: string; discountPct: number; active: boolean }>;
  monthlySalesEtb: number;
  monthlyOrdersCount: number;
}

export const FREE_STARTER_PRODUCT_LIMIT = 5;
export const EXPIRY_WARNING_DAYS = 3;

export const DEFAULT_SUBSCRIPTION_PLANS: SubscriptionPlanConfig[] = [
  {
    id: 'starter',
    nameEn: 'Starter',
    nameAm: 'ጀማሪ (ነፃ)',
    taglineEn: 'Launch your Ethiopian storefront at zero cost',
    taglineAm: 'ያለ ምንም ክፍያ የኢትዮጵያ ሱቅዎን ይክፈቱ',
    monthlyPriceEtb: 0,
    quarterlyPriceEtb: 0,
    annualPriceEtb: 0,
    productLimit: 5,
    commissionPct: 0,
    verifiedBadge: false,
    featuredPlacement: false,
    orderManagement: false,
    salesAnalytics: false,
    discountCoupons: false,
  },
  {
    id: 'standard',
    nameEn: 'Standard',
    nameAm: 'መደበኛ (Standard)',
    taglineEn: 'Built for growing shops & Verified Seller trust',
    taglineAm: 'ለሚያድጉ ሱቆች እና የተረጋገጠ ሻጭ መለያ',
    monthlyPriceEtb: 490,
    quarterlyPriceEtb: 1320, // ~10% off 1,470
    annualPriceEtb: 4900, // 2 Months Free (10 × 490)
    productLimit: 50,
    commissionPct: 0,
    verifiedBadge: true,
    featuredPlacement: false,
    orderManagement: true,
    salesAnalytics: false,
    discountCoupons: false,
    popular: true,
  },
  {
    id: 'pro',
    nameEn: 'Pro',
    nameAm: 'ፕሮ (Pro)',
    taglineEn: 'Unlimited catalog, Top Placement & Analytics',
    taglineAm: 'ያልተገደበ ምርቶች፣ ከፍተኛ ቦታ እና የሽያጭ ትንታኔ',
    monthlyPriceEtb: 1290,
    quarterlyPriceEtb: 3480, // ~10% off 3,870
    annualPriceEtb: 12900, // 2 Months Free (10 × 1,290)
    productLimit: null,
    commissionPct: 0,
    verifiedBadge: true,
    featuredPlacement: true,
    orderManagement: true,
    salesAnalytics: true,
    discountCoupons: true,
  },
];

export function getCycleMonths(cycle: BillingCycle): number {
  if (cycle === 'quarterly') return 3;
  if (cycle === 'annual') return 12;
  return 1;
}

export function getCycleDays(cycle: BillingCycle): number {
  if (cycle === 'quarterly') return 90;
  if (cycle === 'annual') return 365;
  return 30;
}

export function getPlanCyclePrice(
  plan: SubscriptionPlanConfig,
  cycle: BillingCycle
): {
  priceEtb: number;
  regularPriceEtb: number;
  savingsEtb: number;
  savingsLabelEn: string | null;
  savingsLabelAm: string | null;
} {
  if (plan.monthlyPriceEtb === 0) {
    return {
      priceEtb: 0,
      regularPriceEtb: 0,
      savingsEtb: 0,
      savingsLabelEn: null,
      savingsLabelAm: null,
    };
  }
  const months = getCycleMonths(cycle);
  const regularPriceEtb = plan.monthlyPriceEtb * months;
  const priceEtb =
    cycle === 'monthly'
      ? plan.monthlyPriceEtb
      : cycle === 'quarterly'
      ? plan.quarterlyPriceEtb
      : plan.annualPriceEtb;
  const savingsEtb = Math.max(0, regularPriceEtb - priceEtb);

  if (cycle === 'annual' && savingsEtb > 0) {
    return {
      priceEtb,
      regularPriceEtb,
      savingsEtb,
      savingsLabelEn: '2 Months Free',
      savingsLabelAm: '2 ወር ነፃ',
    };
  }
  if (cycle === 'quarterly' && savingsEtb > 0) {
    const pct = Math.round((savingsEtb / regularPriceEtb) * 100);
    return {
      priceEtb,
      regularPriceEtb,
      savingsEtb,
      savingsLabelEn: `Save ${pct}%`,
      savingsLabelAm: `${pct}% ቅናሽ`,
    };
  }
  return {
    priceEtb,
    regularPriceEtb,
    savingsEtb: 0,
    savingsLabelEn: null,
    savingsLabelAm: null,
  };
}

export function getSubscriptionDaysRemaining(expiresAtIso: string, now = new Date()): number {
  const diffMs = new Date(expiresAtIso).getTime() - now.getTime();
  return Math.ceil(diffMs / (24 * 60 * 60 * 1000));
}

export function evaluateSubscriptionHealth(
  vendor: Pick<VendorSubscriptionRecord, 'planId' | 'expiresAt' | 'pendingRenewal'>,
  now = new Date()
): {
  health: SubscriptionHealth;
  daysRemaining: number;
  isWithinWarningWindow: boolean;
  isExpired: boolean;
} {
  if (vendor.pendingRenewal && vendor.pendingRenewal.status === 'pending') {
    const days = getSubscriptionDaysRemaining(vendor.expiresAt, now);
    return {
      health: 'pending_approval',
      daysRemaining: Math.max(0, days),
      isWithinWarningWindow: vendor.planId !== 'starter' && days <= EXPIRY_WARNING_DAYS && days > 0,
      isExpired: vendor.planId !== 'starter' && days <= 0,
    };
  }

  if (vendor.planId === 'starter') {
    return {
      health: 'active',
      daysRemaining: 9999,
      isWithinWarningWindow: false,
      isExpired: false,
    };
  }

  const daysRemaining = getSubscriptionDaysRemaining(vendor.expiresAt, now);
  if (daysRemaining <= 0) {
    return {
      health: 'expired',
      daysRemaining: 0,
      isWithinWarningWindow: false,
      isExpired: true,
    };
  }
  if (daysRemaining <= EXPIRY_WARNING_DAYS) {
    return {
      health: 'expiring_soon',
      daysRemaining,
      isWithinWarningWindow: true,
      isExpired: false,
    };
  }
  return {
    health: 'active',
    daysRemaining,
    isWithinWarningWindow: false,
    isExpired: false,
  };
}

export function applyProductLimitsForPlan(
  products: VendorProductItem[],
  productLimit: number | null
): VendorProductItem[] {
  const limit = productLimit === null ? Number.POSITIVE_INFINITY : productLimit;
  return products.map((product, index) => ({
    ...product,
    status: index < limit ? 'active' : 'paused_by_expiry',
  }));
}

export function enforceSubscriptionExpiryOnVendor(
  vendor: VendorSubscriptionRecord,
  plans: SubscriptionPlanConfig[],
  now = new Date()
): VendorSubscriptionRecord {
  const { isExpired } = evaluateSubscriptionHealth(vendor, now);
  if (!isExpired || vendor.planId === 'starter') {
    return vendor;
  }
  const starterLimit =
    plans.find((p) => p.id === 'starter')?.productLimit ?? FREE_STARTER_PRODUCT_LIMIT;
  return {
    ...vendor,
    products: applyProductLimitsForPlan(vendor.products, starterLimit),
  };
}

export function renewOrUpgradeVendorSubscription(
  vendor: VendorSubscriptionRecord,
  targetPlanId: PlanTierId,
  cycle: BillingCycle,
  method: EthiopianSubPaymentMethod,
  reference: string,
  plans: SubscriptionPlanConfig[],
  options?: { proofFileName?: string; now?: Date; forceApprove?: boolean }
): VendorSubscriptionRecord {
  const now = options?.now ?? new Date();
  const plan = plans.find((p) => p.id === targetPlanId) ?? plans[0];
  const { priceEtb } = getPlanCyclePrice(plan, cycle);
  const requiresManualApproval = !options?.forceApprove && method === 'bank_transfer';

  const proof: VendorPaymentProof = {
    id: `SUB-PAY-${Date.now().toString().slice(-6)}`,
    method,
    planId: targetPlanId,
    cycle,
    amountEtb: priceEtb,
    reference: reference.trim() || `${method.toUpperCase()}-${Math.floor(100000 + Math.random() * 899999)}`,
    proofFileName: options?.proofFileName,
    submittedAt: now.toISOString(),
    status: requiresManualApproval ? 'pending' : 'approved',
  };

  if (requiresManualApproval) {
    return {
      ...vendor,
      pendingRenewal: proof,
      lastPaymentProof: proof,
    };
  }

  const baseDate =
    new Date(vendor.expiresAt).getTime() > now.getTime() && vendor.planId === targetPlanId
      ? new Date(vendor.expiresAt)
      : now;
  const nextExpiry = new Date(baseDate.getTime() + getCycleDays(cycle) * 24 * 60 * 60 * 1000);

  return {
    ...vendor,
    planId: targetPlanId,
    billingCycle: cycle,
    expiresAt: nextExpiry.toISOString(),
    pendingRenewal: null,
    lastPaymentProof: proof,
    products: applyProductLimitsForPlan(vendor.products, plan.productLimit),
  };
}

export function getVendorSlotSummary(
  vendor: VendorSubscriptionRecord,
  plans: SubscriptionPlanConfig[],
  now = new Date()
): {
  activeCount: number;
  pausedCount: number;
  totalCount: number;
  effectiveLimit: number | null;
  usagePct: number;
} {
  const plan = plans.find((p) => p.id === vendor.planId) ?? plans[0];
  const { isExpired } = evaluateSubscriptionHealth(vendor, now);
  const starterLimit =
    plans.find((p) => p.id === 'starter')?.productLimit ?? FREE_STARTER_PRODUCT_LIMIT;
  const effectiveLimit = isExpired ? starterLimit : plan.productLimit;

  const activeCount = vendor.products.filter((p) => p.status === 'active').length;
  const pausedCount = vendor.products.filter((p) => p.status === 'paused_by_expiry').length;
  const totalCount = vendor.products.length;
  const usagePct =
    effectiveLimit === null
      ? Math.min(100, totalCount * 4)
      : Math.min(100, Math.round((activeCount / Math.max(1, effectiveLimit)) * 100));

  return {
    activeCount,
    pausedCount,
    totalCount,
    effectiveLimit,
    usagePct,
  };
}

function makeSampleProducts(prefix: string, count: number, pausedAfter?: number): VendorProductItem[] {
  const categories = ['Electronics', 'Fashion & Habesha', 'Coffee & Honey', 'Leather & Home', 'Digital'];
  return Array.from({ length: count }, (_, idx) => ({
    id: `${prefix}-prod-${idx + 1}`,
    titleEn: `${prefix} Product #${idx + 1}`,
    titleAm: `${prefix} ምርት #${idx + 1}`,
    category: categories[idx % categories.length],
    priceEtb: 950 + idx * 450,
    stock: 6 + (idx % 12),
    status: pausedAfter !== undefined && idx >= pausedAfter ? 'paused_by_expiry' : 'active',
    createdAt: new Date(Date.now() - (count - idx) * 86400000).toISOString(),
  }));
}

export function createSeedVendorSubscriptions(now = new Date()): VendorSubscriptionRecord[] {
  const plusDays = (d: number) => new Date(now.getTime() + d * 24 * 60 * 60 * 1000).toISOString();

  return [
    {
      id: 'vnd-abebe',
      shopUsername: 'abebe-electronics',
      businessNameEn: 'Abebe Tech Bole',
      businessNameAm: 'አበበ ቴክ ቦሌ',
      ownerName: 'Abebe Kebede',
      phone: '+251911245678',
      telegramHandle: '@abebetechbole',
      city: 'Addis Ababa',
      planId: 'standard',
      billingCycle: 'monthly',
      expiresAt: plusDays(2), // Within 3-day warning window right out of the box!
      pendingRenewal: null,
      lastReminderSentAt: null,
      lastPaymentProof: {
        id: 'SUB-PAY-409112',
        method: 'telebirr',
        planId: 'standard',
        cycle: 'monthly',
        amountEtb: 490,
        reference: 'TLB-9940218',
        submittedAt: plusDays(-28),
        status: 'approved',
      },
      products: [
        {
          id: 'ab-1',
          titleEn: 'Samsung Galaxy A55 5G (Addis Warranty)',
          titleAm: 'ሳምሰንግ ጋላክሲ A55 5G (ቦሌ ዋስትና)',
          category: 'Electronics',
          priceEtb: 42500,
          stock: 8,
          status: 'active',
          createdAt: plusDays(-20),
        },
        {
          id: 'ab-2',
          titleEn: 'HP ProBook 450 G10 Ultrabook',
          titleAm: 'HP ProBook 450 G10 ላፕቶፕ',
          category: 'Electronics',
          priceEtb: 68900,
          stock: 4,
          status: 'active',
          createdAt: plusDays(-18),
        },
        {
          id: 'ab-3',
          titleEn: 'Anker 20,000mAh Fast PowerBank',
          titleAm: 'አንከር 20,000mAh ፓወር ባንክ',
          category: 'Electronics',
          priceEtb: 3450,
          stock: 22,
          status: 'active',
          createdAt: plusDays(-16),
        },
        ...makeSampleProducts('Bole Tech', 9).slice(0, 9),
      ], // 12 total products out of 50
      coupons: [{ code: 'ADDIS10', discountPct: 10, active: true }],
      monthlySalesEtb: 184500,
      monthlyOrdersCount: 29,
    },
    {
      id: 'vnd-selam',
      shopUsername: 'selam-habesha',
      businessNameEn: 'Selam Habesha Craft Studio',
      businessNameAm: 'ሰላም የሀበሻ ጥበብ ሱቅ',
      ownerName: 'Selamawit Tadesse',
      phone: '+251922334455',
      telegramHandle: '@selamhabesha',
      city: 'Hawassa',
      planId: 'pro',
      billingCycle: 'annual',
      expiresAt: plusDays(214),
      pendingRenewal: null,
      lastReminderSentAt: null,
      lastPaymentProof: {
        id: 'SUB-PAY-518220',
        method: 'chapa_arifpay',
        planId: 'pro',
        cycle: 'annual',
        amountEtb: 12900,
        reference: 'CHP-8812031',
        submittedAt: plusDays(-151),
        status: 'approved',
      },
      products: makeSampleProducts('Selam Kemis', 18),
      coupons: [
        { code: 'MESKEL15', discountPct: 15, active: true },
        { code: 'HAWASSA5', discountPct: 5, active: true },
      ],
      monthlySalesEtb: 412000,
      monthlyOrdersCount: 64,
    },
    {
      id: 'vnd-yirga',
      shopUsername: 'yirga-coffee-roasters',
      businessNameEn: 'Yirga Highlands Coffee & Honey',
      businessNameAm: 'ይርጋ የቡና እና ማር ማከፋፈያ',
      ownerName: 'Dawit Bekele',
      phone: '+251933445566',
      telegramHandle: '@yirgacoffee',
      city: 'Adama',
      planId: 'standard',
      billingCycle: 'quarterly',
      expiresAt: plusDays(-4), // Already expired -> products > 5 paused!
      pendingRenewal: {
        id: 'SUB-PAY-773109',
        method: 'bank_transfer',
        planId: 'standard',
        cycle: 'quarterly',
        amountEtb: 1320,
        reference: 'CBE-FT26337192',
        proofFileName: 'cbe_receipt_dec10.jpg',
        submittedAt: plusDays(0),
        status: 'pending',
      },
      lastReminderSentAt: plusDays(-1),
      lastPaymentProof: {
        id: 'SUB-PAY-773109',
        method: 'bank_transfer',
        planId: 'standard',
        cycle: 'quarterly',
        amountEtb: 1320,
        reference: 'CBE-FT26337192',
        proofFileName: 'cbe_receipt_dec10.jpg',
        submittedAt: plusDays(0),
        status: 'pending',
      },
      products: makeSampleProducts('Yirga Coffee', 9, 5), // 5 active, 4 paused_by_expiry
      coupons: [],
      monthlySalesEtb: 92400,
      monthlyOrdersCount: 18,
    },
    {
      id: 'vnd-bahir',
      shopUsername: 'tana-leather-works',
      businessNameEn: 'Tana Leather & Mesob',
      businessNameAm: 'ጣና ቆዳ እና መሶብ',
      ownerName: 'Mekdes Alemu',
      phone: '+251944556677',
      telegramHandle: '@tanaleather',
      city: 'Bahir Dar',
      planId: 'starter',
      billingCycle: 'monthly',
      expiresAt: plusDays(3650),
      pendingRenewal: null,
      lastReminderSentAt: null,
      lastPaymentProof: null,
      products: makeSampleProducts('Tana Craft', 4),
      coupons: [],
      monthlySalesEtb: 28500,
      monthlyOrdersCount: 7,
    },
  ];
}
