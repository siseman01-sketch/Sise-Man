-- Ethiopian Multi-Vendor Ecosystem & Super-Marketplace
-- PostgreSQL Schema & Row-Level Security (RLS) Migration Blueprint
-- Covers: users, vendors, subscription_plans, vendor_subscriptions, products,
--         rentals, orders, affiliate_links, reseller_markups, wallets,
--         wallet_transactions, ad_campaigns, micro_services, and messages.

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. USERS & PROFILES
CREATE TABLE IF NOT EXISTS public.users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  auth_uid UUID UNIQUE,
  email TEXT UNIQUE,
  phone TEXT,
  full_name TEXT NOT NULL,
  preferred_language TEXT NOT NULL DEFAULT 'am' CHECK (preferred_language IN ('am', 'en')),
  city TEXT NOT NULL DEFAULT 'Addis Ababa',
  sub_city TEXT,
  neighborhood TEXT,
  active_role TEXT NOT NULL DEFAULT 'buyer' CHECK (active_role IN ('buyer', 'vendor', 'landlord', 'earner', 'admin')),
  is_admin BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. VENDORS & LANDLORDS
CREATE TABLE IF NOT EXISTS public.vendors (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  shop_username TEXT NOT NULL UNIQUE,
  business_name_en TEXT NOT NULL,
  business_name_am TEXT NOT NULL,
  vendor_type TEXT NOT NULL DEFAULT 'vendor' CHECK (vendor_type IN ('vendor', 'landlord', 'both')),
  trade_license_number TEXT,
  tin_number TEXT,
  kyc_status TEXT NOT NULL DEFAULT 'pending' CHECK (kyc_status IN ('pending', 'approved', 'rejected', 'suspended')),
  is_verified BOOLEAN NOT NULL DEFAULT FALSE,
  city TEXT NOT NULL DEFAULT 'Addis Ababa',
  sub_city TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. SUBSCRIPTION PLANS (0% Commission Model)
CREATE TABLE IF NOT EXISTS public.subscription_plans (
  id TEXT PRIMARY KEY CHECK (id IN ('starter', 'standard', 'pro')),
  name_en TEXT NOT NULL,
  name_am TEXT NOT NULL,
  monthly_price_etb INTEGER NOT NULL DEFAULT 0,
  quarterly_price_etb INTEGER NOT NULL DEFAULT 0,
  annual_price_etb INTEGER NOT NULL DEFAULT 0,
  max_listings INTEGER, -- NULL = Unlimited
  commission_pct INTEGER NOT NULL DEFAULT 0 CHECK (commission_pct = 0),
  verified_badge BOOLEAN NOT NULL DEFAULT FALSE,
  featured_placement BOOLEAN NOT NULL DEFAULT FALSE,
  analytics_enabled BOOLEAN NOT NULL DEFAULT FALSE
);

-- 4. VENDOR SUBSCRIPTIONS (Monthly / Quarterly / Annual + Referral Bonus Tracking)
CREATE TABLE IF NOT EXISTS public.vendor_subscriptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  vendor_id UUID NOT NULL REFERENCES public.vendors(id) ON DELETE CASCADE,
  plan_id TEXT NOT NULL REFERENCES public.subscription_plans(id),
  billing_cycle TEXT NOT NULL CHECK (billing_cycle IN ('monthly', 'quarterly', 'annual')),
  payment_method TEXT NOT NULL CHECK (payment_method IN ('telebirr', 'cbe_birr', 'chapa_arifpay', 'bank_transfer')),
  receipt_reference TEXT,
  amount_etb INTEGER NOT NULL,
  referred_by_user_id UUID REFERENCES public.users(id),
  status TEXT NOT NULL DEFAULT 'pending_approval' CHECK (status IN ('pending_approval', 'active', 'expiring_soon', 'expired')),
  starts_at TIMESTAMPTZ,
  expires_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. PRODUCTS (Physical & Digital Goods)
CREATE TABLE IF NOT EXISTS public.products (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  vendor_id UUID NOT NULL REFERENCES public.vendors(id) ON DELETE CASCADE,
  product_type TEXT NOT NULL CHECK (product_type IN ('physical', 'digital')),
  title_en TEXT NOT NULL,
  title_am TEXT NOT NULL,
  description_en TEXT NOT NULL,
  description_am TEXT NOT NULL,
  category TEXT NOT NULL,
  price_etb INTEGER NOT NULL CHECK (price_etb >= 0),
  stock_qty INTEGER NOT NULL DEFAULT 1,
  digital_storage_path TEXT,
  affiliate_commission_pct INTEGER NOT NULL DEFAULT 5,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'paused_by_expiry')),
  is_featured BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 6. RENTALS (Hierarchical City -> Sub-City -> Neighborhood)
