import { count, eq, or } from 'drizzle-orm';
import { db } from './index.ts';
import {
  adCampaigns,
  auditLogs,
  kycApplications,
  listings,
  locations,
  microServices,
  packages,
  siteSettings,
  userRoles,
  users,
} from './schema.ts';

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

export const DEFAULT_BRANDING: BrandingSettings = {
  siteNameEn: 'MarakiGebeya',
  siteNameAm: 'ማራኪገበያ',
  primaryColor: '#1B56B5',
  accentColor: '#FFCA18',
  surfaceColor: '#F4F5F7',
  crimsonDotColor: '#EE5A24',
  defaultLanguage: 'am',
  requireEmailOnRegister: false,
};

export interface ComplianceItem {
  id: string;
  titleAm: string;
  titleEn: string;
  authorityAm: string;
  authorityEn: string;
  status: 'pending_legal_review' | 'configured_in_app';
}

export const DEFAULT_COMPLIANCE: ComplianceItem[] = [
  {
    id: 'trade-reg',
    titleAm: 'የንግድ ምዝገባ እና TIN ማረጋገጫ (Strict KYC)',
    titleEn: 'Business Registration & TIN Verification (Strict KYC)',
    authorityAm: 'ንግድና ቀጣናዊ ትስስር ሚኒስቴር (MoTRI)',
    authorityEn: 'Ministry of Trade & Regional Integration',
    status: 'pending_legal_review',
  },
  {
    id: 'payment-dir',
    titleAm: 'የዲጂታል ክፍያ እና የTelebirr/ባንክ አገናኝ ደንብ',
    titleEn: 'Payment Instrument Issuer & Adapter Alignment',
    authorityAm: 'የኢትዮጵያ ብሔራዊ ባንክ (NBE)',
    authorityEn: 'National Bank of Ethiopia (NBE)',
    status: 'pending_legal_review',
  },
  {
    id: 'tax-vat',
    titleAm: 'የETB ደረሰኝ እና VAT (15%) አሰራር',
    titleEn: 'ETB Invoicing & 15% VAT Compliance',
    authorityAm: 'የገቢዎች ሚኒስቴር (MoR)',
    authorityEn: 'Ministry of Revenues',
    status: 'pending_legal_review',
  },
  {
    id: 'data-protection',
    titleAm: 'የግል መረጃ ጥበቃ፣ Consent እና Data Export/Delete',
    titleEn: 'Personal Data Protection, Consent & Export/Delete Rights',
    authorityAm: 'ኢትዮጵያ የግል መረጃ ጥበቃ አዋጅ',
    authorityEn: 'Personal Data Protection Proclamation',
    status: 'configured_in_app',
  },
  {
    id: 'consumer-protection',
    titleAm: 'የሸማቾች ጥበቃ፣ የመመለሻ ፖሊሲ እና ክርክር አፈታት',
    titleEn: 'Consumer Protection, Return Policy & Dispute Resolution',
    authorityAm: 'የንግድ ውድድርና ሸማቾች ጥበቃ',
    authorityEn: 'Trade Competition & Consumer Protection',
    status: 'pending_legal_review',
  },
];

let seedPromise: Promise<void> | null = null;

export async function ensureSeedData(): Promise<void> {
  if (!seedPromise) {
    seedPromise = runSeed().catch((err) => {
      seedPromise = null;
      throw err;
    });
  }
  return seedPromise;
}

