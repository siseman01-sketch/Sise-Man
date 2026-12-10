const YOUTUBE_ID_REGEX = /^[A-Za-z0-9_-]{11}$/;

/**
 * Strictly validates YouTube URLs server-side and client-side, returning the 11-char Video ID
 * or null if invalid or unsafe. Blocks non-YouTube hosts and javascript: URIs.
 */
export function parseAndValidateYouTubeUrl(rawUrl: string): string | null {
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;

  if (YOUTUBE_ID_REGEX.test(trimmed)) {
    return trimmed;
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return null;
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return null;
  }

  const host = parsed.hostname.toLowerCase().replace(/^www\./, '');
  let candidateId: string | null = null;

  if (host === 'youtu.be') {
    candidateId = parsed.pathname.split('/').filter(Boolean)[0] ?? null;
  } else if (host === 'youtube.com' || host === 'm.youtube.com' || host === 'youtube-nocookie.com') {
    if (parsed.pathname === '/watch') {
      candidateId = parsed.searchParams.get('v');
    } else if (parsed.pathname.startsWith('/embed/') || parsed.pathname.startsWith('/shorts/')) {
      candidateId = parsed.pathname.split('/').filter(Boolean)[1] ?? null;
    }
  } else {
    return null;
  }

  if (!candidateId || !YOUTUBE_ID_REGEX.test(candidateId)) {
    return null;
  }
  return candidateId;
}

export interface AdPlaylistCandidate {
  id: number;
  titleAm: string;
  titleEn: string;
  adType: string;
  creativeUrl: string | null;
  youtubeVideoId: string | null;
  targetUrl: string | null;
  targetCity: string;
  priorityWeight: number;
  durationSeconds: number;
  frequencyCapPerSession: number;
  budgetEtb: number;
  spentEtb: number;
  startsAt: string | Date;
  endsAt: string | Date;
  status: string;
}

export function buildAdPlaylist<T extends AdPlaylistCandidate>(
  campaigns: T[],
  options: {
    city: string;
    now?: Date;
    sessionImpressions?: Record<number, number>;
    dismissedIds?: number[];
  }
): T[] {
  const nowMs = (options.now ?? new Date()).getTime();
  const targetCity = options.city.trim().toLowerCase();
  const impressions = options.sessionImpressions ?? {};
  const dismissed = new Set(options.dismissedIds ?? []);

  return campaigns
    .filter((c) => {
      if (c.status !== 'active') return false;
      if (dismissed.has(c.id)) return false;
      if (c.spentEtb >= c.budgetEtb) return false;
      const startMs = new Date(c.startsAt).getTime();
      const endMs = new Date(c.endsAt).getTime();
      if (nowMs < startMs || nowMs > endMs) return false;
      const seenCount = impressions[c.id] ?? 0;
      if (seenCount >= c.frequencyCapPerSession) return false;
      return true;
    })
    .sort((a, b) => {
      const aCityScore = a.targetCity.trim().toLowerCase() === targetCity ? 100 : 0;
      const bCityScore = b.targetCity.trim().toLowerCase() === targetCity ? 100 : 0;
      return bCityScore + b.priorityWeight - (aCityScore + a.priorityWeight);
    });
}
