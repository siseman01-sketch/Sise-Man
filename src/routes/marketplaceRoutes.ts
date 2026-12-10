import crypto from 'node:crypto';
import { Router } from 'express';
import { and, desc, eq, inArray, or, sql } from 'drizzle-orm';
import { db } from '../db/index.ts';
import {
  adCampaigns,
  affiliateClicks,
  affiliateProfiles,
  commissions,
  digitalLicenses,
  kycApplications,
  listings,
  messages,
  microServices,
  notifications,
  orderItems,
  orders,
  packages,
  payments,
  payouts,
  refunds,
  rentalBookings,
  resellerMarkups,
  reviews,
  socialAccounts,
  socialPostQueue,
  subscriptions,
  supportTickets,
  users,
  walletTransactions,
  wallets,
  wishlists,
} from '../db/schema.ts';
import { writeAuditLog } from '../db/users.ts';
import { buildAdPlaylist, parseAndValidateYouTubeUrl } from '../lib/adRotation.ts';
import { calculateAffiliateCommission } from '../lib/affiliate.ts';
import {
  calculateResellerOrderPricing,
  calculateVendorReferralBonus,
  maskVendorPhoneBeforeConfirmation,
} from '../lib/ecosystem.ts';
import {
  type DeliveryMethod,
  type PaymentProvider,
  calculateDeliveryFee,
  calculateOrderTotals,
  resolvePaymentAdapter,
} from '../lib/payments.ts';
import {
  type KycStatus,
  type UserAccountStatus,
  evaluatePublishGate,
  isAdminRole,
} from '../lib/rbac.ts';
import { type AuthRequest, optionalAuth, requireAuth, requirePermission } from '../middleware/auth.ts';

function clean(val: unknown, max = 250): string {
  return typeof val === 'string' ? val.trim().slice(0, max) : '';
}

function signDownloadUrlToken(downloadToken: string, expiresAtMs: number): string {
  const secret = process.env.SESSION_SECRET || 'ethiopia-marketplace-digital-signing-key';
  return crypto
    .createHmac('sha256', secret)
    .update(`${downloadToken}:${expiresAtMs}`)
    .digest('hex')
    .slice(0, 24);
}

async function ensureUserWallet(executor: typeof db, userId: number) {
  let [wallet] = await executor.select().from(wallets).where(eq(wallets.userId, userId));
  if (!wallet) {
    const [created] = await executor
      .insert(wallets)
      .values({ userId, pendingEtb: 0, availableEtb: 0, totalEarnedEtb: 0, totalWithdrawnEtb: 0 })
      .returning();
    wallet = created;
  }
  return wallet;
}

async function creditWallet(
  executor: typeof db,
  input: {
    userId: number;
    txType: 'affiliate_commission' | 'reseller_margin' | 'vendor_referral_bonus' | 'runner_earning';
    amountEtb: number;
    status: 'pending' | 'available';
    referenceId?: string;
    note?: string;
  }
) {
  if (input.amountEtb <= 0) return;
  const wallet = await ensureUserWallet(executor, input.userId);
  await executor.insert(walletTransactions).values({
    walletId: wallet.id,
    userId: input.userId,
    txType: input.txType,
    amountEtb: input.amountEtb,
    status: input.status,
    referenceId: input.referenceId ?? null,
    note: input.note ?? null,
  });
  await executor
    .update(wallets)
    .set({
      pendingEtb:
        input.status === 'pending'
          ? sql`${wallets.pendingEtb} + ${input.amountEtb}`
          : wallet.pendingEtb,
      availableEtb:
        input.status === 'available'
          ? sql`${wallets.availableEtb} + ${input.amountEtb}`
          : wallet.availableEtb,
      totalEarnedEtb: sql`${wallets.totalEarnedEtb} + ${input.amountEtb}`,
      updatedAt: new Date(),
    })
    .where(eq(wallets.id, wallet.id));
}

