import React, { useCallback, useEffect, useState } from 'react';
import {
  BarChart3,
  Building2,
  CheckCircle2,
  CreditCard,
  FileCheck2,
  Globe2,
  History,
  LayoutDashboard,
  LifeBuoy,
  Link2,
  MapPin,
  Megaphone,
  Palette,
  ShieldAlert,
  ShieldCheck,
  Store,
  Users,
} from 'lucide-react';
import {
  ALL_ROLES,
  ROLE_MATRIX,
  type AppRole,
  type KycStatus,
  type UserAccountStatus,
  evaluatePublishGate,
  isAdminRole,
} from '../lib/rbac';
import {
  type CalendarMode,
  type LangCode,
  formatDateLocalized,
  formatEtb,
} from '../lib/ethiopianCalendar';
import { COPY } from '../lib/i18n';
import type {
  AuditLogItem,
  BrandingSettings,
  ComplianceItem,
  KycApplicationItem,
  ListingItem,
  LocationItem,
  UserProfile,
} from '../lib/types';
import { AdminLocationsPanel } from './AdminLocationsPanel';
import { AdminOpsPanels, type AdminOpsTab } from './AdminOpsPanels';
import { BusinessWorkspacePanels } from './BusinessWorkspacePanels';
import { CustomerWorkspacePanels } from './CustomerWorkspacePanels';

interface DashboardWorkspaceProps {
  token: string;
  user: UserProfile;
  lang: LangCode;
  calendar: CalendarMode;
  branding: BrandingSettings;
  locations: LocationItem[];
  complianceChecklist: ComplianceItem[];
  hasClaimedSuperAdmin: boolean;
  onUserUpdated: (u: UserProfile) => void;
  onBrandingUpdated: (b: BrandingSettings) => void;
  onLocationsChanged: () => void;
  onSuperAdminClaimed: () => void;
  onSelectListing?: (listing: ListingItem) => void;
  onOpenBillingConsole?: (subTab?: 'dashboard' | 'plans' | 'admin') => void;
  onOpenEarnHub?: () => void;
}

type AdminTab = 'overview' | 'kyc' | 'users' | 'locations' | 'branding' | 'audit' | AdminOpsTab;

