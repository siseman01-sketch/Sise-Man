import 'dotenv/config';
import crypto from 'node:crypto';
import http from 'node:http';
import path from 'node:path';
import express from 'express';
import { createServer as createViteServer } from 'vite';
import { and, count, desc, eq, isNull } from 'drizzle-orm';
import { db } from './src/db/index.ts';
import {
  adCampaigns,
  auditLogs,
  kycApplications,
  listings,
  locations,
  otpChallenges,
  packages,
  payments,
  siteSettings,
  subscriptions,
  supportTickets,
  userRoles,
  users,
} from './src/db/schema.ts';
import { canPublishWithinSubscriptionLimit } from './src/lib/ecosystem.ts';
import {
  DEFAULT_BRANDING,
  DEFAULT_COMPLIANCE,
  ensureSeedData,
} from './src/db/seed.ts';
import { getUserWithRolesAndKyc, writeAuditLog } from './src/db/users.ts';
import {
  generateOtpCode,
  hashOtp,
  hashPassword,
  signSessionToken,
  verifyPassword,
} from './src/lib/authCrypto.ts';
import { sendOtpSms } from './src/lib/smsAdapter.ts';
import { rankListingsByLocation } from './src/lib/cityRanking.ts';
import {
  ETHIOPIA_LOCATION_CATALOG,
  autoFillEthiopianLocation,
  buildLocationSignature,
  findMissingCatalogLocations,
} from './src/lib/ethiopianLocationsCatalog.ts';
import {
  ALL_ROLES,
  type AppRole,
  type KycStatus,
  type UserAccountStatus,
  canSwitchRole,
  evaluatePublishGate,
} from './src/lib/rbac.ts';
import {
  type AuthRequest,
  optionalAuth,
  requireAuth,
  requirePermission,
} from './src/middleware/auth.ts';
import { createMarketplaceRouter } from './src/routes/marketplaceRoutes.ts';

const PORT = 3000;

// Simple in-memory rate limiter for auth & write routes
const rateBuckets = new Map<string, { count: number; resetAt: number }>();
function rateLimit(maxHits: number, windowMs: number) {
  return (req: express.Request, res: express.Response, next: express.NextFunction) => {
    const key = `${req.ip || 'unknown'}:${req.path}`;
    const now = Date.now();
    const bucket = rateBuckets.get(key);
    if (!bucket || bucket.resetAt < now) {
      rateBuckets.set(key, { count: 1, resetAt: now + windowMs });
      return next();
    }
    if (bucket.count >= maxHits) {
      return res.status(429).json({ error: 'Too many requests. Please wait a moment.' });
    }
    bucket.count += 1;
    next();
  };
}