export function createMarketplaceRouter(): Router {
  const router = Router();

  // --- PHASE 2: LISTING DETAILS (PHONE PRIVACY MASK), VERIFIED REVIEWS & WISHLIST ---
  router.get('/listings/:id', optionalAuth, async (req: AuthRequest, res) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isFinite(id)) return res.status(400).json({ error: 'Invalid listing ID.' });
      const [listing] = await db.select().from(listings).where(eq(listings.id, id));
      if (!listing) return res.status(404).json({ error: 'Listing not found.' });

      const [seller] = await db
        .select({ id: users.id, fullName: users.fullName, phone: users.phone })
        .from(users)
        .where(eq(users.id, listing.ownerId));

      let hasConfirmedOrder = false;
      const viewer = req.authUser;
      if (viewer) {
        if (viewer.id === listing.ownerId || isAdminRole(viewer.activeRole)) {
          hasConfirmedOrder = true;
        } else {
          const confirmedOrders = await db
            .select({ id: orders.id })
            .from(orders)
            .innerJoin(orderItems, eq(orderItems.orderId, orders.id))
            .where(
              and(
                eq(orders.buyerId, viewer.id),
                eq(orderItems.sellerId, listing.ownerId),
                inArray(orders.status, ['paid', 'pending_cod', 'processing', 'shipped', 'delivered'])
              )
            );
          const confirmedRentals = await db
            .select({ id: rentalBookings.id })
            .from(rentalBookings)
            .where(
              and(
                eq(rentalBookings.tenantId, viewer.id),
                eq(rentalBookings.landlordId, listing.ownerId),
                inArray(rentalBookings.status, ['viewing_scheduled', 'approved', 'active_lease', 'completed'])
              )
            );
          hasConfirmedOrder = confirmedOrders.length > 0 || confirmedRentals.length > 0;
        }
      }

      const maskedContact = maskVendorPhoneBeforeConfirmation(seller?.phone, hasConfirmedOrder);

      const listingReviews = await db
        .select({
          id: reviews.id,
          rating: reviews.rating,
          comment: reviews.comment,
          verifiedPurchase: reviews.verifiedPurchase,
          createdAt: reviews.createdAt,
          authorName: users.fullName,
        })
        .from(reviews)
        .innerJoin(users, eq(reviews.authorId, users.id))
        .where(eq(reviews.listingId, id))
        .orderBy(desc(reviews.createdAt));

      res.json({
        listing,
        reviews: listingReviews,
        sellerInfo: {
          sellerName: seller?.fullName ?? 'Verified Ethiopian Shop',
          displayPhone: maskedContact.displayPhone,
          phoneRevealed: maskedContact.isRevealed,
          isVerified: listing.isVerifiedSeller,
        },
      });
    } catch (error) {
      console.error('Listing detail error:', error);
      res.status(500).json({ error: 'Failed to load listing.' });
    }
  });

  router.post('/listings/:id/reviews', requireAuth, async (req: AuthRequest, res) => {
    try {
      const listingId = Number(req.params.id);
      const rating = Math.min(5, Math.max(1, Math.round(Number(req.body.rating) || 5)));
      const comment = clean(req.body.comment, 500);
      if (!comment) return res.status(400).json({ error: 'Review comment is required.' });

      const userId = req.authUser!.id;
      const purchased = await db
        .select({ id: orders.id })
        .from(orders)
        .innerJoin(orderItems, eq(orderItems.orderId, orders.id))
        .where(and(eq(orders.buyerId, userId), eq(orderItems.listingId, listingId)));

      const rented = await db
        .select({ id: rentalBookings.id })
        .from(rentalBookings)
        .where(and(eq(rentalBookings.tenantId, userId), eq(rentalBookings.listingId, listingId)));

      if (purchased.length === 0 && rented.length === 0) {
        return res.status(403).json({
          error: 'Only verified buyers or tenants who ordered/booked this item can leave a review.',
        });
      }

      const [created] = await db
        .insert(reviews)
        .values({ listingId, authorId: userId, rating, comment, verifiedPurchase: true })
        .returning();

      res.status(201).json({ review: created });
    } catch (error) {
      console.error('Create review failed:', error);
      res.status(500).json({ error: 'Failed to submit review.' });
    }
  });

  router.get('/wishlist', requireAuth, async (req: AuthRequest, res) => {
    try {
      const rows = await db
        .select({ listing: listings })
        .from(wishlists)
        .innerJoin(listings, eq(wishlists.listingId, listings.id))
        .where(eq(wishlists.userId, req.authUser!.id));
      res.json({ items: rows.map((r) => r.listing) });
    } catch (error) {
      console.error('Wishlist fetch error:', error);
      res.status(500).json({ error: 'Failed to load wishlist.' });
    }
  });

  router.post('/wishlist/:listingId', requireAuth, async (req: AuthRequest, res) => {
    try {
      const listingId = Number(req.params.listingId);
      const userId = req.authUser!.id;
      const existing = await db
        .select()
        .from(wishlists)
        .where(and(eq(wishlists.userId, userId), eq(wishlists.listingId, listingId)));

      if (existing.length > 0) {
        await db.delete(wishlists).where(eq(wishlists.id, existing[0].id));
        return res.json({ saved: false });
      }

      await db.insert(wishlists).values({ userId, listingId });
      res.json({ saved: true });
    } catch (error) {
      console.error('Wishlist toggle error:', error);
      res.status(500).json({ error: 'Failed to update wishlist.' });
    }
  });

  // --- PHASE 2 & 3: ATOMIC CHECKOUT, ORDERS, PAYMENTS, DIGITAL LICENSES ---
  router.post('/orders/checkout', requireAuth, async (req: AuthRequest, res) => {
    try {
      const buyer = req.authUser!;
      const itemsInput = Array.isArray(req.body.items) ? req.body.items : [];
      const deliveryMethod = (clean(req.body.deliveryMethod, 30) || 'courier') as DeliveryMethod;
      const deliveryCity = clean(req.body.deliveryCity, 80) || 'Addis Ababa';
      const deliveryAddress = clean(req.body.deliveryAddress, 200) || deliveryCity;
      const provider = (clean(req.body.provider, 30) || 'telebirr') as PaymentProvider;
      const receiptRef = clean(req.body.receiptRef, 100) || null;
      const affiliateCode = clean(req.body.affiliateCode, 40) || null;
      const resellerCode = clean(req.body.resellerCode, 50) || null;
      const idempotencyKey =
        clean(req.body.idempotencyKey, 120) || `ord-${buyer.id}-${crypto.randomUUID()}`;

      if (itemsInput.length === 0) {
        return res.status(400).json({ error: 'Cart is empty.' });
      }
      if (provider === 'bank_transfer' && !receiptRef) {
        return res.status(400).json({ error: 'Bank transfer reference number is required.' });
      }

      // Idempotency guard: return existing payment/order if key already processed
      const existingPayment = await db
        .select()
        .from(payments)
        .where(eq(payments.idempotencyKey, idempotencyKey));
      if (existingPayment.length > 0) {
        const [existingOrder] = await db
          .select()
          .from(orders)
          .where(eq(orders.id, existingPayment[0].targetId));
        return res.json({ order: existingOrder, payment: existingPayment[0], idempotentReplay: true });
      }

      const adapter = resolvePaymentAdapter(provider);

      const result = await db.transaction(async (tx) => {
        const listingIds = itemsInput.map((i: { listingId: number }) => Number(i.listingId));
        const dbListings = await tx
          .select()
          .from(listings)
          .where(inArray(listings.id, listingIds));

        let subtotalEtb = 0;
        let allDigital = true;
        let firstSellerCity = deliveryCity;

        const preparedLines: Array<{
          listing: (typeof dbListings)[number];
          qty: number;
          unitPrice: number;
          lineTotal: number;
        }> = [];

        const activeReseller = resellerCode
          ? (
              await tx
                .select()
                .from(resellerMarkups)
                .where(and(eq(resellerMarkups.shareCode, resellerCode), eq(resellerMarkups.isActive, true)))
            )[0] ?? null
          : null;

        let totalResellerMarginEtb = 0;

        for (const reqLine of itemsInput as Array<{ listingId: number; quantity: number }>) {
          const listing = dbListings.find((l) => l.id === Number(reqLine.listingId));
          if (!listing || listing.status !== 'published') {
            throw new Error(`Listing #${reqLine.listingId} is unavailable.`);
          }
          const qty = Math.max(1, Math.min(20, Math.round(Number(reqLine.quantity) || 1)));
          if (listing.listingType !== 'digital' && listing.stockQty < qty) {
            throw new Error(`Insufficient stock for "${listing.titleEn}".`);
          }
          if (listing.listingType !== 'digital') {
            allDigital = false;
            firstSellerCity = listing.cityName;
          }
          const basePrice = listing.discountPriceEtb ?? listing.priceEtb;
          const appliesReseller =
            activeReseller &&
            activeReseller.listingId === listing.id &&
            activeReseller.resellerUserId !== buyer.id &&
            activeReseller.resellerUserId !== listing.ownerId;
          const pricing = calculateResellerOrderPricing({
            basePriceEtb: basePrice,
            markupEtb: appliesReseller ? activeReseller.markupEtb : 0,
            qty,
          });
          totalResellerMarginEtb += pricing.resellerProfitEtb;
          subtotalEtb += pricing.customerLineTotalEtb;
          preparedLines.push({
            listing,
            qty,
            unitPrice: pricing.unitFinalPriceEtb,
            lineTotal: pricing.customerLineTotalEtb,
          });
        }

        const deliveryFee = calculateDeliveryFee(
          deliveryMethod,
          firstSellerCity,
          deliveryCity,
          allDigital
        );
        const totals = calculateOrderTotals(subtotalEtb, deliveryFee);
        const orderNumber = `ET-${Date.now().toString().slice(-6)}-${crypto
          .randomBytes(2)
          .toString('hex')
          .toUpperCase()}`;

        const orderStatus =
          adapter.nextStatus === 'paid'
            ? 'paid'
            : provider === 'cod'
            ? 'pending_cod'
            : 'pending_verification';

        const [order] = await tx
          .insert(orders)
          .values({
            orderNumber,
            buyerId: buyer.id,
            deliveryMethod,
            deliveryCity,
            deliveryAddress,
            subtotalEtb: totals.subtotalEtb,
            deliveryFeeEtb: totals.deliveryFeeEtb,
            vatEtb: totals.vatEtb,
            totalEtb: totals.totalEtb,
            status: orderStatus,
            affiliateCode,
          })
          .returning();

        for (const line of preparedLines) {
          await tx.insert(orderItems).values({
            orderId: order.id,
            listingId: line.listing.id,
            sellerId: line.listing.ownerId,
            titleSnapshot: line.listing.titleEn,
            listingType: line.listing.listingType,
            quantity: line.qty,
            unitPriceEtb: line.unitPrice,
            lineTotalEtb: line.lineTotal,
          });

          if (adapter.nextStatus === 'paid' && line.listing.listingType !== 'digital') {
            await tx
              .update(listings)
              .set({ stockQty: sql`${listings.stockQty} - ${line.qty}` })
              .where(eq(listings.id, line.listing.id));
          }

          if (adapter.nextStatus === 'paid' && line.listing.listingType === 'digital') {
            await tx.insert(digitalLicenses).values({
              orderId: order.id,
              listingId: line.listing.id,
              buyerId: buyer.id,
              licenseKey: `ET-LIC-${crypto.randomBytes(4).toString('hex').toUpperCase()}`,
              downloadToken: crypto.randomBytes(18).toString('hex'),
              maxDownloads: line.listing.digitalMaxDownloads ?? 5,
              expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
            });
          }

          // Affiliate attribution on paid orders with opt-in & anti-self-referral guard
          if (adapter.nextStatus === 'paid' && affiliateCode) {
            const [aff] = await tx
              .select()
              .from(affiliateProfiles)
              .where(eq(affiliateProfiles.referralCode, affiliateCode));
            if (aff) {
              const commissionAmount = calculateAffiliateCommission({
                lineSubtotalEtb: line.lineTotal,
                commissionPct: line.listing.affiliateCommissionPct,
                affiliateEnabled: line.listing.affiliateEnabled,
                isSelfReferral: aff.userId === buyer.id || aff.userId === line.listing.ownerId,
              });
              if (commissionAmount > 0) {
                await tx.insert(commissions).values({
                  affiliateUserId: aff.userId,
                  orderId: order.id,
                  amountEtb: commissionAmount,
                  status: 'approved',
                });
                  await tx
                    .update(affiliateProfiles)
                    .set({
                      approvedCommissionEtb: sql`${affiliateProfiles.approvedCommissionEtb} + ${commissionAmount}`,
                    })
                    .where(eq(affiliateProfiles.id, aff.id));
                  await creditWallet(tx as unknown as typeof db, {
                    userId: aff.userId,
                    txType: 'affiliate_commission',
                    amountEtb: commissionAmount,
                    status: 'available',
                    referenceId: order.orderNumber,
                    note: `Affiliate commission on ${line.listing.titleEn}`,
                  });
                }
              }
            }
          }

        if (activeReseller && totalResellerMarginEtb > 0) {
          await tx
            .update(resellerMarkups)
            .set({
              salesCount: sql`${resellerMarkups.salesCount} + 1`,
              totalMarginEtb: sql`${resellerMarkups.totalMarginEtb} + ${totalResellerMarginEtb}`,
            })
            .where(eq(resellerMarkups.id, activeReseller.id));
          await creditWallet(tx as unknown as typeof db, {
            userId: activeReseller.resellerUserId,
            txType: 'reseller_margin',
            amountEtb: totalResellerMarginEtb,
            status: adapter.nextStatus === 'paid' ? 'available' : 'pending',
            referenceId: order.orderNumber,
            note: `Zero-capital reseller markup profit (${activeReseller.shareCode})`,
          });
        }

        const invoiceNumber = `ET-INV-${Date.now().toString().slice(-7)}`;
        const [payment] = await tx
          .insert(payments)
          .values({
            idempotencyKey,
            invoiceNumber,
            payerId: buyer.id,
            targetType: 'order',
            targetId: order.id,
            provider,
            mode: adapter.mode,
            subtotalEtb: totals.subtotalEtb,
            vatEtb: totals.vatEtb,
            amountEtb: totals.totalEtb,
            receiptRef,
            status: adapter.nextStatus,
          })
          .returning();

        await tx.insert(notifications).values({
          userId: buyer.id,
          titleAm: `ትዕዛዝ #${orderNumber} ተመዝግቧል (${adapter.nextStatus})`,
          titleEn: `Order #${orderNumber} recorded (${adapter.nextStatus})`,
        });

        return { order, payment, adapter };
      });

      res.status(201).json(result);
    } catch (error) {
      console.error('Checkout error:', error);
      res.status(400).json({ error: error instanceof Error ? error.message : 'Checkout failed.' });
    }
  });

  router.get('/orders/mine', requireAuth, async (req: AuthRequest, res) => {
    try {
      const userId = req.authUser!.id;
      const buyerOrders = await db
        .select()
        .from(orders)
        .where(eq(orders.buyerId, userId))
        .orderBy(desc(orders.createdAt));

      const sellerItems = await db
        .select({ orderItem: orderItems, order: orders })
        .from(orderItems)
        .innerJoin(orders, eq(orderItems.orderId, orders.id))
        .where(eq(orderItems.sellerId, userId))
        .orderBy(desc(orders.createdAt));

      const licenses = await db
        .select({
          license: digitalLicenses,
          titleAm: listings.titleAm,
          titleEn: listings.titleEn,
          digitalFileName: listings.digitalFileName,
        })
        .from(digitalLicenses)
        .innerJoin(listings, eq(digitalLicenses.listingId, listings.id))
        .where(eq(digitalLicenses.buyerId, userId))
        .orderBy(desc(digitalLicenses.createdAt));

      const myPayments = await db
        .select()
        .from(payments)
        .where(eq(payments.payerId, userId))
        .orderBy(desc(payments.createdAt));

      res.json({
        buyerOrders,
        sellerOrders: sellerItems,
        digitalLicenses: licenses,
        payments: myPayments,
      });
    } catch (error) {
      console.error('Orders fetch failed:', error);
      res.status(500).json({ error: 'Failed to load orders.' });
    }
  });

  router.patch('/orders/:id/status', requireAuth, async (req: AuthRequest, res) => {
    try {
      const orderId = Number(req.params.id);
      const nextStatus = clean(req.body.status, 30);
      const user = req.authUser!;

      const [order] = await db.select().from(orders).where(eq(orders.id, orderId));
      if (!order) return res.status(404).json({ error: 'Order not found.' });

      const items = await db.select().from(orderItems).where(eq(orderItems.orderId, orderId));
      const isSeller = items.some((i) => i.sellerId === user.id);
      const isBuyer = order.buyerId === user.id;

      if (!isAdminRole(user.activeRole) && !isSeller && !isBuyer) {
        return res.status(403).json({ error: 'Not authorized for this order.' });
      }
      if (isBuyer && !isSeller && !['cancelled', 'return_requested'].includes(nextStatus)) {
        return res.status(403).json({ error: 'Buyers can only cancel or request a return.' });
      }

      const [updated] = await db
        .update(orders)
        .set({ status: nextStatus, updatedAt: new Date() })
        .where(eq(orders.id, orderId))
        .returning();

      res.json({ order: updated });
    } catch (error) {
      console.error('Order status update error:', error);
      res.status(500).json({ error: 'Failed to update order status.' });
    }
  });

  router.post('/digital-licenses/:token/download', requireAuth, async (req: AuthRequest, res) => {
    try {
      const dlToken = clean(req.params.token, 120);
      const [lic] = await db
        .select()
        .from(digitalLicenses)
        .where(eq(digitalLicenses.downloadToken, dlToken));

      if (!lic || lic.buyerId !== req.authUser!.id) {
        return res.status(404).json({ error: 'Digital license not found.' });
      }
      if (lic.expiresAt < new Date()) {
        return res.status(410).json({ error: 'Download link has expired.' });
      }
      if (lic.downloadsUsed >= lic.maxDownloads) {
        return res.status(403).json({ error: 'Download limit reached.' });
      }

      const [updated] = await db
        .update(digitalLicenses)
        .set({ downloadsUsed: lic.downloadsUsed + 1 })
        .where(eq(digitalLicenses.id, lic.id))
        .returning();

      const [listing] = await db.select().from(listings).where(eq(listings.id, lic.listingId));
      const expiresAtMs = Date.now() + 10 * 60 * 1000;
      const sig = signDownloadUrlToken(dlToken, expiresAtMs);
      const signedUrl = `/api/digital-licenses/${dlToken}/signed-file?exp=${expiresAtMs}&sig=${sig}`;
      res.json({
        license: updated,
        fileName: listing?.digitalFileName || 'digital-asset.zip',
        signedUrl,
        verifiedAccessMessage: `Signed URL ready (${updated.licenseKey}) — Download ${updated.downloadsUsed}/${updated.maxDownloads}`,
      });
    } catch (error) {
      console.error('Digital download error:', error);
      res.status(500).json({ error: 'Download verification failed.' });
    }
  });

  router.get('/digital-licenses/:token/signed-file', async (req, res) => {
    try {
      const dlToken = clean(req.params.token, 120);
      const exp = Number(req.query.exp);
      const sig = clean(req.query.sig, 64);
      if (!exp || exp < Date.now() || sig !== signDownloadUrlToken(dlToken, exp)) {
        return res.status(403).json({ error: 'Signed download URL is invalid or expired.' });
      }
      const [lic] = await db
        .select()
        .from(digitalLicenses)
        .where(eq(digitalLicenses.downloadToken, dlToken));
      if (!lic) return res.status(404).json({ error: 'Digital license not found.' });
      const [listing] = await db.select().from(listings).where(eq(listings.id, lic.listingId));
      const content = [
        `MARAKIGEBEYA — VERIFIED DIGITAL PRODUCT DELIVERY`,
        `Product: ${listing?.titleEn || 'Digital Asset'} / ${listing?.titleAm || ''}`,
        `File: ${listing?.digitalFileName || 'bundle.pdf'}`,
        `License Key: ${lic.licenseKey}`,
        `Downloads Used: ${lic.downloadsUsed}/${lic.maxDownloads}`,
        `Issued: ${new Date().toISOString()}`,
      ].join('\n');
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="${(listing?.digitalFileName || 'digital-asset.txt').replace(/[^a-zA-Z0-9._-]/g, '_')}.txt"`
      );
      res.type('text/plain').send(content);
    } catch (error) {
      console.error('Signed file error:', error);
      res.status(500).json({ error: 'Signed download failed.' });
    }
  });

  // --- PHASE 3: PACKAGES, SUBSCRIPTIONS & ADMIN RECONCILIATION ---
  router.get('/packages', async (_req, res) => {
    try {
      const rows = await db.select().from(packages).where(eq(packages.isActive, true));
      res.json({ packages: rows });
    } catch (error) {
      console.error('Packages fetch error:', error);
      res.status(500).json({ error: 'Failed to load packages.' });
    }
  });

  router.post('/packages/subscribe', requireAuth, async (req: AuthRequest, res) => {
    try {
      const user = req.authUser!;
      const packageId = Number(req.body.packageId);
      const provider = (clean(req.body.provider, 30) || 'telebirr') as PaymentProvider;
      const receiptRef = clean(req.body.receiptRef, 100) || null;
      const referralCode = clean(req.body.referralCode, 40) || null;
      const idempotencyKey =
        clean(req.body.idempotencyKey, 120) || `pkg-${user.id}-${packageId}-${Date.now()}`;

      const [pkg] = await db.select().from(packages).where(eq(packages.id, packageId));
      if (!pkg) return res.status(404).json({ error: 'Package not found.' });
      if (provider === 'bank_transfer' && !receiptRef) {
        return res.status(400).json({ error: 'Bank transfer receipt reference is required.' });
      }

      const referrerProfile = referralCode
        ? (
            await db
              .select()
              .from(affiliateProfiles)
              .where(eq(affiliateProfiles.referralCode, referralCode))
          )[0] ?? null
        : null;
      const validReferrer =
        referrerProfile && referrerProfile.userId !== user.id ? referrerProfile : null;

      const adapter = resolvePaymentAdapter(provider);
      const totals = calculateOrderTotals(pkg.priceEtb, 0);

      const startsAt = new Date();
      const expiresAt = new Date(Date.now() + pkg.durationDays * 24 * 60 * 60 * 1000);

      const [sub] = await db
        .insert(subscriptions)
        .values({
          userId: user.id,
          packageId: pkg.id,
          status: adapter.nextStatus === 'paid' ? 'active' : 'pending_payment',
          startsAt: adapter.nextStatus === 'paid' ? startsAt : null,
          expiresAt: adapter.nextStatus === 'paid' ? expiresAt : null,
          referredByUserId: validReferrer?.userId ?? null,
          referredByCode: validReferrer?.referralCode ?? null,
        })
        .returning();

      const [payment] = await db
        .insert(payments)
        .values({
          idempotencyKey,
          invoiceNumber: `ET-PKG-${Date.now().toString().slice(-7)}`,
          payerId: user.id,
          targetType: 'package',
          targetId: sub.id,
          provider,
          mode: adapter.mode,
          subtotalEtb: totals.subtotalEtb,
          vatEtb: totals.vatEtb,
          amountEtb: totals.totalEtb,
          receiptRef,
          status: adapter.nextStatus,
        })
        .returning();

      if (validReferrer && adapter.nextStatus === 'paid' && pkg.priceEtb > 0) {
        const bonus = calculateVendorReferralBonus({ subscriptionAmountEtb: pkg.priceEtb, bonusPct: 25 });
        await creditWallet(db, {
          userId: validReferrer.userId,
          txType: 'vendor_referral_bonus',
          amountEtb: bonus.bonusEtb,
          status: 'available',
          referenceId: payment.invoiceNumber,
          note: `${bonus.bonusPct}% vendor/landlord referral bonus (${pkg.nameEn})`,
        });
      }

      res.status(201).json({ subscription: sub, payment, adapter });
    } catch (error) {
      console.error('Subscribe package error:', error);
      res.status(500).json({ error: 'Failed to process package subscription.' });
    }
  });

  router.get('/subscriptions/mine', requireAuth, async (req: AuthRequest, res) => {
    try {
      const rows = await db
        .select({ subscription: subscriptions, pkg: packages })
        .from(subscriptions)
        .innerJoin(packages, eq(subscriptions.packageId, packages.id))
        .where(eq(subscriptions.userId, req.authUser!.id))
        .orderBy(desc(subscriptions.createdAt));
      res.json({ subscriptions: rows });
    } catch (error) {
      console.error('Subscriptions fetch error:', error);
      res.status(500).json({ error: 'Failed to load subscriptions.' });
    }
  });

  router.get(
    '/admin/payments',
    requireAuth,
    requirePermission('manage_settings'),
    async (_req, res) => {
      try {
        const rows = await db
          .select({
            payment: payments,
            payerName: users.fullName,
            payerContact: users.email,
          })
          .from(payments)
          .innerJoin(users, eq(payments.payerId, users.id))
          .orderBy(desc(payments.createdAt));
        res.json({ payments: rows });
      } catch (error) {
        console.error('Admin payments fetch error:', error);
        res.status(500).json({ error: 'Failed to load payments.' });
      }
    }
  );

  router.post(
    '/admin/payments/:id/reconcile',
    requireAuth,
    requirePermission('manage_settings'),
    async (req: AuthRequest, res) => {
      try {
        const paymentId = Number(req.params.id);
        const decision = clean(req.body.decision, 20); // paid | failed
        const reason = clean(req.body.reason, 250) || 'Admin manual bank verification';
        if (decision !== 'paid' && decision !== 'failed') {
          return res.status(400).json({ error: 'Decision must be paid or failed.' });
        }

        const [pmt] = await db.select().from(payments).where(eq(payments.id, paymentId));
        if (!pmt) return res.status(404).json({ error: 'Payment not found.' });

        const [updated] = await db
          .update(payments)
          .set({
            status: decision,
            reconciledBy: req.authUser!.id,
            reconciledReason: reason,
            updatedAt: new Date(),
          })
          .where(eq(payments.id, paymentId))
          .returning();

        if (decision === 'paid') {
          if (pmt.targetType === 'order') {
            await db.update(orders).set({ status: 'paid' }).where(eq(orders.id, pmt.targetId));
          } else if (pmt.targetType === 'package') {
            await db
              .update(subscriptions)
              .set({
                status: 'active',
                startsAt: new Date(),
                expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
              })
              .where(eq(subscriptions.id, pmt.targetId));
          }
        }

        await writeAuditLog({
          actorUserId: req.authUser!.id,
          actorEmail: req.authUser!.email || req.authUser!.phone,
          action: `payment.reconciled_${decision}`,
          targetType: 'payment',
          targetId: String(paymentId),
          reason,
        });

        res.json({ payment: updated });
      } catch (error) {
        console.error('Reconcile payment error:', error);
        res.status(500).json({ error: 'Reconciliation failed.' });
      }
    }
  );

  router.post(
    '/admin/payments/:id/refund',
    requireAuth,
    requirePermission('manage_settings'),
    async (req: AuthRequest, res) => {
      try {
        const paymentId = Number(req.params.id);
        const reason = clean(req.body.reason, 250) || 'Admin processed refund';
        const [pmt] = await db.select().from(payments).where(eq(payments.id, paymentId));
        if (!pmt || pmt.status !== 'paid') {
          return res.status(400).json({ error: 'Only paid transactions can be refunded.' });
        }

        const [ref] = await db
          .insert(refunds)
          .values({
            paymentId,
            amountEtb: pmt.amountEtb,
            reason,
            processedBy: req.authUser!.id,
          })
          .returning();

        await db
          .update(payments)
          .set({ status: 'refunded', reconciledReason: reason, updatedAt: new Date() })
          .where(eq(payments.id, paymentId));

        if (pmt.targetType === 'order') {
          await db.update(orders).set({ status: 'refunded' }).where(eq(orders.id, pmt.targetId));
        }

        await writeAuditLog({
          actorUserId: req.authUser!.id,
          actorEmail: req.authUser!.email || req.authUser!.phone,
          action: 'payment.refunded',
          targetType: 'payment',
          targetId: String(paymentId),
          reason,
        });

        res.json({ refund: ref });
      } catch (error) {
        console.error('Refund failed:', error);
        res.status(500).json({ error: 'Refund failed.' });
      }
    }
  );

  // --- PHASE 4: RENTALS LIFECYCLE ---
  router.get('/rentals/bookings', requireAuth, async (req: AuthRequest, res) => {
    try {
      const userId = req.authUser!.id;
      const rows = await db
        .select({
          booking: rentalBookings,
          listingTitleAm: listings.titleAm,
          listingTitleEn: listings.titleEn,
          cityName: listings.cityName,
        })
        .from(rentalBookings)
        .innerJoin(listings, eq(rentalBookings.listingId, listings.id))
        .where(or(eq(rentalBookings.tenantId, userId), eq(rentalBookings.landlordId, userId)))
        .orderBy(desc(rentalBookings.createdAt));
      res.json({ bookings: rows });
    } catch (error) {
      console.error('Rentals bookings fetch error:', error);
      res.status(500).json({ error: 'Failed to load rental bookings.' });
    }
  });

  router.post('/rentals/:listingId/book', requireAuth, async (req: AuthRequest, res) => {
    try {
      const listingId = Number(req.params.listingId);
      const tenant = req.authUser!;
      const startDate = clean(req.body.startDate, 30);
      const endDate = clean(req.body.endDate, 30);
      const visitRequestedAt = clean(req.body.visitRequestedAt, 40) || null;
      const notes = clean(req.body.notes, 300) || null;

      if (!startDate || !endDate) {
        return res.status(400).json({ error: 'Start and end dates are required.' });
      }

      const [listing] = await db.select().from(listings).where(eq(listings.id, listingId));
      if (!listing || listing.listingType !== 'rental' || listing.status !== 'published') {
        return res.status(404).json({ error: 'Rental listing not available.' });
      }

      const [booking] = await db
        .insert(rentalBookings)
        .values({
          listingId,
          landlordId: listing.ownerId,
          tenantId: tenant.id,
          startDate,
          endDate,
          visitRequestedAt,
          notes,
          monthlyRateEtb: listing.priceEtb,
          depositEtb: listing.depositEtb ?? listing.priceEtb,
          status: 'requested',
        })
        .returning();

      await db.insert(notifications).values({
        userId: listing.ownerId,
        titleAm: `አዲስ የኪራይ ጥያቄ — ${listing.titleAm}`,
        titleEn: `New rental request — ${listing.titleEn}`,
      });

      res.status(201).json({ booking });
    } catch (error) {
      console.error('Rental booking failed:', error);
      res.status(500).json({ error: 'Failed to submit rental request.' });
    }
  });

  router.patch('/rentals/bookings/:id/status', requireAuth, async (req: AuthRequest, res) => {
    try {
      const id = Number(req.params.id);
      const status = clean(req.body.status, 30);
      const [booking] = await db.select().from(rentalBookings).where(eq(rentalBookings.id, id));
      if (!booking) return res.status(404).json({ error: 'Booking not found.' });
      if (booking.landlordId !== req.authUser!.id && !isAdminRole(req.authUser!.activeRole)) {
        return res.status(403).json({ error: 'Only the landlord or admin can update booking status.' });
      }

      const [updated] = await db
        .update(rentalBookings)
        .set({ status })
        .where(eq(rentalBookings.id, id))
        .returning();
      res.json({ booking: updated });
    } catch (error) {
      console.error('Update booking status failed:', error);
      res.status(500).json({ error: 'Failed to update booking status.' });
    }
  });

  router.get('/rentals/bookings/:id/contract', requireAuth, async (req: AuthRequest, res) => {
    try {
      const id = Number(req.params.id);
      const [booking] = await db.select().from(rentalBookings).where(eq(rentalBookings.id, id));
      if (!booking) return res.status(404).json({ error: 'Booking not found.' });
      if (
        booking.tenantId !== req.authUser!.id &&
        booking.landlordId !== req.authUser!.id &&
        !isAdminRole(req.authUser!.activeRole)
      ) {
        return res.status(403).json({ error: 'Unauthorized.' });
      }
      const [listing] = await db.select().from(listings).where(eq(listings.id, booking.listingId));
      const contractText = [
        'MARAKIGEBEYA — STANDARD RENTAL AGREEMENT SUMMARY / የኪራይ ውል ማጠቃለያ',
        `Contract Ref: RENT-${booking.id}`,
        `Property: ${listing?.titleEn || ''} / ${listing?.titleAm || ''}`,
        `City: ${listing?.cityName || ''}, ${listing?.regionName || ''}`,
        `Term: ${booking.startDate} to ${booking.endDate}`,
        `Rate: ETB ${booking.monthlyRateEtb} | Deposit: ETB ${booking.depositEtb}`,
        `Status: ${booking.status}`,
      ].join('\n');
      res.type('text/plain').send(contractText);
    } catch (error) {
      console.error('Contract download error:', error);
      res.status(500).json({ error: 'Failed to generate contract.' });
    }
  });

  // --- PHASE 4: NON-INTRUSIVE ADS & YOUTUBE PLAYLIST ---
  router.get('/ads/playlist', async (req, res) => {
    try {
      const city = clean(req.query.city, 80) || 'Addis Ababa';
      const rows = await db.select().from(adCampaigns).where(eq(adCampaigns.status, 'active'));
      const playlist = buildAdPlaylist(rows, { city });
      res.json({ playlist });
    } catch (error) {
      console.error('Ads playlist error:', error);
      res.status(500).json({ error: 'Failed to load ad playlist.' });
    }
  });

  router.post('/ads/:id/event', async (req, res) => {
    try {
      const id = Number(req.params.id);
      const eventType = clean(req.body.eventType, 20); // impression | valid_view | click
      if (eventType === 'impression') {
        await db
          .update(adCampaigns)
          .set({
            impressionsCount: sql`${adCampaigns.impressionsCount} + 1`,
            spentEtb: sql`${adCampaigns.spentEtb} + 2`,
          })
          .where(eq(adCampaigns.id, id));
      } else if (eventType === 'valid_view') {
        await db
          .update(adCampaigns)
          .set({ validViewsCount: sql`${adCampaigns.validViewsCount} + 1` })
          .where(eq(adCampaigns.id, id));
      } else if (eventType === 'click') {
        await db
          .update(adCampaigns)
          .set({
            clicksCount: sql`${adCampaigns.clicksCount} + 1`,
            spentEtb: sql`${adCampaigns.spentEtb} + 10`,
          })
          .where(eq(adCampaigns.id, id));
      }
      res.json({ recorded: true });
    } catch (error) {
      console.error('Ad telemetry error:', error);
      res.status(500).json({ error: 'Failed to record ad event.' });
    }
  });

  router.get('/ads/mine', requireAuth, async (req: AuthRequest, res) => {
    try {
      const rows = isAdminRole(req.authUser!.activeRole)
        ? await db.select().from(adCampaigns).orderBy(desc(adCampaigns.createdAt))
        : await db
            .select()
            .from(adCampaigns)
            .where(eq(adCampaigns.advertiserId, req.authUser!.id))
            .orderBy(desc(adCampaigns.createdAt));
      res.json({ campaigns: rows });
    } catch (error) {
      console.error('Ads mine error:', error);
      res.status(500).json({ error: 'Failed to load campaigns.' });
    }
  });

  router.post('/ads', requireAuth, async (req: AuthRequest, res) => {
    try {
      const user = req.authUser!;
      const titleAm = clean(req.body.titleAm, 140);
      const titleEn = clean(req.body.titleEn, 140) || titleAm;
      const adType = clean(req.body.adType, 30) || 'banner';
      const rawYoutubeUrl = clean(req.body.youtubeUrl, 300);
      const creativeUrl = clean(req.body.creativeUrl, 300) || null;
      const targetCity = clean(req.body.targetCity, 80) || 'Addis Ababa';
      const targetCategory = clean(req.body.targetCategory, 80) || 'all';
      const durationSeconds = Math.min(60, Math.max(5, Number(req.body.durationSeconds) || 15));
      const budgetEtb = Math.max(500, Number(req.body.budgetEtb) || 2000);
      const provider = (clean(req.body.provider, 30) || 'telebirr') as PaymentProvider;
      const receiptRef = clean(req.body.receiptRef, 100) || null;
      const requestActive = req.body.publish === true;

      if (!titleAm) return res.status(400).json({ error: 'Campaign title is required.' });

      let youtubeVideoId: string | null = null;
      if (rawYoutubeUrl) {
        youtubeVideoId = parseAndValidateYouTubeUrl(rawYoutubeUrl);
        if (!youtubeVideoId) {
          return res.status(400).json({
            error: 'Invalid YouTube URL. Only official youtube.com or youtu.be video links are accepted.',
          });
        }
      }

      const kycs = await db
        .select()
        .from(kycApplications)
        .where(and(eq(kycApplications.userId, user.id), eq(kycApplications.roleType, 'advertiser')));
      const kycStatus: KycStatus = (kycs[0]?.status as KycStatus) ?? 'none';
      const gate = evaluatePublishGate(
        isAdminRole(user.activeRole) ? user.activeRole : 'advertiser',
        kycStatus,
        user.status as UserAccountStatus
      );

      if (requestActive && !gate.allowed && !req.body.submitForApproval) {
        return res.status(403).json({ error: gate.reasonEn, errorAm: gate.reasonAm });
      }

      const adapter = resolvePaymentAdapter(provider);
      const nextStatus =
        requestActive && gate.allowed && adapter.nextStatus === 'paid'
          ? 'active'
          : req.body.submitForApproval || requestActive
          ? 'pending_approval'
          : 'draft';

      const [created] = await db
        .insert(adCampaigns)
        .values({
          advertiserId: user.id,
          titleAm,
          titleEn,
          adType,
          creativeUrl,
          youtubeVideoId,
          targetCity,
          targetCategory,
          durationSeconds,
          budgetEtb,
          endsAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
          status: nextStatus,
        })
        .returning();

      if (nextStatus !== 'draft') {
        const totals = calculateOrderTotals(budgetEtb, 0);
        await db.insert(payments).values({
          idempotencyKey: `ad-${created.id}-${Date.now()}`,
          invoiceNumber: `ET-AD-${Date.now().toString().slice(-7)}`,
          payerId: user.id,
          targetType: 'ad_campaign',
          targetId: created.id,
          provider,
          mode: adapter.mode,
          subtotalEtb: totals.subtotalEtb,
          vatEtb: totals.vatEtb,
          amountEtb: totals.totalEtb,
          receiptRef,
          status: adapter.nextStatus,
        });
      }

      res.status(201).json({ campaign: created });
    } catch (error) {
      console.error('Create ad campaign error:', error);
      res.status(500).json({ error: 'Failed to create campaign.' });
    }
  });

  router.post(
    '/admin/ads/:id/decision',
    requireAuth,
    requirePermission('manage_settings'),
    async (req: AuthRequest, res) => {
      try {
        const id = Number(req.params.id);
        const decision = clean(req.body.decision, 20);
        if (!['active', 'paused'].includes(decision)) {
          return res.status(400).json({ error: 'Decision must be active or paused.' });
        }
        const [updated] = await db
          .update(adCampaigns)
          .set({ status: decision })
          .where(eq(adCampaigns.id, id))
          .returning();
        if (!updated) return res.status(404).json({ error: 'Campaign not found.' });
        res.json({ campaign: updated });
      } catch (error) {
        console.error('Ad decision error:', error);
        res.status(500).json({ error: 'Failed to update campaign.' });
      }
    }
  );

  // --- PHASE 5: AFFILIATE & SOCIAL AUTO-SHARE ---
  router.get('/affiliate/me', requireAuth, async (req: AuthRequest, res) => {
    try {
      const userId = req.authUser!.id;
      let [profile] = await db
        .select()
        .from(affiliateProfiles)
        .where(eq(affiliateProfiles.userId, userId));

      if (!profile) {
        const code = `AFF-${userId}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
        const [created] = await db
          .insert(affiliateProfiles)
          .values({ userId, referralCode: code })
          .returning();
        profile = created;
      }

      const myCommissions = await db
        .select()
        .from(commissions)
        .where(eq(commissions.affiliateUserId, userId))
        .orderBy(desc(commissions.createdAt));

      const myPayouts = await db
        .select()
        .from(payouts)
        .where(eq(payouts.userId, userId))
        .orderBy(desc(payouts.createdAt));

      res.json({ profile, commissions: myCommissions, payouts: myPayouts });
    } catch (error) {
      console.error('Affiliate fetch error:', error);
      res.status(500).json({ error: 'Failed to load affiliate dashboard.' });
    }
  });

  router.post('/affiliate/click', async (req, res) => {
    try {
      const referralCode = clean(req.body.referralCode, 40);
      const listingId = Number(req.body.listingId) || null;
      if (!referralCode) return res.status(400).json({ error: 'Missing referral code.' });

      const visitorHash = crypto
        .createHash('sha256')
        .update(`${req.ip || 'ip'}:${req.headers['user-agent'] || ''}:${referralCode}`)
        .digest('hex');

      const recent = await db
        .select()
        .from(affiliateClicks)
        .where(
          and(
            eq(affiliateClicks.referralCode, referralCode),
            eq(affiliateClicks.visitorHash, visitorHash)
          )
        );

      const isDuplicate = recent.length > 0;
      await db.insert(affiliateClicks).values({
        referralCode,
        listingId,
        visitorHash,
        isFlaggedFraud: isDuplicate,
      });

      if (!isDuplicate) {
        await db
          .update(affiliateProfiles)
          .set({ totalClicks: sql`${affiliateProfiles.totalClicks} + 1` })
          .where(eq(affiliateProfiles.referralCode, referralCode));
      }

      res.json({ tracked: !isDuplicate, flaggedDuplicate: isDuplicate });
    } catch (error) {
      console.error('Affiliate click error:', error);
      res.status(500).json({ error: 'Click tracking failed.' });
    }
  });

  router.post('/affiliate/payout', requireAuth, async (req: AuthRequest, res) => {
    try {
      const userId = req.authUser!.id;
      const amountEtb = Math.round(Number(req.body.amountEtb) || 0);
      const destinationMethod = clean(req.body.destinationMethod, 30) || 'telebirr';
      const destinationAccount = clean(req.body.destinationAccount, 80);

      if (amountEtb < 100 || !destinationAccount) {
        return res.status(400).json({ error: 'Minimum payout is ETB 100 and account is required.' });
      }

      const [profile] = await db
        .select()
        .from(affiliateProfiles)
        .where(eq(affiliateProfiles.userId, userId));
      const available = (profile?.approvedCommissionEtb ?? 0) - (profile?.paidOutEtb ?? 0);
      if (amountEtb > available) {
        return res.status(400).json({ error: `Requested amount exceeds available balance (ETB ${available}).` });
      }

      const [payout] = await db
        .insert(payouts)
        .values({ userId, amountEtb, destinationMethod, destinationAccount, status: 'requested' })
        .returning();

      res.status(201).json({ payout });
    } catch (error) {
      console.error('Payout request error:', error);
      res.status(500).json({ error: 'Failed to request payout.' });
    }
  });

  router.get('/social/state', requireAuth, async (req: AuthRequest, res) => {
    try {
      const accounts = await db
        .select()
        .from(socialAccounts)
        .where(eq(socialAccounts.userId, req.authUser!.id));
      const queue = await db
        .select()
        .from(socialPostQueue)
        .orderBy(desc(socialPostQueue.createdAt))
        .limit(20);
      res.json({ accounts, queue });
    } catch (error) {
      console.error('Social state error:', error);
      res.status(500).json({ error: 'Failed to load social queue.' });
    }
  });

  router.post('/social/connect', requireAuth, async (req: AuthRequest, res) => {
    try {
      const platform = clean(req.body.platform, 40);
      const accountHandle = clean(req.body.accountHandle, 100);
      if (!['facebook_page', 'instagram_pro', 'telegram_channel'].includes(platform) || !accountHandle) {
        return res.status(400).json({ error: 'Valid platform and handle are required.' });
      }
      const mode =
        platform === 'telegram_channel' && process.env.TELEGRAM_BOT_TOKEN ? 'live' : 'sandbox';
      const [created] = await db
        .insert(socialAccounts)
        .values({
          userId: req.authUser!.id,
          platform,
          accountHandle,
          connectionMode: mode,
        })
        .returning();
      res.status(201).json({ account: created });
    } catch (error) {
      console.error('Social connect error:', error);
      res.status(500).json({ error: 'Failed to connect social account.' });
    }
  });

  router.post('/social/queue', requireAuth, async (req: AuthRequest, res) => {
    try {
      const socialAccountId = Number(req.body.socialAccountId);
      const listingId = Number(req.body.listingId) || null;
      const messageText = clean(req.body.messageText, 500);
      if (!socialAccountId || !messageText) {
        return res.status(400).json({ error: 'Account and post text are required.' });
      }
      const [account] = await db
        .select()
        .from(socialAccounts)
        .where(and(eq(socialAccounts.id, socialAccountId), eq(socialAccounts.userId, req.authUser!.id)));
      if (!account) return res.status(404).json({ error: 'Connected account not found.' });

      const status = account.connectionMode === 'sandbox' ? 'posted' : 'queued';
      const [item] = await db
        .insert(socialPostQueue)
        .values({
          socialAccountId,
          listingId,
          messageText,
          status,
          attempts: 1,
        })
        .returning();
      res.status(201).json({ item });
    } catch (error) {
      console.error('Social queue error:', error);
      res.status(500).json({ error: 'Failed to queue social post.' });
    }
  });

  // --- PHASE 2 & 6: MESSAGES, NOTIFICATIONS, SUPPORT TICKETS & PRIVACY EXPORT ---
  router.get('/messages', requireAuth, async (req: AuthRequest, res) => {
    try {
      const userId = req.authUser!.id;
      const rows = await db
        .select()
        .from(messages)
        .where(or(eq(messages.senderId, userId), eq(messages.recipientId, userId)))
        .orderBy(desc(messages.createdAt))
        .limit(40);
      res.json({ messages: rows });
    } catch (error) {
      console.error('Messages fetch error:', error);
      res.status(500).json({ error: 'Failed to load messages.' });
    }
  });

  router.post('/messages', requireAuth, async (req: AuthRequest, res) => {
    try {
      const recipientId = Number(req.body.recipientId);
      const listingId = Number(req.body.listingId) || null;
      const body = clean(req.body.body, 500);
      if (!recipientId || !body) {
        return res.status(400).json({ error: 'Recipient and message body are required.' });
      }
      const [msg] = await db
        .insert(messages)
        .values({
          senderId: req.authUser!.id,
          recipientId,
          listingId,
          body,
        })
        .returning();
      res.status(201).json({ message: msg });
    } catch (error) {
      console.error('Send message error:', error);
      res.status(500).json({ error: 'Failed to send message.' });
    }
  });

  router.get('/notifications', requireAuth, async (req: AuthRequest, res) => {
    try {
      const rows = await db
        .select()
        .from(notifications)
        .where(eq(notifications.userId, req.authUser!.id))
        .orderBy(desc(notifications.createdAt))
        .limit(20);
      res.json({ notifications: rows });
    } catch (error) {
      console.error('Notifications fetch error:', error);
      res.status(500).json({ error: 'Failed to load notifications.' });
    }
  });

  router.post('/notifications/read-all', requireAuth, async (req: AuthRequest, res) => {
    await db
      .update(notifications)
      .set({ isRead: true })
      .where(eq(notifications.userId, req.authUser!.id));
    res.json({ ok: true });
  });

  router.get('/support/tickets', requireAuth, async (req: AuthRequest, res) => {
    try {
      const user = req.authUser!;
      const canSeeAll = isAdminRole(user.activeRole) || user.activeRole === 'support';
      const rows = canSeeAll
        ? await db.select().from(supportTickets).orderBy(desc(supportTickets.createdAt))
        : await db
            .select()
            .from(supportTickets)
            .where(eq(supportTickets.reporterId, user.id))
            .orderBy(desc(supportTickets.createdAt));
      res.json({ tickets: rows });
    } catch (error) {
      console.error('Support tickets fetch error:', error);
      res.status(500).json({ error: 'Failed to load tickets.' });
    }
  });

  router.post('/support/tickets', requireAuth, async (req: AuthRequest, res) => {
    try {
      const ticketType = clean(req.body.ticketType, 30) || 'general';
      const targetListingId = Number(req.body.targetListingId) || null;
      const subject = clean(req.body.subject, 140);
      const description = clean(req.body.description, 600);
      if (!subject || !description) {
        return res.status(400).json({ error: 'Subject and description are required.' });
      }
      const [ticket] = await db
        .insert(supportTickets)
        .values({
          reporterId: req.authUser!.id,
          ticketType,
          targetListingId,
          subject,
          description,
        })
        .returning();
      res.status(201).json({ ticket });
    } catch (error) {
      console.error('Create ticket error:', error);
      res.status(500).json({ error: 'Failed to submit ticket.' });
    }
  });

  router.patch('/support/tickets/:id', requireAuth, requirePermission('manage_disputes'), async (req: AuthRequest, res) => {
    try {
      const id = Number(req.params.id);
      const status = clean(req.body.status, 30);
      const resolutionNote = clean(req.body.resolutionNote, 400);
      const [updated] = await db
        .update(supportTickets)
        .set({ status, resolutionNote, handledBy: req.authUser!.id })
        .where(eq(supportTickets.id, id))
        .returning();
      await writeAuditLog({
        actorUserId: req.authUser!.id,
        actorEmail: req.authUser!.email || req.authUser!.phone,
        action: 'support.ticket_updated',
        targetType: 'support_ticket',
        targetId: String(id),
        reason: resolutionNote || status,
      });
      res.json({ ticket: updated });
    } catch (error) {
      console.error('Resolve ticket error:', error);
      res.status(500).json({ error: 'Failed to update ticket.' });
    }
  });

  router.get('/me/export-data', requireAuth, async (req: AuthRequest, res) => {
    try {
      const userId = req.authUser!.id;
      const myOrders = await db.select().from(orders).where(eq(orders.buyerId, userId));
      const myBookings = await db.select().from(rentalBookings).where(eq(rentalBookings.tenantId, userId));
      const myTickets = await db.select().from(supportTickets).where(eq(supportTickets.reporterId, userId));
      res.json({
        exportedAtUtc: new Date().toISOString(),
        profile: req.authUser,
        orders: myOrders,
        rentalBookings: myBookings,
        supportTickets: myTickets,
      });
    } catch (error) {
      console.error('Data export error:', error);
      res.status(500).json({ error: 'Data export failed.' });
    }
  });

  router.post('/me/delete-request', requireAuth, async (req: AuthRequest, res) => {
    await writeAuditLog({
      actorUserId: req.authUser!.id,
      actorEmail: req.authUser!.email || req.authUser!.phone,
      action: 'privacy.delete_requested',
      targetType: 'user',
      targetId: String(req.authUser!.id),
      reason: 'User submitted personal data deletion request',
    });
    res.json({
      recorded: true,
      messageAm: 'የግል መረጃ ስረዛ ጥያቄዎ በኦዲት መዝገብ ተመዝግቧል።',
      messageEn: 'Your personal data deletion request has been logged for compliance processing.',
    });
  });

  // --- ADDITIONAL PHASE 2-5 ENDPOINTS ---
  router.patch('/listings/:id/publish', requireAuth, async (req: AuthRequest, res) => {
    try {
      const id = Number(req.params.id);
      const user = req.authUser!;
      const [item] = await db.select().from(listings).where(eq(listings.id, id));
      if (!item) return res.status(404).json({ error: 'Listing not found.' });
      if (item.ownerId !== user.id && !isAdminRole(user.activeRole)) {
        return res.status(403).json({ error: 'Not authorized to modify this listing.' });
      }
      const nextStatus = req.body.status === 'draft' ? 'draft' : 'published';
      if (nextStatus === 'published' && !isAdminRole(user.activeRole)) {
        const roleNeeded = item.listingType === 'rental' ? 'landlord' : 'vendor';
        const kycs = await db.select().from(kycApplications).where(eq(kycApplications.userId, user.id));
        const matchingKyc = kycs.find((k) => k.roleType === roleNeeded);
        const kycStatus: KycStatus = (matchingKyc?.status as KycStatus) ?? 'none';
        const gate = evaluatePublishGate(roleNeeded, kycStatus, user.status as UserAccountStatus);
        if (!gate.allowed) {
          return res.status(403).json({ error: gate.reasonEn, errorAm: gate.reasonAm });
        }
      }
      const [updated] = await db
        .update(listings)
        .set({ status: nextStatus, updatedAt: new Date() })
        .where(eq(listings.id, id))
        .returning();
      res.json({ listing: updated });
    } catch (error) {
      console.error('Publish listing error:', error);
      res.status(500).json({ error: 'Failed to update listing status.' });
    }
  });

  router.post('/payments/webhook/:provider', async (req, res) => {
    try {
      const provider = clean(req.params.provider, 30);
      const idempotencyKey = clean(req.body.idempotencyKey, 120);
      const status = clean(req.body.status, 20) === 'failed' ? 'failed' : 'paid';
      if (!idempotencyKey) return res.status(400).json({ error: 'Missing idempotencyKey.' });

      const signature = clean(req.headers['x-webhook-signature'] as string, 200);
      const secret = process.env.CARD_GATEWAY_SECRET || process.env.TELEBIRR_API_KEY;
      if (secret && signature) {
        const expected = crypto.createHmac('sha256', secret).update(JSON.stringify(req.body)).digest('hex');
        if (signature !== expected) {
          return res.status(401).json({ error: 'Invalid webhook signature.' });
        }
      }

      const [pmt] = await db.select().from(payments).where(eq(payments.idempotencyKey, idempotencyKey));
      if (!pmt) return res.status(404).json({ error: 'Payment record not found.' });
      if (pmt.status === status) return res.json({ payment: pmt, idempotentReplay: true });

      const [updated] = await db
        .update(payments)
        .set({ status, reconciledReason: `Webhook (${provider})`, updatedAt: new Date() })
        .where(eq(payments.id, pmt.id))
        .returning();

      if (status === 'paid' && pmt.targetType === 'order') {
        await db.update(orders).set({ status: 'paid' }).where(eq(orders.id, pmt.targetId));
      } else if (status === 'paid' && pmt.targetType === 'package') {
        await db
          .update(subscriptions)
          .set({ status: 'active', startsAt: new Date(), expiresAt: new Date(Date.now() + 30 * 86400_000) })
          .where(eq(subscriptions.id, pmt.targetId));
      }

      res.json({ payment: updated });
    } catch (error) {
      console.error('Webhook error:', error);
      res.status(500).json({ error: 'Webhook processing failed.' });
    }
  });

  router.post(
    '/admin/packages',
    requireAuth,
    requirePermission('manage_settings'),
    async (req: AuthRequest, res) => {
      try {
        const code = clean(req.body.code, 40) || `pkg-${Date.now().toString().slice(-5)}`;
        const nameAm = clean(req.body.nameAm, 120);
        const nameEn = clean(req.body.nameEn, 120) || nameAm;
        const targetRole = clean(req.body.targetRole, 30) || 'vendor';
        const durationDays = Math.max(1, Number(req.body.durationDays) || 30);
        const priceEtb = Math.max(50, Number(req.body.priceEtb) || 500);
        const maxListings = Math.max(1, Number(req.body.maxListings) || 10);
        const includesFeatured = Boolean(req.body.includesFeatured);
        if (!nameAm) return res.status(400).json({ error: 'Package name is required.' });
        const [pkg] = await db
          .insert(packages)
          .values({ code, nameAm, nameEn, targetRole, durationDays, priceEtb, maxListings, includesFeatured })
          .returning();
        await writeAuditLog({
          actorUserId: req.authUser!.id,
          actorEmail: req.authUser!.email || req.authUser!.phone,
          action: 'package.created',
          targetType: 'package',
          targetId: String(pkg.id),
          reason: `${pkg.nameEn} (ETB ${pkg.priceEtb})`,
        });
        res.status(201).json({ package: pkg });
      } catch (error) {
        console.error('Create package error:', error);
        res.status(500).json({ error: 'Failed to create package.' });
      }
    }
  );

  router.patch(
    '/admin/packages/:id',
    requireAuth,
    requirePermission('manage_settings'),
    async (req: AuthRequest, res) => {
      try {
        const id = Number(req.params.id);
        const updates: Record<string, unknown> = {};
        if (req.body.priceEtb !== undefined) updates.priceEtb = Math.max(50, Number(req.body.priceEtb));
        if (req.body.isActive !== undefined) updates.isActive = Boolean(req.body.isActive);
        if (req.body.durationDays !== undefined) updates.durationDays = Math.max(1, Number(req.body.durationDays));
        const [updated] = await db.update(packages).set(updates).where(eq(packages.id, id)).returning();
        if (!updated) return res.status(404).json({ error: 'Package not found.' });
        res.json({ package: updated });
      } catch (error) {
        console.error('Update package error:', error);
        res.status(500).json({ error: 'Failed to update package.' });
      }
    }
  );

  router.get(
    '/admin/affiliate/payouts',
    requireAuth,
    requirePermission('manage_settings'),
    async (_req, res) => {
      try {
        const rows = await db
          .select({ payout: payouts, userName: users.fullName, userContact: users.phone })
          .from(payouts)
          .innerJoin(users, eq(payouts.userId, users.id))
          .orderBy(desc(payouts.createdAt));
        res.json({ payouts: rows });
      } catch (error) {
        console.error('Admin payouts fetch error:', error);
        res.status(500).json({ error: 'Failed to load payouts.' });
      }
    }
  );

  router.post(
    '/admin/affiliate/payouts/:id/decision',
    requireAuth,
    requirePermission('manage_settings'),
    async (req: AuthRequest, res) => {
      try {
        const id = Number(req.params.id);
        const decision = clean(req.body.decision, 20);
        if (!['paid', 'rejected'].includes(decision)) {
          return res.status(400).json({ error: 'Decision must be paid or rejected.' });
        }
        const [target] = await db.select().from(payouts).where(eq(payouts.id, id));
        if (!target) return res.status(404).json({ error: 'Payout not found.' });
        if (target.status === 'paid') return res.json({ payout: target });

        const [updated] = await db
          .update(payouts)
          .set({ status: decision, processedBy: req.authUser!.id })
          .where(eq(payouts.id, id))
          .returning();

        if (decision === 'paid') {
          await db
            .update(affiliateProfiles)
            .set({ paidOutEtb: sql`${affiliateProfiles.paidOutEtb} + ${target.amountEtb}` })
            .where(eq(affiliateProfiles.userId, target.userId));
        }

        await writeAuditLog({
          actorUserId: req.authUser!.id,
          actorEmail: req.authUser!.email || req.authUser!.phone,
          action: `affiliate.payout_${decision}`,
          targetType: 'payout',
          targetId: String(id),
          reason: `ETB ${target.amountEtb} -> ${target.destinationMethod}`,
        });

        res.json({ payout: updated });
      } catch (error) {
        console.error('Payout decision error:', error);
        res.status(500).json({ error: 'Failed to update payout.' });
      }
    }
  );

  router.post('/social/queue/:id/retry', requireAuth, async (req: AuthRequest, res) => {
    try {
      const id = Number(req.params.id);
      const [row] = await db.select().from(socialPostQueue).where(eq(socialPostQueue.id, id));
      if (!row) return res.status(404).json({ error: 'Queued post not found.' });
      const [account] = await db.select().from(socialAccounts).where(eq(socialAccounts.id, row.socialAccountId));
      if (!account || (account.userId !== req.authUser!.id && !isAdminRole(req.authUser!.activeRole))) {
        return res.status(403).json({ error: 'Unauthorized.' });
      }
      const nextStatus = account.connectionMode === 'sandbox' ? 'posted' : 'queued';
      const [updated] = await db
        .update(socialPostQueue)
        .set({ status: nextStatus, attempts: row.attempts + 1, errorLog: null })
        .where(eq(socialPostQueue.id, id))
        .returning();
      res.json({ item: updated });
    } catch (error) {
      console.error('Retry social post error:', error);
      res.status(500).json({ error: 'Failed to retry post.' });
    }
  });

  // --- EARN HUB: AFFILIATE, ZERO-CAPITAL RESELLER, VENDOR REFERRALS, MICRO-SERVICES & ETB WALLET ---
  router.get('/earn/overview', requireAuth, async (req: AuthRequest, res) => {
    try {
      const userId = req.authUser!.id;
      const wallet = await ensureUserWallet(db, userId);

      let [affiliateProfile] = await db
        .select()
        .from(affiliateProfiles)
        .where(eq(affiliateProfiles.userId, userId));
      if (!affiliateProfile) {
        const cleanUser = req.authUser!.fullName
          .toLowerCase()
          .replace(/[^a-z0-9]/g, '')
          .slice(0, 8) || `u${userId}`;
        const code = `${cleanUser}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
        const [created] = await db
          .insert(affiliateProfiles)
          .values({ userId, referralCode: code })
          .returning();
        affiliateProfile = created;
      }

      const txRows = await db
        .select()
        .from(walletTransactions)
        .where(eq(walletTransactions.userId, userId))
        .orderBy(desc(walletTransactions.createdAt))
        .limit(40);

      const markups = await db
        .select({
          markup: resellerMarkups,
          listingTitleAm: listings.titleAm,
          listingTitleEn: listings.titleEn,
          basePriceEtb: listings.priceEtb,
          cityName: listings.cityName,
          imageUrl: listings.imageUrl,
        })
        .from(resellerMarkups)
        .innerJoin(listings, eq(resellerMarkups.listingId, listings.id))
        .where(eq(resellerMarkups.resellerUserId, userId))
        .orderBy(desc(resellerMarkups.createdAt));

      const myServices = await db
        .select()
        .from(microServices)
        .where(eq(microServices.userId, userId))
        .orderBy(desc(microServices.createdAt));

      const referredSubs = await db
        .select({
          id: subscriptions.id,
          status: subscriptions.status,
          pkgNameEn: packages.nameEn,
          pkgPriceEtb: packages.priceEtb,
          createdAt: subscriptions.createdAt,
        })
        .from(subscriptions)
        .innerJoin(packages, eq(subscriptions.packageId, packages.id))
        .where(eq(subscriptions.referredByUserId, userId))
        .orderBy(desc(subscriptions.createdAt));

      res.json({
        wallet,
        transactions: txRows,
        affiliateProfile,
        resellerMarkups: markups.map((m) => ({
          ...m.markup,
          listingTitleAm: m.listingTitleAm,
          listingTitleEn: m.listingTitleEn,
          basePriceEtb: m.basePriceEtb,
          cityName: m.cityName,
          imageUrl: m.imageUrl,
        })),
        myServices,
        vendorReferrals: referredSubs,
      });
    } catch (error) {
      console.error('Earn overview failed:', error);
      res.status(500).json({ error: 'Failed to load Earn Hub overview.' });
    }
  });

  router.post('/earn/resell', requireAuth, async (req: AuthRequest, res) => {
    try {
      const userId = req.authUser!.id;
      const listingId = Number(req.body.listingId);
      const markupEtb = Math.round(Number(req.body.markupEtb) || 0);
      if (!Number.isFinite(listingId) || markupEtb < 20) {
        return res.status(400).json({ error: 'Select a product and set a markup of at least ETB 20.' });
      }
      const [listing] = await db.select().from(listings).where(eq(listings.id, listingId));
      if (!listing || listing.status !== 'published') {
        return res.status(404).json({ error: 'Product not found.' });
      }
      if (listing.ownerId === userId) {
        return res.status(400).json({ error: 'You cannot create a reseller markup on your own listing.' });
      }
      const shareCode = `RSL-${userId}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
      const [created] = await db
        .insert(resellerMarkups)
        .values({
          resellerUserId: userId,
          listingId,
          shareCode,
          markupEtb,
        })
        .returning();
      res.status(201).json({ markup: created });
    } catch (error) {
      console.error('Create reseller markup failed:', error);
      res.status(500).json({ error: 'Failed to create reseller listing.' });
    }
  });

  router.get('/earn/resell/:code', async (req, res) => {
    try {
      const code = clean(req.params.code, 50);
      const [row] = await db
        .select({ markup: resellerMarkups, listing: listings })
        .from(resellerMarkups)
        .innerJoin(listings, eq(resellerMarkups.listingId, listings.id))
        .where(and(eq(resellerMarkups.shareCode, code), eq(resellerMarkups.isActive, true)));
      if (!row) return res.status(404).json({ error: 'Reseller link not found.' });
      res.json({
        markup: row.markup,
        listing: row.listing,
        finalPriceEtb: (row.listing.discountPriceEtb ?? row.listing.priceEtb) + row.markup.markupEtb,
      });
    } catch (error) {
      console.error('Lookup reseller failed:', error);
      res.status(500).json({ error: 'Lookup failed.' });
    }
  });

  router.get('/earn/services', async (req, res) => {
    try {
      const city = clean(req.query.city, 80);
      const serviceType = clean(req.query.serviceType, 30);
      const rows = await db
        .select({
          service: microServices,
          providerName: users.fullName,
        })
        .from(microServices)
        .innerJoin(users, eq(microServices.userId, users.id))
        .where(eq(microServices.status, 'active'))
        .orderBy(desc(microServices.createdAt));

      const filtered = rows
        .map((r) => ({ ...r.service, providerName: r.providerName }))
        .filter((item) => {
          if (city && city !== 'ALL' && item.cityName.toLowerCase() !== city.toLowerCase()) return false;
          if (serviceType && serviceType !== 'all' && item.serviceType !== serviceType) return false;
          return true;
        });

      res.json({ services: filtered });
    } catch (error) {
      console.error('Load micro-services failed:', error);
      res.status(500).json({ error: 'Failed to load micro-services.' });
    }
  });

  router.post('/earn/services', requireAuth, async (req: AuthRequest, res) => {
    try {
      const userId = req.authUser!.id;
      const serviceType = req.body.serviceType === 'delivery_runner' ? 'delivery_runner' : 'micro_service';
      const titleAm = clean(req.body.titleAm, 140);
      const titleEn = clean(req.body.titleEn, 140) || titleAm;
      const descriptionAm = clean(req.body.descriptionAm, 400) || titleAm;
      const descriptionEn = clean(req.body.descriptionEn, 400) || titleEn;
      const category = clean(req.body.category, 80) || (serviceType === 'delivery_runner' ? 'Delivery Runner' : 'Freelance & Repair');
      const cityName = clean(req.body.cityName, 80) || 'Addis Ababa';
      const subCityName = clean(req.body.subCityName, 80) || null;
      const neighborhood = clean(req.body.neighborhood, 80) || null;
      const rateEtb = Math.max(50, Math.round(Number(req.body.rateEtb) || 150));
      const rateUnit = ['job', 'hour', 'delivery'].includes(req.body.rateUnit)
        ? req.body.rateUnit
        : serviceType === 'delivery_runner'
        ? 'delivery'
        : 'job';

      if (!titleAm) return res.status(400).json({ error: 'Service title is required.' });

      const [created] = await db
        .insert(microServices)
        .values({
          userId,
          serviceType,
          titleAm,
          titleEn,
          descriptionAm,
          descriptionEn,
          category,
          cityName,
          subCityName,
          neighborhood,
          rateEtb,
          rateUnit,
        })
        .returning();

      res.status(201).json({ service: created });
    } catch (error) {
      console.error('Create micro-service failed:', error);
      res.status(500).json({ error: 'Failed to create micro-service.' });
    }
  });

  router.post('/earn/wallet/withdraw', requireAuth, async (req: AuthRequest, res) => {
    try {
      const userId = req.authUser!.id;
      const amountEtb = Math.round(Number(req.body.amountEtb) || 0);
      const destinationMethod = clean(req.body.destinationMethod, 30) || 'telebirr';
      const destinationAccount = clean(req.body.destinationAccount, 80);

      if (amountEtb < 100 || !destinationAccount) {
        return res.status(400).json({ error: 'Minimum withdrawal is ETB 100 and Telebirr/CBE account is required.' });
      }
      const wallet = await ensureUserWallet(db, userId);
      if (amountEtb > wallet.availableEtb) {
        return res.status(400).json({
          error: `Requested withdrawal exceeds available wallet balance (ETB ${wallet.availableEtb}).`,
        });
      }

      const [payout] = await db
        .insert(payouts)
        .values({ userId, amountEtb, destinationMethod, destinationAccount, status: 'requested' })
        .returning();

      await db
        .update(wallets)
        .set({
          availableEtb: sql`${wallets.availableEtb} - ${amountEtb}`,
          totalWithdrawnEtb: sql`${wallets.totalWithdrawnEtb} + ${amountEtb}`,
          updatedAt: new Date(),
        })
        .where(eq(wallets.id, wallet.id));

      await db.insert(walletTransactions).values({
        walletId: wallet.id,
        userId,
        txType: 'withdrawal',
        amountEtb,
        status: 'pending',
        referenceId: `PAYOUT-${payout.id}`,
        note: `Withdrawal via ${destinationMethod.toUpperCase()} (${destinationAccount})`,
      });

      res.status(201).json({ payout });
    } catch (error) {
      console.error('Wallet withdrawal error:', error);
      res.status(500).json({ error: 'Failed to submit withdrawal request.' });
    }
  });

  return router;
}
