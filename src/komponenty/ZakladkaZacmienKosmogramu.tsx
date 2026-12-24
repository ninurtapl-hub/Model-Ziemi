import React, { useState, useMemo } from 'react';
import {
  getFullEclipseCanon,
  getNasaRegionDescription,
  SuneclEclipseRecord,
} from '../astronomia/silnikZacmienSlonca';
import {
  FEATURED_LUNAR_ECLIPSE_IDS,
  getFullLunarEclipseCanon,
  LunarEclipseRecord,
} from '../astronomia/silnikZacmienKsiezyca';
import { computeEphemerisSnapshot } from '../astronomia/efemerydy';
import { Sun, Moon, MapPin, Search, Clock, ExternalLink } from 'lucide-react';

interface KosmogramEclipseTabProps {
  currentDate: Date;
  forcedKind?: 'solar' | 'lunar';
  onSelectEclipse: (
    dateUTC: Date,
    lat?: number,
    lon?: number,
    locationLabel?: string
  ) => void;
  onSwitchToEclipseSim?: () => void;
}

const FEATURED_SOLAR_ECLIPSE_IDS = new Set([
  '1912-04-17',
  '1930-04-28',
  '1954-06-30',
  '1990-01-26',
  '1990-07-22',
  '1991-07-11',
  '1994-11-03',
  '1997-03-09',
  '1998-02-26',
  '1999-08-11',
  '2001-06-21',
  '2005-10-03',
  '2006-03-29',
  '2008-08-01',
  '2009-07-22',
  '2010-01-15',
  '2012-11-13',
  '2015-03-20',
  '2016-03-09',
  '2017-08-21',
  '2019-07-02',
  '2020-06-21',
  '2020-12-14',
  '2021-12-04',
  '2023-04-20',
  '2023-10-14',
  '2024-04-08',
  '2026-08-12',
  '2027-08-02',
  '2028-07-22',
  '2030-06-01',
  '2033-03-30',
  '2034-03-20',
  '2035-09-02',
  '2075-07-13',
  '2093-07-23',
]);