export const DashboardWorkspace: React.FC<DashboardWorkspaceProps> = ({
  token,
  user,
  lang,
  calendar,
  branding,
  locations,
  complianceChecklist,
  hasClaimedSuperAdmin,
  onUserUpdated,
  onBrandingUpdated,
  onLocationsChanged,
  onSuperAdminClaimed,
  onSelectListing,
  onOpenBillingConsole,
  onOpenEarnHub,
}) => {
  const t = COPY[lang];
  const [adminTab, setAdminTab] = useState<AdminTab>('overview');
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  // Customer / Profile state
  const [profileName, setProfileName] = useState(user.fullName);
  const [profileLocId, setProfileLocId] = useState<number>(user.locationId ?? locations[0]?.id ?? 1);
  const [profileSubCity, setProfileSubCity] = useState(user.subCity ?? '');
  const [profileWoreda, setProfileWoreda] = useState(user.woreda ?? '');
  const [profileKebele, setProfileKebele] = useState(user.kebele ?? '');

  // Business KYC + Draft Listing state
  const [myListings, setMyListings] = useState<ListingItem[]>([]);
  const [kycRoleType, setKycRoleType] = useState<'vendor' | 'landlord' | 'advertiser'>('vendor');
  const [kycBizName, setKycBizName] = useState('');
  const [kycLicense, setKycLicense] = useState('');
  const [kycTin, setKycTin] = useState('');
  const [kycFayda, setKycFayda] = useState('');
  const [draftType, setDraftType] = useState<'product' | 'digital' | 'rental'>('product');
  const [draftTitleAm, setDraftTitleAm] = useState('');
  const [draftTitleEn, setDraftTitleEn] = useState('');
  const [draftCategory, setDraftCategory] = useState('Electronics');
  const [draftCondition, setDraftCondition] = useState<'new' | 'used' | 'refurbished'>('new');
  const [draftSku, setDraftSku] = useState('');
  const [draftStock, setDraftStock] = useState('10');
  const [draftPrice, setDraftPrice] = useState('2500');
  const [draftDigitalFile, setDraftDigitalFile] = useState('');
  const [draftRentalPeriod, setDraftRentalPeriod] = useState<'day' | 'week' | 'month' | 'year'>('month');
  const [draftDeposit, setDraftDeposit] = useState('0');
  const [draftAffPct, setDraftAffPct] = useState('5');
  const [draftCity, setDraftCity] = useState('Addis Ababa');
  const [draftSubCity, setDraftSubCity] = useState('');
  const [draftNeighborhood, setDraftNeighborhood] = useState('');

  // Admin state
  const [adminData, setAdminData] = useState<{
    stats: {
      totalUsers: number;
      pendingKyc: number;
      activeLocations: number;
      totalListings: number;
      revenueEtb?: number;
      pendingPayments?: number;
      activeAds?: number;
      openTickets?: number;
    };
    users: UserProfile[];
    kycQueue: KycApplicationItem[];
    locations: LocationItem[];
    auditLogs: AuditLogItem[];
  } | null>(null);
  const [kycReasonMap, setKycReasonMap] = useState<Record<number, string>>({});
  const [userReasonMap, setUserReasonMap] = useState<Record<number, string>>({});

  // Admin Branding editor
  const [brandDraft, setBrandDraft] = useState<BrandingSettings>(branding);

  useEffect(() => {
    setBrandDraft(branding);
  }, [branding]);

  useEffect(() => {
    setProfileName(user.fullName);
    setProfileLocId(user.locationId ?? locations[0]?.id ?? 1);
    setProfileSubCity(user.subCity ?? '');
    setProfileWoreda(user.woreda ?? '');
    setProfileKebele(user.kebele ?? '');
  }, [user, locations]);

  const loadMyListings = useCallback(async () => {
    try {
      const res = await fetch('/api/my-listings', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data = await res.json();
        setMyListings(data.items ?? []);
      }
    } catch {
      // ignore transient error
    }
  }, [token]);

  const loadAdminOverview = useCallback(async () => {
    if (!isAdminRole(user.activeRole)) return;
    try {
      const res = await fetch('/api/admin/overview', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data = await res.json();
        setAdminData(data);
      }
    } catch {
      // handled cleanly in UI
    }
  }, [token, user.activeRole]);

  useEffect(() => {
    loadMyListings();
    loadAdminOverview();
  }, [loadMyListings, loadAdminOverview]);

  const handleSwitchRole = async (targetRole: AppRole) => {
    setBusy(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/me/switch-role', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ role: targetRole }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Role switch denied.');
      onUserUpdated(data.user);
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof Error ? err.message : 'Role switch failed.' });
    } finally {
      setBusy(false);
    }
  };

  const handleClaimSuperAdmin = async () => {
    setBusy(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/auth/claim-admin', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to claim Super Admin.');
      onUserUpdated(data.user);
      onSuperAdminClaimed();
      setFeedback({
        type: 'ok',
        text: lang === 'am' ? 'የSuper Admin መብት ተሰጥቷል።' : 'Initial Super Admin claimed.',
      });
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof Error ? err.message : 'Claim failed.' });
    } finally {
      setBusy(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/me', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          fullName: profileName,
          locationId: profileLocId,
          subCity: profileSubCity,
          woreda: profileWoreda,
          kebele: profileKebele,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to save profile.');
      onUserUpdated(data.user);
      setFeedback({
        type: 'ok',
        text: lang === 'am' ? 'መገለጫዎ ተቀምጧል።' : 'Profile updated.',
      });
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof Error ? err.message : 'Update failed.' });
    } finally {
      setBusy(false);
    }
  };

  const handleSubmitKyc = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/kyc', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          roleType: kycRoleType,
          businessName: kycBizName,
          tradeLicenseNumber: kycLicense,
          tinNumber: kycTin,
          nationalIdRef: kycFayda,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'KYC submission failed.');
      onUserUpdated(data.user);
      setKycBizName('');
      setKycLicense('');
      setKycTin('');
      setKycFayda('');
      setFeedback({
        type: 'ok',
        text:
          lang === 'am'
            ? 'የKYC ማመልከቻዎ ለAdmin ግምገማ ቀርቧል። እስኪጸድቅ ድረስ Draft ብቻ መፍጠር ይችላሉ።'
            : 'KYC application submitted. Strict Draft-only mode remains active until Admin approves.',
      });
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof Error ? err.message : 'Submission failed.' });
    } finally {
      setBusy(false);
    }
  };

  const handleCreateListing = async (publish: boolean) => {
    setBusy(true);
    setFeedback(null);
    try {
      const loc = locations.find((l) => l.cityEn === draftCity) ?? locations[0];
      const effectiveType = user.activeRole === 'landlord' ? 'rental' : draftType;
      const res = await fetch('/api/listings', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          listingType: effectiveType,
          titleAm: draftTitleAm,
          titleEn: draftTitleEn || draftTitleAm,
          category: draftCategory,
          condition: draftCondition,
          sku: draftSku || undefined,
          stockQty: Number(draftStock) || 10,
          priceEtb: Number(draftPrice),
          digitalFileName: effectiveType === 'digital' ? draftDigitalFile || 'product-pack.zip' : undefined,
          rentalPeriod: effectiveType === 'rental' ? draftRentalPeriod : undefined,
          depositEtb: effectiveType === 'rental' ? Number(draftDeposit) || 0 : 0,
          affiliateEnabled: Number(draftAffPct) > 0,
          affiliateCommissionPct: Number(draftAffPct) || 0,
          cityName: loc?.cityEn || draftCity,
          subCityName: draftSubCity.trim() || undefined,
          neighborhood: draftNeighborhood.trim() || undefined,
          regionName: loc?.regionEn || 'Addis Ababa',
          publish,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(lang === 'am' && data.errorAm ? data.errorAm : data.error || 'Listing action denied.');
      }
      setDraftTitleAm('');
      setDraftTitleEn('');
      setDraftSku('');
      setDraftSubCity('');
      setDraftNeighborhood('');
      await loadMyListings();
      onLocationsChanged();
      setFeedback({
        type: 'ok',
        text:
          data.listing.status === 'published'
            ? lang === 'am'
              ? 'ፖስቱ በቀጥታ ታትሟል!'
              : 'Listing published live!'
            : lang === 'am'
            ? 'ፖስቱ በረቂቅ (Draft) ተቀምጧል።'
            : 'Saved as Draft.',
      });
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof Error ? err.message : 'Failed to save listing.' });
    } finally {
      setBusy(false);
    }
  };

  const handlePublishExistingDraft = async (listingId: number) => {
    setBusy(true);
    setFeedback(null);
    try {
      const res = await fetch(`/api/listings/${listingId}/publish`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ status: 'published' }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(lang === 'am' && data.errorAm ? data.errorAm : data.error || 'Publish denied.');
      }
      await loadMyListings();
      onLocationsChanged();
      setFeedback({ type: 'ok', text: lang === 'am' ? 'ረቂቁ በቀጥታ ታትሟል!' : 'Draft published live!' });
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof Error ? err.message : 'Publish failed.' });
    } finally {
      setBusy(false);
    }
  };

  const handleKycDecision = async (kycId: number, decision: 'approved' | 'rejected' | 'suspended') => {
    const reason =
      kycReasonMap[kycId]?.trim() ||
      (decision === 'approved' ? 'Verified trade license & TIN' : 'Incomplete documentation');
    setBusy(true);
    setFeedback(null);
    try {
      const res = await fetch(`/api/admin/kyc/${kycId}/decision`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ decision, reason }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Decision failed.');
      await loadAdminOverview();
      setFeedback({
        type: 'ok',
        text:
          lang === 'am'
            ? `የKYC ውሳኔ (${decision}) ተመዝግቧል።`
            : `KYC decision (${decision}) recorded in audit log.`,
      });
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof Error ? err.message : 'Failed.' });
    } finally {
      setBusy(false);
    }
  };

  const handleUserStatus = async (userId: number, status: 'active' | 'suspended' | 'rejected') => {
    const reason = userReasonMap[userId]?.trim() || `Admin updated status to ${status}`;
    setBusy(true);
    try {
      const res = await fetch(`/api/admin/users/${userId}/status`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ status, reason }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Status update failed.');
      await loadAdminOverview();
      setFeedback({ type: 'ok', text: `User #${userId} status -> ${status}` });
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof Error ? err.message : 'Failed.' });
    } finally {
      setBusy(false);
    }
  };

  const handleAssignRole = async (userId: number, role: AppRole) => {
    setBusy(true);
    try {
      const res = await fetch(`/api/admin/users/${userId}/roles`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ role, status: 'active', reason: 'Admin role assignment' }),
      });
      if (!res.ok) throw new Error('Role assignment failed.');
      await loadAdminOverview();
      setFeedback({ type: 'ok', text: `Assigned ${role} to user #${userId}` });
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof Error ? err.message : 'Failed.' });
    } finally {
      setBusy(false);
    }
  };

  const handleSaveBranding = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await fetch('/api/admin/settings/branding', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(brandDraft),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to save branding.');
      onBrandingUpdated(data.branding);
      await loadAdminOverview();
      setFeedback({
        type: 'ok',
        text: lang === 'am' ? 'የብራንድ እና የቀለም ገጽታ ተቀምጧል።' : 'Branding & theme updated.',
      });
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof Error ? err.message : 'Failed.' });
    } finally {
      setBusy(false);
    }
  };

  const pendingOrActiveBusinessRole =
    user.activeRole === 'vendor' ||
    user.activeRole === 'landlord' ||
    user.activeRole === 'advertiser'
      ? user.activeRole
      : (user.roles.find(
          (r) => r.role === 'vendor' || r.role === 'landlord' || r.role === 'advertiser'
        )?.role ?? null);

  const activeKycForBusiness = user.kycApplications?.find(
    (k) => k.roleType === (pendingOrActiveBusinessRole ?? 'vendor')
  );
  const kycStatus: KycStatus = (activeKycForBusiness?.status as KycStatus) ?? 'none';
  const gate = evaluatePublishGate(
    pendingOrActiveBusinessRole ?? user.activeRole,
    kycStatus,
    user.status as UserAccountStatus
  );

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 py-8">
      {!hasClaimedSuperAdmin && !isAdminRole(user.activeRole) && (
        <div className="mb-6 rounded-lg border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <ShieldAlert className="w-5 h-5 text-amber-700 dark:text-amber-400 shrink-0 mt-0.5" aria-hidden="true" />
            <p className="text-sm text-amber-950 dark:text-amber-100">{t.adminClaimBanner}</p>
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={handleClaimSuperAdmin}
            className="rounded-md bg-[var(--brand-primary)] text-white px-4 py-2 text-xs font-medium whitespace-nowrap shrink-0 hover:opacity-95"
          >
            {t.adminClaimButton}
          </button>
        </div>
      )}

      {/* Workspace Header & Role Switcher */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-6 border-b border-neutral-200 dark:border-neutral-800">
        <div>
          <div className="text-xs text-neutral-500 dark:text-neutral-400 flex items-center gap-2">
            <span>{user.fullName}</span>
            <span aria-hidden="true">·</span>
            <span>{user.email || user.phone}</span>
            <span aria-hidden="true">·</span>
            <span>{user.status.toUpperCase()}</span>
          </div>
          <h1 className="mt-1 text-2xl font-bold tracking-tight">
            {lang === 'am' ? ROLE_MATRIX[user.activeRole]?.labelAm : ROLE_MATRIX[user.activeRole]?.labelEn}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label htmlFor="workspace-role-switcher" className="text-xs font-medium text-neutral-600 dark:text-neutral-400">
            {lang === 'am' ? 'ንቁ ሚና ቀይር፦' : 'Active Role:'}
          </label>
          <select
            id="workspace-role-switcher"
            value={user.activeRole}
            onChange={(e) => handleSwitchRole(e.target.value as AppRole)}
            disabled={busy}
            className="rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 px-3 py-2 text-xs font-medium"
          >
            {user.roles.map((grant) => {
              const meta = ROLE_MATRIX[grant.role];
              const isLocked = grant.status !== 'active';
              return (
                <option key={grant.role} value={grant.role} disabled={isLocked}>
                  {lang === 'am' ? meta?.labelAm : meta?.labelEn}
                  {isLocked ? ` (${grant.status})` : ''}
                </option>
              );
            })}
          </select>
          {onOpenEarnHub && (
            <button
              type="button"
              onClick={onOpenEarnHub}
              className="inline-flex items-center gap-1.5 rounded-md bg-emerald-600 text-white px-3 py-2 text-xs font-bold hover:brightness-105"
            >
              <span>{lang === 'am' ? 'ገቢ ማግኛ (Earn Hub)' : 'Earner Hub'}</span>
            </button>
          )}
          {onOpenBillingConsole && (
            <button
              type="button"
              onClick={() =>
                onOpenBillingConsole(isAdminRole(user.activeRole) ? 'admin' : 'dashboard')
              }
              className="inline-flex items-center gap-1.5 rounded-md bg-[#FFCA18] text-[#111827] px-3 py-2 text-xs font-bold hover:brightness-105"
            >
              <CreditCard className="w-3.5 h-3.5" aria-hidden="true" />
              <span>
                {lang === 'am' ? '0% ፓኬጆች እና ክፍያ' : '0% Plans & Billing'}
              </span>
            </button>
          )}
        </div>
      </div>

      {feedback && (
        <div
          role="status"
          className={`mt-4 rounded-md border px-4 py-3 text-sm ${
            feedback.type === 'ok'
              ? 'border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200'
              : 'border-red-300 bg-red-50 text-red-900 dark:border-red-800 dark:bg-red-950/40 dark:text-red-200'
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* ADMIN / SUPER ADMIN CONSOLE */}
      {isAdminRole(user.activeRole) ? (
        <div className="mt-6 grid grid-cols-1 lg:grid-cols-[240px_1fr] gap-6 items-start">
          <nav aria-label="Admin Console Navigation" className="flex lg:flex-col gap-1 overflow-x-auto pb-2 lg:pb-0">
            {[
              { id: 'overview', icon: LayoutDashboard, am: 'አጠቃላይ እይታ', en: 'Overview' },
              { id: 'kyc', icon: FileCheck2, am: 'የKYC ማረጋገጫዎች', en: 'KYC Approvals' },
              { id: 'payments', icon: CreditCard, am: 'ክፍያ እና ተመላሽ', en: 'Payments & Refunds' },
              { id: 'packages', icon: BarChart3, am: 'ፓኬጆች እና ዋጋ', en: 'Packages & Pricing' },
              { id: 'payouts', icon: Link2, am: 'አፊሊየት ክፍያ', en: 'Affiliate Payouts' },
              { id: 'ads', icon: Megaphone, am: 'ማስታወቂያ ትንታኔ', en: 'Ads Analytics' },
              { id: 'support', icon: LifeBuoy, am: 'ድጋፍ እና ክርክር', en: 'Support & Disputes' },
              { id: 'users', icon: Users, am: 'ተጠቃሚዎች እና ሚና', en: 'Users & Roles' },
              { id: 'locations', icon: MapPin, am: 'የኢትዮጵያ ከተሞች', en: 'Locations' },
              { id: 'branding', icon: Palette, am: 'ብራንድ እና ቀለም', en: 'Theme & Branding' },
              { id: 'audit', icon: History, am: 'ኦዲት እና ህጋዊነት', en: 'Audit & Compliance' },
            ].map((item) => {
              const Icon = item.icon;
              const active = adminTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setAdminTab(item.id as AdminTab)}
                  className={`flex items-center gap-2.5 px-3 py-2.5 rounded-md text-sm font-medium whitespace-nowrap transition-colors ${
                    active
                      ? 'bg-[var(--brand-primary)] text-white'
                      : 'text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{lang === 'am' ? item.am : item.en}</span>
                </button>
              );
            })}
          </nav>

          <div className="min-w-0 space-y-6">
            {adminTab === 'overview' && (
              <>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                  {[
                    {
                      labelAm: 'ጠቅላላ ተጠቃሚዎች',
                      labelEn: 'Total Users',
                      val: adminData?.stats.totalUsers ?? 0,
                    },
                    {
                      labelAm: 'በመጠባበቅ ያሉ KYC',
                      labelEn: 'Pending KYC',
                      val: adminData?.stats.pendingKyc ?? 0,
                    },
                    {
                      labelAm: 'ንቁ ከተሞች',
                      labelEn: 'Active Locations',
                      val: adminData?.stats.activeLocations ?? locations.length,
                    },
                    {
                      labelAm: 'ጠቅላላ ፖስቶች',
                      labelEn: 'Total Listings',
                      val: adminData?.stats.totalListings ?? 0,
                    },
                    {
                      labelAm: 'ጠቅላላ ገቢ',
                      labelEn: 'Verified Revenue',
                      val: formatEtb(adminData?.stats.revenueEtb ?? 0, lang),
                    },
                    {
                      labelAm: 'የሚረጋገጡ ክፍያዎች',
                      labelEn: 'Pending Bank Check',
                      val: adminData?.stats.pendingPayments ?? 0,
                    },
                    {
                      labelAm: 'ንቁ ማስታወቂያዎች',
                      labelEn: 'Active Ads',
                      val: adminData?.stats.activeAds ?? 0,
                    },
                    {
                      labelAm: 'ክፍት ቲኬቶች',
                      labelEn: 'Open Tickets',
                      val: adminData?.stats.openTickets ?? 0,
                    },
                  ].map((kpi) => (
                    <div
                      key={kpi.labelEn}
                      className="rounded-lg bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 p-4"
                    >
                      <div className="text-xs text-neutral-500 dark:text-neutral-400">
                        {lang === 'am' ? kpi.labelAm : kpi.labelEn}
                      </div>
                      <div className="mt-2 text-2xl font-bold font-mono tabular-nums">
                        {kpi.val}
                      </div>
                    </div>
                  ))}
                </div>

                <div className="rounded-lg bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 p-5">
                  <h2 className="text-base font-semibold mb-3">
                    {lang === 'am' ? 'የቅርብ ጊዜ የኦዲት መዝገቦች' : 'Recent Audit Activity'}
                  </h2>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="border-b border-neutral-200 dark:border-neutral-800 text-neutral-500">
                          <th className="py-2 pr-3">{lang === 'am' ? 'ድርጊት' : 'Action'}</th>
                          <th className="py-2 pr-3">{lang === 'am' ? 'ፈጻሚ' : 'Actor'}</th>
                          <th className="py-2 pr-3">{lang === 'am' ? 'ምክንያት' : 'Reason'}</th>
                          <th className="py-2">{lang === 'am' ? 'ቀን' : 'Date'}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {(adminData?.auditLogs ?? []).slice(0, 8).map((log) => (
                          <tr key={log.id} className="border-b border-neutral-100 dark:border-neutral-800/60">
                            <td className="py-2.5 pr-3 font-mono">{log.action}</td>
                            <td className="py-2.5 pr-3">{log.actorEmail || 'system'}</td>
                            <td className="py-2.5 pr-3 text-neutral-600 dark:text-neutral-400">
                              {log.reason || '—'}
                            </td>
                            <td className="py-2.5 font-mono tabular-nums whitespace-nowrap">
                              {formatDateLocalized(log.createdAt, calendar, lang)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </>
            )}

            {adminTab === 'kyc' && (
              <div className="rounded-lg bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 p-5 space-y-4">
                <div>
                  <h2 className="text-base font-semibold">
                    {lang === 'am' ? 'የሻጭ / አከራይ / አስታዋቂ KYC ማረጋገጫ ወረፋ' : 'Vendor, Landlord & Advertiser KYC Queue'}
                  </h2>
                  <p className="text-xs text-neutral-500 mt-1">{t.kycStrictNotice}</p>
                </div>

                {(adminData?.kycQueue ?? []).length === 0 ? (
                  <p className="text-sm text-neutral-500 py-6">
                    {lang === 'am' ? 'ምንም የKYC ማመልከቻ የለም።' : 'No KYC applications found.'}
                  </p>
                ) : (
                  <div className="divide-y divide-neutral-200 dark:divide-neutral-800">
                    {(adminData?.kycQueue ?? []).map((app) => (
                      <div key={app.id} className="py-4 flex flex-col gap-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <div className="font-semibold text-sm">{app.businessName}</div>
                            <div className="text-xs text-neutral-500 flex flex-wrap items-center gap-2 mt-0.5">
                              <span>{app.applicantName}</span>
                              <span aria-hidden="true">·</span>
                              <span>{app.roleType}</span>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono">License: {app.tradeLicenseNumber || 'N/A'}</span>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono">TIN: {app.tinNumber || 'N/A'}</span>
                            </div>
                          </div>
                          <span
                            className={`text-xs font-medium ${
                              app.status === 'approved'
                                ? 'text-emerald-700 dark:text-emerald-400'
                                : app.status === 'rejected'
                                ? 'text-red-700 dark:text-red-400'
                                : 'text-amber-700 dark:text-amber-400'
                            }`}
                          >
                            {app.status.toUpperCase()}
                          </span>
                        </div>

                        <div className="flex flex-col sm:flex-row gap-2">
                          <input
                            type="text"
                            aria-label={`Decision reason for ${app.businessName}`}
                            value={kycReasonMap[app.id] ?? ''}
                            onChange={(e) =>
                              setKycReasonMap((prev) => ({ ...prev, [app.id]: e.target.value }))
                            }
                            placeholder={
                              lang === 'am'
                                ? 'የውሳኔ ምክንያት ያስገቡ (ለኦዲት መዝገብ)...'
                                : 'Enter decision reason for audit log...'
                            }
                            className="flex-1 rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-950 px-3 py-1.5 text-xs"
                          />
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => handleKycDecision(app.id, 'approved')}
                              className="px-3 py-1.5 rounded-md bg-[var(--brand-primary)] text-white text-xs font-medium whitespace-nowrap"
                            >
                              {lang === 'am' ? 'አጽድቅ' : 'Approve'}
                            </button>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => handleKycDecision(app.id, 'rejected')}
                              className="px-3 py-1.5 rounded-md border border-red-300 text-red-700 dark:border-red-800 dark:text-red-300 text-xs font-medium whitespace-nowrap"
                            >
                              {lang === 'am' ? 'ውድቅ አድርግ' : 'Reject'}
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {adminTab === 'users' && (
              <div className="rounded-lg bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 p-5">
                <h2 className="text-base font-semibold mb-4">
                  {lang === 'am' ? 'ተጠቃሚዎች እና ባለብዙ ሚና RBAC ቁጥጥር' : 'Users & Multi-Role RBAC Management'}
                </h2>
                <div className="divide-y divide-neutral-200 dark:divide-neutral-800">
                  {(adminData?.users ?? []).map((u) => (
                    <div key={u.id} className="py-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                      <div>
                        <div className="text-sm font-medium">{u.fullName}</div>
                        <div className="text-xs text-neutral-500 flex flex-wrap items-center gap-2 mt-0.5">
                          <span>{u.email || u.phone || u.uid}</span>
                          <span aria-hidden="true">·</span>
                          <span>Status: {u.status}</span>
                          <span aria-hidden="true">·</span>
                          <span>
                            Roles: {u.roles.map((r) => `${r.role}(${r.status})`).join(', ')}
                          </span>
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <input
                          type="text"
                          aria-label={`Status reason for ${u.fullName}`}
                          value={userReasonMap[u.id] ?? ''}
                          onChange={(e) =>
                            setUserReasonMap((prev) => ({ ...prev, [u.id]: e.target.value }))
                          }
                          placeholder={lang === 'am' ? 'ምክንያት...' : 'Reason...'}
                          className="w-36 rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-950 px-2.5 py-1.5 text-xs"
                        />
                        <select
                          aria-label={`Grant role to ${u.fullName}`}
                          defaultValue=""
                          onChange={(e) => {
                            if (e.target.value) {
                              handleAssignRole(u.id, e.target.value as AppRole);
                              e.target.value = '';
                            }
                          }}
                          className="rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-950 px-2.5 py-1.5 text-xs"
                        >
                          <option value="">{lang === 'am' ? '+ ሚና ስጥ' : '+ Grant Role'}</option>
                          {ALL_ROLES.map((r) => (
                            <option key={r} value={r}>
                              {r}
                            </option>
                          ))}
                        </select>
                        {u.status === 'active' ? (
                          <button
                            type="button"
                            onClick={() => handleUserStatus(u.id, 'suspended')}
                            className="px-3 py-1.5 rounded-md border border-red-300 text-red-700 dark:border-red-800 dark:text-red-300 text-xs font-medium"
                          >
                            {lang === 'am' ? 'አግድ' : 'Suspend'}
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleUserStatus(u.id, 'active')}
                            className="px-3 py-1.5 rounded-md bg-[var(--brand-primary)] text-white text-xs font-medium"
                          >
                            {lang === 'am' ? 'አንቃ' : 'Activate'}
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {adminTab === 'locations' && (
              <AdminLocationsPanel
                token={token}
                lang={lang}
                locations={adminData?.locations ?? locations}
                onLocationsUpdated={async () => {
                  await loadAdminOverview();
                  onLocationsChanged();
                }}
                onFeedback={(fb) => setFeedback(fb)}
              />
            )}

            {adminTab === 'branding' && (
              <form
                onSubmit={handleSaveBranding}
                className="rounded-lg bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 p-5 space-y-4"
              >
                <h2 className="text-base font-semibold">
                  {lang === 'am' ? 'የመድረኩ ስም፣ ቀለም እና ነባሪ ቋንቋ (Admin Theme System)' : 'Platform Branding & Theme System'}
                </h2>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="brand-name-am" className="block text-xs font-medium mb-1">
                      {lang === 'am' ? 'የገበያው ስም (አማርኛ)' : 'Marketplace Name (Amharic)'}
                    </label>
                    <input
                      id="brand-name-am"
                      type="text"
                      value={brandDraft.siteNameAm}
                      onChange={(e) => setBrandDraft({ ...brandDraft, siteNameAm: e.target.value })}
                      className="w-full rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-950 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label htmlFor="brand-name-en" className="block text-xs font-medium mb-1">
                      {lang === 'am' ? 'የገበያው ስም (English)' : 'Marketplace Name (English)'}
                    </label>
                    <input
                      id="brand-name-en"
                      type="text"
                      value={brandDraft.siteNameEn}
                      onChange={(e) => setBrandDraft({ ...brandDraft, siteNameEn: e.target.value })}
                      className="w-full rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-950 px-3 py-2 text-sm"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                  <div>
                    <label htmlFor="brand-primary" className="block text-xs font-medium mb-1">
                      {lang === 'am' ? 'ዋና ቀለም (ቡና ቅጠል)' : 'Primary Color'}
                    </label>
                    <input
                      id="brand-primary"
                      type="color"
                      value={brandDraft.primaryColor}
                      onChange={(e) => setBrandDraft({ ...brandDraft, primaryColor: e.target.value })}
                      className="h-10 w-full rounded border border-neutral-300 cursor-pointer"
                    />
                  </div>
                  <div>
                    <label htmlFor="brand-accent" className="block text-xs font-medium mb-1">
                      {lang === 'am' ? 'ወርቃማ ማድመቂያ' : 'Gold Accent'}
                    </label>
                    <input
                      id="brand-accent"
                      type="color"
                      value={brandDraft.accentColor}
                      onChange={(e) => setBrandDraft({ ...brandDraft, accentColor: e.target.value })}
                      className="h-10 w-full rounded border border-neutral-300 cursor-pointer"
                    />
                  </div>
                  <div>
                    <label htmlFor="brand-surface" className="block text-xs font-medium mb-1">
                      {lang === 'am' ? 'ሞቃት ክሬም' : 'Warm Canvas'}
                    </label>
                    <input
                      id="brand-surface"
                      type="color"
                      value={brandDraft.surfaceColor}
                      onChange={(e) => setBrandDraft({ ...brandDraft, surfaceColor: e.target.value })}
                      className="h-10 w-full rounded border border-neutral-300 cursor-pointer"
                    />
                  </div>
                  <div>
                    <label htmlFor="brand-lang" className="block text-xs font-medium mb-1">
                      {lang === 'am' ? 'ነባሪ ቋንቋ' : 'Default Language'}
                    </label>
                    <select
                      id="brand-lang"
                      value={brandDraft.defaultLanguage}
                      onChange={(e) =>
                        setBrandDraft({
                          ...brandDraft,
                          defaultLanguage: e.target.value === 'en' ? 'en' : 'am',
                        })
                      }
                      className="w-full h-10 rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-950 px-2 text-sm"
                    >
                      <option value="am">አማርኛ (Amharic)</option>
                      <option value="en">English</option>
                    </select>
                  </div>
                </div>

                <label className="flex items-center gap-2 text-xs">
                  <input
                    type="checkbox"
                    checked={brandDraft.requireEmailOnRegister}
                    onChange={(e) =>
                      setBrandDraft({ ...brandDraft, requireEmailOnRegister: e.target.checked })
                    }
                  />
                  <span>
                    {lang === 'am'
                      ? 'በምዝገባ ወቅት ኢሜይል አስገዳጅ ይሁን'
                      : 'Require email address during registration'}
                  </span>
                </label>

                <button
                  type="submit"
                  disabled={busy}
                  className="rounded-md bg-[var(--brand-primary)] text-white px-5 py-2 text-sm font-medium"
                >
                  {lang === 'am' ? 'ብራንድ እና ቀለም አስቀምጥ' : 'Save Theme & Branding'}
                </button>
              </form>
            )}

            {adminTab === 'audit' && (
              <div className="space-y-5">
                <div className="rounded-lg bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 p-5">
                  <h2 className="text-base font-semibold mb-2">
                    {lang === 'am'
                      ? 'የኢትዮጵያ ህግ እና ደንብ ተገዢነት ዝርዝር (ከህግ ባለሙያ ጋር የሚረጋገጥ)'
                      : 'Ethiopian Regulatory Compliance Checklist (Requires Legal Counsel Review)'}
                  </h2>
                  <div className="divide-y divide-neutral-200 dark:divide-neutral-800 mt-3">
                    {complianceChecklist.map((c) => (
                      <div key={c.id} className="py-3 flex items-center justify-between gap-4 text-xs">
                        <div>
                          <div className="font-medium">{lang === 'am' ? c.titleAm : c.titleEn}</div>
                          <div className="text-neutral-500 mt-0.5">
                            {lang === 'am' ? c.authorityAm : c.authorityEn}
                          </div>
                        </div>
                        <span className="font-mono text-amber-700 dark:text-amber-400 whitespace-nowrap">
                          {c.status === 'configured_in_app'
                            ? lang === 'am'
                              ? 'በሲስተም ተዋቅሯል'
                              : 'System Enforced'
                            : lang === 'am'
                            ? 'የህግ ማረጋገጫ ይጠብቃል'
                            : 'Legal Review Required'}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {(adminTab === 'payments' ||
              adminTab === 'packages' ||
              adminTab === 'payouts' ||
              adminTab === 'ads' ||
              adminTab === 'support') && (
              <AdminOpsPanels
                tab={adminTab}
                token={token}
                lang={lang}
                onFeedback={(fb) => setFeedback(fb)}
                onRefreshOverview={loadAdminOverview}
              />
            )}
          </div>
        </div>
      ) : (
            <div className="mt-6 space-y-6">
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
                {/* Left Column: Ethiopian Profile & Preferences */}
                <form
                  onSubmit={handleSaveProfile}
                  className="rounded-lg bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 p-5 space-y-4"
                >
                  <div className="flex items-center gap-2">
                    <Globe2 className="w-4 h-4 text-[var(--brand-primary)] dark:text-emerald-400" aria-hidden="true" />
                    <h2 className="text-base font-semibold">
                      {lang === 'am' ? 'መገለጫ እና የኢትዮጵያ አድራሻ' : 'Profile & Ethiopian Address'}
                    </h2>
                  </div>

                  <div>
                    <label htmlFor="prof-name" className="block text-xs font-medium mb-1">
                      {t.authFullName}
                    </label>
                    <input
                      id="prof-name"
                      type="text"
                      value={profileName}
                      onChange={(e) => setProfileName(e.target.value)}
                      className="w-full rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-950 px-3 py-2 text-sm"
                    />
                  </div>

                  <div>
                    <label htmlFor="prof-loc" className="block text-xs font-medium mb-1">
                      {t.authRegionCity}
                    </label>
                    <select
                      id="prof-loc"
                      value={profileLocId}
                      onChange={(e) => setProfileLocId(Number(e.target.value))}
                      className="w-full rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-950 px-3 py-2 text-sm"
                    >
                      {locations.map((loc) => (
                        <option key={loc.id} value={loc.id}>
                          {lang === 'am' ? `${loc.regionAm} — ${loc.cityAm}` : `${loc.regionEn} — ${loc.cityEn}`}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="grid grid-cols-3 gap-2">
                    <div>
                      <label htmlFor="prof-sub" className="block text-xs font-medium mb-1">
                        {t.authSubCity}
                      </label>
                      <input
                        id="prof-sub"
                        type="text"
                        value={profileSubCity}
                        onChange={(e) => setProfileSubCity(e.target.value)}
                        className="w-full rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-950 px-3 py-2 text-sm"
                      />
                    </div>
                    <div>
                      <label htmlFor="prof-woreda" className="block text-xs font-medium mb-1">
                        {t.authWoreda}
                      </label>
                      <input
                        id="prof-woreda"
                        type="text"
                        value={profileWoreda}
                        onChange={(e) => setProfileWoreda(e.target.value)}
                        className="w-full rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-950 px-3 py-2 text-sm"
                      />
                    </div>
                    <div>
                      <label htmlFor="prof-kebele" className="block text-xs font-medium mb-1">
                        {t.authKebele}
                      </label>
                      <input
                        id="prof-kebele"
                        type="text"
                        value={profileKebele}
                        onChange={(e) => setProfileKebele(e.target.value)}
                        className="w-full rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-950 px-3 py-2 text-sm"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={busy}
                    className="rounded-md bg-[var(--brand-primary)] text-white px-4 py-2 text-xs font-medium"
                  >
                    {lang === 'am' ? 'መገለጫ አስቀምጥ' : 'Save Profile'}
                  </button>
                </form>

                {/* Right Column: Strict KYC & Full Listing Composer */}
                <div className="space-y-6">
                  {pendingOrActiveBusinessRole && (
                    <div className="rounded-lg bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 p-5 space-y-4">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          {pendingOrActiveBusinessRole === 'landlord' ? (
                            <Building2 className="w-4 h-4 text-[var(--brand-primary)]" aria-hidden="true" />
                          ) : (
                            <Store className="w-4 h-4 text-[var(--brand-primary)]" aria-hidden="true" />
                          )}
                          <h2 className="text-base font-semibold">
                            {lang === 'am' ? 'ምርት / ዲጂታል / ኪራይ ማስገቢያ (Strict KYC)' : 'Listing Composer (Strict KYC)'}
                          </h2>
                        </div>
                        <span
                          className={`text-xs font-medium ${
                            gate.allowed
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : 'text-amber-700 dark:text-amber-400'
                          }`}
                        >
                          {gate.allowed ? t.publishedBadge : t.draftOnlyBadge}
                        </span>
                      </div>

                      <div className="rounded-md border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-950 p-3 text-xs">
                        {lang === 'am' ? gate.reasonAm : gate.reasonEn}
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <select
                          value={user.activeRole === 'landlord' ? 'rental' : draftType}
                          onChange={(e) => setDraftType(e.target.value as 'product' | 'digital' | 'rental')}
                          aria-label="Listing type"
                          className="rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-950 px-3 py-2 text-sm"
                        >
                          <option value="product">{lang === 'am' ? 'መደበኛ ምርት (Product)' : 'Physical Product'}</option>
                          <option value="digital">{lang === 'am' ? 'ዲጂታል ምርት (Digital)' : 'Digital Product'}</option>
                          <option value="rental">{lang === 'am' ? 'ኪራይ (Rental)' : 'Rental Asset'}</option>
                        </select>
                        <input
                          type="text"
                          value={draftCategory}
                          onChange={(e) => setDraftCategory(e.target.value)}
                          placeholder="Category"
                          aria-label="Listing category"
                          className="rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-950 px-3 py-2 text-sm"
                        />
                        <input
                          type="text"
                          value={draftTitleAm}
                          onChange={(e) => setDraftTitleAm(e.target.value)}
                          placeholder={lang === 'am' ? 'ርዕስ (አማርኛ)' : 'Title (Amharic)'}
                          aria-label="Listing title Amharic"
                          className="rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-950 px-3 py-2 text-sm"
                        />
                        <input
                          type="text"
                          value={draftTitleEn}
                          onChange={(e) => setDraftTitleEn(e.target.value)}
                          placeholder={lang === 'am' ? 'ርዕስ (English)' : 'Title (English)'}
                          aria-label="Listing title English"
                          className="rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-950 px-3 py-2 text-sm"
                        />
                        <input
                          type="number"
                          min={1}
                          value={draftPrice}
                          onChange={(e) => setDraftPrice(e.target.value)}
                          placeholder="Price (ETB)"
                          aria-label="Price in ETB"
                          className="rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-950 px-3 py-2 text-sm font-mono tabular-nums"
                        />
                        <select
                          value={draftCity}
                          onChange={(e) => setDraftCity(e.target.value)}
                          aria-label="Listing city"
                          className="rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-950 px-3 py-2 text-sm"
                        >
                          {locations.map((l) => (
                            <option key={l.id} value={l.cityEn}>
                              {lang === 'am' ? l.cityAm : l.cityEn}
                            </option>
                          ))}
                        </select>
                        <input
                          type="text"
                          value={draftSubCity}
                          onChange={(e) => setDraftSubCity(e.target.value)}
                          placeholder={lang === 'am' ? 'ክፍለ ከተማ (ለምሳሌ Bole)' : 'Sub-City (e.g. Bole)'}
                          aria-label="Sub-City"
                          className="rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-950 px-3 py-2 text-sm"
                        />
                        <input
                          type="text"
                          value={draftNeighborhood}
                          onChange={(e) => setDraftNeighborhood(e.target.value)}
                          placeholder={lang === 'am' ? 'ሰፈር (ለምሳሌ CMC / Sarbet)' : 'Neighborhood (e.g. CMC)'}
                          aria-label="Neighborhood"
                          className="rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-950 px-3 py-2 text-sm"
                        />
                        <input
                          type="text"
                          value={draftSku}
                          onChange={(e) => setDraftSku(e.target.value)}
                          placeholder="SKU (optional)"
                          aria-label="SKU"
                          className="rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-950 px-3 py-2 text-sm font-mono"
                        />
                        <div className="grid grid-cols-2 gap-2">
                          <select
                            value={draftCondition}
                            onChange={(e) => setDraftCondition(e.target.value as 'new' | 'used' | 'refurbished')}
                            aria-label="Condition"
                            className="rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-950 px-2 py-2 text-xs"
                          >
                            <option value="new">New</option>
                            <option value="used">Used</option>
                            <option value="refurbished">Refurbished</option>
                          </select>
                          <input
                            type="number"
                            min={1}
                            value={draftStock}
                            onChange={(e) => setDraftStock(e.target.value)}
                            placeholder="Stock"
                            aria-label="Stock quantity"
                            className="rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-950 px-2 py-2 text-xs font-mono"
                          />
                        </div>
                        {draftType === 'digital' && (
                          <input
                            type="text"
                            value={draftDigitalFile}
                            onChange={(e) => setDraftDigitalFile(e.target.value)}
                            placeholder="Digital File Name (e.g. guide.pdf)"
                            className="sm:col-span-2 rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-950 px-3 py-2 text-xs font-mono"
                          />
                        )}
                        {(draftType === 'rental' || user.activeRole === 'landlord') && (
                          <>
                            <select
                              value={draftRentalPeriod}
                              onChange={(e) => setDraftRentalPeriod(e.target.value as 'day' | 'week' | 'month' | 'year')}
                              aria-label="Rental period"
                              className="rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-950 px-3 py-2 text-xs"
                            >
                              <option value="day">Per Day</option>
                              <option value="week">Per Week</option>
                              <option value="month">Per Month</option>
                              <option value="year">Per Year</option>
                            </select>
                            <input
                              type="number"
                              min={0}
                              value={draftDeposit}
                              onChange={(e) => setDraftDeposit(e.target.value)}
                              placeholder="Deposit (ETB)"
                              className="rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-950 px-3 py-2 text-xs font-mono"
                            />
                          </>
                        )}
                        <input
                          type="number"
                          min={0}
                          max={30}
                          value={draftAffPct}
                          onChange={(e) => setDraftAffPct(e.target.value)}
                          placeholder="Affiliate % (0-30)"
                          aria-label="Affiliate commission percent"
                          className="sm:col-span-2 rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-950 px-3 py-2 text-xs font-mono"
                        />
                      </div>

                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          disabled={busy || !draftTitleAm.trim()}
                          onClick={() => handleCreateListing(false)}
                          className="rounded-md border border-neutral-300 dark:border-neutral-700 px-4 py-2 text-xs font-medium hover:bg-neutral-100 dark:hover:bg-neutral-800"
                        >
                          {t.saveDraftBtn}
                        </button>
                        <button
                          type="button"
                          disabled={busy || !draftTitleAm.trim()}
                          onClick={() => handleCreateListing(true)}
                          className="rounded-md bg-[var(--brand-primary)] text-white px-4 py-2 text-xs font-medium"
                        >
                          {t.publishLiveBtn}
                        </button>
                      </div>

                      {myListings.length > 0 && (
                        <div className="pt-3 border-t border-neutral-200 dark:border-neutral-800 space-y-2">
                          <div className="text-xs font-semibold text-neutral-500">
                            {lang === 'am' ? 'የእርስዎ ዝርዝሮች' : 'Your Listings'}
                          </div>
                          {myListings.map((item) => (
                            <div key={item.id} className="flex items-center justify-between gap-2 text-xs py-1.5">
                              <span>{lang === 'am' ? item.titleAm : item.titleEn}</span>
                              <div className="flex items-center gap-2 font-mono tabular-nums">
                                <span>
                                  {formatEtb(item.priceEtb, lang)} · {item.status.toUpperCase()}
                                </span>
                                {item.status === 'draft' && gate.allowed && (
                                  <button
                                    type="button"
                                    disabled={busy}
                                    onClick={() => handlePublishExistingDraft(item.id)}
                                    className="px-2 py-0.5 rounded bg-[var(--brand-primary)] text-white text-[11px]"
                                  >
                                    {t.publishLiveBtn}
                                  </button>
                                )}
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  {/* KYC Application Submission / Status Card */}
                  <form
                    onSubmit={handleSubmitKyc}
                    className="rounded-lg bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 p-5 space-y-3"
                  >
                    <div className="flex items-center gap-2">
                      <ShieldCheck className="w-4 h-4 text-[var(--brand-primary)]" aria-hidden="true" />
                      <h2 className="text-base font-semibold">
                        {lang === 'am' ? 'የንግድ ማረጋገጫ (KYC) ማመልከቻ' : 'Business KYC Verification'}
                      </h2>
                    </div>

                    {(user.kycApplications ?? []).length > 0 && (
                      <div className="space-y-1.5">
                        {user.kycApplications!.map((k) => (
                          <div
                            key={k.id}
                            className="rounded border border-neutral-200 dark:border-neutral-800 px-3 py-2 text-xs flex items-center justify-between gap-2"
                          >
                            <span>
                              {k.businessName} ({k.roleType})
                            </span>
                            <span className="font-mono font-semibold">{k.status.toUpperCase()}</span>
                          </div>
                        ))}
                      </div>
                    )}

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <select
                        value={kycRoleType}
                        onChange={(e) => setKycRoleType(e.target.value as 'vendor' | 'landlord' | 'advertiser')}
                        aria-label="KYC role type"
                        className="rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-950 px-3 py-2 text-sm"
                      >
                        <option value="vendor">{lang === 'am' ? 'ሻጭ (Vendor)' : 'Vendor'}</option>
                        <option value="landlord">{lang === 'am' ? 'አከራይ (Landlord)' : 'Landlord'}</option>
                        <option value="advertiser">{lang === 'am' ? 'አስታዋቂ (Advertiser)' : 'Advertiser'}</option>
                      </select>
                      <input
                        type="text"
                        required
                        value={kycBizName}
                        onChange={(e) => setKycBizName(e.target.value)}
                        placeholder={t.authBusinessName}
                        aria-label="KYC Business Name"
                        className="rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-950 px-3 py-2 text-sm"
                      />
                      <input
                        type="text"
                        required
                        value={kycLicense}
                        onChange={(e) => setKycLicense(e.target.value)}
                        placeholder={t.authTradeLicense}
                        aria-label="Trade License"
                        className="rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-950 px-3 py-2 text-sm"
                      />
                      <input
                        type="text"
                        value={kycTin}
                        onChange={(e) => setKycTin(e.target.value)}
                        placeholder={t.authTinNumber}
                        aria-label="TIN Number"
                        className="rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-950 px-3 py-2 text-sm"
                      />
                    </div>
                    <input
                      type="text"
                      value={kycFayda}
                      onChange={(e) => setKycFayda(e.target.value)}
                      placeholder={lang === 'am' ? 'የብሔራዊ መታወቂያ (Fayda Ref)' : 'National ID / Fayda Reference'}
                      aria-label="National ID reference"
                      className="w-full rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-950 px-3 py-2 text-sm"
                    />
                    <button
                      type="submit"
                      disabled={busy}
                      className="inline-flex items-center gap-2 rounded-md bg-[var(--brand-primary)] text-white px-4 py-2 text-xs font-medium"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                      {lang === 'am' ? 'KYC ለግምገማ ላክ' : 'Submit KYC for Admin Review'}
                    </button>
                  </form>
                </div>
              </div>

              <CustomerWorkspacePanels
                token={token}
                lang={lang}
                calendar={calendar}
                onFeedback={(fb) => setFeedback(fb)}
                onSelectListing={onSelectListing}
              />

              <BusinessWorkspacePanels
                token={token}
                user={user}
                lang={lang}
                locations={locations}
                onFeedback={(fb) => setFeedback(fb)}
              />
            </div>
          )}
    </section>
  );
};
