import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Globe2,
  MapPin,
  Plus,
  Search,
  Sparkles,
  Wand2,
} from 'lucide-react';
import type { LangCode } from '../lib/ethiopianCalendar';
import {
  ETHIOPIA_REGION_PAIRS,
  autoFillEthiopianLocation,
  buildLocationSignature,
  findMissingCatalogLocations,
  searchEthiopianCatalog,
  type EthiopianLocationSeed,
} from '../lib/ethiopianLocationsCatalog';
import type { LocationItem } from '../lib/types';

interface AdminLocationsPanelProps {
  token: string;
  lang: LangCode;
  locations: LocationItem[];
  onLocationsUpdated: () => Promise<void> | void;
  onFeedback: (fb: { type: 'ok' | 'err'; text: string }) => void;
}

export const AdminLocationsPanel: React.FC<AdminLocationsPanelProps> = ({
  token,
  lang,
  locations,
  onLocationsUpdated,
  onFeedback,
}) => {
  const [quickQuery, setQuickQuery] = useState('');
  const [regionFilter, setRegionFilter] = useState('');
  const [autoRegisterOnPick, setAutoRegisterOnPick] = useState(true);
  const [busy, setBusy] = useState(false);

  // Smart form fields (supports single-language entry with bilingual auto-fill + Woreda)
  const [regionAm, setRegionAm] = useState('');
  const [regionEn, setRegionEn] = useState('');
  const [cityAm, setCityAm] = useState('');
  const [cityEn, setCityEn] = useState('');
  const [subCityAm, setSubCityAm] = useState('');
  const [subCityEn, setSubCityEn] = useState('');
  const [woredaAm, setWoredaAm] = useState('');
  const [woredaEn, setWoredaEn] = useState('');

  const registeredSigs = useMemo(
    () => new Set(locations.map((loc) => buildLocationSignature(loc))),
    [locations]
  );

  const missingCatalog = useMemo(
    () => findMissingCatalogLocations(locations, regionFilter || undefined),
    [locations, regionFilter]
  );

  const catalogMatches = useMemo(() => {
    const matches = searchEthiopianCatalog(quickQuery, regionFilter || undefined);
    return matches.slice(0, quickQuery.trim() ? 12 : 8);
  }, [quickQuery, regionFilter]);

  const filteredExisting = useMemo(() => {
    const q = quickQuery.trim().toLowerCase();
    const reg = regionFilter.trim().toLowerCase();
    return locations.filter((loc) => {
      if (reg && loc.regionEn.toLowerCase() !== reg) return false;
      if (!q) return true;
      return [
        loc.regionAm,
        loc.regionEn,
        loc.cityAm,
        loc.cityEn,
        loc.subCityAm || '',
        loc.subCityEn || '',
        loc.woredaAm || '',
        loc.woredaEn || '',
      ]
        .join(' ')
        .toLowerCase()
        .includes(q);
    });
  }, [locations, quickQuery, regionFilter]);

  const applySmartAutoFillToForm = (partial: {
    query?: string;
    regionAm?: string;
    regionEn?: string;
    cityAm?: string;
    cityEn?: string;
    subCityAm?: string;
    subCityEn?: string;
    woredaAm?: string;
    woredaEn?: string;
  }) => {
    const resolved = autoFillEthiopianLocation(partial);
    setRegionAm(resolved.regionAm);
    setRegionEn(resolved.regionEn);
    setCityAm(resolved.cityAm);
    setCityEn(resolved.cityEn);
    setSubCityAm(resolved.subCityAm || '');
    setSubCityEn(resolved.subCityEn || '');
    setWoredaAm(resolved.woredaAm || '');
    setWoredaEn(resolved.woredaEn || '');
    return resolved;
  };

  const resetForm = () => {
    setRegionAm('');
    setRegionEn('');
    setCityAm('');
    setCityEn('');
    setSubCityAm('');
    setSubCityEn('');
    setWoredaAm('');
    setWoredaEn('');
  };

  const handleBulkAutoSeed = async () => {
    setBusy(true);
    try {
      const res = await fetch('/api/admin/locations/auto-register', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          mode: 'bulk_all',
          regionEn: regionFilter || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to auto-register Ethiopian cities.');
      await onLocationsUpdated();
      onFeedback({
        type: 'ok',
        text:
          lang === 'am'
            ? data.addedCount > 0
              ? `${data.addedCount} የኢትዮጵያ ከተሞች እና ወረዳዎች በአውቶማቲክ ተመዝግበዋል!`
              : 'ሁሉም የተመረጡ የኢትዮጵያ ከተሞች ቀድሞውኑ ተመዝግበዋል።'
            : data.addedCount > 0
            ? `Auto-registered ${data.addedCount} Ethiopian cities & woredas!`
            : 'All matching Ethiopian cities & woredas are already registered.',
      });
    } catch (err) {
      onFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Auto-registration failed.',
      });
    } finally {
      setBusy(false);
    }
  };

  const handlePickPreset = async (seed: EthiopianLocationSeed) => {
    if (!autoRegisterOnPick) {
      setRegionAm(seed.regionAm);
      setRegionEn(seed.regionEn);
      setCityAm(seed.cityAm);
      setCityEn(seed.cityEn);
      setSubCityAm(seed.subCityAm || '');
      setSubCityEn(seed.subCityEn || '');
      setWoredaAm(seed.woredaAm || '');
      setWoredaEn(seed.woredaEn || '');
      return;
    }

    setBusy(true);
    try {
      const res = await fetch('/api/admin/locations/auto-register', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ mode: 'single', code: seed.code }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to auto-register preset.');
      await onLocationsUpdated();
      onFeedback({
        type: 'ok',
        text:
          lang === 'am'
            ? data.alreadyExisted
              ? `${seed.cityAm} (${seed.subCityAm || seed.woredaAm || ''}) ቀድሞውኑ ተመዝግቧል።`
              : `${seed.cityAm}${seed.woredaAm ? ` · ${seed.woredaAm}` : ''} በአውቶማቲክ ተመዝግቧል!`
            : data.alreadyExisted
            ? `${seed.cityEn} is already registered.`
            : `Auto-registered ${seed.cityEn}${seed.woredaEn ? ` · ${seed.woredaEn}` : ''}!`,
      });
    } catch (err) {
      onFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Preset auto-register failed.',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleQuickAutoSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickQuery.trim()) return;
    setBusy(true);
    try {
      const res = await fetch('/api/admin/locations/auto-register', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          mode: 'single',
          query: quickQuery.trim(),
          regionEn: regionFilter || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to auto-register location.');
      setQuickQuery('');
      await onLocationsUpdated();
      const loc: LocationItem = data.location;
      onFeedback({
        type: 'ok',
        text:
          lang === 'am'
            ? `${loc.cityAm}${loc.woredaAm ? ` (${loc.woredaAm})` : ''} በአውቶማቲክ ተመዝግቧል!`
            : `Auto-registered ${loc.cityEn}${loc.woredaEn ? ` (${loc.woredaEn})` : ''}!`,
      });
    } catch (err) {
      onFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Quick auto-register failed.',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleManualSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const resolved = autoFillEthiopianLocation({
      regionAm,
      regionEn,
      cityAm,
      cityEn,
      subCityAm,
      subCityEn,
      woredaAm,
      woredaEn,
    });
    if (!resolved.cityEn && !resolved.cityAm) {
      onFeedback({
        type: 'err',
        text: lang === 'am' ? 'እባክዎ የከተማ ወይም የወረዳ ስም ያስገቡ።' : 'Please enter a city or woreda name.',
      });
      return;
    }

    setBusy(true);
    try {
      const res = await fetch('/api/admin/locations', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(resolved),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to save location.');
      resetForm();
      await onLocationsUpdated();
      onFeedback({
        type: 'ok',
        text:
          lang === 'am'
            ? data.alreadyExisted
              ? 'ይህ ከተማ/ወረዳ ቀድሞውኑ ተመዝግቧል።'
              : `${data.location.cityAm}${data.location.woredaAm ? ` (${data.location.woredaAm})` : ''} በአውቶማቲክ ተሞልቶ ተመዝግቧል!`
            : data.alreadyExisted
            ? 'This city/woreda is already registered.'
            : `${data.location.cityEn}${data.location.woredaEn ? ` (${data.location.woredaEn})` : ''} auto-filled & saved!`,
      });
    } catch (err) {
      onFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Failed to save location.',
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* 1. Automatic Ethiopian City & Woreda Search + One-Click Auto-Register */}
      <div className="rounded-lg bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--brand-primary)] dark:text-blue-400">
              <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
              <span>
                {lang === 'am'
                  ? 'ራስ-ሰር (Automatic) የኢትዮጵያ ከተሞች እና ወረዳዎች መመዝገቢያ'
                  : 'Automatic Ethiopian City & Woreda Registration'}
              </span>
            </div>
            <h2 className="mt-1 text-base font-bold text-neutral-900 dark:text-white">
              {lang === 'am'
                ? 'አዲስ የኢትዮጵያ ከተማ / ወረዳ ጨምር (በአውቶማቲክ)'
                : 'Add Ethiopian Region / City / Woreda (Auto-Register)'}
            </h2>
            <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
              {lang === 'am'
                ? 'ከዝርዝሩ ሲመርጡ ወይም ከተማ በአማርኛ/እንግሊዝኛ ሲጽፉ ክልል፣ ክፍለ ከተማ እና ወረዳን በአውቶማቲክ ሞልቶ ይመዘግባል።'
                : 'Pick a preset or type any city/woreda in Amharic or English to auto-fill bilingual fields and register immediately.'}
            </p>
          </div>

          <button
            type="button"
            disabled={busy || missingCatalog.length === 0}
            data-testid="bulk-auto-register-btn"
            onClick={handleBulkAutoSeed}
            className="inline-flex items-center justify-center gap-2 rounded-md bg-[var(--brand-primary)] text-white px-4 py-2.5 text-xs font-bold hover:brightness-110 disabled:opacity-60 whitespace-nowrap"
          >
            <Globe2 className="w-4 h-4 text-[#FFCA18]" aria-hidden="true" />
            <span>
              {lang === 'am'
                ? `ሁሉንም ቀሪ የኢትዮጵያ ከተሞች/ወረዳዎች በአውቶማቲክ መዝግብ (${missingCatalog.length})`
                : `Auto-Register All Ethiopian Cities & Woredas (${missingCatalog.length} new)`}
            </span>
          </button>
        </div>

        {/* Search & Instant Auto-Add Bar */}
        <form onSubmit={handleQuickAutoSubmit} className="grid grid-cols-1 md:grid-cols-[1fr_200px_auto] gap-2.5">
          <div className="relative">
            <Search className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
            <input
              type="text"
              value={quickQuery}
              onChange={(e) => setQuickQuery(e.target.value)}
              data-testid="auto-location-search"
              placeholder={
                lang === 'am'
                  ? 'ከተማ፣ ክፍለ ከተማ ወይም ወረዳ ይፈልጉ/ይጻፉ (ለምሳሌ፡ ደሴ፣ ጅግጅጋ፣ ለሚ ኩራ)...'
                  : 'Search or type Ethiopian city / sub-city / woreda (e.g. Dessie, Jigjiga, Lemi Kura)...'
              }
              aria-label={lang === 'am' ? 'የከተማ ወይም ወረዳ ፍለጋ' : 'Search or auto-add Ethiopian location'}
              className="w-full rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-950 pl-9 pr-3 py-2 text-sm"
            />
          </div>

          <select
            value={regionFilter}
            onChange={(e) => setRegionFilter(e.target.value)}
            aria-label={lang === 'am' ? 'በክልል አጣራ' : 'Filter by Ethiopian region'}
            className="rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-950 px-3 py-2 text-xs font-medium"
          >
            <option value="">{lang === 'am' ? 'ሁሉም የኢትዮጵያ ክልሎች' : 'All Ethiopian Regions'}</option>
            {ETHIOPIA_REGION_PAIRS.map((rp) => (
              <option key={rp.regionEn} value={rp.regionEn}>
                {lang === 'am' ? `${rp.regionAm} (${rp.regionEn})` : `${rp.regionEn} (${rp.regionAm})`}
              </option>
            ))}
          </select>

          <button
            type="submit"
            disabled={busy || !quickQuery.trim()}
            data-testid="quick-auto-register-btn"
            className="inline-flex items-center justify-center gap-1.5 rounded-md bg-[#FFCA18] text-[#111827] px-4 py-2 text-xs font-bold hover:brightness-105 disabled:opacity-50 whitespace-nowrap"
          >
            <Wand2 className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{lang === 'am' ? 'በአውቶማቲክ መዝግብ' : 'Quick Auto-Register'}</span>
          </button>
        </form>

        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <label className="inline-flex items-center gap-2 cursor-pointer select-none font-medium text-neutral-700 dark:text-neutral-300">
            <input
              type="checkbox"
              checked={autoRegisterOnPick}
              onChange={(e) => setAutoRegisterOnPick(e.target.checked)}
              className="accent-[var(--brand-primary)]"
            />
            <span>
              {lang === 'am'
                ? 'ከታች ያለውን ከተማ/ወረዳ ስጫን በአውቶማቲክ ወዲያውኑ መዝግብ'
                : 'Auto-register immediately on one click'}
            </span>
          </label>
          <span className="text-[11px] text-neutral-500">
            {lang === 'am'
              ? `የተመዘገቡ፡ ${locations.length} · የሚመከሩ፡ ${catalogMatches.length}`
              : `Registered: ${locations.length} · Suggestions: ${catalogMatches.length}`}
          </span>
        </div>

        {/* Preset Suggestion Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
          {catalogMatches.map((seed) => {
            const isRegistered = registeredSigs.has(buildLocationSignature(seed));
            return (
              <button
                key={seed.code}
                type="button"
                disabled={busy}
                data-testid={`preset-loc-${seed.code}`}
                onClick={() => handlePickPreset(seed)}
                className={`rounded-md border p-2.5 text-left transition-all flex items-start justify-between gap-2 ${
                  isRegistered
                    ? 'border-emerald-200 bg-emerald-50/60 dark:border-emerald-900/50 dark:bg-emerald-950/20'
                    : 'border-neutral-200 dark:border-neutral-800 hover:border-[var(--brand-primary)] hover:bg-blue-50/40 dark:hover:bg-blue-950/20'
                }`}
              >
                <div className="min-w-0">
                  <div className="text-xs font-bold text-neutral-900 dark:text-white truncate">
                    {lang === 'am' ? seed.cityAm : seed.cityEn}
                    {seed.subCityAm || seed.subCityEn
                      ? ` · ${lang === 'am' ? seed.subCityAm : seed.subCityEn}`
                      : ''}
                  </div>
                  <div className="text-[11px] text-neutral-500 truncate">
                    {lang === 'am' ? seed.regionAm : seed.regionEn}
                    {seed.woredaAm || seed.woredaEn
                      ? ` · ${lang === 'am' ? seed.woredaAm : seed.woredaEn}`
                      : ''}
                  </div>
                </div>
                {isRegistered ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" aria-hidden="true" />
                ) : (
                  <Plus className="w-4 h-4 text-[var(--brand-primary)] shrink-0 mt-0.5" aria-hidden="true" />
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* 2. Smart Bilingual Form (Auto-Fills Counterpart Language + Woreda) */}
      <form
        onSubmit={handleManualSubmit}
        className="rounded-lg bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 p-5 space-y-3"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-neutral-900 dark:text-white">
            {lang === 'am'
              ? 'ልዩ ከተማ ወይም ወረዳ መሙያ (በአማርኛ ወይም English ሲጽፉ ሌላውን በራሱ ይሞላል)'
              : 'Custom City / Woreda Form (Auto-Fills Bilingual Fields)'}
          </h3>
          <button
            type="button"
            onClick={() =>
              applySmartAutoFillToForm({
                regionAm,
                regionEn,
                cityAm,
                cityEn,
                subCityAm,
                subCityEn,
                woredaAm,
                woredaEn,
              })
            }
            data-testid="smart-autofill-btn"
            className="inline-flex items-center gap-1 rounded border border-[var(--brand-primary)] text-[var(--brand-primary)] dark:text-blue-400 px-2.5 py-1 text-[11px] font-bold hover:bg-blue-50 dark:hover:bg-blue-950/30"
          >
            <Wand2 className="w-3 h-3" aria-hidden="true" />
            <span>{lang === 'am' ? 'በአውቶማቲክ ሙላ' : 'Auto-Fill Bilingual'}</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <input
            type="text"
            value={cityAm}
            onChange={(e) => {
              const v = e.target.value;
              setCityAm(v);
              const hit = autoFillEthiopianLocation({ cityAm: v });
              if (hit.matchedFromCatalog) {
                setRegionAm(hit.regionAm);
                setRegionEn(hit.regionEn);
                setCityEn(hit.cityEn);
                if (!subCityAm && hit.subCityAm) setSubCityAm(hit.subCityAm);
                if (!subCityEn && hit.subCityEn) setSubCityEn(hit.subCityEn);
                if (!woredaAm && hit.woredaAm) setWoredaAm(hit.woredaAm);
                if (!woredaEn && hit.woredaEn) setWoredaEn(hit.woredaEn);
              }
            }}
            placeholder={lang === 'am' ? 'ከተማ (አማርኛ)' : 'City (Amharic)'}
            aria-label="City in Amharic"
            className="rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-950 px-3 py-2 text-sm"
          />
          <input
            type="text"
            value={cityEn}
            onChange={(e) => {
              const v = e.target.value;
              setCityEn(v);
              const hit = autoFillEthiopianLocation({ cityEn: v });
              if (hit.matchedFromCatalog) {
                setRegionAm(hit.regionAm);
                setRegionEn(hit.regionEn);
                setCityAm(hit.cityAm);
                if (!subCityAm && hit.subCityAm) setSubCityAm(hit.subCityAm);
                if (!subCityEn && hit.subCityEn) setSubCityEn(hit.subCityEn);
                if (!woredaAm && hit.woredaAm) setWoredaAm(hit.woredaAm);
                if (!woredaEn && hit.woredaEn) setWoredaEn(hit.woredaEn);
              }
            }}
            placeholder="City (English)"
            aria-label="City in English"
            className="rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-950 px-3 py-2 text-sm"
          />
          <input
            type="text"
            value={regionAm}
            onChange={(e) => setRegionAm(e.target.value)}
            placeholder="ክልል (አማርኛ)"
            aria-label="Region in Amharic"
            className="rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-950 px-3 py-2 text-sm"
          />
          <input
            type="text"
            value={regionEn}
            onChange={(e) => setRegionEn(e.target.value)}
            placeholder="Region (English)"
            aria-label="Region in English"
            className="rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-950 px-3 py-2 text-sm"
          />
          <input
            type="text"
            value={subCityAm}
            onChange={(e) => setSubCityAm(e.target.value)}
            placeholder="ክፍለ ከተማ (አማርኛ)"
            aria-label="Sub-city in Amharic"
            className="rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-950 px-3 py-2 text-sm"
          />
          <input
            type="text"
            value={subCityEn}
            onChange={(e) => setSubCityEn(e.target.value)}
            placeholder="Sub-city (English)"
            aria-label="Sub-city in English"
            className="rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-950 px-3 py-2 text-sm"
          />
          <input
            type="text"
            value={woredaAm}
            onChange={(e) => {
              const v = e.target.value;
              setWoredaAm(v);
              const pair = autoFillEthiopianLocation({ woredaAm: v });
              if (pair.woredaEn && /^\d+$/.test(v.trim())) {
                setWoredaEn(pair.woredaEn);
              }
            }}
            placeholder="ወረዳ (ለምሳሌ፡ ወረዳ 05 ወይም 5)"
            aria-label="Woreda in Amharic"
            className="rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-950 px-3 py-2 text-sm"
          />
          <input
            type="text"
            value={woredaEn}
            onChange={(e) => setWoredaEn(e.target.value)}
            placeholder="Woreda (e.g. Woreda 05)"
            aria-label="Woreda in English"
            className="rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-950 px-3 py-2 text-sm"
          />
        </div>

        <button
          type="submit"
          disabled={busy}
          data-testid="submit-manual-location-btn"
          className="rounded-md bg-[var(--brand-primary)] text-white px-4 py-2 text-xs font-bold hover:brightness-110"
        >
          {lang === 'am' ? 'ከተማ / ወረዳ መዝግብ' : 'Save City / Woreda'}
        </button>
      </form>

      {/* 3. Registered Ethiopian Locations Directory */}
      <div className="rounded-lg bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 p-5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="inline-flex items-center gap-1.5 text-sm font-bold text-neutral-900 dark:text-white">
            <MapPin className="w-4 h-4 text-[var(--brand-primary)]" aria-hidden="true" />
            <span>
              {lang === 'am'
                ? `የተመዘገቡ የኢትዮጵያ ከተሞች እና ወረዳዎች (${filteredExisting.length})`
                : `Registered Ethiopian Cities & Woredas (${filteredExisting.length})`}
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {filteredExisting.map((loc) => (
            <div
              key={loc.id}
              data-testid={`registered-loc-${loc.code}`}
              className="rounded-md border border-neutral-200 dark:border-neutral-800 p-3 text-xs space-y-0.5"
            >
              <div className="font-semibold text-neutral-900 dark:text-white">
                {loc.cityAm} / {loc.cityEn}
              </div>
              <div className="text-neutral-500">
                {loc.regionAm} · {loc.regionEn}
              </div>
              {(loc.subCityAm || loc.subCityEn || loc.woredaAm || loc.woredaEn) && (
                <div className="text-neutral-600 dark:text-neutral-400">
                  {[
                    loc.subCityAm && loc.subCityEn ? `${loc.subCityAm} / ${loc.subCityEn}` : loc.subCityAm || loc.subCityEn,
                    loc.woredaAm && loc.woredaEn ? `${loc.woredaAm} / ${loc.woredaEn}` : loc.woredaAm || loc.woredaEn,
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