export const KosmogramEclipseTab: React.FC<KosmogramEclipseTabProps> = ({
  currentDate,
  forcedKind,
  onSelectEclipse,
  onSwitchToEclipseSim,
}) => {
  const [internalKind, setInternalKind] = useState<'solar' | 'lunar'>('solar');
  const eclipseKind = forcedKind ?? internalKind;
  const setEclipseKind = setInternalKind;
  const [filterMode, setFilterMode] = useState<'featured' | 'total' | 'all'>('featured');
  const [searchQuery, setSearchQuery] = useState('');

  const allSolarEclipses = useMemo(() => getFullEclipseCanon(), []);
  const allLunarEclipses = useMemo(() => getFullLunarEclipseCanon(), []);

  const currentDateKey = useMemo(() => {
    const y = currentDate.getUTCFullYear();
    const m = String(currentDate.getUTCMonth() + 1).padStart(2, '0');
    const d = String(currentDate.getUTCDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }, [currentDate]);

  const filteredSolarEclipses = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allSolarEclipses.filter((rec) => {
      if (filterMode === 'featured' && !FEATURED_SOLAR_ECLIPSE_IDS.has(rec.id)) {
        return false;
      }
      if (filterMode === 'total' && rec.type !== 'T' && rec.type !== 'A/T') {
        return false;
      }
      if (q) {
        const region = (getNasaRegionDescription(rec.id) || '').toLowerCase();
        const matchDate = rec.id.toLowerCase().includes(q) || rec.formattedDate.toLowerCase().includes(q);
        const matchRegion = region.includes(q);
        const matchType = rec.typeLabel.toLowerCase().includes(q);
        const matchSaros = String(rec.saros ?? '').includes(q);
        return matchDate || matchRegion || matchType || matchSaros;
      }
      return true;
    });
  }, [allSolarEclipses, filterMode, searchQuery]);

  const filteredLunarEclipses = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allLunarEclipses.filter((rec) => {
      if (filterMode === 'featured' && !FEATURED_LUNAR_ECLIPSE_IDS.has(rec.id)) {
        return false;
      }
      if (filterMode === 'total' && rec.type !== 'T') {
        return false;
      }
      if (q) {
        const matchDate = rec.id.toLowerCase().includes(q);
        const matchRegion = rec.regionDescription.toLowerCase().includes(q);
        const matchType = rec.typeLabel.toLowerCase().includes(q);
        const matchSaros = String(rec.saros).includes(q);
        return matchDate || matchRegion || matchType || matchSaros;
      }
      return true;
    });
  }, [allLunarEclipses, filterMode, searchQuery]);

  const handlePickSolarEclipse = (rec: SuneclEclipseRecord) => {
    const utcDate = new Date(
      Date.UTC(rec.year, rec.month - 1, rec.day, rec.hourUT, rec.minuteUT, rec.secondUT || 0)
    );
    let targetLat = rec.latDeg;
    let targetLon = rec.lonDeg;
    if (targetLat === undefined || targetLon === undefined) {
      const snap = computeEphemerisSnapshot(utcDate);
      targetLat = Math.round(snap.shadow.latDeg * 1000) / 1000;
      targetLon = Math.round(snap.shadow.lonDeg * 1000) / 1000;
    }
    const region = getNasaRegionDescription(rec.id);
    const shortRegion = region
      ? region.split(',')[0].replace(/\(.*\)/, '').trim()
      : `Zaćmienie Słońca ${rec.id}`;
    const label = `${shortRegion} (${rec.id})`;
    onSelectEclipse(utcDate, targetLat, targetLon, label);
  };

  const handlePickLunarEclipse = (rec: LunarEclipseRecord) => {
    const utcDate = new Date(
      Date.UTC(rec.year, rec.month - 1, rec.day, rec.hourUT, rec.minuteUT, rec.secondUT || 0)
    );
    const label = `Zenit Księżyca ${rec.typeLabel} (${rec.id})`;
    onSelectEclipse(utcDate, rec.subLunarLatDeg, rec.subLunarLonDeg, label);
  };

  const getSolarBadge = (type: string) => {
    if (type === 'T') {
      return {
        label: 'Całkowite',
        cls: 'bg-amber-500/20 text-amber-300 border-amber-500/40',
      };
    }
    if (type === 'A/T') {
      return {
        label: 'Hybrydowe',
        cls: 'bg-fuchsia-500/20 text-fuchsia-300 border-fuchsia-500/40',
      };
    }
    if (type === 'A') {
      return {
        label: 'Obrączkowe',
        cls: 'bg-orange-500/20 text-orange-300 border-orange-500/40',
      };
    }
    return {
      label: 'Częściowe',
      cls: 'bg-sky-500/15 text-sky-300 border-sky-500/30',
    };
  };

  const getLunarBadge = (type: 'T' | 'P' | 'N') => {
    if (type === 'T') {
      return {
        label: 'Całkowite (Krwawy ☾)',
        cls: 'bg-rose-500/25 text-rose-300 border-rose-500/50',
      };
    }
    if (type === 'P') {
      return {
        label: 'Częściowe',
        cls: 'bg-orange-500/20 text-orange-300 border-orange-500/40',
      };
    }
    return {
      label: 'Półcieniowe',
      cls: 'bg-purple-500/15 text-purple-300 border-purple-500/35',
    };
  };

  return (
    <div className="space-y-2.5">
      {/* Przełącznik: Zaćmienia Słońca vs Zaćmienia Księżyca (gdy nie wymuszono osobnej zakładki ikoną) */}
      {!forcedKind && (
        <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-slate-950 border border-slate-800">
          <button
            type="button"
            onClick={() => setEclipseKind('solar')}
            className={`py-1.5 px-2 rounded-lg text-[11px] font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer border ${
              eclipseKind === 'solar'
                ? 'bg-amber-500/20 border-amber-500/60 text-amber-200 shadow-sm'
                : 'bg-slate-900/60 border-transparent text-slate-400 hover:text-white'
            }`}
          >
            <Sun className="w-3.5 h-3.5 text-amber-400" />
            <span>Zaćmienia Słońca</span>
          </button>
          <button
            type="button"
            onClick={() => setEclipseKind('lunar')}
            className={`py-1.5 px-2 rounded-lg text-[11px] font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer border ${
              eclipseKind === 'lunar'
                ? 'bg-rose-500/20 border-rose-500/60 text-rose-200 shadow-sm'
                : 'bg-slate-900/60 border-transparent text-slate-400 hover:text-white'
            }`}
          >
            <Moon className="w-3.5 h-3.5 text-rose-400" />
            <span>Zaćmienia Księżyca</span>
          </button>
        </div>
      )}

      {/* Nagłówek i opis działania */}
      <div
        className={`p-2.5 rounded-xl border space-y-1.5 ${
          eclipseKind === 'solar'
            ? 'bg-gradient-to-br from-amber-950/35 via-slate-900/90 to-slate-900 border-amber-500/30'
            : 'bg-gradient-to-br from-rose-950/35 via-slate-900/90 to-slate-900 border-rose-500/30'
        }`}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5">
            {eclipseKind === 'solar' ? (
              <Sun className="w-3.5 h-3.5 text-amber-400" />
            ) : (
              <Moon className="w-3.5 h-3.5 text-rose-400" />
            )}
            <span
              className={`text-[11px] font-bold uppercase tracking-wider ${
                eclipseKind === 'solar' ? 'text-amber-300' : 'text-rose-300'
              }`}
            >
              {eclipseKind === 'solar' ? 'Katalog Zaćmień Słońca' : 'Katalog Zaćmień Księżyca'}
            </span>
          </div>
          {onSwitchToEclipseSim && (
            <button
              type="button"
              onClick={onSwitchToEclipseSim}
              className="px-2 py-0.5 rounded bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/40 text-[10px] font-semibold text-amber-200 flex items-center gap-1 transition-colors cursor-pointer"
              title="Przejdź do pełnego modelu zaćmień NASA 3D"
            >
              <span>Model NASA</span>
              <ExternalLink className="w-2.5 h-2.5" />
            </button>
          )}
        </div>
        <p className="text-[10px] text-slate-300 leading-relaxed">
          {eclipseKind === 'solar'
            ? 'Kliknij wybraną datę, aby ustawić moment maksymalnego zaćmienia Słońca i automatycznie przenieść pinezkę obserwatora w środek zaćmienia.'
            : 'Kliknij wybraną datę, aby ustawić moment maksymalnego zaćmienia Księżyca i automatycznie przenieść pinezkę obserwatora pod zenit zaćmienia.'}
        </p>
      </div>

      {/* Wyszukiwarka i filtry */}
      <div className="space-y-1.5">
        <div className="relative">
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Szukaj roku (np. 1990, 2018, 2025) lub regionu..."
            className="w-full bg-slate-900/90 text-white border border-slate-800 pl-7 pr-2 py-1.5 rounded-lg text-xs focus:outline-none focus:border-amber-400 transition-colors"
          />
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2 top-2" />
        </div>

        <div className="grid grid-cols-3 gap-1">
          <button
            type="button"
            onClick={() => setFilterMode('featured')}
            className={`py-1 px-1 rounded text-[10px] font-bold transition-colors cursor-pointer border ${
              filterMode === 'featured'
                ? 'bg-amber-500/25 border-amber-500/60 text-amber-200'
                : 'bg-slate-900/70 border-slate-800 text-slate-400 hover:text-white'
            }`}
          >
            Główne (
            {eclipseKind === 'solar'
              ? FEATURED_SOLAR_ECLIPSE_IDS.size
              : FEATURED_LUNAR_ECLIPSE_IDS.size}
            )
          </button>
          <button
            type="button"
            onClick={() => setFilterMode('total')}
            className={`py-1 px-1 rounded text-[10px] font-bold transition-colors cursor-pointer border ${
              filterMode === 'total'
                ? 'bg-rose-500/25 border-rose-500/60 text-rose-200'
                : 'bg-slate-900/70 border-slate-800 text-slate-400 hover:text-white'
            }`}
          >
            Całkowite
          </button>
          <button
            type="button"
            onClick={() => setFilterMode('all')}
            className={`py-1 px-1 rounded text-[10px] font-bold transition-colors cursor-pointer border ${
              filterMode === 'all'
                ? 'bg-sky-500/25 border-sky-500/60 text-sky-200'
                : 'bg-slate-900/70 border-slate-800 text-slate-400 hover:text-white'
            }`}
          >
            {eclipseKind === 'solar'
              ? `1901–2100 (${allSolarEclipses.length})`
              : `1901–2100 (${allLunarEclipses.length})`}
          </button>
        </div>
      </div>

      {/* Lista zaćmień (Słonecznych lub Księżycowych) */}
      <div className="space-y-1.5 max-h-[420px] overflow-y-auto pr-0.5">
        {eclipseKind === 'solar'
          ? filteredSolarEclipses.map((rec) => {
              const isSelected = rec.id === currentDateKey;
              const badge = getSolarBadge(rec.type);
              const region = getNasaRegionDescription(rec.id);
              const latVal = rec.latDeg ?? 0;
              const lonVal = rec.lonDeg ?? 0;

              return (
                <button
                  key={rec.id}
                  type="button"
                  onClick={() => handlePickSolarEclipse(rec)}
                  className={`w-full text-left p-2 rounded-xl border transition-all cursor-pointer flex flex-col gap-1 ${
                    isSelected
                      ? 'bg-amber-500/15 border-amber-400/70 shadow-[0_0_15px_rgba(245,158,11,0.18)]'
                      : 'bg-slate-900/70 hover:bg-slate-800/80 border-slate-800/80 hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <div className="flex items-center gap-1.5">
                      <span className="font-mono text-xs font-bold text-white">{rec.id}</span>
                      <span className="text-[10px] font-mono text-slate-400 flex items-center gap-0.5">
                        <Clock className="w-2.5 h-2.5 text-sky-400" />
                        {rec.formattedTimeUT} UT
                      </span>
                    </div>
                    <span
                      className={`px-1.5 py-0.5 text-[9px] font-bold uppercase rounded border ${badge.cls}`}
                    >
                      {badge.label}
                    </span>
                  </div>

                  {region && <div className="text-[10px] text-slate-300 truncate">{region}</div>}

                  <div className="flex items-center justify-between text-[10px] text-slate-400 pt-0.5 border-t border-slate-800/60">
                    <span className="font-mono flex items-center gap-1 text-emerald-300">
                      <MapPin className="w-2.5 h-2.5 text-rose-400" />
                      {rec.latDeg !== undefined
                        ? `${Math.abs(latVal).toFixed(1)}°${latVal >= 0 ? 'N' : 'S'}, ${Math.abs(
                            lonVal
                          ).toFixed(1)}°${lonVal >= 0 ? 'E' : 'W'}`
                        : ''}
                      {rec.saros ? ` · S${rec.saros}` : ''}
                    </span>
                    <span className="font-mono text-slate-300">
                      {rec.pathWidthKm && rec.pathWidthKm > 0 ? `${rec.pathWidthKm} km · ` : ''}
                      {rec.centralDurationFormatted && rec.centralDurationFormatted !== '-'
                        ? rec.centralDurationFormatted
                        : `Mag ${rec.magnitude.toFixed(2)}`}
                    </span>
                  </div>
                </button>
              );
            })
          : filteredLunarEclipses.map((rec) => {
              const isSelected = rec.id === currentDateKey;
              const badge = getLunarBadge(rec.type);

              return (
                <button
                  key={rec.id}
                  type="button"
                  onClick={() => handlePickLunarEclipse(rec)}
                  className={`w-full text-left p-2 rounded-xl border transition-all cursor-pointer flex flex-col gap-1 ${
                    isSelected
                      ? 'bg-rose-500/15 border-rose-400/70 shadow-[0_0_15px_rgba(244,63,94,0.18)]'
                      : 'bg-slate-900/70 hover:bg-slate-800/80 border-slate-800/80 hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <div className="flex items-center gap-1.5">
                      <span className="font-mono text-xs font-bold text-white">{rec.id}</span>
                      <span className="text-[10px] font-mono text-slate-400 flex items-center gap-0.5">
                        <Clock className="w-2.5 h-2.5 text-rose-400" />
                        {rec.formattedTimeUT} UT
                      </span>
                    </div>
                    <span
                      className={`px-1.5 py-0.5 text-[9px] font-bold uppercase rounded border ${badge.cls}`}
                    >
                      {badge.label}
                    </span>
                  </div>

                  <div className="text-[10px] text-slate-300 truncate">{rec.regionDescription}</div>

                  <div className="flex items-center justify-between text-[10px] text-slate-400 pt-0.5 border-t border-slate-800/60">
                    <span className="font-mono flex items-center gap-1 text-rose-300">
                      <MapPin className="w-2.5 h-2.5 text-rose-400" />
                      Zenit ☾: {rec.latFormatted}, {rec.lonFormatted} · S{rec.saros}
                    </span>
                    <span className="font-mono text-slate-300">
                      {rec.type === 'T'
                        ? `Całk.: ${rec.totalDurationFormatted} | Mag: ${rec.umbralMagnitude.toFixed(
                            2
                          )}`
                        : rec.type === 'P'
                        ? `Mag U: ${rec.umbralMagnitude.toFixed(2)}`
                        : `Mag P: ${rec.penumbralMagnitude.toFixed(2)}`}
                    </span>
                  </div>
                </button>
              );
            })}

        {(eclipseKind === 'solar' ? filteredSolarEclipses.length : filteredLunarEclipses.length) ===
          0 && (
          <div className="text-center py-6 text-xs text-slate-500">
            Brak zaćmień spełniających kryteria wyszukiwania.
          </div>
        )}
      </div>
    </div>
  );
};