function sanitizeText(input: unknown, maxLen = 200): string {
  if (typeof input !== 'string') return '';
  return input.trim().slice(0, maxLen);
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '1mb' }));

  // Ensure DB seed data lazily on first API access
  app.use('/api', async (_req, res, next) => {
    try {
      await ensureSeedData();
      next();
    } catch (error) {
      console.error('Seed/DB initialization error:', error);
      res.status(503).json({ error: 'Database service temporarily unavailable.' });
    }
  });

  // SEO endpoints
  app.get('/robots.txt', (_req, res) => {
    res.type('text/plain').send('User-agent: *\nAllow: /\nDisallow: /api/\nSitemap: /sitemap.xml\n');
  });

  app.get('/sitemap.xml', async (_req, res) => {
    const baseUrl = process.env.APP_URL || 'http://localhost:3000';
    res.type('application/xml').send(
      `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n  <url><loc>${baseUrl}/</loc><changefreq>daily</changefreq><priority>1.0</priority></url>\n</urlset>`
    );
  });

  // 1. Public Bootstrap (Branding, Locations, Compliance, Initial Ranked Feed)
  app.get('/api/bootstrap', optionalAuth, async (req: AuthRequest, res) => {
    try {
      const [brandingRow] = await db
        .select()
        .from(siteSettings)
        .where(eq(siteSettings.key, 'branding'));
      const [complianceRow] = await db
        .select()
        .from(siteSettings)
        .where(eq(siteSettings.key, 'compliance'));
      const activeLocations = await db
        .select()
        .from(locations)
        .where(eq(locations.isActive, true))
        .orderBy(locations.sortOrder);

      const superAdmins = await db
        .select({ id: userRoles.id })
        .from(userRoles)
        .where(eq(userRoles.role, 'super_admin'));

      const publishedListings = await db
        .select()
        .from(listings)
        .where(eq(listings.status, 'published'))
        .orderBy(desc(listings.createdAt));

      const city = sanitizeText(req.query.city, 80) || 'Addis Ababa';
      const region = sanitizeText(req.query.region, 80) || 'Addis Ababa';
      const ranked = rankListingsByLocation(publishedListings, {
        selectedCity: city,
        selectedRegion: region,
        includeNational: req.query.includeNational !== 'false',
      });

      res.json({
        branding: brandingRow?.valueJson ?? DEFAULT_BRANDING,
        complianceChecklist: complianceRow?.valueJson ?? DEFAULT_COMPLIANCE,
        locations: activeLocations,
        listings: ranked,
        hasClaimedSuperAdmin: superAdmins.length > 0,
        serverUtcNow: new Date().toISOString(),
        currentUser: req.authUser ?? null,
      });
    } catch (error) {
      console.error('Bootstrap failed:', error);
      res.status(500).json({ error: 'Failed to load marketplace configuration.' });
    }
  });

  // 2. City-First Ranked Public Listings
  app.get('/api/listings', async (req, res) => {
    try {
      const city = sanitizeText(req.query.city, 80);
      const region = sanitizeText(req.query.region, 80);
      const query = sanitizeText(req.query.q, 120);
      const type = sanitizeText(req.query.type, 30) || 'all';
      const includeNational = req.query.includeNational !== 'false';

      const published = await db
        .select()
        .from(listings)
        .where(eq(listings.status, 'published'))
        .orderBy(desc(listings.createdAt));

      const ranked = rankListingsByLocation(published, {
        selectedCity: city,
        selectedRegion: region,
        includeNational,
        searchQuery: query,
        listingType: type,
      });

      res.json({ items: ranked });
    } catch (error) {
      console.error('Listings query failed:', error);
      res.status(500).json({ error: 'Failed to fetch listings.' });
    }
  });

  // 3. Email/Password Registration with Ethiopian Address + Optional Seller/Landlord/Advertiser KYC
  app.post('/api/auth/register', rateLimit(20, 60_000), async (req, res) => {
    try {
      const fullName = sanitizeText(req.body.fullName, 120);
      const phone = sanitizeText(req.body.phone, 30);
      const email = sanitizeText(req.body.email, 160).toLowerCase() || null;
      const password = typeof req.body.password === 'string' ? req.body.password : '';
      const preferredLanguage = req.body.preferredLanguage === 'en' ? 'en' : 'am';
      const locationId = Number(req.body.locationId) || null;
      const subCity = sanitizeText(req.body.subCity, 80) || null;
      const woreda = sanitizeText(req.body.woreda, 60) || null;
      const kebele = sanitizeText(req.body.kebele, 40) || null;
      const requestedRole = sanitizeText(req.body.requestedRole, 30) as AppRole;
      const businessName = sanitizeText(req.body.businessName, 140);
      const tradeLicenseNumber = sanitizeText(req.body.tradeLicenseNumber, 80);
      const tinNumber = sanitizeText(req.body.tinNumber, 40);

      if (!fullName || !phone || password.length < 6) {
        return res.status(400).json({
          error: 'Full name, phone number, and a password of at least 6 characters are required.',
        });
      }

      if (email) {
        const existingEmail = await db.select().from(users).where(eq(users.email, email));
        if (existingEmail.length > 0) {
          return res.status(409).json({ error: 'An account with this email already exists.' });
        }
      }

      const existingPhone = await db.select().from(users).where(eq(users.phone, phone));
      if (existingPhone.length > 0) {
        return res.status(409).json({ error: 'An account with this phone number already exists.' });
      }

      const uid = `local:${crypto.randomUUID()}`;
      const passwordHash = hashPassword(password);

      const [created] = await db
        .insert(users)
        .values({
          uid,
          email,
          phone,
          passwordHash,
          fullName,
          preferredLanguage,
          preferredCalendar: 'ec',
          locationId,
          subCity,
          woreda,
          kebele,
          status: 'active',
          activeRole: 'customer',
        })
        .returning();

      await db.insert(userRoles).values({
        userId: created.id,
        role: 'customer',
        status: 'active',
      });

      // Strict KYC: requested business role starts as pending until Admin approves!
      if (
        requestedRole === 'vendor' ||
        requestedRole === 'landlord' ||
        requestedRole === 'advertiser'
      ) {
        await db.insert(userRoles).values({
          userId: created.id,
          role: requestedRole,
          status: 'pending',
        });

        await db.insert(kycApplications).values({
          userId: created.id,
          roleType: requestedRole,
          businessName: businessName || fullName,
          tradeLicenseNumber: tradeLicenseNumber || null,
          tinNumber: tinNumber || null,
          documentSummary: 'Submitted during onboarding; awaiting Admin review.',
          status: 'pending',
        });
      } else if (requestedRole === 'affiliate') {
        await db.insert(userRoles).values({
          userId: created.id,
          role: 'affiliate',
          status: 'active',
        });
      }

      await writeAuditLog({
        actorUserId: created.id,
        actorEmail: email || phone,
        action: 'user.registered',
        targetType: 'user',
        targetId: String(created.id),
        metadata: { requestedRole: requestedRole || 'customer' },
      });

      const token = signSessionToken(created.uid, created.id);
      const profile = await getUserWithRolesAndKyc(created.id);
      res.status(201).json({ token, user: profile });
    } catch (error) {
      console.error('Register error:', error);
      res.status(500).json({ error: 'Registration failed.' });
    }
  });

  // 4. Email or Phone + Password Login
  app.post('/api/auth/login', rateLimit(20, 60_000), async (req, res) => {
    try {
      const identifier = sanitizeText(req.body.identifier, 160);
      const password = typeof req.body.password === 'string' ? req.body.password : '';

      if (!identifier || !password) {
        return res.status(400).json({ error: 'Email/phone and password are required.' });
      }

      const isEmail = identifier.includes('@');
      const [found] = await db
        .select()
        .from(users)
        .where(
          isEmail
            ? eq(users.email, identifier.toLowerCase())
            : eq(users.phone, identifier)
        );

      if (!found || !found.passwordHash || !verifyPassword(password, found.passwordHash)) {
        return res.status(401).json({ error: 'Invalid credentials.' });
      }

      if (found.status === 'suspended' || found.status === 'rejected') {
        return res.status(403).json({
          error: `Account ${found.status}: ${found.statusReason || 'Please contact support.'}`,
        });
      }

      const token = signSessionToken(found.uid, found.id);
      const profile = await getUserWithRolesAndKyc(found.id);
      res.json({ token, user: profile });
    } catch (error) {
      console.error('Login error:', error);
      res.status(500).json({ error: 'Sign-in failed.' });
    }
  });

  // 5. Phone OTP Request & Verification (SMS Adapter)
  app.post('/api/auth/otp/request', rateLimit(10, 60_000), async (req, res) => {
    try {
      const phone = sanitizeText(req.body.phone, 30);
      const lang = req.body.lang === 'en' ? 'en' : 'am';
      if (!phone || phone.length < 9) {
        return res.status(400).json({ error: 'Valid Ethiopian phone number is required.' });
      }

      const code = generateOtpCode();
      const codeHash = hashOtp(phone, code);
      const expiresAt = new Date(Date.now() + 5 * 60 * 1000);

      await db.insert(otpChallenges).values({
        phone,
        codeHash,
        purpose: 'login',
        expiresAt,
      });

      const smsResult = await sendOtpSms(phone, code, lang);
      res.json({
        sent: smsResult.delivered,
        mode: smsResult.mode,
        providerName: smsResult.providerName,
        sandboxCode: smsResult.mode === 'sandbox' ? smsResult.sandboxCode : undefined,
      });
    } catch (error) {
      console.error('OTP request error:', error);
      res.status(500).json({ error: 'Failed to send OTP.' });
    }
  });

  app.post('/api/auth/otp/verify', rateLimit(15, 60_000), async (req, res) => {
    try {
      const phone = sanitizeText(req.body.phone, 30);
      const code = sanitizeText(req.body.code, 10);
      const fullName = sanitizeText(req.body.fullName, 120) || 'የስልክ ተጠቃሚ';

      if (!phone || !code) {
        return res.status(400).json({ error: 'Phone and OTP code are required.' });
      }

      const challenges = await db
        .select()
        .from(otpChallenges)
        .where(and(eq(otpChallenges.phone, phone), isNull(otpChallenges.consumedAt)))
        .orderBy(desc(otpChallenges.createdAt));

      const latest = challenges[0];
      if (!latest || latest.expiresAt < new Date() || latest.attempts >= 5) {
        return res.status(400).json({ error: 'OTP expired or too many attempts.' });
      }

      const expectedHash = hashOtp(phone, code);
      if (latest.codeHash !== expectedHash) {
        await db
          .update(otpChallenges)
          .set({ attempts: latest.attempts + 1 })
          .where(eq(otpChallenges.id, latest.id));
        return res.status(401).json({ error: 'Incorrect OTP code.' });
      }

      await db
        .update(otpChallenges)
        .set({ consumedAt: new Date() })
        .where(eq(otpChallenges.id, latest.id));

      let [user] = await db.select().from(users).where(eq(users.phone, phone));
      if (!user) {
        const [inserted] = await db
          .insert(users)
          .values({
            uid: `phone:${crypto.randomUUID()}`,
            phone,
            fullName,
            preferredLanguage: 'am',
            preferredCalendar: 'ec',
            status: 'active',
            activeRole: 'customer',
          })
          .returning();
        user = inserted;
        await db.insert(userRoles).values({
          userId: user.id,
          role: 'customer',
          status: 'active',
        });
      }

      if (user.status === 'suspended' || user.status === 'rejected') {
        return res.status(403).json({
          error: `Account ${user.status}: ${user.statusReason || 'Please contact support.'}`,
        });
      }

      const token = signSessionToken(user.uid, user.id);
      const profile = await getUserWithRolesAndKyc(user.id);
      res.json({ token, user: profile });
    } catch (error) {
      console.error('OTP verify error:', error);
      res.status(500).json({ error: 'OTP verification failed.' });
    }
  });

  // 6. Password Reset Request (Adapter)
  app.post('/api/auth/password-reset/request', rateLimit(10, 60_000), async (req, res) => {
    const identifier = sanitizeText(req.body.identifier, 160);
    if (!identifier) {
      return res.status(400).json({ error: 'Email or phone is required.' });
    }
    res.json({
      accepted: true,
      mode: process.env.SMS_PROVIDER_URL ? 'live' : 'sandbox',
      messageAm: 'መለያው ካለ የይለፍ ቃል መቀየሪያ መመሪያ ተልኳል።',
      messageEn: 'If an account matches, password reset instructions have been queued.',
    });
  });

  // 7. One-time First-Run Super Admin Claim (locks permanently once claimed)
  app.post('/api/auth/claim-admin', requireAuth, async (req: AuthRequest, res) => {
    try {
      const existingAdmins = await db
        .select({ id: userRoles.id })
        .from(userRoles)
        .where(eq(userRoles.role, 'super_admin'));

      if (existingAdmins.length > 0) {
        return res.status(409).json({
          error: 'Super Admin has already been claimed. Ask an existing Super Admin for role access.',
        });
      }

      const userId = req.authUser!.id;
      await db
        .insert(userRoles)
        .values([
          { userId, role: 'super_admin', status: 'active', grantedBy: userId },
          { userId, role: 'admin', status: 'active', grantedBy: userId },
        ])
        .onConflictDoUpdate({
          target: [userRoles.userId, userRoles.role],
          set: { status: 'active' },
        });

      await db
        .update(users)
        .set({ activeRole: 'super_admin', updatedAt: new Date() })
        .where(eq(users.id, userId));

      await writeAuditLog({
        actorUserId: userId,
        actorEmail: req.authUser!.email || req.authUser!.phone,
        action: 'admin.first_run_claimed',
        targetType: 'user',
        targetId: String(userId),
        reason: 'Initial Super Admin claimed during Phase 1 setup.',
      });

      const updated = await getUserWithRolesAndKyc(userId);
      res.json({ user: updated });
    } catch (error) {
      console.error('Claim admin error:', error);
      res.status(500).json({ error: 'Failed to claim Super Admin.' });
    }
  });

  // 8. Authenticated User Profile, Preferences & Server-Validated Role Switcher
  app.get('/api/me', requireAuth, async (req: AuthRequest, res) => {
    const full = await getUserWithRolesAndKyc(req.authUser!.id);
    res.json({ user: full });
  });

  app.patch('/api/me', requireAuth, async (req: AuthRequest, res) => {
    try {
      const userId = req.authUser!.id;
      const updates: Record<string, unknown> = { updatedAt: new Date() };

      if (typeof req.body.fullName === 'string' && req.body.fullName.trim()) {
        updates.fullName = sanitizeText(req.body.fullName, 120);
      }
      if (req.body.preferredLanguage === 'am' || req.body.preferredLanguage === 'en') {
        updates.preferredLanguage = req.body.preferredLanguage;
      }
      if (req.body.preferredCalendar === 'ec' || req.body.preferredCalendar === 'gc') {
        updates.preferredCalendar = req.body.preferredCalendar;
      }
      if (req.body.locationId !== undefined) {
        updates.locationId = Number(req.body.locationId) || null;
      }
      if (typeof req.body.subCity === 'string') {
        updates.subCity = sanitizeText(req.body.subCity, 80);
      }
      if (typeof req.body.woreda === 'string') {
        updates.woreda = sanitizeText(req.body.woreda, 60);
      }
      if (typeof req.body.kebele === 'string') {
        updates.kebele = sanitizeText(req.body.kebele, 40);
      }

      await db.update(users).set(updates).where(eq(users.id, userId));
      const full = await getUserWithRolesAndKyc(userId);
      res.json({ user: full });
    } catch (error) {
      console.error('Profile update failed:', error);
      res.status(500).json({ error: 'Failed to update profile.' });
    }
  });

  app.post('/api/me/switch-role', requireAuth, async (req: AuthRequest, res) => {
    try {
      const targetRole = sanitizeText(req.body.role, 30) as AppRole;
      if (!ALL_ROLES.includes(targetRole)) {
        return res.status(400).json({ error: 'Invalid role.' });
      }
      if (!canSwitchRole(req.authUser!.roles, targetRole)) {
        return res.status(403).json({
          error: `Role "${targetRole}" is not active on your account (KYC approval may be pending).`,
        });
      }

      await db
        .update(users)
        .set({ activeRole: targetRole, updatedAt: new Date() })
        .where(eq(users.id, req.authUser!.id));

      const full = await getUserWithRolesAndKyc(req.authUser!.id);
      res.json({ user: full });
    } catch (error) {
      console.error('Switch role failed:', error);
      res.status(500).json({ error: 'Failed to switch role.' });
    }
  });

  // 9. KYC Submission & Strict Draft-Only Listings
  app.post('/api/kyc', requireAuth, async (req: AuthRequest, res) => {
    try {
      const roleType = sanitizeText(req.body.roleType, 30);
      if (roleType !== 'vendor' && roleType !== 'landlord' && roleType !== 'advertiser') {
        return res.status(400).json({ error: 'KYC roleType must be vendor, landlord, or advertiser.' });
      }

      const businessName = sanitizeText(req.body.businessName, 140);
      const tradeLicenseNumber = sanitizeText(req.body.tradeLicenseNumber, 80);
      const tinNumber = sanitizeText(req.body.tinNumber, 40);
      const nationalIdRef = sanitizeText(req.body.nationalIdRef, 60);
      const documentSummary = sanitizeText(req.body.documentSummary, 300);

      if (!businessName || !tradeLicenseNumber) {
        return res.status(400).json({ error: 'Business name and trade license number are required.' });
      }

      const userId = req.authUser!.id;

      await db
        .insert(userRoles)
        .values({ userId, role: roleType, status: 'pending' })
        .onConflictDoNothing();

      const [appRow] = await db
        .insert(kycApplications)
        .values({
          userId,
          roleType,
          businessName,
          tradeLicenseNumber,
          tinNumber: tinNumber || null,
          nationalIdRef: nationalIdRef || null,
          documentSummary: documentSummary || 'Submitted via Onboarding Console.',
          status: 'pending',
        })
        .returning();

      await writeAuditLog({
        actorUserId: userId,
        actorEmail: req.authUser!.email || req.authUser!.phone,
        action: 'kyc.submitted',
        targetType: 'kyc_application',
        targetId: String(appRow.id),
        metadata: { roleType, businessName },
      });

      const updatedUser = await getUserWithRolesAndKyc(userId);
      res.status(201).json({ application: appRow, user: updatedUser });
    } catch (error) {
      console.error('KYC submit failed:', error);
      res.status(500).json({ error: 'Failed to submit KYC application.' });
    }
  });

  app.get('/api/my-listings', requireAuth, async (req: AuthRequest, res) => {
    try {
      const rows = await db
        .select()
        .from(listings)
        .where(eq(listings.ownerId, req.authUser!.id))
        .orderBy(desc(listings.createdAt));
      res.json({ items: rows });
    } catch (error) {
      console.error('Fetch my listings failed:', error);
      res.status(500).json({ error: 'Failed to load your listings.' });
    }
  });

  app.post('/api/listings', requireAuth, async (req: AuthRequest, res) => {
    try {
      const user = req.authUser!;
      const listingType = sanitizeText(req.body.listingType, 20) || 'product';
      const titleAm = sanitizeText(req.body.titleAm, 160);
      const titleEn = sanitizeText(req.body.titleEn, 160) || titleAm;
      const descriptionAm = sanitizeText(req.body.descriptionAm, 600) || titleAm;
      const descriptionEn = sanitizeText(req.body.descriptionEn, 600) || titleEn;
      const category = sanitizeText(req.body.category, 80) || 'General';
      const condition = ['new', 'used', 'refurbished'].includes(req.body.condition) ? req.body.condition : 'new';
      const sku = sanitizeText(req.body.sku, 60) || null;
      const stockQty = Math.max(0, Math.round(Number(req.body.stockQty ?? 10)));
      const priceEtb = Math.max(0, Math.round(Number(req.body.priceEtb) || 0));
      const discountPriceEtb =
        req.body.discountPriceEtb && Number(req.body.discountPriceEtb) > 0
          ? Math.round(Number(req.body.discountPriceEtb))
          : null;
      const returnPolicy =
        sanitizeText(req.body.returnPolicy, 200) || '7-day return for verified defects';
      const deliveryOptions = sanitizeText(req.body.deliveryOptions, 100) || 'pickup,courier';
      const rentalPeriod = ['day', 'week', 'month', 'year'].includes(req.body.rentalPeriod)
        ? req.body.rentalPeriod
        : 'month';
      const depositEtb = Math.max(0, Math.round(Number(req.body.depositEtb) || 0));
      const digitalFileName = sanitizeText(req.body.digitalFileName, 140) || null;
      const digitalMaxDownloads = Math.max(1, Math.min(25, Number(req.body.digitalMaxDownloads) || 5));
      const affiliateEnabled = req.body.affiliateEnabled !== false;
      const affiliateCommissionPct = Math.max(
        0,
        Math.min(30, Math.round(Number(req.body.affiliateCommissionPct ?? 5)))
      );
      const cityName = sanitizeText(req.body.cityName, 80) || 'Addis Ababa';
      const subCityName = sanitizeText(req.body.subCityName, 80) || null;
      const neighborhood = sanitizeText(req.body.neighborhood, 80) || null;
      const regionName = sanitizeText(req.body.regionName, 80) || 'Addis Ababa';
      const requestedPublish = req.body.publish === true;

      if (!titleAm || priceEtb <= 0) {
        return res.status(400).json({ error: 'Title and positive ETB price are required.' });
      }

      const roleNeeded: AppRole = listingType === 'rental' ? 'landlord' : 'vendor';
      const kycs = await db
        .select()
        .from(kycApplications)
        .where(eq(kycApplications.userId, user.id));
      const matchingKyc = kycs.find((k) => k.roleType === roleNeeded);
      const kycStatus: KycStatus = (matchingKyc?.status as KycStatus) ?? 'none';

      const gate = evaluatePublishGate(
        user.activeRole === 'super_admin' || user.activeRole === 'admin'
          ? user.activeRole
          : roleNeeded,
        kycStatus,
        user.status as UserAccountStatus
      );

      if (requestedPublish && !gate.allowed) {
        return res.status(403).json({
          error: gate.reasonEn,
          errorAm: gate.reasonAm,
          mode: 'draft_only',
        });
      }

      if (requestedPublish && !['super_admin', 'admin'].includes(user.activeRole)) {
        const myPublished = await db
          .select({ id: listings.id })
          .from(listings)
          .where(and(eq(listings.ownerId, user.id), eq(listings.status, 'published')));
        const activeSubs = await db
          .select({ sub: subscriptions, pkg: packages })
          .from(subscriptions)
          .innerJoin(packages, eq(subscriptions.packageId, packages.id))
          .where(and(eq(subscriptions.userId, user.id), eq(subscriptions.status, 'active')))
          .orderBy(desc(subscriptions.expiresAt));
        const latestSub = activeSubs[0];
        const isExpired = latestSub?.sub.expiresAt ? latestSub.sub.expiresAt < new Date() : false;
        const limitCheck = canPublishWithinSubscriptionLimit({
          currentPublishedCount: myPublished.length,
          planCode: latestSub?.pkg.code || 'starter',
          maxListings: latestSub?.pkg.maxListings ?? 5,
          isExpired,
        });
        if (!limitCheck.allowed) {
          return res.status(403).json({
            error: limitCheck.reasonEn,
            errorAm: limitCheck.reasonAm,
            mode: 'subscription_limit_reached',
          });
        }
      }

      const finalStatus = requestedPublish && gate.allowed ? 'published' : 'draft';

      const [created] = await db
        .insert(listings)
        .values({
          ownerId: user.id,
          listingType,
          titleAm,
          titleEn,
          descriptionAm,
          descriptionEn,
          category,
          condition,
          sku,
          stockQty,
          priceEtb,
          discountPriceEtb,
          returnPolicy,
          deliveryOptions,
          rentalPeriod,
          depositEtb,
          digitalFileName,
          digitalMaxDownloads,
          affiliateEnabled,
          affiliateCommissionPct,
          locationId: user.locationId,
          cityName,
          subCityName,
          neighborhood,
          regionName,
          status: finalStatus,
          isVerifiedSeller: kycStatus === 'approved',
        })
        .returning();

      res.status(201).json({ listing: created, publishGate: gate });
    } catch (error) {
      console.error('Create listing failed:', error);
      res.status(500).json({ error: 'Failed to create listing.' });
    }
  });

  // 10. Admin & Support Protected Endpoints
  app.get(
    '/api/admin/overview',
    requireAuth,
    requirePermission('review_kyc'),
    async (_req: AuthRequest, res) => {
      try {
        const allUsers = await db.select().from(users).orderBy(desc(users.createdAt));
        const allRoles = await db.select().from(userRoles);
        const allKycs = await db
          .select()
          .from(kycApplications)
          .orderBy(desc(kycApplications.createdAt));
        const allLocations = await db.select().from(locations).orderBy(locations.sortOrder);
        const recentAudits = await db
          .select()
          .from(auditLogs)
          .orderBy(desc(auditLogs.createdAt))
          .limit(30);
        const [{ value: listingsCount }] = await db.select({ value: count() }).from(listings);
        const allPayments = await db.select().from(payments);
        const allAds = await db.select().from(adCampaigns);
        const allTickets = await db.select().from(supportTickets);

        const revenueEtb = allPayments
          .filter((p) => p.status === 'paid')
          .reduce((acc, p) => acc + p.amountEtb, 0);

        const usersWithRoles = allUsers.map((u) => ({
          ...u,
          passwordHash: undefined,
          roles: allRoles.filter((r) => r.userId === u.id),
        }));

        const kycsWithUser = allKycs.map((k) => {
          const applicant = allUsers.find((u) => u.id === k.userId);
          return {
            ...k,
            applicantName: applicant?.fullName ?? 'Unknown',
            applicantContact: applicant?.email || applicant?.phone || '',
          };
        });

        res.json({
          stats: {
            totalUsers: allUsers.length,
            pendingKyc: allKycs.filter((k) => k.status === 'pending').length,
            activeLocations: allLocations.filter((l) => l.isActive).length,
            totalListings: listingsCount,
            revenueEtb,
            pendingPayments: allPayments.filter((p) => p.status === 'pending_verification').length,
            activeAds: allAds.filter((a) => a.status === 'active').length,
            openTickets: allTickets.filter((t) => t.status === 'open').length,
          },
          users: usersWithRoles,
          kycQueue: kycsWithUser,
          locations: allLocations,
          auditLogs: recentAudits,
        });
      } catch (error) {
        console.error('Admin overview failed:', error);
        res.status(500).json({ error: 'Failed to load admin overview.' });
      }
    }
  );

  app.post(
    '/api/admin/kyc/:id/decision',
    requireAuth,
    requirePermission('review_kyc'),
    async (req: AuthRequest, res) => {
      try {
        const kycId = Number(req.params.id);
        const decision = sanitizeText(req.body.decision, 20);
        const reason = sanitizeText(req.body.reason, 300);

        if (!['approved', 'rejected', 'suspended'].includes(decision)) {
          return res.status(400).json({ error: 'Decision must be approved, rejected, or suspended.' });
        }
        if (!reason) {
          return res.status(400).json({ error: 'A clear decision reason is required.' });
        }

        const [target] = await db
          .select()
          .from(kycApplications)
          .where(eq(kycApplications.id, kycId));

        if (!target) {
          return res.status(404).json({ error: 'KYC application not found.' });
        }

        const [updated] = await db
          .update(kycApplications)
          .set({
            status: decision,
            decisionReason: reason,
            reviewedBy: req.authUser!.id,
            reviewedAt: new Date(),
            updatedAt: new Date(),
          })
          .where(eq(kycApplications.id, kycId))
          .returning();

        const roleStatus = decision === 'approved' ? 'active' : decision;
        await db
          .insert(userRoles)
          .values({
            userId: target.userId,
            role: target.roleType,
            status: roleStatus,
            grantedBy: req.authUser!.id,
          })
          .onConflictDoUpdate({
            target: [userRoles.userId, userRoles.role],
            set: { status: roleStatus, grantedBy: req.authUser!.id },
          });

        await writeAuditLog({
          actorUserId: req.authUser!.id,
          actorEmail: req.authUser!.email || req.authUser!.phone,
          action: `kyc.${decision}`,
          targetType: 'kyc_application',
          targetId: String(kycId),
          reason,
          metadata: { applicantUserId: target.userId, roleType: target.roleType },
        });

        res.json({ application: updated });
      } catch (error) {
        console.error('KYC decision failed:', error);
        res.status(500).json({ error: 'Failed to process KYC decision.' });
      }
    }
  );

  app.patch(
    '/api/admin/users/:id/status',
    requireAuth,
    requirePermission('manage_users'),
    async (req: AuthRequest, res) => {
      try {
        const targetUserId = Number(req.params.id);
        const status = sanitizeText(req.body.status, 20);
        const reason = sanitizeText(req.body.reason, 300);

        if (!['pending', 'active', 'suspended', 'rejected'].includes(status)) {
          return res.status(400).json({ error: 'Invalid status.' });
        }
        if (!reason) {
          return res.status(400).json({ error: 'Status change reason is required.' });
        }

        const [updated] = await db
          .update(users)
          .set({ status, statusReason: reason, updatedAt: new Date() })
          .where(eq(users.id, targetUserId))
          .returning();

        if (!updated) {
          return res.status(404).json({ error: 'User not found.' });
        }

        await writeAuditLog({
          actorUserId: req.authUser!.id,
          actorEmail: req.authUser!.email || req.authUser!.phone,
          action: 'user.status_changed',
          targetType: 'user',
          targetId: String(targetUserId),
          reason,
          metadata: { status },
        });

        res.json({ user: { ...updated, passwordHash: undefined } });
      } catch (error) {
        console.error('Update user status failed:', error);
        res.status(500).json({ error: 'Failed to update user status.' });
      }
    }
  );

  app.post(
    '/api/admin/users/:id/roles',
    requireAuth,
    requirePermission('manage_users'),
    async (req: AuthRequest, res) => {
      try {
        const targetUserId = Number(req.params.id);
        const role = sanitizeText(req.body.role, 30) as AppRole;
        const status = sanitizeText(req.body.status, 20) || 'active';
        const reason = sanitizeText(req.body.reason, 300) || 'Admin role assignment';

        if (!ALL_ROLES.includes(role)) {
          return res.status(400).json({ error: 'Invalid role.' });
        }

        await db
          .insert(userRoles)
          .values({
            userId: targetUserId,
            role,
            status,
            grantedBy: req.authUser!.id,
          })
          .onConflictDoUpdate({
            target: [userRoles.userId, userRoles.role],
            set: { status, grantedBy: req.authUser!.id },
          });

        await writeAuditLog({
          actorUserId: req.authUser!.id,
          actorEmail: req.authUser!.email || req.authUser!.phone,
          action: 'role.assigned',
          targetType: 'user',
          targetId: String(targetUserId),
          reason,
          metadata: { role, status },
        });

        const updated = await getUserWithRolesAndKyc(targetUserId);
        res.json({ user: updated });
      } catch (error) {
        console.error('Assign role failed:', error);
        res.status(500).json({ error: 'Failed to assign role.' });
      }
    }
  );

  app.post(
    '/api/admin/locations',
    requireAuth,
    requirePermission('manage_locations'),
    async (req: AuthRequest, res) => {
      try {
        const resolved = autoFillEthiopianLocation({
          query: sanitizeText(req.body.query, 100),
          regionEn: sanitizeText(req.body.regionEn, 80),
          regionAm: sanitizeText(req.body.regionAm, 80),
          cityEn: sanitizeText(req.body.cityEn, 80),
          cityAm: sanitizeText(req.body.cityAm, 80),
          subCityEn: sanitizeText(req.body.subCityEn, 80),
          subCityAm: sanitizeText(req.body.subCityAm, 80),
          woredaEn: sanitizeText(req.body.woredaEn, 60),
          woredaAm: sanitizeText(req.body.woredaAm, 60),
        });

        if (!resolved.cityEn || !resolved.cityAm) {
          return res.status(400).json({ error: 'City or Woreda name is required.' });
        }

        const existingRows = await db.select().from(locations);
        const targetSig = buildLocationSignature(resolved);
        const duplicate = existingRows.find((r) => buildLocationSignature(r) === targetSig);
        if (duplicate) {
          return res.status(200).json({ location: duplicate, alreadyExisted: true });
        }

        const code = `et-${resolved.regionEn
          .toLowerCase()
          .replace(/[^a-z0-9]/g, '')
          .slice(0, 3) || 'eth'}-${resolved.cityEn
          .toLowerCase()
          .replace(/[^a-z0-9]/g, '')
          .slice(0, 12) || 'city'}-${Date.now().toString().slice(-4)}`;

        const [created] = await db
          .insert(locations)
          .values({
            code,
            regionEn: resolved.regionEn,
            regionAm: resolved.regionAm,
            cityEn: resolved.cityEn,
            cityAm: resolved.cityAm,
            subCityEn: resolved.subCityEn,
            subCityAm: resolved.subCityAm,
            woredaEn: resolved.woredaEn,
            woredaAm: resolved.woredaAm,
            isActive: true,
            sortOrder: 50,
          })
          .returning();

        await writeAuditLog({
          actorUserId: req.authUser!.id,
          actorEmail: req.authUser!.email || req.authUser!.phone,
          action: 'location.created',
          targetType: 'location',
          targetId: String(created.id),
          reason: `Added ${resolved.cityEn}${resolved.woredaEn ? ` · ${resolved.woredaEn}` : ''} (${resolved.regionEn})`,
        });

        res.status(201).json({ location: created, alreadyExisted: false });
      } catch (error) {
        console.error('Create location failed:', error);
        res.status(500).json({ error: 'Failed to add location.' });
      }
    }
  );

  app.post(
    '/api/admin/locations/auto-register',
    requireAuth,
    requirePermission('manage_locations'),
    async (req: AuthRequest, res) => {
      try {
        const mode = sanitizeText(req.body.mode, 30) || 'single';
        const regionFilter = sanitizeText(req.body.regionEn, 80) || undefined;
        const existingRows = await db.select().from(locations);

        if (mode === 'bulk_all') {
          const missing = findMissingCatalogLocations(existingRows, regionFilter);
          if (missing.length === 0) {
            return res.json({
              addedCount: 0,
              skippedCount: ETHIOPIA_LOCATION_CATALOG.length,
              added: [],
            });
          }

          const inserted = await db
            .insert(locations)
            .values(
              missing.map((m) => ({
                code: m.code,
                regionEn: m.regionEn,
                regionAm: m.regionAm,
                cityEn: m.cityEn,
                cityAm: m.cityAm,
                subCityEn: m.subCityEn,
                subCityAm: m.subCityAm,
                woredaEn: m.woredaEn,
                woredaAm: m.woredaAm,
                isActive: true,
                sortOrder: m.sortOrder,
              }))
            )
            .onConflictDoNothing()
            .returning();

          await writeAuditLog({
            actorUserId: req.authUser!.id,
            actorEmail: req.authUser!.email || req.authUser!.phone,
            action: 'location.auto_seeded',
            targetType: 'location',
            targetId: regionFilter || 'all-ethiopia',
            reason: `Auto-registered ${inserted.length} Ethiopian cities & woredas`,
          });

          return res.status(201).json({
            addedCount: inserted.length,
            skippedCount: ETHIOPIA_LOCATION_CATALOG.length - missing.length,
            added: inserted,
          });
        }

        // Single smart preset or free-text auto-registration
        const presetCode = sanitizeText(req.body.code, 60);
        const preset = presetCode
          ? ETHIOPIA_LOCATION_CATALOG.find((item) => item.code === presetCode)
          : undefined;

        const resolved = preset
          ? {
              regionAm: preset.regionAm,
              regionEn: preset.regionEn,
              cityAm: preset.cityAm,
              cityEn: preset.cityEn,
              subCityAm: preset.subCityAm,
              subCityEn: preset.subCityEn,
              woredaAm: preset.woredaAm,
              woredaEn: preset.woredaEn,
              code: preset.code,
              sortOrder: preset.sortOrder,
            }
          : (() => {
              const filled = autoFillEthiopianLocation({
                query: sanitizeText(req.body.query, 100),
                regionAm: sanitizeText(req.body.regionAm, 80),
                regionEn: sanitizeText(req.body.regionEn, 80),
                cityAm: sanitizeText(req.body.cityAm, 80),
                cityEn: sanitizeText(req.body.cityEn, 80),
                subCityAm: sanitizeText(req.body.subCityAm, 80),
                subCityEn: sanitizeText(req.body.subCityEn, 80),
                woredaAm: sanitizeText(req.body.woredaAm, 60),
                woredaEn: sanitizeText(req.body.woredaEn, 60),
              });
              return {
                ...filled,
                code: `et-${filled.regionEn.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 3) || 'eth'}-${filled.cityEn.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 12) || 'loc'}-${Date.now().toString().slice(-4)}`,
                sortOrder: 50,
              };
            })();

        if (!resolved.cityEn || !resolved.cityAm) {
          return res.status(400).json({ error: 'Enter an Ethiopian city, sub-city, or woreda.' });
        }

        const sig = buildLocationSignature(resolved);
        const duplicate = existingRows.find(
          (r) => r.code === resolved.code || buildLocationSignature(r) === sig
        );
        if (duplicate) {
          return res.json({ location: duplicate, alreadyExisted: true });
        }

        const [created] = await db
          .insert(locations)
          .values({
            code: resolved.code,
            regionEn: resolved.regionEn,
            regionAm: resolved.regionAm,
            cityEn: resolved.cityEn,
            cityAm: resolved.cityAm,
            subCityEn: resolved.subCityEn,
            subCityAm: resolved.subCityAm,
            woredaEn: resolved.woredaEn,
            woredaAm: resolved.woredaAm,
            isActive: true,
            sortOrder: resolved.sortOrder,
          })
          .returning();

        await writeAuditLog({
          actorUserId: req.authUser!.id,
          actorEmail: req.authUser!.email || req.authUser!.phone,
          action: 'location.auto_registered',
          targetType: 'location',
          targetId: String(created.id),
          reason: `Auto-registered ${resolved.cityEn}${resolved.woredaEn ? ` · ${resolved.woredaEn}` : ''}`,
        });

        res.status(201).json({ location: created, alreadyExisted: false });
      } catch (error) {
        console.error('Auto-register location failed:', error);
        res.status(500).json({ error: 'Failed to auto-register location.' });
      }
    }
  );

  app.put(
    '/api/admin/settings/branding',
    requireAuth,
    requirePermission('manage_settings'),
    async (req: AuthRequest, res) => {
      try {
        const nextBranding = {
          siteNameEn: sanitizeText(req.body.siteNameEn, 80) || DEFAULT_BRANDING.siteNameEn,
          siteNameAm: sanitizeText(req.body.siteNameAm, 80) || DEFAULT_BRANDING.siteNameAm,
          primaryColor: /^#[0-9a-fA-F]{6}$/.test(req.body.primaryColor)
            ? req.body.primaryColor
            : DEFAULT_BRANDING.primaryColor,
          accentColor: /^#[0-9a-fA-F]{6}$/.test(req.body.accentColor)
            ? req.body.accentColor
            : DEFAULT_BRANDING.accentColor,
          surfaceColor: /^#[0-9a-fA-F]{6}$/.test(req.body.surfaceColor)
            ? req.body.surfaceColor
            : DEFAULT_BRANDING.surfaceColor,
          crimsonDotColor: /^#[0-9a-fA-F]{6}$/.test(req.body.crimsonDotColor)
            ? req.body.crimsonDotColor
            : DEFAULT_BRANDING.crimsonDotColor,
          defaultLanguage: req.body.defaultLanguage === 'en' ? 'en' : 'am',
          requireEmailOnRegister: Boolean(req.body.requireEmailOnRegister),
        };

        await db
          .insert(siteSettings)
          .values({
            key: 'branding',
            valueJson: nextBranding,
            updatedBy: req.authUser!.id,
            updatedAt: new Date(),
          })
          .onConflictDoUpdate({
            target: siteSettings.key,
            set: {
              valueJson: nextBranding,
              updatedBy: req.authUser!.id,
              updatedAt: new Date(),
            },
          });

        await writeAuditLog({
          actorUserId: req.authUser!.id,
          actorEmail: req.authUser!.email || req.authUser!.phone,
          action: 'settings.branding_updated',
          targetType: 'site_settings',
          targetId: 'branding',
          reason: `Updated site branding (${nextBranding.siteNameEn})`,
        });

        res.json({ branding: nextBranding });
      } catch (error) {
        console.error('Update branding failed:', error);
        res.status(500).json({ error: 'Failed to update branding settings.' });
      }
    }
  );

  // Mount Phases 2-6 Marketplace, Payments, Rentals, Ads, Affiliate, Social, Support & Privacy APIs
  app.use('/api', createMarketplaceRouter());

  const httpServer = http.createServer(app);

  // Vite dev middleware or production static build
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        ws: { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`MarakiGebeya server running on port ${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
