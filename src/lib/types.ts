import type { AppRole, UserRoleGrant } from './rbac';

export interface LocationItem {
  id: number;
  code: string;
  regionEn: string;
  regionAm: string;
  cityEn: string;
  cityAm: string;
  subCityEn: string | null;
  subCityAm: string | null;
  woredaEn: string | null;
  woredaAm: string | null;
  isActive: boolean;
}

export interface KycApplicationItem {
  id: number;
  userId: number;
  roleType: string;
  businessName: string;
  tradeLicenseNumber: string | null;
  tinNumber: string | null;
  nationalIdRef: string | null;
  documentSummary: string | null;
  status: 'pending' | 'approved' | 'rejected' | 'suspended';
  decisionReason: string | null;
  reviewedAt: string | null;
  createdAt: string;
  applicantName?: string;
  applicantContact?: string;
}

export interface UserProfile {
  id: number;
  uid: string;
  email: string | null;
  phone: string | null;
  fullName: string;
  preferredLanguage: 'am' | 'en';
  preferredCalendar: 'ec' | 'gc';
  locationId: number | null;
  subCity: string | null;
  woreda: string | null;
  kebele: string | null;
  status: 'pending' | 'active' | 'suspended' | 'rejected';
  statusReason: string | null;
  activeRole: AppRole;
  roles: UserRoleGrant[];
  kycApplications?: KycApplicationItem[];
  createdAt: string;
}

export interface BrandingSettings {
  siteNameEn: string;
  siteNameAm: string;
  primaryColor: string;
  accentColor: string;
  surfaceColor: string;
  crimsonDotColor: string;
  defaultLanguage: 'am' | 'en';
  requireEmailOnRegister: boolean;
}

export interface ComplianceItem {
  id: string;
  titleAm: string;
  titleEn: string;
  authorityAm: string;
  authorityEn: string;
  status: 'pending_legal_review' | 'configured_in_app';
}

export interface ListingItem {
  id: number;
  ownerId: number;
  listingType: 'product' | 'digital' | 'rental';
  titleAm: string;
  titleEn: string;
  descriptionAm: string;
  descriptionEn: string;
  category: string;
  condition?: 'new' | 'used' | 'refurbished';
  sku?: string | null;
  stockQty?: number;
  priceEtb: number;
  discountPriceEtb?: number | null;
  returnPolicy?: string;
  deliveryOptions?: string;
  rentalPeriod?: 'day' | 'week' | 'month' | 'year' | null;
  depositEtb?: number | null;
  digitalFileName?: string | null;
  digitalMaxDownloads?: number | null;
  affiliateEnabled?: boolean;
  affiliateCommissionPct?: number;
  cityName: string;
  subCityName?: string | null;
  neighborhood?: string | null;
  regionName: string;
  status: 'draft' | 'published' | 'suspended';
  isPromoted: boolean;
  isVerifiedSeller: boolean;
  imageUrl: string | null;
  createdAt: string;
}

export interface RankedListingItem {
  item: ListingItem;
  tier: 'selected_city' | 'same_region' | 'national';
  score: number;
}

export interface AuditLogItem {
  id: number;
  actorUserId: number | null;
  actorEmail: string | null;
  action: string;
  targetType: string;
  targetId: string;
  reason: string | null;
  createdAt: string;
}

export interface CartItem {
  listing: ListingItem;
  quantity: number;
}

export interface ReviewItem {
  id: number;
  rating: number;
  comment: string;
  verifiedPurchase: boolean;
  createdAt: string;
  authorName: string;
}

export interface OrderItemRecord {
  id: number;
  orderNumber: string;
  deliveryMethod: string;
  deliveryCity: string;
  deliveryAddress: string;
  subtotalEtb: number;
  deliveryFeeEtb: number;
  vatEtb: number;
  totalEtb: number;
  status: string;
  affiliateCode: string | null;
  createdAt: string;
}

export interface SellerOrderRow {
  orderItem: {
    id: number;
    orderId: number;
    listingId: number;
    titleSnapshot: string;
    quantity: number;
    lineTotalEtb: number;
  };
  order: OrderItemRecord;
}

export interface DigitalLicenseRow {
  license: {
    id: number;
    licenseKey: string;
    downloadToken: string;
    downloadsUsed: number;
    maxDownloads: number;
    expiresAt: string;
  };
  titleAm: string;
  titleEn: string;
  digitalFileName: string | null;
}