CREATE TABLE IF NOT EXISTS public.rentals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  landlord_id UUID NOT NULL REFERENCES public.vendors(id) ON DELETE CASCADE,
  rental_category TEXT NOT NULL CHECK (rental_category IN ('house', 'room', 'office', 'car', 'equipment')),
  title_en TEXT NOT NULL,
  title_am TEXT NOT NULL,
  city TEXT NOT NULL,
  sub_city TEXT NOT NULL,
  neighborhood TEXT NOT NULL,
  price_etb INTEGER NOT NULL CHECK (price_etb >= 0),
  rental_period TEXT NOT NULL DEFAULT 'month' CHECK (rental_period IN ('day', 'week', 'month', 'year')),
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'paused_by_expiry')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 7. ORDERS (Phone Privacy Protected until Order Confirmed)
CREATE TABLE IF NOT EXISTS public.orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_number TEXT NOT NULL UNIQUE,
  buyer_id UUID NOT NULL REFERENCES public.users(id),
  vendor_id UUID NOT NULL REFERENCES public.vendors(id),
  product_id UUID REFERENCES public.products(id),
  subtotal_etb INTEGER NOT NULL,
  reseller_markup_etb INTEGER NOT NULL DEFAULT 0,
  total_etb INTEGER NOT NULL,
  payment_method TEXT NOT NULL,
  affiliate_code TEXT,
  reseller_code TEXT,
  status TEXT NOT NULL DEFAULT 'pending_payment' CHECK (status IN ('pending_payment', 'confirmed', 'paid', 'shipped', 'delivered', 'cancelled')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 8. AFFILIATE LINKS (?ref=username)
CREATE TABLE IF NOT EXISTS public.affiliate_links (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  product_id UUID REFERENCES public.products(id) ON DELETE CASCADE,
  ref_code TEXT NOT NULL UNIQUE,
  clicks_count INTEGER NOT NULL DEFAULT 0,
  conversions_count INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 9. RESELLER MARKUPS (Zero-Capital Dropshipping)
CREATE TABLE IF NOT EXISTS public.reseller_markups (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  reseller_user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  share_code TEXT NOT NULL UNIQUE,
  markup_etb INTEGER NOT NULL CHECK (markup_etb > 0),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 10. WALLETS & WALLET TRANSACTIONS (ETB)
CREATE TABLE IF NOT EXISTS public.wallets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL UNIQUE REFERENCES public.users(id) ON DELETE CASCADE,
  pending_etb INTEGER NOT NULL DEFAULT 0,
  available_etb INTEGER NOT NULL DEFAULT 0,
  total_earned_etb INTEGER NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.wallet_transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  wallet_id UUID NOT NULL REFERENCES public.wallets(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  tx_type TEXT NOT NULL CHECK (tx_type IN ('affiliate_commission', 'reseller_margin', 'vendor_referral_bonus', 'runner_earning', 'withdrawal')),
  amount_etb INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'available', 'paid', 'rejected')),
  payout_channel TEXT CHECK (payout_channel IN ('telebirr', 'cbe_birr')),
  payout_account TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 11. MICRO-SERVICES & DELIVERY RUNNERS
CREATE TABLE IF NOT EXISTS public.micro_services (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  service_type TEXT NOT NULL CHECK (service_type IN ('micro_service', 'delivery_runner')),
  title_en TEXT NOT NULL,
  title_am TEXT NOT NULL,
  city TEXT NOT NULL,
  sub_city TEXT,
  rate_etb INTEGER NOT NULL CHECK (rate_etb >= 0),
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'paused')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 12. BUSINESS AD CAMPAIGNS (ETB Self-Serve)
CREATE TABLE IF NOT EXISTS public.ad_campaigns (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  advertiser_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  title_en TEXT NOT NULL,
  title_am TEXT NOT NULL,
  placement TEXT NOT NULL CHECK (placement IN ('homepage_banner', 'category_targeted', 'featured_boost')),
  target_city TEXT NOT NULL DEFAULT 'Addis Ababa',
  target_category TEXT NOT NULL DEFAULT 'all',
  budget_etb INTEGER NOT NULL CHECK (budget_etb >= 100),
  impressions_count INTEGER NOT NULL DEFAULT 0,
  clicks_count INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'pending_approval' CHECK (status IN ('draft', 'pending_approval', 'active', 'paused', 'completed')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 13. MESSAGES (Buyer <-> Vendor In-App Chat)
CREATE TABLE IF NOT EXISTS public.messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  sender_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  recipient_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  product_id UUID REFERENCES public.products(id),
  body TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ENABLE ROW-LEVEL SECURITY (RLS) ON ALL TABLES
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.vendors ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subscription_plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.vendor_subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rentals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.affiliate_links ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reseller_markups ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wallets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wallet_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.micro_services ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ad_campaigns ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;

-- CORE RLS POLICIES (Supabase auth.uid() aligned)
CREATE POLICY "Public read published products" ON public.products
  FOR SELECT USING (status = 'published');

CREATE POLICY "Vendors manage own products" ON public.products
  FOR ALL USING (
    EXISTS (SELECT 1 FROM public.vendors v JOIN public.users u ON u.id = v.user_id WHERE v.id = vendor_id AND u.auth_uid = auth.uid())
  );

CREATE POLICY "Public read published rentals" ON public.rentals
  FOR SELECT USING (status = 'published');

CREATE POLICY "Buyers and vendors read own orders" ON public.orders
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM public.users u WHERE u.id = buyer_id AND u.auth_uid = auth.uid())
    OR EXISTS (SELECT 1 FROM public.vendors v JOIN public.users u ON u.id = v.user_id WHERE v.id = vendor_id AND u.auth_uid = auth.uid())
  );

CREATE POLICY "Users read own wallet" ON public.wallets
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM public.users u WHERE u.id = user_id AND u.auth_uid = auth.uid())
  );

CREATE POLICY "Users read own messages" ON public.messages
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM public.users u WHERE (u.id = sender_id OR u.id = recipient_id) AND u.auth_uid = auth.uid())
  );
