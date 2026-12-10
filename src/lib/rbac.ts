export const ALL_ROLES = [
  'super_admin',
  'admin',
  'vendor',
  'landlord',
  'advertiser',
  'affiliate',
  'customer',
  'support',
] as const;

export type AppRole = (typeof ALL_ROLES)[number];
export type UserAccountStatus = 'pending' | 'active' | 'suspended' | 'rejected';
export type KycStatus = 'none' | 'pending' | 'approved' | 'rejected' | 'suspended';

export type Permission =
  | 'manage_settings'
  | 'manage_locations'
  | 'manage_users'
  | 'review_kyc'
  | 'view_audit_logs'
  | 'moderate_listings'
  | 'manage_disputes'
  | 'create_product_listing'
  | 'publish_product_listing'
  | 'create_rental_listing'
  | 'publish_rental_listing'
  | 'create_ad_campaign'
  | 'publish_ad_campaign'
  | 'manage_affiliate_links'
  | 'browse_and_order';

export interface RoleMeta {
  id: AppRole;
  labelAm: string;
  labelEn: string;
  requiresKyc: boolean;
  permissions: Permission[];
}

export const ROLE_MATRIX: Record<AppRole, RoleMeta> = {
  super_admin: {
    id: 'super_admin',
    labelAm: 'ዋና አስተዳዳሪ (Super Admin)',
    labelEn: 'Super Admin',
    requiresKyc: false,
    permissions: [
      'manage_settings',
      'manage_locations',
      'manage_users',
      'review_kyc',
      'view_audit_logs',
      'moderate_listings',
      'manage_disputes',
      'create_product_listing',
      'publish_product_listing',
      'create_rental_listing',
      'publish_rental_listing',
      'create_ad_campaign',
      'publish_ad_campaign',
      'manage_affiliate_links',
      'browse_and_order',
    ],
  },
  admin: {
    id: 'admin',
    labelAm: 'አስተዳዳሪ (Admin)',
    labelEn: 'Admin',
    requiresKyc: false,
    permissions: [
      'manage_settings',
      'manage_locations',
      'manage_users',
      'review_kyc',
      'view_audit_logs',
      'moderate_listings',
      'manage_disputes',
      'browse_and_order',
    ],
  },
  vendor: {
    id: 'vendor',
    labelAm: 'ሻጭ (Vendor)',
    labelEn: 'Vendor / Seller',
    requiresKyc: true,
    permissions: ['create_product_listing', 'publish_product_listing', 'browse_and_order'],
  },
  landlord: {
    id: 'landlord',
    labelAm: 'አከራይ (Landlord)',
    labelEn: 'Landlord / Lessor',
    requiresKyc: true,
    permissions: ['create_rental_listing', 'publish_rental_listing', 'browse_and_order'],
  },
  advertiser: {
    id: 'advertiser',
    labelAm: 'አስታዋቂ (Advertiser)',
    labelEn: 'Ads Manager',
    requiresKyc: true,
    permissions: ['create_ad_campaign', 'publish_ad_campaign', 'browse_and_order'],
  },
  affiliate: {
    id: 'affiliate',
    labelAm: 'አፊሊየት (Affiliate)',
    labelEn: 'Affiliate Marketer',
    requiresKyc: false,
    permissions: ['manage_affiliate_links', 'browse_and_order'],
  },
  customer: {
    id: 'customer',
    labelAm: 'ገዢ / ተከራይ (Customer)',
    labelEn: 'Customer / Buyer',
    requiresKyc: false,
    permissions: ['browse_and_order'],
  },
  support: {
    id: 'support',
    labelAm: 'ድጋፍ እና ቁጥጥር (Support)',
    labelEn: 'Support / Moderator',
    requiresKyc: false,
    permissions: ['moderate_listings', 'manage_disputes', 'browse_and_order'],
  },
};

export interface UserRoleGrant {
  role: AppRole;
  status: string;
}

export function canSwitchRole(
  grantedRoles: UserRoleGrant[],
  targetRole: AppRole
): boolean {
  return grantedRoles.some(
    (grant) => grant.role === targetRole && grant.status === 'active'
  );
}

export function hasPermissionForActiveRole(
  grantedRoles: UserRoleGrant[],
  activeRole: AppRole,
  permission: Permission
): boolean {
  if (!canSwitchRole(grantedRoles, activeRole)) {
    return false;
  }
  const meta = ROLE_MATRIX[activeRole];
  return meta ? meta.permissions.includes(permission) : false;
}

export function isAdminRole(role: string): boolean {
  return role === 'super_admin' || role === 'admin';
}

export interface PublishGateResult {
  allowed: boolean;
  mode: 'live' | 'draft_only';
  reasonAm: string;
  reasonEn: string;
}

/**
 * Enforces the strict KYC policy:
 * New vendors, landlords, and advertisers can only save Draft listings
 * until Admin explicitly approves their KYC application.
 */
export function evaluatePublishGate(
  roleType: AppRole,
  kycStatus: KycStatus,
  userStatus: UserAccountStatus
): PublishGateResult {
  if (userStatus !== 'active') {
    return {
      allowed: false,
      mode: 'draft_only',
      reasonAm: 'መለያዎ ንቁ ስላልሆነ ፖስት ማተም አይችሉም።',
      reasonEn: 'Your account is not active; live publishing is blocked.',
    };
  }

  if (isAdminRole(roleType)) {
    return {
      allowed: true,
      mode: 'live',
      reasonAm: 'የአስተዳዳሪ ፈቃድ አለዎት።',
      reasonEn: 'Admin publishing privileges active.',
    };
  }

  const requiresKyc = ROLE_MATRIX[roleType]?.requiresKyc ?? false;
  if (!requiresKyc) {
    return {
      allowed: true,
      mode: 'live',
      reasonAm: 'ተፈቅዷል።',
      reasonEn: 'Allowed.',
    };
  }

  if (kycStatus === 'approved') {
    return {
      allowed: true,
      mode: 'live',
      reasonAm: 'የንግድ ማረጋገጫዎ (KYC) ጸድቋል፤ በቀጥታ ማተም ይችላሉ።',
      reasonEn: 'Your KYC is approved; live publishing is enabled.',
    };
  }

  if (kycStatus === 'rejected') {
    return {
      allowed: false,
      mode: 'draft_only',
      reasonAm: 'የKYC ማመልከቻዎ ውድቅ ተደርጓል። ረቂቅ (Draft) ብቻ ማስቀመጥ እና ሰነድዎን ማሻሻል ይችላሉ።',
      reasonEn: 'KYC rejected. Draft-only mode active until re-submitted and approved.',
    };
  }

  return {
    allowed: false,
    mode: 'draft_only',
    reasonAm: 'የAdmin KYC ማረጋገጫ በመጠባበቅ ላይ ነው — እስኪጸድቅ ድረስ ረቂቅ (Draft) ብቻ ማስቀመጥ ይችላሉ።',
    reasonEn: 'Pending Admin KYC approval — strict Draft-only mode until verified.',
  };
}