async function runSeed(): Promise<void> {
  const [{ value: locCount }] = await db.select({ value: count() }).from(locations);

  if (locCount === 0) {
    await db.insert(locations).values([
      {
        code: 'et-aa-bole',
        regionEn: 'Addis Ababa',
        regionAm: 'አዲስ አበባ',
        cityEn: 'Addis Ababa',
        cityAm: 'አዲስ አበባ',
        subCityEn: 'Bole',
        subCityAm: 'ቦሌ',
        woredaEn: 'Woreda 03',
        woredaAm: 'ወረዳ 03',
        sortOrder: 1,
      },
      {
        code: 'et-aa-yeka',
        regionEn: 'Addis Ababa',
        regionAm: 'አዲስ አበባ',
        cityEn: 'Addis Ababa',
        cityAm: 'አዲስ አበባ',
        subCityEn: 'Yeka',
        subCityAm: 'የካ',
        woredaEn: 'Woreda 08',
        woredaAm: 'ወረዳ 08',
        sortOrder: 2,
      },
      {
        code: 'et-aa-kirkos',
        regionEn: 'Addis Ababa',
        regionAm: 'አዲስ አበባ',
        cityEn: 'Addis Ababa',
        cityAm: 'አዲስ አበባ',
        subCityEn: 'Kirkos',
        subCityAm: 'ቂርቆስ',
        woredaEn: 'Woreda 02',
        woredaAm: 'ወረዳ 02',
        sortOrder: 3,
      },
      {
        code: 'et-or-adama',
        regionEn: 'Oromia',
        regionAm: 'ኦሮሚያ',
        cityEn: 'Adama',
        cityAm: 'አዳማ',
        subCityEn: 'Bole Sub-city',
        subCityAm: 'ቦሌ ክፍለ ከተማ',
        woredaEn: 'Woreda 01',
        woredaAm: 'ወረዳ 01',
        sortOrder: 4,
      },
      {
        code: 'et-or-bishoftu',
        regionEn: 'Oromia',
        regionAm: 'ኦሮሚያ',
        cityEn: 'Bishoftu',
        cityAm: 'ቢሾፍቱ',
        subCityEn: 'Central',
        subCityAm: 'ማዕከላዊ',
        woredaEn: 'Woreda 04',
        woredaAm: 'ወረዳ 04',
        sortOrder: 5,
      },
      {
        code: 'et-or-jimma',
        regionEn: 'Oromia',
        regionAm: 'ኦሮሚያ',
        cityEn: 'Jimma',
        cityAm: 'ጅማ',
        subCityEn: 'Hermata',
        subCityAm: 'ሄርማታ',
        woredaEn: 'Woreda 02',
        woredaAm: 'ወረዳ 02',
        sortOrder: 6,
      },
      {
        code: 'et-am-bahirdar',
        regionEn: 'Amhara',
        regionAm: 'አማራ',
        cityEn: 'Bahir Dar',
        cityAm: 'ባሕር ዳር',
        subCityEn: 'Belay Zeleke',
        subCityAm: 'በላይ ዘለቀ',
        woredaEn: 'Woreda 05',
        woredaAm: 'ወረዳ 05',
        sortOrder: 7,
      },
      {
        code: 'et-am-gondar',
        regionEn: 'Amhara',
        regionAm: 'አማራ',
        cityEn: 'Gondar',
        cityAm: 'ጎንደር',
        subCityEn: 'Maraki',
        subCityAm: 'ማራኪ',
        woredaEn: 'Woreda 01',
        woredaAm: 'ወረዳ 01',
        sortOrder: 8,
      },
      {
        code: 'et-sd-hawassa',
        regionEn: 'Sidama',
        regionAm: 'ሲዳማ',
        cityEn: 'Hawassa',
        cityAm: 'ሐዋሳ',
        subCityEn: 'Tabor',
        subCityAm: 'ታቦር',
        woredaEn: 'Woreda 03',
        woredaAm: 'ወረዳ 03',
        sortOrder: 9,
      },
      {
        code: 'et-dd-diredawa',
        regionEn: 'Dire Dawa',
        regionAm: 'ድሬዳዋ',
        cityEn: 'Dire Dawa',
        cityAm: 'ድሬዳዋ',
        subCityEn: 'Kezira',
        subCityAm: 'ከዚራ',
        woredaEn: 'Woreda 02',
        woredaAm: 'ወረዳ 02',
        sortOrder: 10,
      },
      {
        code: 'et-tg-mekelle',
        regionEn: 'Tigray',
        regionAm: 'ትግራይ',
        cityEn: 'Mekelle',
        cityAm: 'መቐለ',
        subCityEn: 'Hawelti',
        subCityAm: 'ሓወልቲ',
        woredaEn: 'Woreda 01',
        woredaAm: 'ወረዳ 01',
        sortOrder: 11,
      },
      {
        code: 'et-hr-harar',
        regionEn: 'Harari',
        regionAm: 'ሐረሪ',
        cityEn: 'Harar',
        cityAm: 'ሐረር',
        subCityEn: 'Jugol',
        subCityAm: 'ጀጎል',
        woredaEn: 'Woreda 01',
        woredaAm: 'ወረዳ 01',
        sortOrder: 12,
      },
    ]);
  }

  const existingBranding = await db
    .select()
    .from(siteSettings)
    .where(eq(siteSettings.key, 'branding'));

  if (existingBranding.length === 0) {
    await db.insert(siteSettings).values({
      key: 'branding',
      valueJson: DEFAULT_BRANDING,
    });
  } else {
    const currentVal = existingBranding[0].valueJson as Partial<BrandingSettings> | null;
    const needsPaletteUpdate = Boolean(
      currentVal &&
        (currentVal.primaryColor === '#154734' ||
          currentVal.accentColor === '#D4A024' ||
          currentVal.accentColor === '#C48B28')
    );
    const needsNameUpdate = Boolean(
      currentVal &&
        (currentVal.siteNameAm === 'የኢትዮጵያ ብሔራዊ ገበያ' ||
          currentVal.siteNameEn === 'Ethiopia Marketplace')
    );
    if (currentVal && (needsPaletteUpdate || needsNameUpdate)) {
      await db
        .update(siteSettings)
        .set({
          valueJson: {
            ...currentVal,
            ...(needsNameUpdate
              ? {
                  siteNameEn: 'MarakiGebeya',
                  siteNameAm: 'ማራኪገበያ',
                }
              : {}),
            ...(needsPaletteUpdate
              ? {
                  primaryColor: '#1B56B5',
                  accentColor: '#FFCA18',
                  surfaceColor: '#F4F5F7',
                  crimsonDotColor: '#EE5A24',
                }
              : {}),
          },
        })
        .where(eq(siteSettings.key, 'branding'));
    }
  }

  const existingCompliance = await db
    .select()
    .from(siteSettings)
    .where(eq(siteSettings.key, 'compliance'));

  if (existingCompliance.length === 0) {
    await db.insert(siteSettings).values({
      key: 'compliance',
      valueJson: DEFAULT_COMPLIANCE,
    });
  }

  // Seed Ethiopian Listing/Ad Packages (Phase 3)
  const [{ value: pkgCount }] = await db.select({ value: count() }).from(packages);
  if (pkgCount === 0) {
    await db.insert(packages).values([
      {
        code: 'single-post',
        nameAm: 'የአንድ ፖስት ክፍያ (150 ብር)',
        nameEn: 'Single Listing Fee (ETB 150)',
        targetRole: 'vendor',
        durationDays: 30,
        priceEtb: 150,
        maxListings: 1,
        includesFeatured: false,
      },
      {
        code: 'boost-7d',
        nameAm: 'የ7 ቀን ከተማ-መር ማድመቂያ',
        nameEn: '7-Day Local Boost Package',
        targetRole: 'vendor',
        durationDays: 7,
        priceEtb: 450,
        maxListings: 5,
        includesFeatured: true,
      },
      {
        code: 'vendor-30d',
        nameAm: 'የ30 ቀን የሻጭ ፕሮ ፓኬጅ',
        nameEn: '30-Day Vendor Pro Package',
        targetRole: 'vendor',
        durationDays: 30,
        priceEtb: 1800,
        maxListings: 50,
        includesFeatured: true,
      },
      {
        code: 'landlord-30d',
        nameAm: 'የ30 ቀን የአከራይ ንብረት ፓኬጅ',
        nameEn: '30-Day Landlord Portfolio',
        targetRole: 'landlord',
        durationDays: 30,
        priceEtb: 1500,
        maxListings: 20,
        includesFeatured: true,
      },
      {
        code: 'ads-15d',
        nameAm: 'የ15 ቀን የማስታወቂያ ዘመቻ ፓኬጅ',
        nameEn: '15-Day National Ads Package',
        targetRole: 'advertiser',
        durationDays: 15,
        priceEtb: 2500,
        maxListings: 10,
        includesFeatured: true,
      },
      {
        code: 'featured-90d',
        nameAm: 'የ90 ቀን ፕሪሚየም ብሔራዊ ፓኬጅ',
        nameEn: '90-Day National Premium Package',
        targetRole: 'vendor',
        durationDays: 90,
        priceEtb: 4500,
        maxListings: 200,
        includesFeatured: true,
      },
    ]);
  }

  const [{ value: userCount }] = await db.select({ value: count() }).from(users);
  if (userCount === 0) {
    const allLocs = await db.select().from(locations);
    const aaLoc = allLocs.find((l) => l.code === 'et-aa-bole') ?? allLocs[0];
    const adamaLoc = allLocs.find((l) => l.code === 'et-or-adama') ?? allLocs[0];
    const bahirDarLoc = allLocs.find((l) => l.code === 'et-am-bahirdar') ?? allLocs[0];
    const hawassaLoc = allLocs.find((l) => l.code === 'et-sd-hawassa') ?? allLocs[0];

    const [verifiedSeller] = await db
      .insert(users)
      .values({
        uid: 'seed-vendor-addis-1',
        email: 'selam.crafts@example.et',
        phone: '+251911203040',
        fullName: 'ሰላም ባህላዊ ዕደ-ጥበብ (Selam Crafts)',
        preferredLanguage: 'am',
        preferredCalendar: 'ec',
        locationId: aaLoc?.id,
        subCity: 'Bole',
        woreda: 'Woreda 03',
        status: 'active',
        activeRole: 'vendor',
      })
      .returning();

    const [verifiedLandlord] = await db
      .insert(users)
      .values({
        uid: 'seed-landlord-addis-1',
        email: 'horizon.properties@example.et',
        phone: '+251911405060',
        fullName: 'አዲስ ሆራይዘን ሪል እስቴት',
        preferredLanguage: 'am',
        preferredCalendar: 'ec',
        locationId: aaLoc?.id,
        subCity: 'Kirkos',
        woreda: 'Woreda 02',
        status: 'active',
        activeRole: 'landlord',
      })
      .returning();

    const [pendingApplicant] = await db
      .insert(users)
      .values({
        uid: 'seed-vendor-pending-1',
        email: 'abebe.electronics@example.et',
        phone: '+251922708090',
        fullName: 'አበበ ኤሌክትሮኒክስ ንግድ',
        preferredLanguage: 'am',
        preferredCalendar: 'ec',
        locationId: adamaLoc?.id,
        subCity: 'Bole Sub-city',
        woreda: 'Woreda 01',
        status: 'active',
        activeRole: 'customer',
      })
      .returning();

    await db.insert(userRoles).values([
      { userId: verifiedSeller.id, role: 'customer', status: 'active' },
      { userId: verifiedSeller.id, role: 'vendor', status: 'active' },
      { userId: verifiedSeller.id, role: 'advertiser', status: 'active' },
      { userId: verifiedLandlord.id, role: 'customer', status: 'active' },
      { userId: verifiedLandlord.id, role: 'landlord', status: 'active' },
      { userId: pendingApplicant.id, role: 'customer', status: 'active' },
      { userId: pendingApplicant.id, role: 'vendor', status: 'pending' },
    ]);

    await db.insert(kycApplications).values([
      {
        userId: verifiedSeller.id,
        roleType: 'vendor',
        businessName: 'ሰላም ባህላዊ ዕደ-ጥበብ እና ቆዳ ውጤቶች',
        tradeLicenseNumber: 'ET-AA-TL-90823',
        tinNumber: '0049281723',
        nationalIdRef: 'FAYDA-****-8821',
        documentSummary: 'Renewed Addis Ababa Trade License & TIN Certificate verified.',
        status: 'approved',
        decisionReason: 'Valid trade license and Fayda ID verified.',
        reviewedAt: new Date(),
      },
      {
        userId: pendingApplicant.id,
        roleType: 'vendor',
        businessName: 'አበበ ኤሌክትሮኒክስ እና ሞባይል አዳማ',
        tradeLicenseNumber: 'ET-OR-TL-55190',
        tinNumber: '0081920341',
        nationalIdRef: 'FAYDA-****-4410',
        documentSummary: 'Oromia Regional Trade Bureau license uploaded for review.',
        status: 'pending',
      },
    ]);

    await db.insert(listings).values([
      {
        ownerId: verifiedSeller.id,
        listingType: 'product',
        titleAm: 'የእጅ ጥበብ ሸማ እና የይርጋጨፌ ቡና ስብስብ',
        titleEn: 'Handwoven Shamma & Yirgacheffe Specialty Set',
        descriptionAm: 'በአዲስ አበባ ባለሙያዎች የተሸመነ ጥራት ያለው ጥጥ ሸማ ከይርጋጨፌ ቡና ጋር።',
        descriptionEn: 'Handwoven Ethiopian cotton shamma with geometric tibeb border paired with roasted Yirgacheffe beans.',
        category: 'Fashion & Crafts',
        condition: 'new',
        sku: 'SHM-YRG-01',
        stockQty: 24,
        priceEtb: 4850,
        discountPriceEtb: 4500,
        affiliateEnabled: true,
        affiliateCommissionPct: 6,
        locationId: aaLoc?.id,
        cityName: 'Addis Ababa',
        regionName: 'Addis Ababa',
        status: 'published',
        isPromoted: true,
        isVerifiedSeller: true,
        imageUrl: '/src/assets/images/hero_ethiopia_market_1796287358663.jpg',
      },
      {
        ownerId: verifiedSeller.id,
        listingType: 'product',
        titleAm: 'የኢትዮጵያ ንፁህ ቆዳ ቦርሳ እና መሶብ ቅርጫት',
        titleEn: 'Ethiopian Full-Grain Leather Tote & Woven Mesob Basket',
        descriptionAm: 'በአካባቢው የተዘጋጀ ንፁህ የቆዳ ቦርሳ እና ባህላዊ የስፌት ቅርጫት።',
        descriptionEn: 'Artisanal cognac leather tote crafted in Addis Ababa paired with traditional woven basketry.',
        category: 'Leather & Home',
        condition: 'new',
        sku: 'LTH-MSB-02',
        stockQty: 15,
        priceEtb: 7200,
        affiliateEnabled: true,
        affiliateCommissionPct: 5,
        locationId: aaLoc?.id,
        cityName: 'Addis Ababa',
        regionName: 'Addis Ababa',
        status: 'published',
        isPromoted: false,
        isVerifiedSeller: true,
        imageUrl: '/src/assets/images/showcase_artisan_goods_1796287357837.jpg',
      },
      {
        ownerId: verifiedLandlord.id,
        listingType: 'rental',
        titleAm: 'ዘመናዊ ባለ 2 መኝታ አፓርታማ እና የንግድ ሱቅ — ቦሌ',
        titleEn: 'Modern 2-Bedroom Residence & Ground Retail — Bole',
        descriptionAm: 'ቦሌ ውስጥ ለመኖሪያና ለቢሮ አመቺ የሆነ፣ ሙሉ መገልገያ ያለው ዘመናዊ ሕንፃ።',
        descriptionEn: 'Sunlit 2-bedroom apartment with balcony greenery and commercial ground floor access in Bole, Addis Ababa.',
        category: 'Apartments & Offices',
        condition: 'new',
        sku: 'RNT-BOLE-03',
        stockQty: 3,
        priceEtb: 48000,
        rentalPeriod: 'month',
        depositEtb: 48000,
        affiliateEnabled: false,
        locationId: aaLoc?.id,
        cityName: 'Addis Ababa',
        regionName: 'Addis Ababa',
        status: 'published',
        isPromoted: true,
        isVerifiedSeller: true,
        imageUrl: '/src/assets/images/showcase_addis_rentals_1796287358324.jpg',
      },
      {
        ownerId: verifiedSeller.id,
        listingType: 'product',
        titleAm: 'የባሕር ዳር ንፁህ የማር እና ቅመማ ቅመም ጥቅል',
        titleEn: 'Bahir Dar Pure White Honey & Mitmita Pack',
        descriptionAm: 'ከጎጃምና ባሕር ዳር አካባቢ የተሰበሰበ ንፁህ ነጭ ማር።',
        descriptionEn: 'Single-origin highland white honey and traditional spice pack sourced directly from Bahir Dar producers.',
        category: 'Agriculture & Food',
        condition: 'new',
        sku: 'AGR-BD-04',
        stockQty: 40,
        priceEtb: 2400,
        affiliateEnabled: true,
        affiliateCommissionPct: 8,
        locationId: bahirDarLoc?.id,
        cityName: 'Bahir Dar',
        regionName: 'Amhara',
        status: 'published',
        isPromoted: false,
        isVerifiedSeller: true,
        imageUrl: '/src/assets/images/hero_ethiopia_market_1796287358663.jpg',
      },
      {
        ownerId: verifiedSeller.id,
        listingType: 'digital',
        titleAm: 'የኢትዮጵያ የንግድ ሂሳብ እና የታክስ ቴምፕሌት (Excel + PDF)',
        titleEn: 'Ethiopian SME Accounting & VAT Ledger Template Pack',
        descriptionAm: 'በEC እና በETB የሚሰራ የንግድ ገቢና ወጪ መመዝገቢያ ዲጂታል ቴምፕሌት።',
        descriptionEn: 'Ready-to-use bilingual SME ledger, VAT 15% calculator, and invoice templates tailored for Ethiopian businesses.',
        category: 'Digital Templates',
        condition: 'new',
        sku: 'DIG-SME-05',
        stockQty: 999,
        priceEtb: 950,
        digitalFileName: 'ethiopia-sme-vat-ledger-v2.zip',
        digitalMaxDownloads: 5,
        affiliateEnabled: true,
        affiliateCommissionPct: 10,
        locationId: hawassaLoc?.id,
        cityName: 'Hawassa',
        regionName: 'Sidama',
        status: 'published',
        isPromoted: false,
        isVerifiedSeller: true,
        imageUrl: '/src/assets/images/showcase_artisan_goods_1796287357837.jpg',
      },
      {
        ownerId: pendingApplicant.id,
        listingType: 'product',
        titleAm: 'ረቂቅ: ሳምሰንግ ጋላክሲ ታብሌት — አዳማ',
        titleEn: 'Draft: Samsung Galaxy Tablet — Adama',
        descriptionAm: 'ይህ ፖስት የAdmin KYC ማረጋገጫ እስኪጸድቅ ድረስ በረቂቅ ሁኔታ ተይዟል።',
        descriptionEn: 'Held in strict Draft mode until Admin KYC verification is approved.',
        category: 'Electronics',
        condition: 'new',
        sku: 'ELC-ADM-06',
        stockQty: 4,
        priceEtb: 28500,
        locationId: adamaLoc?.id,
        cityName: 'Adama',
        regionName: 'Oromia',
        status: 'draft',
        isPromoted: false,
        isVerifiedSeller: false,
        imageUrl: null,
      },
    ]);

    await db.insert(auditLogs).values({
      actorEmail: 'system',
      action: 'system.seeded',
      targetType: 'platform',
      targetId: 'phases-1-6',
      reason: 'Locations, Packages, Branding defaults, and Strict KYC records seeded.',
    });
  }

  // Seed Non-Intrusive Active Ad Campaigns independently (Phase 4)
  const [{ value: adCount }] = await db.select({ value: count() }).from(adCampaigns);
  if (adCount === 0) {
    const allUsers = await db.select().from(users);
    const advertiser =
      allUsers.find((u) => u.uid === 'seed-vendor-addis-1') ?? allUsers[0];
    if (advertiser) {
      const endsAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
      await db.insert(adCampaigns).values([
        {
          advertiserId: advertiser.id,
          titleAm: 'የሰላም ባህላዊ ዕደ-ጥበብ — የአዲስ አበባ ልዩ ቅናሽ',
          titleEn: 'Selam Ethiopian Crafts — Addis Ababa Collection',
          adType: 'banner',
          creativeUrl: '/src/assets/images/showcase_artisan_goods_1796287357837.jpg',
          targetCity: 'Addis Ababa',
          priorityWeight: 20,
          durationSeconds: 15,
          frequencyCapPerSession: 4,
          budgetEtb: 5000,
          spentEtb: 120,
          impressionsCount: 42,
          validViewsCount: 28,
          clicksCount: 5,
          endsAt,
          status: 'active',
        },
        {
          advertiserId: advertiser.id,
          titleAm: 'የኢትዮጵያ ቡና እና ንግድ ትርኢት — ቪዲዮ ማስታወቂያ',
          titleEn: 'Ethiopian Coffee & Commerce Showcase (YouTube)',
          adType: 'video_post',
          youtubeVideoId: 'M7lc1UVf-VE',
          targetCity: 'Addis Ababa',
          priorityWeight: 12,
          durationSeconds: 20,
          frequencyCapPerSession: 3,
          budgetEtb: 4000,
          spentEtb: 80,
          impressionsCount: 30,
          validViewsCount: 19,
          clicksCount: 3,
          endsAt,
          status: 'active',
        },
      ]);
    }
  }

  // Idempotent catalog photo upgrades & Ethiopian Product/Rental assortment
  const allLocs = await db.select().from(locations);
  const aaLoc = allLocs.find((l) => l.code === 'et-aa-bole') ?? allLocs[0];
  const kirkosLoc = allLocs.find((l) => l.code === 'et-aa-kirkos') ?? aaLoc;
  const allUsers = await db.select().from(users);
  const seller = allUsers.find((u) => u.uid === 'seed-vendor-addis-1') ?? allUsers[0];
  const landlord = allUsers.find((u) => u.uid === 'seed-landlord-addis-1') ?? seller;

  if (seller && landlord) {
    await db
      .update(listings)
      .set({
        sku: 'SHM-YRG-01',
        imageUrl: '/src/assets/images/product_habesha_kemis_1796303175758.jpg',
      })
      .where(
        or(
          eq(listings.sku, 'SHM-YRG-01'),
          eq(listings.titleEn, 'Handwoven Shamma & Yirgacheffe Specialty Set'),
        ),
      );
    await db
      .update(listings)
      .set({ sku: 'LTH-MSB-02' })
      .where(
        or(
          eq(listings.sku, 'LTH-MSB-02'),
          eq(listings.titleEn, 'Ethiopian Full-Grain Leather Tote & Woven Mesob Basket'),
        ),
      );
    await db
      .update(listings)
      .set({
        sku: 'AGR-BD-04',
        imageUrl: '/src/assets/images/product_honey_coffee_1796303175220.jpg',
      })
      .where(
        or(
          eq(listings.sku, 'AGR-BD-04'),
          eq(listings.titleEn, 'Bahir Dar Pure White Honey & Mitmita Pack'),
        ),
      );
    await db
      .update(listings)
      .set({
        sku: 'DIG-SME-05',
        digitalFileName: 'ethiopia-sme-vat-ledger-v2.zip',
        imageUrl: '/src/assets/images/product_digital_templates_1796303438585.jpg',
      })
      .where(
        or(
          eq(listings.sku, 'DIG-SME-05'),
          eq(listings.titleEn, 'Ethiopian SME Accounting & VAT Ledger Template Pack'),
        ),
      );

    const extraCatalog = [
      {
        ownerId: seller.id,
        listingType: 'product' as const,
        titleAm: 'ሳምሰንግ ጋላክሲ A55 እና ላፕቶፕ ፕሮ ስብስብ',
        titleEn: 'Galaxy Smartphone & Ultrabook Pro — Addis Ababa',
        descriptionAm: '256GB ኦሪጅናል ስማርት ስልክ እና ፈጣን ላፕቶፕ በዋስትና ከተረጋገጠ ሻጭ።',
        descriptionEn: 'Official 256GB smartphone & brushed aluminum ultrabook with 12-month warranty in Bole.',
        category: 'Electronics',
        condition: 'new',
        sku: 'ELC-AA-07',
        stockQty: 9,
        priceEtb: 48500,
        discountPriceEtb: 46500,
        affiliateEnabled: true,
        affiliateCommissionPct: 4,
        locationId: aaLoc?.id,
        cityName: 'Addis Ababa',
        regionName: 'Addis Ababa',
        status: 'published',
        isPromoted: true,
        isVerifiedSeller: true,
        imageUrl: '/src/assets/images/product_tech_bundle_1796303176343.jpg',
      },
      {
        ownerId: landlord.id,
        listingType: 'rental' as const,
        titleAm: 'ሙሉ በሙሉ የተዘጋጀ ዘመናዊ ቢሮ — ካዛንቺስ',
        titleEn: 'Furnished Executive Office Suite — Kazanchis',
        descriptionAm: 'ፈጣን ኢንተርኔት፣ የስብሰባ ክፍል እና የከተማ እይታ ያለው የንግድ ቢሮ።',
        descriptionEn: 'Sunlit glass executive suite with oak conference room, high-speed fiber, and reception in Kazanchis.',
        category: 'Apartments & Offices',
        condition: 'new',
        sku: 'RNT-KZN-08',
        stockQty: 2,
        priceEtb: 60000,
        rentalPeriod: 'month',
        depositEtb: 60000,
        affiliateEnabled: false,
        locationId: kirkosLoc?.id,
        cityName: 'Addis Ababa',
        regionName: 'Addis Ababa',
        status: 'published',
        isPromoted: false,
        isVerifiedSeller: true,
        imageUrl: '/src/assets/images/rental_kazanchis_office_1796303177049.jpg',
      },
      {
        ownerId: landlord.id,
        listingType: 'rental' as const,
        titleAm: 'ቶዮታ ላንድ ክሩዘር 4x4 ከሹፌር ጋር',
        titleEn: 'Toyota Land Cruiser 4x4 with Driver — Highlands',
        descriptionAm: 'ለድርጅት ጉዞ፣ ለፕሮጀክት እና ለቱሪዝም ምቹ የሆነ አዲስ 4x4 መኪና።',
        descriptionEn: 'Reliable 4x4 SUV with experienced bilingual driver for corporate travel across Ethiopia.',
        category: 'Cars & Vehicles',
        condition: 'new',
        sku: 'RNT-SUV-09',
        stockQty: 4,
        priceEtb: 6500,
        rentalPeriod: 'day',
        depositEtb: 10000,
        affiliateEnabled: false,
        locationId: aaLoc?.id,
        cityName: 'Addis Ababa',
        regionName: 'Addis Ababa',
        status: 'published',
        isPromoted: true,
        isVerifiedSeller: true,
        imageUrl: '/src/assets/images/rental_suv_highlands_1796303177875.jpg',
      },
      {
        ownerId: seller.id,
        listingType: 'product' as const,
        titleAm: 'የይርጋጨፌ የታጠበ ልዩ ቡና (1 ኪሎ) ከባህላዊ ጀበና ጋር',
        titleEn: 'Yirgacheffe Washed Specialty Coffee (1kg) & Spice Set',
        descriptionAm: 'ከሲዳማ እና ይርጋጨፌ የተመረተ ጥራት ያለው ቡና ለቤት እና ለካፌ አገልግሎት።',
        descriptionEn: 'Single-estate washed Yirgacheffe highland coffee beans paired with traditional cardamom spice blend.',
        category: 'Agriculture & Food',
        condition: 'new',
        sku: 'COF-YRG-10',
        stockQty: 35,
        priceEtb: 1450,
        affiliateEnabled: true,
        affiliateCommissionPct: 7,
        locationId: aaLoc?.id,
        cityName: 'Addis Ababa',
        regionName: 'Addis Ababa',
        status: 'published',
        isPromoted: false,
        isVerifiedSeller: true,
        imageUrl: '/src/assets/images/hero_ethiopia_market_1796287358663.jpg',
      },
    ];

    for (const item of extraCatalog) {
      const existing = await db
        .select({ id: listings.id })
        .from(listings)
        .where(eq(listings.sku, item.sku));
      if (existing.length === 0) {
        await db.insert(listings).values(item);
      }
    }

    // Backfill hierarchical City -> Sub-City -> Neighborhood on rentals
    await db
      .update(listings)
      .set({ subCityName: 'Kirkos', neighborhood: 'Kazanchis' })
      .where(eq(listings.sku, 'RNT-KZN-08'));
    await db
      .update(listings)
      .set({ subCityName: 'Bole', neighborhood: 'Sarbet' })
      .where(eq(listings.sku, 'RNT-SUV-09'));

    const extraEcosystemCatalog = [
      {
        ownerId: landlord.id,
        listingType: 'rental' as const,
        titleAm: 'ዘመናዊ 3 መኝታ አፓርታማ — ቦሌ CMC',
        titleEn: 'Modern 3-Bedroom Apartment — Bole CMC',
        descriptionAm: 'ሰፊ ሳሎን፣ 2 መታጠቢያ ቤት፣ ጀነሬተር እና 24/7 ጥበቃ ያለው በCMC አካባቢ።',
        descriptionEn: 'Spacious sunlit apartment with backup generator, parking, and 24/7 security in Bole CMC.',
        category: 'Apartments & Offices',
        condition: 'new',
        sku: 'RNT-CMC-11',
        stockQty: 1,
        priceEtb: 42000,
        rentalPeriod: 'month',
        depositEtb: 42000,
        affiliateEnabled: false,
        locationId: aaLoc?.id,
        cityName: 'Addis Ababa',
        subCityName: 'Bole',
        neighborhood: 'CMC',
        regionName: 'Addis Ababa',
        status: 'published',
        isPromoted: true,
        isVerifiedSeller: true,
        imageUrl: '/src/assets/images/rental_kazanchis_office_1796303177049.jpg',
      },
      {
        ownerId: seller.id,
        listingType: 'digital' as const,
        titleAm: 'የኢትዮጵያ የንግድ ዕቅድ እና የE-Commerce መመሪያ (E-Book + PDF)',
        titleEn: 'Ethiopian Startup Business Plan & E-Commerce Playbook',
        descriptionAm: 'ከክፍያ በኋላ ወዲያውኑ የሚወርድ ባለ 85 ገጽ መመሪያ እና የፋይናንስ ሞዴል።',
        descriptionEn: 'Instant signed download: 85-page Ethiopian market playbook, NBE/tax checklists, and Excel model.',
        category: 'Digital Goods',
        condition: 'new',
        sku: 'DIG-EBOOK-12',
        stockQty: 999,
        priceEtb: 650,
        digitalFileName: 'ethiopia-startup-playbook-2026.pdf',
        digitalMaxDownloads: 5,
        affiliateEnabled: true,
        affiliateCommissionPct: 12,
        locationId: aaLoc?.id,
        cityName: 'Addis Ababa',
        subCityName: 'Bole',
        neighborhood: 'Bole Medhanialem',
        regionName: 'Addis Ababa',
        status: 'published',
        isPromoted: false,
        isVerifiedSeller: true,
        imageUrl: '/src/assets/images/product_digital_templates_1796303438585.jpg',
      },
    ];

    for (const item of extraEcosystemCatalog) {
      const existing = await db
        .select({ id: listings.id })
        .from(listings)
        .where(eq(listings.sku, item.sku));
      if (existing.length === 0) {
        await db.insert(listings).values(item);
      }
    }

    const [{ value: msCount }] = await db.select({ value: count() }).from(microServices);
    if (msCount === 0) {
      await db.insert(microServices).values([
        {
          userId: seller.id,
          serviceType: 'delivery_runner',
          titleAm: 'በቦሌ እና CMC አካባቢ ፈጣን የሞተር መልዕክተኛ',
          titleEn: 'Same-Day Express Runner — Bole & CMC',
          descriptionAm: 'በአዲስ አበባ ቦሌ፣ CMC እና ሳርቤት ውስጥ በ2 ሰዓት ውስጥ ደህንነቱ የተጠበቀ መላኪያ።',
          descriptionEn: 'Insured local parcel pickup and doorstep delivery across Bole, CMC, and Sarbet within 2 hours.',
          category: 'Delivery Runner',
          cityName: 'Addis Ababa',
          subCityName: 'Bole',
          neighborhood: 'CMC',
          rateEtb: 180,
          rateUnit: 'delivery',
          status: 'active',
        },
        {
          userId: landlord.id,
          serviceType: 'micro_service',
          titleAm: 'የላፕቶፕ፣ ስልክ እና ሶፍትዌር ጥገና አገልግሎት',
          titleEn: 'On-Site Laptop, Phone & POS Setup Technician',
          descriptionAm: 'ለሱቆች እና ለግለሰቦች በአካል ወይም በርቀት ፈጣን የቴክኒክ ጥገና።',
          descriptionEn: 'Fast hardware diagnostics, OS setup, and shop POS installation in Kirkos and Bole.',
          category: 'Repair & Tech',
          cityName: 'Addis Ababa',
          subCityName: 'Kirkos',
          neighborhood: 'Kazanchis',
          rateEtb: 450,
          rateUnit: 'job',
          status: 'active',
        },
      ]);
    }
  }
}

