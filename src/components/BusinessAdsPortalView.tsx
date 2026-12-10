import React, { useCallback, useEffect, useState } from 'react';
import { BarChart3, CheckCircle2, Eye, Megaphone, MousePointerClick, Sparkles } from 'lucide-react';
import { formatEtb, type LangCode } from '../lib/ethiopianCalendar';
import type { AdCampaignItem, LocationItem, UserProfile } from '../lib/types';

interface BusinessAdsPortalViewProps {
  lang: LangCode;
  token: string | null;
  currentUser: UserProfile | null;
  locations: LocationItem[];
  onRequireAuth: () => void;
  onBackHome: () => void;
}

const AD_CATEGORIES = [
  'All Categories',
  'Electronics',
  'Fashion & Habesha',
  'Apartments & Offices',
  'Cars & Vehicles',
  'Digital Goods',
  'Agriculture & Food',
];

export const BusinessAdsPortalView: React.FC<BusinessAdsPortalViewProps> = ({
  lang,
  token,
  currentUser,
  locations,
  onRequireAuth,
  onBackHome,
}) => {
  const [campaigns, setCampaigns] = useState<AdCampaignItem[]>([]);
  const [titleAm, setTitleAm] = useState('');
  const [titleEn, setTitleEn] = useState('');
  const [adType, setAdType] = useState<'banner' | 'category_targeted' | 'featured_boost' | 'video_post'>('banner');
  const [targetCity, setTargetCity] = useState('Addis Ababa');
  const [targetCategory, setTargetCategory] = useState('All Categories');
  const [budgetEtb, setBudgetEtb] = useState('2500');
  const [creativeUrl, setCreativeUrl] = useState('');
  const [youtubeUrl, setYoutubeUrl] = useState('');
  const [provider, setProvider] = useState<'telebirr' | 'cbe_birr' | 'chapa' | 'bank_transfer'>('telebirr');
  const [receiptRef, setReceiptRef] = useState('');
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const loadCampaigns = useCallback(async () => {
    if (!token) return;
    try {
      const res = await fetch('/api/ads/mine', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data = await res.json();
        setCampaigns(data.campaigns ?? []);
      }
    } catch {
      // silent
    }
  }, [token]);

  useEffect(() => {
    loadCampaigns();
  }, [loadCampaigns]);

  const handleSubmitCampaign = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !currentUser) {
      onRequireAuth();
      return;
    }
    setBusy(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/ads', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          titleAm,
          titleEn: titleEn || titleAm,
          adType,
          targetCity,
          targetCategory,
          budgetEtb: Number(budgetEtb),
          creativeUrl: creativeUrl || undefined,
          youtubeUrl: youtubeUrl || undefined,
          provider,
          receiptRef: provider === 'bank_transfer' ? receiptRef : undefined,
          submitForApproval: true,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to launch campaign.');
      setTitleAm('');
      setTitleEn('');
      setReceiptRef('');
      await loadCampaigns();
      setFeedback({
        type: 'ok',
        text:
          lang === 'am'
            ? `ማስታወቂያ "${data.campaign.titleAm}" በETB ተመዝግቧል (${data.campaign.status})።`
            : `Campaign "${data.campaign.titleEn}" submitted in ETB (${data.campaign.status}).`,
      });
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof Error ? err.message : 'Failed.' });
    } finally {
      setBusy(false);
    }
  };

  const distinctCities = Array.from(new Set(locations.map((l) => l.cityEn)));
  const totalImpressions = campaigns.reduce((acc, c) => acc + c.impressionsCount, 0);
  const totalClicks = campaigns.reduce((acc, c) => acc + c.clicksCount, 0);
  const ctrPct = totalImpressions > 0 ? ((totalClicks / totalImpressions) * 100).toFixed(1) : '0.0';

  return (
    <div className="max-w-7xl mx-auto px-4 py-6 space-y-5" data-testid="business-ads-portal">
      {/* Banner */}
      <div className="rounded-xl bg-[#1B56B5] text-white p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#FFCA18]">
            <Megaphone className="w-4 h-4" aria-hidden="true" />
            <span>
              {lang === 'am'
                ? '100% በኢትዮጵያ ብር (ETB) — የዶላር ካርድ አያስፈልግም'
                : 'Self-Serve Ethiopian Ad Portal — Pay in ETB (No Dollar Card Needed)'}
            </span>
          </div>
          <h1 className="text-xl sm:text-2xl font-extrabold">
            {lang === 'am' ? 'የቢዝነስ ማስታወቂያ ማዕከል (Business Ads)' : 'Business Ads — Reach Ethiopian Buyers in ETB'}
          </h1>
          <p className="text-xs sm:text-sm text-blue-100 max-w-2xl">
            {lang === 'am'
              ? 'በTelebirr፣ CBE Birr፣ Chapa ወይም በባንክ ዝውውር በመክፈል የመነሻ ገጽ ባነር፣ በምድብ የተመረጠ ማስታወቂያ ወይም ቁልፍ ምርት ማስተዋወቂያ ይፍጠሩ።'
              : 'Launch Homepage Banners, Category-Targeted Ads, or Featured/Boosted product & rental placements and track real-time views & clicks.'}
          </p>
        </div>

        <button
          type="button"
          onClick={onBackHome}
          className="rounded-md border border-white/30 px-4 py-2 text-xs font-semibold hover:bg-white/10 self-start lg:self-auto"
        >
          {lang === 'am' ? 'ወደ ገበያ ተመለስ' : 'Back to Marketplace'}
        </button>
      </div>

      {/* Placement Options Row */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        {[
          {
            id: 'banner',
            am: 'የመነሻ ገጽ ባነር (Homepage Banner)',
            en: 'Homepage Top Banner',
            descAm: 'በሁሉም የከተማ ገዢዎች ፊት ከላይ የሚታይ ባነር።',
            descEn: 'High-visibility storefront banner prioritized by target Ethiopian city.',
            fromEtb: 1500,
          },
          {
            id: 'category_targeted',
            am: 'በምድብ የተመረጠ (Category Ad)',
            en: 'Category-Targeted Placement',
            descAm: 'ለኤሌክትሮኒክስ፣ ለፋሽን ወይም ለኪራይ ፈላጊዎች ብቻ።',
            descEn: 'Reaches active shoppers browsing your chosen product or rental category.',
            fromEtb: 900,
          },
          {
            id: 'featured_boost',
            am: 'የተመረጠ ምርት/ኪራይ ማሳደጊያ (Boost)',
            en: 'Featured / Boosted Listing',
            descAm: 'ምርትዎን ወይም ኪራይዎን በፍለጋ ውጤት አናት ላይ ያስቀምጡ።',
            descEn: 'Pins your physical product, digital item, or rental above standard results.',
            fromEtb: 500,
          },
        ].map((pkg) => (
          <button
            key={pkg.id}
            type="button"
            onClick={() => {
              setAdType(pkg.id as typeof adType);
              setBudgetEtb(String(pkg.fromEtb));
            }}
            className={`text-left rounded-lg border p-4 transition-all ${
              adType === pkg.id
                ? 'border-[#1B56B5] bg-blue-50/70 dark:bg-blue-950/30'
                : 'border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 hover:border-[#1B56B5]'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-extrabold text-[#1B56B5] dark:text-blue-300">
                {lang === 'am' ? pkg.am : pkg.en}
              </span>
              <span className="rounded bg-[#FFCA18] text-[#111827] px-2 py-0.5 text-[10px] font-bold">
                {lang === 'am' ? `ከ ${formatEtb(pkg.fromEtb, lang)}` : `From ${formatEtb(pkg.fromEtb, lang)}`}
              </span>
            </div>
            <p className="text-xs text-neutral-600 dark:text-neutral-400 mt-1.5">
              {lang === 'am' ? pkg.descAm : pkg.descEn}
            </p>
          </button>
        ))}
      </div>

      {feedback && (
        <div
          role={feedback.type === 'err' ? 'alert' : 'status'}
          className={`rounded-md border px-4 py-2.5 text-xs font-medium ${
            feedback.type === 'err'
              ? 'border-red-300 bg-red-50 text-red-800 dark:bg-red-950/30 dark:text-red-200'
              : 'border-emerald-300 bg-emerald-50 text-emerald-800 dark:bg-emerald-950/30 dark:text-emerald-200'
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* Campaign Builder + Live Analytics */}
      <div className="grid grid-cols-1 lg:grid-cols-[440px_1fr] gap-5">
        <form
          onSubmit={handleSubmitCampaign}
          className="rounded-lg bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 p-5 space-y-3"
        >
          <div className="flex items-center gap-2 text-sm font-bold">
            <Sparkles className="w-4 h-4 text-[#1B56B5]" aria-hidden="true" />
            <span>{lang === 'am' ? 'አዲስ ማስታወቂያ በETB ይፍጠሩ' : 'Create & Pay for Ad Campaign (ETB)'}</span>
          </div>

          <input
            type="text"
            required
            value={titleAm}
            onChange={(e) => setTitleAm(e.target.value)}
            placeholder={lang === 'am' ? 'የማስታወቂያ ርዕስ (አማርኛ)' : 'Ad Headline (Amharic or main)'}
            className="w-full rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-950 px-3 py-2 text-xs"
          />
          <input
            type="text"
            value={titleEn}
            onChange={(e) => setTitleEn(e.target.value)}
            placeholder="Ad Headline (English)"
            className="w-full rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-950 px-3 py-2 text-xs"
          />

          <div className="grid grid-cols-2 gap-2">
            <select
              value={targetCity}
              onChange={(e) => setTargetCity(e.target.value)}
              aria-label="Target city"
              className="rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-950 px-2.5 py-2 text-xs"
            >
              {(distinctCities.length > 0 ? distinctCities : ['Addis Ababa', 'Adama', 'Hawassa']).map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <select
              value={targetCategory}
              onChange={(e) => setTargetCategory(e.target.value)}
              aria-label="Target category"
              className="rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-950 px-2.5 py-2 text-xs"
            >
              {AD_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label htmlFor="ad-budget" className="block text-[11px] font-medium mb-1">
                {lang === 'am' ? 'በጀት (ETB)' : 'Budget (ETB)'}
              </label>
              <input
                id="ad-budget"
                type="number"
                min={500}
                required
                value={budgetEtb}
                onChange={(e) => setBudgetEtb(e.target.value)}
                className="w-full rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-950 px-3 py-2 text-xs font-mono"
              />
            </div>
            <div>
              <label htmlFor="ad-provider" className="block text-[11px] font-medium mb-1">
                {lang === 'am' ? 'የክፍያ ዘዴ' : 'ETB Payment Method'}
              </label>
              <select
                id="ad-provider"
                value={provider}
                onChange={(e) => setProvider(e.target.value as typeof provider)}
                className="w-full rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-950 px-2.5 py-2 text-xs"
              >
                <option value="telebirr">Telebirr</option>
                <option value="cbe_birr">CBE Birr</option>
                <option value="chapa">Chapa / ArifPay</option>
                <option value="bank_transfer">Bank Transfer</option>
              </select>
            </div>
          </div>

          {provider === 'bank_transfer' && (
            <input
              type="text"
              required
              value={receiptRef}
              onChange={(e) => setReceiptRef(e.target.value)}
              placeholder={lang === 'am' ? 'የባንክ ደረሰኝ ቁጥር' : 'Bank transfer receipt reference'}
              className="w-full rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-950 px-3 py-2 text-xs font-mono"
            />
          )}

          <input
            type="url"
            value={creativeUrl}
            onChange={(e) => setCreativeUrl(e.target.value)}
            placeholder={lang === 'am' ? 'የባነር ምስል URL (አማራጭ)' : 'Banner image URL (optional)'}
            className="w-full rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-950 px-3 py-2 text-xs"
          />
          <input
            type="url"
            value={youtubeUrl}
            onChange={(e) => setYoutubeUrl(e.target.value)}
            placeholder="YouTube video URL (optional)"
            className="w-full rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-950 px-3 py-2 text-xs"
          />

          <button
            type="submit"
            disabled={busy}
            data-testid="launch-ad-btn"
            className="w-full rounded-md bg-[#1B56B5] text-white py-2.5 text-xs font-bold hover:brightness-110"
          >
            {currentUser
              ? lang === 'am'
                ? `በ${formatEtb(Number(budgetEtb) || 0, lang)} ማስታወቂያ አስጀምር`
                : `Pay ${formatEtb(Number(budgetEtb) || 0, lang)} & Submit Campaign`
              : lang === 'am'
              ? 'ለመጀመር ይግቡ'
              : 'Sign In to Launch Ad'}
          </button>
        </form>

        {/* Analytics & Campaigns List */}
        <div className="space-y-4">
          <div className="grid grid-cols-3 gap-3">
            <div className="rounded-lg bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 p-4">
              <div className="flex items-center gap-1.5 text-xs text-neutral-500">
                <Eye className="w-3.5 h-3.5 text-[#1B56B5]" aria-hidden="true" />
                <span>{lang === 'am' ? 'እይታዎች' : 'Impressions'}</span>
              </div>
              <div className="mt-1 text-xl font-extrabold tabular-nums">{totalImpressions.toLocaleString()}</div>
            </div>
            <div className="rounded-lg bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 p-4">
              <div className="flex items-center gap-1.5 text-xs text-neutral-500">
                <MousePointerClick className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
                <span>{lang === 'am' ? 'ጠቅታዎች' : 'Clicks'}</span>
              </div>
              <div className="mt-1 text-xl font-extrabold tabular-nums">{totalClicks.toLocaleString()}</div>
            </div>
            <div className="rounded-lg bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 p-4">
              <div className="flex items-center gap-1.5 text-xs text-neutral-500">
                <BarChart3 className="w-3.5 h-3.5 text-amber-500" aria-hidden="true" />
                <span>CTR</span>
              </div>
              <div className="mt-1 text-xl font-extrabold tabular-nums">{ctrPct}%</div>
            </div>
          </div>

          <div className="rounded-lg bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 p-5 space-y-3">
            <h2 className="text-sm font-bold">
              {lang === 'am' ? `የእርስዎ ማስታወቂያዎች (${campaigns.length})` : `Your Business Ad Campaigns (${campaigns.length})`}
            </h2>
            {!currentUser ? (
              <p className="text-xs text-neutral-500 py-4">
                {lang === 'am' ? 'የማስታወቂያ ውጤቶችዎን ለማየት ይግቡ።' : 'Sign in to view your campaign impressions, clicks, and ETB spend.'}
              </p>
            ) : campaigns.length === 0 ? (
              <p className="text-xs text-neutral-500 py-4">
                {lang === 'am' ? 'እስካሁን የተፈጠረ ማስታወቂያ የለም።' : 'No ad campaigns yet — create your first campaign on the left.'}
              </p>
            ) : (
              <div className="divide-y divide-neutral-200 dark:divide-neutral-800 text-xs">
                {campaigns.map((c) => (
                  <div key={c.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <div className="font-bold text-neutral-900 dark:text-white flex items-center gap-1.5">
                        {c.status === 'active' && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />}
                        <span>{lang === 'am' ? c.titleAm : c.titleEn}</span>
                      </div>
                      <div className="text-neutral-500 mt-0.5">
                        {c.adType} · {c.targetCity} · {c.targetCategory || 'All'} · {c.status.toUpperCase()}
                      </div>
                    </div>
                    <div className="font-mono text-right">
                      <div>
                        {c.impressionsCount} views · {c.clicksCount} clicks
                      </div>
                      <div className="text-neutral-500">
                        {formatEtb(c.spentEtb, lang)} / {formatEtb(c.budgetEtb, lang)}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
