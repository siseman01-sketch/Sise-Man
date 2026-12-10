import { relations } from 'drizzle-orm';
import {
  boolean,
  index,
  integer,
  jsonb,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from 'drizzle-orm/pg-core';

export const locations = pgTable(
  'locations',
  {
    id: serial('id').primaryKey(),
    code: text('code').notNull().unique(),
    regionEn: text('region_en').notNull(),
    regionAm: text('region_am').notNull(),
    cityEn: text('city_en').notNull(),
    cityAm: text('city_am').notNull(),
    subCityEn: text('sub_city_en'),
    subCityAm: text('sub_city_am'),
    woredaEn: text('woreda_en'),
    woredaAm: text('woreda_am'),
    kebele: text('kebele'),
    latitude: text('latitude'),
    longitude: text('longitude'),
    isActive: boolean('is_active').default(true).notNull(),
    sortOrder: integer('sort_order').default(0).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index('locations_region_city_idx').on(table.regionEn, table.cityEn)]
);

export const users = pgTable(
  'users',
  {
    id: serial('id').primaryKey(),
    uid: text('uid').notNull().unique(),
    email: text('email'),
    phone: text('phone'),
    passwordHash: text('password_hash'),
    fullName: text('full_name').notNull(),
    preferredLanguage: text('preferred_language').default('am').notNull(),
    preferredCalendar: text('preferred_calendar').default('ec').notNull(),
    locationId: integer('location_id').references(() => locations.id),
    subCity: text('sub_city'),
    woreda: text('woreda'),
    kebele: text('kebele'),
    status: text('status').default('active').notNull(),
    statusReason: text('status_reason'),
    activeRole: text('active_role').default('customer').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('users_email_idx').on(table.email),
    index('users_phone_idx').on(table.phone),
    index('users_status_idx').on(table.status),
  ]
);

export const userRoles = pgTable(
  'user_roles',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    role: text('role').notNull(),
    status: text('status').default('active').notNull(),
    grantedBy: integer('granted_by'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [uniqueIndex('user_roles_user_role_uidx').on(table.userId, table.role)]
);

export const kycApplications = pgTable(
  'kyc_applications',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    roleType: text('role_type').notNull(),
    businessName: text('business_name').notNull(),
    tradeLicenseNumber: text('trade_license_number'),
    tinNumber: text('tin_number'),
    nationalIdRef: text('national_id_ref'),
    documentSummary: text('document_summary'),
    status: text('status').default('pending').notNull(),
    decisionReason: text('decision_reason'),
    reviewedBy: integer('reviewed_by').references(() => users.id),
    reviewedAt: timestamp('reviewed_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('kyc_user_role_idx').on(table.userId, table.roleType),
    index('kyc_status_idx').on(table.status),
  ]
);

export const listings = pgTable(
  'listings',
  {
    id: serial('id').primaryKey(),
    ownerId: integer('owner_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    listingType: text('listing_type').notNull(), // product | digital | rental
    titleAm: text('title_am').notNull(),
    titleEn: text('title_en').notNull(),
    descriptionAm: text('description_am').notNull(),
    descriptionEn: text('description_en').notNull(),
    category: text('category').notNull(),
    condition: text('condition').default('new').notNull(), // new | used | refurbished
    sku: text('sku'),
    stockQty: integer('stock_qty').default(10).notNull(),
    priceEtb: integer('price_etb').notNull(),
    discountPriceEtb: integer('discount_price_etb'),
    returnPolicy: text('return_policy').default('7-day return for verified defects').notNull(),
    deliveryOptions: text('delivery_options').default('pickup,courier').notNull(),
    rentalPeriod: text('rental_period').default('month'), // day | week | month | year
    depositEtb: integer('deposit_etb').default(0),
    digitalFileName: text('digital_file_name'),
    digitalMaxDownloads: integer('digital_max_downloads').default(5),
    affiliateEnabled: boolean('affiliate_enabled').default(true).notNull(),
    affiliateCommissionPct: integer('affiliate_commission_pct').default(5).notNull(),
    locationId: integer('location_id').references(() => locations.id),
    cityName: text('city_name').notNull(),
    subCityName: text('sub_city_name'),
    neighborhood: text('neighborhood'),
    regionName: text('region_name').notNull(),
    status: text('status').default('draft').notNull(), // draft | published | suspended
    isPromoted: boolean('is_promoted').default(false).notNull(),
    isVerifiedSeller: boolean('is_verified_seller').default(false).notNull(),
    imageUrl: text('image_url'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('listings_city_status_idx').on(table.cityName, table.status),
    index('listings_owner_idx').on(table.ownerId),
    index('listings_type_idx').on(table.listingType),
  ]
);

export const packages = pgTable('packages', {
  id: serial('id').primaryKey(),
  code: text('code').notNull().unique(),
  nameAm: text('name_am').notNull(),
  nameEn: text('name_en').notNull(),
  targetRole: text('target_role').notNull(), // vendor | landlord | advertiser
  durationDays: integer('duration_days').notNull(),
  priceEtb: integer('price_etb').notNull(),
  maxListings: integer('max_listings').default(10).notNull(),
  includesFeatured: boolean('includes_featured').default(false).notNull(),
  isActive: boolean('is_active').default(true).notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const subscriptions = pgTable(
  'subscriptions',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    packageId: integer('package_id')
      .references(() => packages.id)
      .notNull(),
    status: text('status').default('pending_payment').notNull(), // pending_payment | active | expired | cancelled
    startsAt: timestamp('starts_at', { withTimezone: true }),
    expiresAt: timestamp('expires_at', { withTimezone: true }),
    referredByUserId: integer('referred_by_user_id').references(() => users.id),
    referredByCode: text('referred_by_code'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index('subscriptions_user_idx').on(table.userId)]
);

export const orders = pgTable(
  'orders',
  {
    id: serial('id').primaryKey(),
    orderNumber: text('order_number').notNull().unique(),
    buyerId: integer('buyer_id')
      .references(() => users.id)
      .notNull(),
    deliveryMethod: text('delivery_method').default('courier').notNull(), // pickup | courier | regional_cargo
    deliveryCity: text('delivery_city').notNull(),
    deliveryAddress: text('delivery_address').notNull(),
    subtotalEtb: integer('subtotal_etb').notNull(),
    deliveryFeeEtb: integer('delivery_fee_etb').default(0).notNull(),
    vatEtb: integer('vat_etb').default(0).notNull(),
    totalEtb: integer('total_etb').notNull(),
    status: text('status').default('pending_payment').notNull(),
    affiliateCode: text('affiliate_code'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index('orders_buyer_idx').on(table.buyerId)]
);

export const orderItems = pgTable(
  'order_items',
  {
    id: serial('id').primaryKey(),
    orderId: integer('order_id')
      .references(() => orders.id, { onDelete: 'cascade' })
      .notNull(),
    listingId: integer('listing_id')
      .references(() => listings.id)
      .notNull(),
    sellerId: integer('seller_id')
      .references(() => users.id)
      .notNull(),
    titleSnapshot: text('title_snapshot').notNull(),
    listingType: text('listing_type').notNull(),
    quantity: integer('quantity').default(1).notNull(),
    unitPriceEtb: integer('unit_price_etb').notNull(),
    lineTotalEtb: integer('line_total_etb').notNull(),
  },
  (table) => [index('order_items_order_idx').on(table.orderId)]
);

export const digitalLicenses = pgTable(
  'digital_licenses',
  {
    id: serial('id').primaryKey(),
    orderId: integer('order_id')
      .references(() => orders.id, { onDelete: 'cascade' })
      .notNull(),
    listingId: integer('listing_id')
      .references(() => listings.id)
      .notNull(),
    buyerId: integer('buyer_id')
      .references(() => users.id)
      .notNull(),
    licenseKey: text('license_key').notNull().unique(),
    downloadToken: text('download_token').notNull().unique(),
    downloadsUsed: integer('downloads_used').default(0).notNull(),
    maxDownloads: integer('max_downloads').default(5).notNull(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index('digital_licenses_buyer_idx').on(table.buyerId)]
);

export const payments = pgTable(
  'payments',
  {
    id: serial('id').primaryKey(),
    idempotencyKey: text('idempotency_key').notNull().unique(),
    invoiceNumber: text('invoice_number').notNull().unique(),
    payerId: integer('payer_id')
      .references(() => users.id)
      .notNull(),
    targetType: text('target_type').notNull(), // order | package | ad_campaign | rental_booking
    targetId: integer('target_id').notNull(),
    provider: text('provider').notNull(), // telebirr | cbe_birr | bank_transfer | card_gateway
    mode: text('mode').default('sandbox').notNull(),
    subtotalEtb: integer('subtotal_etb').notNull(),
    vatEtb: integer('vat_etb').default(0).notNull(),
    amountEtb: integer('amount_etb').notNull(),
    receiptRef: text('receipt_ref'),
    status: text('status').default('pending').notNull(), // pending | pending_verification | paid | failed | refunded
    reconciledBy: integer('reconciled_by').references(() => users.id),
    reconciledReason: text('reconciled_reason'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index('payments_payer_idx').on(table.payerId), index('payments_status_idx').on(table.status)]
);

export const refunds = pgTable('refunds', {
  id: serial('id').primaryKey(),
  paymentId: integer('payment_id')
    .references(() => payments.id, { onDelete: 'cascade' })
    .notNull(),
  amountEtb: integer('amount_etb').notNull(),
  reason: text('reason').notNull(),
  status: text('status').default('processed').notNull(),
  processedBy: integer('processed_by').references(() => users.id),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const rentalBookings = pgTable(
  'rental_bookings',
  {
    id: serial('id').primaryKey(),
    listingId: integer('listing_id')
      .references(() => listings.id, { onDelete: 'cascade' })
      .notNull(),
    landlordId: integer('landlord_id')
      .references(() => users.id)
      .notNull(),
    tenantId: integer('tenant_id')
      .references(() => users.id)
      .notNull(),
    startDate: text('start_date').notNull(),
    endDate: text('end_date').notNull(),
    visitRequestedAt: text('visit_requested_at'),
    notes: text('notes'),
    monthlyRateEtb: integer('monthly_rate_etb').notNull(),
    depositEtb: integer('deposit_etb').default(0).notNull(),
    status: text('status').default('requested').notNull(), // requested | viewing_scheduled | approved | active_lease | completed | rejected
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index('rental_bookings_listing_idx').on(table.listingId)]
);

export const adCampaigns = pgTable(
  'ad_campaigns',
  {
    id: serial('id').primaryKey(),
    advertiserId: integer('advertiser_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    titleAm: text('title_am').notNull(),
    titleEn: text('title_en').notNull(),
    adType: text('ad_type').notNull(), // banner | sponsored_listing | image_post | video_post | native_ad | promoted_store
    creativeUrl: text('creative_url'),
    youtubeVideoId: text('youtube_video_id'),
    targetUrl: text('target_url').default('/'),
    targetCity: text('target_city').default('Addis Ababa').notNull(),
    targetCategory: text('target_category').default('all').notNull(),
    targetAudience: text('target_audience').default('all').notNull(),
    priorityWeight: integer('priority_weight').default(10).notNull(),
    durationSeconds: integer('duration_seconds').default(15).notNull(),
    frequencyCapPerSession: integer('frequency_cap_per_session').default(3).notNull(),
    budgetEtb: integer('budget_etb').default(2000).notNull(),
    spentEtb: integer('spent_etb').default(0).notNull(),
    impressionsCount: integer('impressions_count').default(0).notNull(),
    validViewsCount: integer('valid_views_count').default(0).notNull(),
    clicksCount: integer('clicks_count').default(0).notNull(),
    startsAt: timestamp('starts_at', { withTimezone: true }).defaultNow().notNull(),
    endsAt: timestamp('ends_at', { withTimezone: true }).notNull(),
    status: text('status').default('draft').notNull(), // draft | pending_approval | active | paused | completed
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index('ads_status_city_idx').on(table.status, table.targetCity)]
);

export const affiliateProfiles = pgTable('affiliate_profiles', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull()
    .unique(),
  referralCode: text('referral_code').notNull().unique(),
  totalClicks: integer('total_clicks').default(0).notNull(),
  approvedCommissionEtb: integer('approved_commission_etb').default(0).notNull(),
  paidOutEtb: integer('paid_out_etb').default(0).notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const affiliateClicks = pgTable(
  'affiliate_clicks',
  {
    id: serial('id').primaryKey(),
    referralCode: text('referral_code').notNull(),
    listingId: integer('listing_id').references(() => listings.id),
    visitorHash: text('visitor_hash').notNull(),
    isFlaggedFraud: boolean('is_flagged_fraud').default(false).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index('aff_clicks_code_idx').on(table.referralCode)]
);

export const commissions = pgTable('commissions', {
  id: serial('id').primaryKey(),
  affiliateUserId: integer('affiliate_user_id')
    .references(() => users.id)
    .notNull(),
  orderId: integer('order_id')
    .references(() => orders.id)
    .notNull(),
  amountEtb: integer('amount_etb').notNull(),
  status: text('status').default('pending').notNull(), // pending | approved | cancelled | paid
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const payouts = pgTable('payouts', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id)
    .notNull(),
  amountEtb: integer('amount_etb').notNull(),
  destinationMethod: text('destination_method').notNull(), // telebirr | bank | cbe_birr
  destinationAccount: text('destination_account').notNull(),
  status: text('status').default('requested').notNull(), // requested | approved | paid | rejected
  processedBy: integer('processed_by').references(() => users.id),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const resellerMarkups = pgTable(
  'reseller_markups',
  {
    id: serial('id').primaryKey(),
    resellerUserId: integer('reseller_user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    listingId: integer('listing_id')
      .references(() => listings.id, { onDelete: 'cascade' })
      .notNull(),
    shareCode: text('share_code').notNull().unique(),
    markupEtb: integer('markup_etb').notNull(),
    isActive: boolean('is_active').default(true).notNull(),
    salesCount: integer('sales_count').default(0).notNull(),
    totalMarginEtb: integer('total_margin_etb').default(0).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index('reseller_markups_user_idx').on(table.resellerUserId)]
);

export const microServices = pgTable(
  'micro_services',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    serviceType: text('service_type').default('micro_service').notNull(), // micro_service | delivery_runner
    titleAm: text('title_am').notNull(),
    titleEn: text('title_en').notNull(),
    descriptionAm: text('description_am').notNull(),
    descriptionEn: text('description_en').notNull(),
    category: text('category').default('Repair & Tech').notNull(),
    cityName: text('city_name').default('Addis Ababa').notNull(),
    subCityName: text('sub_city_name'),
    neighborhood: text('neighborhood'),
    rateEtb: integer('rate_etb').notNull(),
    rateUnit: text('rate_unit').default('job').notNull(), // job | hour | delivery
    status: text('status').default('active').notNull(), // active | paused
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index('micro_services_city_idx').on(table.cityName, table.serviceType)]
);

export const wallets = pgTable('wallets', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull()
    .unique(),
  pendingEtb: integer('pending_etb').default(0).notNull(),
  availableEtb: integer('available_etb').default(0).notNull(),
  totalEarnedEtb: integer('total_earned_etb').default(0).notNull(),
  totalWithdrawnEtb: integer('total_withdrawn_etb').default(0).notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

export const walletTransactions = pgTable(
  'wallet_transactions',
  {
    id: serial('id').primaryKey(),
    walletId: integer('wallet_id')
      .references(() => wallets.id, { onDelete: 'cascade' })
      .notNull(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    txType: text('tx_type').notNull(), // affiliate_commission | reseller_margin | vendor_referral_bonus | runner_earning | withdrawal
    amountEtb: integer('amount_etb').notNull(),
    status: text('status').default('available').notNull(), // pending | available | paid | rejected
    referenceId: text('reference_id'),
    note: text('note'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index('wallet_tx_user_idx').on(table.userId)]
);

export const socialAccounts = pgTable('social_accounts', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  platform: text('platform').notNull(), // facebook_page | instagram_pro | telegram_channel
  accountHandle: text('account_handle').notNull(),
  connectionMode: text('connection_mode').default('sandbox').notNull(),
  isConnected: boolean('is_connected').default(true).notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const socialPostQueue = pgTable('social_post_queue', {
  id: serial('id').primaryKey(),
  socialAccountId: integer('social_account_id')
    .references(() => socialAccounts.id, { onDelete: 'cascade' })
    .notNull(),
  listingId: integer('listing_id').references(() => listings.id),
  messageText: text('message_text').notNull(),
  status: text('status').default('queued').notNull(), // queued | posted | failed
  errorLog: text('error_log'),
  attempts: integer('attempts').default(0).notNull(),
  scheduledFor: timestamp('scheduled_for', { withTimezone: true }).defaultNow().notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const reviews = pgTable('reviews', {
  id: serial('id').primaryKey(),
  listingId: integer('listing_id')
    .references(() => listings.id, { onDelete: 'cascade' })
    .notNull(),
  authorId: integer('author_id')
    .references(() => users.id)
    .notNull(),
  rating: integer('rating').notNull(),
  comment: text('comment').notNull(),
  verifiedPurchase: boolean('verified_purchase').default(true).notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const wishlists = pgTable(
  'wishlists',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    listingId: integer('listing_id')
      .references(() => listings.id, { onDelete: 'cascade' })
      .notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [uniqueIndex('wishlist_user_listing_uidx').on(table.userId, table.listingId)]
);

export const messages = pgTable('messages', {
  id: serial('id').primaryKey(),
  senderId: integer('sender_id')
    .references(() => users.id)
    .notNull(),
  recipientId: integer('recipient_id')
    .references(() => users.id)
    .notNull(),
  listingId: integer('listing_id').references(() => listings.id),
  body: text('body').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const notifications = pgTable('notifications', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  titleAm: text('title_am').notNull(),
  titleEn: text('title_en').notNull(),
  isRead: boolean('is_read').default(false).notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const supportTickets = pgTable('support_tickets', {
  id: serial('id').primaryKey(),
  reporterId: integer('reporter_id')
    .references(() => users.id)
    .notNull(),
  ticketType: text('ticket_type').notNull(), // dispute | listing_report | copyright | general
  targetListingId: integer('target_listing_id').references(() => listings.id),
  subject: text('subject').notNull(),
  description: text('description').notNull(),
  status: text('status').default('open').notNull(), // open | investigating | resolved | dismissed
  resolutionNote: text('resolution_note'),
  handledBy: integer('handled_by').references(() => users.id),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const otpChallenges = pgTable(
  'otp_challenges',
  {
    id: serial('id').primaryKey(),
    phone: text('phone').notNull(),
    codeHash: text('code_hash').notNull(),
    purpose: text('purpose').default('login').notNull(),
    attempts: integer('attempts').default(0).notNull(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    consumedAt: timestamp('consumed_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index('otp_phone_idx').on(table.phone)]
);

export const siteSettings = pgTable('site_settings', {
  id: serial('id').primaryKey(),
  key: text('key').notNull().unique(),
  valueJson: jsonb('value_json').notNull(),
  updatedBy: integer('updated_by').references(() => users.id),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

export const auditLogs = pgTable(
  'audit_logs',
  {
    id: serial('id').primaryKey(),
    actorUserId: integer('actor_user_id').references(() => users.id),
    actorEmail: text('actor_email'),
    action: text('action').notNull(),
    targetType: text('target_type').notNull(),
    targetId: text('target_id').notNull(),
    reason: text('reason'),
    metadata: jsonb('metadata'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('audit_logs_created_idx').on(table.createdAt),
    index('audit_logs_action_idx').on(table.action),
  ]
);

export const usersRelations = relations(users, ({ one, many }) => ({
  location: one(locations, {
    fields: [users.locationId],
    references: [locations.id],
  }),
  roles: many(userRoles),
  kycApplications: many(kycApplications, { relationName: 'applicant' }),
  listings: many(listings),
}));

export const userRolesRelations = relations(userRoles, ({ one }) => ({
  user: one(users, {
    fields: [userRoles.userId],
    references: [users.id],
  }),
}));

export const kycApplicationsRelations = relations(kycApplications, ({ one }) => ({
  user: one(users, {
    fields: [kycApplications.userId],
    references: [users.id],
    relationName: 'applicant',
  }),
  reviewer: one(users, {
    fields: [kycApplications.reviewedBy],
    references: [users.id],
    relationName: 'reviewer',
  }),
}));

export const listingsRelations = relations(listings, ({ one }) => ({
  owner: one(users, {
    fields: [listings.ownerId],
    references: [users.id],
  }),
  location: one(locations, {
    fields: [listings.locationId],
    references: [locations.id],
  }),
}));
