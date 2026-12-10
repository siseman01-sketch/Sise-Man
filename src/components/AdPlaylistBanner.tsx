import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, ExternalLink, Volume2, X } from 'lucide-react';
import { buildAdPlaylist } from '../lib/adRotation';
import { formatEtb, type LangCode } from '../lib/ethiopianCalendar';
import { COPY } from '../lib/i18n';
import type { AdCampaignItem } from '../lib/types';

interface AdPlaylistBannerProps {
  city: string;
  lang: LangCode;
  lowDataMode: boolean;
  onExploreMarket: () => void;
}

export const AdPlaylistBanner: React.FC<AdPlaylistBannerProps> = ({
  city,
  lang,
  lowDataMode,
  onExploreMarket,
}) => {
  const t = COPY[lang];
  const [campaigns, setCampaigns] = useState<AdCampaignItem[]>([]);
  const [dismissedIds, setDismissedIds] = useState<number[]>([]);
  const [sessionImpressions, setSessionImpressions] = useState<Record<number, number>>({});
  const [activeIndex, setActiveIndex] = useState(0);
  const [unmutedYt, setUnmutedYt] = useState(false);
  const [loadingAds, setLoadingAds] = useState(true);
  const recordedImpressionForRef = useRef<string | null>(null);

  const loadAds = useCallback(async () => {
    if (lowDataMode) {
      setLoadingAds(false);
      return;
    }
    try {
      const res = await fetch(`/api/ads/playlist?city=${encodeURIComponent(city)}`);
      if (!res.ok) return;
      const data = await res.json();
      setCampaigns(data.playlist ?? []);
    } catch {
      // silent fallback when offline
    } finally {
      setLoadingAds(false);
    }
  }, [city, lowDataMode]);

  useEffect(() => {
    loadAds();
  }, [loadAds]);

  const playlist = useMemo(
    () =>
      buildAdPlaylist(campaigns, {
        city,
        sessionImpressions,
        dismissedIds,
      }),
    [campaigns, city, sessionImpressions, dismissedIds]
  );

  const currentPos = playlist.length > 0 ? activeIndex % playlist.length : 0;
  const currentAd = playlist.length > 0 ? playlist[currentPos] : null;

  const trackAdEvent = useCallback(async (adId: number, eventType: 'impression' | 'valid_view' | 'click') => {
    if (lowDataMode) return;
    try {
      await fetch(`/api/ads/${adId}/event`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ eventType }),
      });
    } catch {
      // ignore telemetry network failure
    }
  }, [lowDataMode]);

  useEffect(() => {
    if (lowDataMode || !currentAd) return;
    const key = `${currentAd.id}-${activeIndex}`;
    if (recordedImpressionForRef.current === key) return;
    recordedImpressionForRef.current = key;

    trackAdEvent(currentAd.id, 'impression');
    setSessionImpressions((prev) => ({
      ...prev,
      [currentAd.id]: (prev[currentAd.id] ?? 0) + 1,
    }));

    const viewTimer = window.setTimeout(() => {
      trackAdEvent(currentAd.id, 'valid_view');
    }, 3000);

    return () => window.clearTimeout(viewTimer);
  }, [lowDataMode, currentAd, activeIndex, trackAdEvent]);

  if (lowDataMode) return null;

  if (loadingAds) {
    return (
      <div
        aria-hidden="true"
        className="w-full min-h-[148px] rounded-md bg-slate-200 dark:bg-slate-800 animate-pulse border border-neutral-200 dark:border-slate-700"
      />
    );
  }

  if (!currentAd) return null;

  const isYoutube = Boolean(currentAd.youtubeVideoId);

  const handlePrev = () => {
    setUnmutedYt(false);
    setActiveIndex((i) => (i - 1 + playlist.length) % playlist.length);
  };

  const handleSkip = () => {
    setUnmutedYt(false);
    setActiveIndex((i) => i + 1);
  };

  const handleDismiss = () => {
    setUnmutedYt(false);
    setDismissedIds((prev) => [...prev, currentAd.id]);
  };

  const handleAdClick = () => {
    trackAdEvent(currentAd.id, 'click');
    onExploreMarket();
  };

  if (lowDataMode) {
    return (
      <section aria-label={t.sponsoredLabel} className="w-full">
        <div className="rounded-md border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="text-xs text-neutral-500 flex items-center gap-2">
              <span className="font-semibold text-[#EE5A24]">{t.sponsoredLabel}</span>
              <span aria-hidden="true">·</span>
              <span>{currentAd.targetCity}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">{formatEtb(currentAd.budgetEtb, lang)}</span>
            </div>
            <h3 className="text-sm font-semibold text-neutral-900 dark:text-white">
              {lang === 'am' ? currentAd.titleAm : currentAd.titleEn}
            </h3>
          </div>
          <div className="flex items-center gap-2">
            {isYoutube && currentAd.youtubeVideoId ? (
              <a
                href={`https://www.youtube.com/watch?v=${currentAd.youtubeVideoId}`}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => trackAdEvent(currentAd.id, 'click')}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--brand-primary)] dark:text-blue-400 hover:underline"
              >
                <span>{lang === 'am' ? 'በYouTube ክፈት' : 'Watch on YouTube'}</span>
                <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
              </a>
            ) : (
              <button
                type="button"
                onClick={handleAdClick}
                className="rounded bg-[var(--brand-primary)] text-white px-3.5 py-1.5 text-xs font-medium whitespace-nowrap"
              >
                {lang === 'am' ? 'አቅርቦቱን ይመልከቱ' : 'Explore Offer'}
              </button>
            )}
            <button
              type="button"
              onClick={handleDismiss}
              aria-label={lang === 'am' ? 'ማስታወቂያውን ደብቅ' : 'Dismiss advertisement'}
              className="p-1 rounded text-neutral-400 hover:text-neutral-800 dark:hover:text-white"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section aria-label={t.sponsoredLabel} className="w-full">
      <div className="relative rounded-md overflow-hidden bg-gradient-to-r from-[#EE5A24] via-[#F26B27] to-[#EA4C23] text-white border border-orange-500/30 shadow-sm">
        <div className="grid grid-cols-1 md:grid-cols-12 items-stretch min-h-[148px]">
          <div className="md:col-span-5 relative bg-black/20 min-h-[148px]">
            {isYoutube && currentAd.youtubeVideoId ? (
              <div className="relative w-full h-full min-h-[156px]">
                <iframe
                  title={lang === 'am' ? currentAd.titleAm : currentAd.titleEn}
                  src={`https://www.youtube.com/embed/${currentAd.youtubeVideoId}?autoplay=1&mute=${
                    unmutedYt ? 0 : 1
                  }&rel=0`}
                  allow="autoplay; encrypted-media; picture-in-picture"
                  referrerPolicy="strict-origin-when-cross-origin"
                  className="w-full h-full min-h-[156px] border-0"
                />
                {!unmutedYt && (
                  <button
                    type="button"
                    onClick={() => setUnmutedYt(true)}
                    className="absolute bottom-2 left-2 z-20 inline-flex items-center gap-1 rounded bg-black/75 text-white px-2.5 py-1 text-[11px] font-medium hover:bg-black"
                  >
                    <Volume2 className="w-3 h-3" aria-hidden="true" />
                    <span>{lang === 'am' ? 'ድምፅ ክፈት' : 'Unmute'}</span>
                  </button>
                )}
              </div>
            ) : currentAd.creativeUrl ? (
              <img
                src={currentAd.creativeUrl}
                alt={lang === 'am' ? currentAd.titleAm : currentAd.titleEn}
                loading="lazy"
                decoding="async"
                referrerPolicy="no-referrer"
                className="w-full h-full max-h-[190px] object-cover"
              />
            ) : (
              <div className="h-full min-h-[148px] flex items-center justify-center text-xs font-mono text-white/80">
                {currentAd.adType.toUpperCase()}
              </div>
            )}
            <span className="absolute top-2 left-2 z-10 text-[10px] font-semibold bg-black/65 text-[#FFCA18] px-2 py-0.5 rounded">
              {t.sponsoredLabel} · {currentAd.targetCity}
            </span>
          </div>

          <div className="md:col-span-7 p-4 sm:p-5 flex flex-col justify-between gap-3">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="text-[11px] font-mono tabular-nums text-white/90">
                  {currentAd.targetCity} · {currentAd.durationSeconds}s · {formatEtb(currentAd.budgetEtb, lang)}
                </div>
                <h3 className="mt-1 text-base sm:text-lg font-bold leading-snug text-white">
                  {lang === 'am' ? currentAd.titleAm : currentAd.titleEn}
                </h3>
                <p className="mt-1 text-xs text-white/90 line-clamp-2">
                  {lang === 'am'
                    ? 'በከተማ-መር ቅድሚያ እና የክፍለ ጊዜ ገደብ (Frequency Cap) የሚቀርብ የተረጋገጠ ብሔራዊ ማስታወቂያ።'
                    : 'Non-intrusive local promotion with frequency capping and transparent audience disclosure.'}
                </p>
              </div>
              <button
                type="button"
                onClick={handleDismiss}
                aria-label={lang === 'am' ? 'ማስታወቂያውን ደብቅ' : 'Dismiss advertisement'}
                className="p-1 rounded bg-black/20 text-white/90 hover:bg-black/35 shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/20">
              <button
                type="button"
                onClick={handleAdClick}
                className="rounded bg-[#FFCA18] text-[#111827] px-3.5 py-1.5 text-xs font-bold hover:brightness-105 transition-all whitespace-nowrap"
              >
                {lang === 'am' ? 'አቅርቦቱን ይመልከቱ' : 'Explore Offer'}
              </button>

              {playlist.length > 1 && (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={handlePrev}
                    aria-label={lang === 'am' ? 'ቀዳሚ ማስታወቂያ' : 'Previous Ad'}
                    className="p-1 rounded border border-white/30 text-white hover:bg-white/15"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={handleSkip}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-white/30 text-[11px] font-medium text-white hover:bg-white/15 whitespace-nowrap"
                  >
                    <span>{lang === 'am' ? 'ቀጣይ ማስታወቂያ' : 'Skip / Next Ad'}</span>
                    <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