export interface PaymentRecord {
  id: number;
  invoiceNumber: string;
  targetType: string;
  targetId: number;
  provider: string;
  mode: string;
  subtotalEtb: number;
  vatEtb: number;
  amountEtb: number;
  receiptRef: string | null;
  status: string;
  reconciledReason: string | null;
  createdAt: string;
}

export interface PackageItem {
  id: number;
  code: string;
  nameAm: string;
  nameEn: string;
  targetRole: string;
  durationDays: number;
  priceEtb: number;
  maxListings: number;
  includesFeatured: boolean;
  isActive: boolean;
}

export interface SubscriptionRow {
  subscription: {
    id: number;
    status: string;
    startsAt: string | null;
    expiresAt: string | null;
    createdAt: string;
  };
  pkg: PackageItem;
}

export interface RentalBookingRow {
  booking: {
    id: number;
    listingId: number;
    landlordId: number;
    tenantId: number;
    startDate: string;
    endDate: string;
    visitRequestedAt: string | null;
    notes: string | null;
    monthlyRateEtb: number;
    depositEtb: number;
    status: string;
    createdAt: string;
  };
  listingTitleAm: string;
  listingTitleEn: string;
  cityName: string;
}

export interface AdCampaignItem {
  id: number;
  advertiserId: number;
  titleAm: string;
  titleEn: string;
  adType: string;
  creativeUrl: string | null;
  youtubeVideoId: string | null;
  targetUrl: string | null;
  targetCity: string;
  targetCategory?: string;
  priorityWeight: number;
  durationSeconds: number;
  frequencyCapPerSession: number;
  budgetEtb: number;
  spentEtb: number;
  impressionsCount: number;
  validViewsCount: number;
  clicksCount: number;
  startsAt: string;
  endsAt: string;
  status: string;
}

export interface AffiliateState {
  profile: {
    id: number;
    referralCode: string;
    totalClicks: number;
    approvedCommissionEtb: number;
    paidOutEtb: number;
  };
  commissions: Array<{
    id: number;
    orderId: number;
    amountEtb: number;
    status: string;
    createdAt: string;
  }>;
  payouts: Array<{
    id: number;
    amountEtb: number;
    destinationMethod: string;
    destinationAccount: string;
    status: string;
    createdAt: string;
  }>;
}

export interface SocialState {
  accounts: Array<{
    id: number;
    platform: string;
    accountHandle: string;
    connectionMode: string;
    isConnected: boolean;
  }>;
  queue: Array<{
    id: number;
    socialAccountId: number;
    listingId: number | null;
    messageText: string;
    status: string;
    attempts: number;
    errorLog: string | null;
    createdAt: string;
  }>;
}

export interface MessageItem {
  id: number;
  senderId: number;
  recipientId: number;
  listingId: number | null;
  body: string;
  createdAt: string;
}

export interface NotificationItem {
  id: number;
  titleAm: string;
  titleEn: string;
  isRead: boolean;
  createdAt: string;
}

export interface SupportTicketItem {
  id: number;
  reporterId: number;
  ticketType: string;
  targetListingId: number | null;
  subject: string;
  description: string;
  status: string;
  resolutionNote: string | null;
  createdAt: string;
}

export interface WalletItem {
  id: number;
  userId: number;
  pendingEtb: number;
  availableEtb: number;
  totalEarnedEtb: number;
  totalWithdrawnEtb: number;
  updatedAt: string;
}

export interface WalletTransactionItem {
  id: number;
  walletId: number;
  userId: number;
  txType: string;
  amountEtb: number;
  status: string;
  referenceId: string | null;
  note: string | null;
  createdAt: string;
}

export interface ResellerMarkupItem {
  id: number;
  resellerUserId: number;
  listingId: number;
  shareCode: string;
  markupEtb: number;
  isActive: boolean;
  salesCount: number;
  totalMarginEtb: number;
  createdAt: string;
  listingTitleAm?: string;
  listingTitleEn?: string;
  basePriceEtb?: number;
  cityName?: string;
  imageUrl?: string | null;
}

export interface MicroServiceItem {
  id: number;
  userId: number;
  serviceType: 'micro_service' | 'delivery_runner';
  titleAm: string;
  titleEn: string;
  descriptionAm: string;
  descriptionEn: string;
  category: string;
  cityName: string;
  subCityName: string | null;
  neighborhood: string | null;
  rateEtb: number;
  rateUnit: 'job' | 'hour' | 'delivery';
  status: 'active' | 'paused';
  providerName?: string;
  createdAt: string;
}

