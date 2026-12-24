import React, { useMemo, useRef } from 'react';
import * as Astronomy from 'astronomy-engine';
import { getPolandLocalDate, getUTCFromPolandLocal } from '../narzedzia/rachubaKosmogramu';
import {
  getFullEclipseCanon,
  getNasaRegionDescription,
  type SuneclEclipseRecord,
} from '../astronomia/silnikZacmienSlonca';
import { getFullLunarEclipseCanon, type LunarEclipseRecord } from '../astronomia/silnikZacmienKsiezyca';
import { computeEphemerisSnapshot } from '../astronomia/efemerydy';
import {
  Sunrise,
  Sunset,
  Sun,
  Moon,
  ArrowDownToLine,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';

interface DigitalSolarClockProps {
  currentDate: Date;
  lat: number;
  lon: number;
  cityName: string;
  isSimulating?: boolean;
  onSelectSolarTime?: (targetDate: Date) => void;
  onSelectEclipse?: (
    dateUTC: Date,
    lat?: number,
    lon?: number,
    locationLabel?: string
  ) => void;
}

const POLISH_WEEKDAYS = [
  'Niedziela',
  'Poniedziałek',
  'Wtorek',
  'Środa',
  'Czwartek',
  'Piątek',
  'Sobota',
];

const POLISH_MONTHS_GENITIVE = [
  'stycznia',
  'lutego',
  'marca',
  'kwietnia',
  'maja',
  'czerwca',
  'lipca',
  'sierpnia',
  'września',
  'października',
  'listopada',
  'grudnia',
];

/**
 * Klasyczna mapa 7-segmentowa [a, b, c, d, e, f, g] dla cyfr 0–9:
 *   --a--
 *  |     |
 *  f     b
 *  |     |
 *   --g--
 *  |     |
 *  e     c
 *  |     |
 *   --d--
 */
const DIGIT_SEGMENTS: Record<string, [boolean, boolean, boolean, boolean, boolean, boolean, boolean]> = {
  '0': [true, true, true, true, true, true, false],
  '1': [false, true, true, false, false, false, false],
  '2': [true, true, false, true, true, false, true],
  '3': [true, true, true, true, false, false, true],
  '4': [false, true, true, false, false, true, true],
  '5': [true, false, true, true, false, true, true],
  '6': [true, false, true, true, true, true, true],
  '7': [true, true, true, false, false, false, false],
  '8': [true, true, true, true, true, true, true],
  '9': [true, true, true, true, false, true, true],
};

const SEGMENT_POLYGONS = [
  // a (górny poziomy)
  '13,6 47,6 41,13 19,13',
  // b (prawy górny pionowy)
  '49,8 53,12 53,44 48,48 43,43 43,14',
  // c (prawy dolny pionowy)
  '48,52 53,56 53,88 49,92 43,86 43,57',
  // d (dolny poziomy)
  '19,87 41,87 47,94 13,94',
  // e (lewy dolny pionowy)
  '12,52 17,57 17,86 11,92 7,88 7,56',
  // f (lewy górny pionowy)
  '11,8 17,14 17,43 12,48 7,44 7,12',
  // g (środkowy poziomy)
  '14,50 19,46 41,46 46,50 41,54 19,54',
];

const SevenSegmentDigit: React.FC<{ char: string; gradId: string }> = ({ char, gradId }) => {
  const active = DIGIT_SEGMENTS[char] || [false, false, false, false, false, false, false];
  return (
    <svg viewBox="0 0 60 100" className="w-7 h-[44px] sm:w-8 sm:h-[48px] shrink-0 overflow-visible">
      {SEGMENT_POLYGONS.map((pts, idx) => {
        const isLit = active[idx];
        return (
          <polygon
            key={idx}
            points={pts}
            fill={isLit ? `url(#${gradId})` : 'rgba(14, 165, 233, 0.065)'}
            className={isLit ? 'drop-shadow-[0_0_5px_rgba(56,189,248,0.45)]' : undefined}
          />
        );
      })}
    </svg>
  );
};

function formatClockHHMM(dateUTC: Date | null): string | null {
  if (!dateUTC) return null;
  const pl = getPolandLocalDate(dateUTC);
  const hh = pl.getUTCHours().toString().padStart(2, '0');
  const mm = pl.getUTCMinutes().toString().padStart(2, '0');
  return `${hh}:${mm}`;
}

const SYZYGY_STEP_OFFSET_MS = 65_000;
const ECLIPSE_STEP_OFFSET_MS = 120_000;

interface LunarSyzygies {
  prevNew: Date | null;
  nextNew: Date | null;
  prevFull: Date | null;
  nextFull: Date | null;
}

export interface EclipseNavTarget {
  utcDate: Date;
  utcMs: number;
  lat: number;
  lon: number;
  locationLabel: string;
  shortType: string;
  typeLabel: string;
  dateId: string;
}

interface AdjacentEclipsePair {
  prev: EclipseNavTarget | null;
  next: EclipseNavTarget | null;
}

interface CachedSolarEntry {
  utcMs: number;
  utcDate: Date;
  rec: SuneclEclipseRecord;
}

interface CachedLunarEntry {
  utcMs: number;
  utcDate: Date;
  rec: LunarEclipseRecord;
}

let cachedSolarCanonEntries: CachedSolarEntry[] | null = null;
let cachedLunarCanonEntries: CachedLunarEntry[] | null = null;

function getSolarCanonEntries(): CachedSolarEntry[] {
  if (!cachedSolarCanonEntries) {
    cachedSolarCanonEntries = getFullEclipseCanon()
      .map((rec) => {
        const utcDate = new Date(
          Date.UTC(rec.year, rec.month - 1, rec.day, rec.hourUT, rec.minuteUT, rec.secondUT || 0)
        );
        return { utcMs: utcDate.getTime(), utcDate, rec };
      })
      .sort((a, b) => a.utcMs - b.utcMs);
  }
  return cachedSolarCanonEntries;
}

function getLunarCanonEntries(): CachedLunarEntry[] {
  if (!cachedLunarCanonEntries) {
    cachedLunarCanonEntries = getFullLunarEclipseCanon()
      .map((rec) => {
        const utcDate = new Date(
          Date.UTC(rec.year, rec.month - 1, rec.day, rec.hourUT, rec.minuteUT, rec.secondUT || 0)
        );
        return { utcMs: utcDate.getTime(), utcDate, rec };
      })
      .sort((a, b) => a.utcMs - b.utcMs);
  }
  return cachedLunarCanonEntries;
}

function formatUtcDateId(dateUTC: Date): string {
  const y = dateUTC.getUTCFullYear();
  const m = (dateUTC.getUTCMonth() + 1).toString().padStart(2, '0');
  const d = dateUTC.getUTCDate().toString().padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function shortSolarType(type: string): string {
  if (type === 'T') return 'Całk.';
  if (type === 'A') return 'Obr.';
  if (type === 'A/T') return 'Hybr.';
  return 'Część.';
}

function solarKindLabelFromAstronomy(kind: Astronomy.EclipseKind): {
  typeLabel: string;
  shortType: string;
} {
  if (kind === Astronomy.EclipseKind.Total) return { typeLabel: 'Całkowite', shortType: 'Całk.' };
  if (kind === Astronomy.EclipseKind.Annular) return { typeLabel: 'Obrączkowe', shortType: 'Obr.' };
  return { typeLabel: 'Częściowe', shortType: 'Część.' };
}

function lunarKindLabelFromAstronomy(kind: Astronomy.EclipseKind): {
  typeLabel: string;
  shortType: string;
} {
  if (kind === Astronomy.EclipseKind.Total) return { typeLabel: 'Całkowite', shortType: 'Całk.' };
  if (kind === Astronomy.EclipseKind.Partial) return { typeLabel: 'Częściowe', shortType: 'Część.' };
  return { typeLabel: 'Półcieniowe', shortType: 'Półc.' };
}

function shortLunarType(type: string): string {
  if (type === 'T') return 'Całk.';
  if (type === 'P') return 'Część.';
  return 'Półc.';
}

function solarRecordToTarget(entry: CachedSolarEntry): EclipseNavTarget {
  const { rec, utcDate, utcMs } = entry;
  let targetLat = rec.latDeg;
  let targetLon = rec.lonDeg;
  if (
    targetLat === undefined ||
    targetLon === undefined ||
    !Number.isFinite(targetLat) ||
    !Number.isFinite(targetLon)
  ) {
    const snap = computeEphemerisSnapshot(utcDate);
    targetLat = Math.round(snap.shadow.latDeg * 100) / 100;
    targetLon = Math.round(snap.shadow.lonDeg * 100) / 100;
  }
  const region = getNasaRegionDescription(rec.id);
  const shortRegion = region
    ? region.split(',')[0].replace(/\(.*\)/, '').trim()
    : `Zaćmienie Słońca ${rec.id}`;
  return {
    utcDate,
    utcMs,
    lat: targetLat,
    lon: targetLon,
    locationLabel: `${shortRegion} (${rec.id})`,
    shortType: shortSolarType(rec.type),
    typeLabel: rec.typeLabel,
    dateId: rec.id,
  };
}

function lunarRecordToTarget(entry: CachedLunarEntry): EclipseNavTarget {
  const { rec, utcDate, utcMs } = entry;
  return {
    utcDate,
    utcMs,
    lat: rec.subLunarLatDeg,
    lon: rec.subLunarLonDeg,
    locationLabel: `Zenit Księżyca ${rec.typeLabel} (${rec.id})`,
    shortType: shortLunarType(rec.type),
    typeLabel: rec.typeLabel,
    dateId: rec.id,
  };
}

function globalSolarToTarget(gse: Astronomy.GlobalSolarEclipseInfo): EclipseNavTarget {
  const utcDate = gse.peak.date;
  const dateId = formatUtcDateId(utcDate);
  const snapFallback =
    typeof gse.latitude === 'number' &&
    typeof gse.longitude === 'number' &&
    Number.isFinite(gse.latitude) &&
    Number.isFinite(gse.longitude)
      ? null
      : computeEphemerisSnapshot(utcDate);
  const rawLat = snapFallback ? snapFallback.shadow.latDeg : (gse.latitude as number);
  const rawLon = snapFallback ? snapFallback.shadow.lonDeg : (gse.longitude as number);
  const latR = Math.round(rawLat * 100) / 100;
  const lonR = Math.round(rawLon * 100) / 100;
  const { typeLabel, shortType } = solarKindLabelFromAstronomy(gse.kind);
  return {
    utcDate,
    utcMs: utcDate.getTime(),
    lat: latR,
    lon: lonR,
    locationLabel: `Zaćmienie Słońca ${typeLabel} (${dateId})`,
    shortType,
    typeLabel,
    dateId,
  };
}

function lunarInfoToTarget(le: Astronomy.LunarEclipseInfo): EclipseNavTarget {
  const utcDate = le.peak.date;
  const dateId = formatUtcDateId(utcDate);
  const snap = computeEphemerisSnapshot(utcDate);
  const { typeLabel, shortType } = lunarKindLabelFromAstronomy(le.kind);
  return {
    utcDate,
    utcMs: utcDate.getTime(),
    lat: snap.lunarShadow.subLunarLatDeg,
    lon: snap.lunarShadow.subLunarLonDeg,
    locationLabel: `Zenit Księżyca ${typeLabel} (${dateId})`,
    shortType,
    typeLabel,
    dateId,
  };
}

function searchPrevGlobalSolarFallback(targetBeforeMs: number): EclipseNavTarget | null {
  const DAY_MS = 86_400_000;
  for (let step = 1; step <= 4; step++) {
    const probeDate = new Date(targetBeforeMs - step * 210 * DAY_MS);
    let cur = Astronomy.SearchGlobalSolarEclipse(probeDate);
    let best: Astronomy.GlobalSolarEclipseInfo | null = null;
    let guard = 0;
    while (cur && cur.peak.date.getTime() <= targetBeforeMs && guard < 16) {
      best = cur;
      cur = Astronomy.NextGlobalSolarEclipse(cur.peak);
      guard++;
    }
    if (best) return globalSolarToTarget(best);
  }
  return null;
}

function searchPrevLunarFallback(targetBeforeMs: number): EclipseNavTarget | null {
  const DAY_MS = 86_400_000;
  for (let step = 1; step <= 4; step++) {
    const probeDate = new Date(targetBeforeMs - step * 365 * DAY_MS);
    let cur = Astronomy.SearchLunarEclipse(probeDate);
    let best: Astronomy.LunarEclipseInfo | null = null;
    let guard = 0;
    while (cur && cur.peak.date.getTime() <= targetBeforeMs && guard < 16) {
      best = cur;
      cur = Astronomy.NextLunarEclipse(cur.peak);
      guard++;
    }
    if (best) return lunarInfoToTarget(best);
  }
  return null;
}

export function findAdjacentSolarEclipses(refDate: Date): AdjacentEclipsePair {
  const refMs = refDate.getTime();
  const prevLimit = refMs - ECLIPSE_STEP_OFFSET_MS;
  const nextLimit = refMs + ECLIPSE_STEP_OFFSET_MS;
  const entries = getSolarCanonEntries();

  const inCanonRange =
    entries.length > 0 &&
    refMs >= entries[0].utcMs &&
    refMs <= entries[entries.length - 1].utcMs;

  let prevEntry: CachedSolarEntry | null = null;
  let nextEntry: CachedSolarEntry | null = null;

  if (inCanonRange) {
    for (let i = 0; i < entries.length; i++) {
      const e = entries[i];
      if (e.utcMs <= prevLimit) {
        prevEntry = e;
      } else if (!nextEntry && e.utcMs >= nextLimit) {
        nextEntry = e;
        break;
      }
    }
  }

  let prev = prevEntry ? solarRecordToTarget(prevEntry) : null;
  let next = nextEntry ? solarRecordToTarget(nextEntry) : null;

  try {
    if (!prev) {
      prev = searchPrevGlobalSolarFallback(prevLimit);
    }
    if (!next) {
      const gse = Astronomy.SearchGlobalSolarEclipse(new Date(nextLimit));
      if (gse) next = globalSolarToTarget(gse);
    }
  } catch {
    // Brak lub poza zakresem efemeryd
  }

  return { prev, next };
}

export function findAdjacentLunarEclipses(refDate: Date): AdjacentEclipsePair {
  const refMs = refDate.getTime();
  const prevLimit = refMs - ECLIPSE_STEP_OFFSET_MS;
  const nextLimit = refMs + ECLIPSE_STEP_OFFSET_MS;
  const entries = getLunarCanonEntries();

  const inCanonRange =
    entries.length > 0 &&
    refMs >= entries[0].utcMs &&
    refMs <= entries[entries.length - 1].utcMs;

  let prevEntry: CachedLunarEntry | null = null;
  let nextEntry: CachedLunarEntry | null = null;

  if (inCanonRange) {
    for (let i = 0; i < entries.length; i++) {
      const e = entries[i];
      if (e.utcMs <= prevLimit) {
        prevEntry = e;
      } else if (!nextEntry && e.utcMs >= nextLimit) {
        nextEntry = e;
        break;
      }
    }
  }

  let prev = prevEntry ? lunarRecordToTarget(prevEntry) : null;
  let next = nextEntry ? lunarRecordToTarget(nextEntry) : null;

  try {
    if (!prev) {
      prev = searchPrevLunarFallback(prevLimit);
    }
    if (!next) {
      const le = Astronomy.SearchLunarEclipse(new Date(nextLimit));
      if (le) next = lunarInfoToTarget(le);
    }
  } catch {
    // Brak lub poza zakresem efemeryd
  }

  return { prev, next };
}

function formatSyzygyPartsPl(
  dateUTC: Date | null,
  refYear: number
): { date: string; time: string } | null {
  if (!dateUTC) return null;
  const pl = getPolandLocalDate(dateUTC);
  const dd = pl.getUTCDate().toString().padStart(2, '0');
  const mm = (pl.getUTCMonth() + 1).toString().padStart(2, '0');
  const hh = pl.getUTCHours().toString().padStart(2, '0');
  const min = pl.getUTCMinutes().toString().padStart(2, '0');
  const y = pl.getUTCFullYear();
  const date =
    y === refYear
      ? `${dd}.${mm}`
      : `${dd}.${mm}.${(y % 100).toString().padStart(2, '0')}`;
  return { date, time: `${hh}:${min}` };
}

function formatEclipseDateShortPl(dateUTC: Date | null): { date: string; time: string } | null {
  if (!dateUTC) return null;
  const pl = getPolandLocalDate(dateUTC);
  const dd = pl.getUTCDate().toString().padStart(2, '0');
  const mm = (pl.getUTCMonth() + 1).toString().padStart(2, '0');
  const yy = (pl.getUTCFullYear() % 100).toString().padStart(2, '0');
  const hh = pl.getUTCHours().toString().padStart(2, '0');
  const min = pl.getUTCMinutes().toString().padStart(2, '0');
  return { date: `${dd}.${mm}.${yy}`, time: `${hh}:${min}` };
}

function formatSyzygyFullPl(dateUTC: Date | null): string | null {
  if (!dateUTC) return null;
  const pl = getPolandLocalDate(dateUTC);
  const dd = pl.getUTCDate().toString().padStart(2, '0');
  const mm = (pl.getUTCMonth() + 1).toString().padStart(2, '0');
  const y = pl.getUTCFullYear();
  const hh = pl.getUTCHours().toString().padStart(2, '0');
  const min = pl.getUTCMinutes().toString().padStart(2, '0');
  return `${dd}.${mm}.${y} ${hh}:${min}`;
}

export const DigitalSolarClock: React.FC<DigitalSolarClockProps> = ({
  currentDate,
  lat,
  lon,
  cityName,
  isSimulating = false,
  onSelectSolarTime,
  onSelectEclipse,
}) => {
  const plDate = useMemo(() => getPolandLocalDate(currentDate), [currentDate]);

  const year = plDate.getUTCFullYear();
  const monthIdx = plDate.getUTCMonth();
  const day = plDate.getUTCDate();
  const weekdayIdx = plDate.getUTCDay();
  const hourStr = plDate.getUTCHours().toString().padStart(2, '0');
  const minStr = plDate.getUTCMinutes().toString().padStart(2, '0');

  const weekdayName = POLISH_WEEKDAYS[weekdayIdx] || '';
  const fullDateLabel = `${day} ${POLISH_MONTHS_GENITIVE[monthIdx] || ''} ${year}`;

  const solarEventsCacheRef = useRef<{
    lat: number;
    lon: number;
    computedAt: number;
    value: {
      sunriseText: string | null;
      sunriseDate: Date | null;
      culminationText: string | null;
      culminationDate: Date | null;
      culminationAlt: number | null;
      sunsetText: string | null;
      sunsetDate: Date | null;
      lowerCulmText: string | null;
      lowerCulmDate: Date | null;
      lowerCulmAlt: number | null;
      polarState: 'day' | 'night' | null;
    };
  } | null>(null);

  const solarEvents = useMemo(() => {
    const now = performance.now();
    const cached = solarEventsCacheRef.current;
    if (isSimulating && cached && cached.lat === lat && cached.lon === lon) {
      return cached.value;
    }
    try {
      const safeLat = Math.max(-89.85, Math.min(89.85, lat));
      const safeLon = Math.max(-180, Math.min(180, lon));
      const obs = new Astronomy.Observer(safeLat, safeLon, 0);
      const dayStartUTC = getUTCFromPolandLocal(year, monthIdx + 1, day, 0, 0);
      const dayEndUTC = getUTCFromPolandLocal(year, monthIdx + 1, day + 1, 0, 0);
      const dayEndMs = dayEndUTC.getTime();

      const riseEvt = Astronomy.SearchRiseSet(Astronomy.Body.Sun, obs, +1, dayStartUTC, 1);
      const setEvt = Astronomy.SearchRiseSet(Astronomy.Body.Sun, obs, -1, dayStartUTC, 1);
      const culminationEvt = Astronomy.SearchHourAngle(Astronomy.Body.Sun, obs, 0, dayStartUTC, +1);
      const lowerCulmEvt = Astronomy.SearchHourAngle(Astronomy.Body.Sun, obs, 12, dayStartUTC, +1);

      const riseDate = riseEvt?.date ?? null;
      const setDate = setEvt?.date ?? null;
      const culminationDate = culminationEvt?.time?.date ?? null;
      const culminationAlt = culminationEvt?.hor?.altitude ?? null;
      const lowerCulmDate = lowerCulmEvt?.time?.date ?? null;
      const lowerCulmAlt = lowerCulmEvt?.hor?.altitude ?? null;
      const lowerNextDay = lowerCulmDate ? lowerCulmDate.getTime() >= dayEndMs : false;
      const lowerBase = formatClockHHMM(lowerCulmDate);

      let polarState: 'day' | 'night' | null = null;
      if (!riseDate && !setDate && culminationAlt !== null) {
        polarState = culminationAlt > 0 ? 'day' : 'night';
      }

      const value = {
        sunriseText: formatClockHHMM(riseDate),
        sunriseDate: riseDate,
        culminationText: formatClockHHMM(culminationDate),
        culminationDate,
        culminationAlt,
        sunsetText: formatClockHHMM(setDate),
        sunsetDate: setDate,
        lowerCulmText: lowerBase ? `${lowerBase}${lowerNextDay ? '⁺¹' : ''}` : null,
        lowerCulmDate,
        lowerCulmAlt,
        polarState,
      };
      solarEventsCacheRef.current = { lat, lon, computedAt: now, value };
      return value;
    } catch {
      return {
        sunriseText: null,
        sunriseDate: null,
        culminationText: null,
        culminationDate: null,
        culminationAlt: null,
        sunsetText: null,
        sunsetDate: null,
        lowerCulmText: null,
        lowerCulmDate: null,
        lowerCulmAlt: null,
        polarState: null as 'day' | 'night' | null,
      };
    }
  }, [year, monthIdx, day, lat, lon, isSimulating]);

  const lunarEventsCacheRef = useRef<{
    lat: number;
    lon: number;
    computedAt: number;
    value: {
      moonriseText: string | null;
      moonriseDate: Date | null;
      moonriseNextDay: boolean;
      culminationText: string | null;
      culminationDate: Date | null;
      culminationAlt: number | null;
      culminationNextDay: boolean;
      moonsetText: string | null;
      moonsetDate: Date | null;
      moonsetNextDay: boolean;
      lowerCulmText: string | null;
      lowerCulmDate: Date | null;
      lowerCulmAlt: number | null;
      lowerCulmNextDay: boolean;
      polarState: 'above' | 'below' | null;
    };
  } | null>(null);

  const lunarEvents = useMemo(() => {
    const now = performance.now();
    const cached = lunarEventsCacheRef.current;
    if (isSimulating && cached && cached.lat === lat && cached.lon === lon) {
      return cached.value;
    }
    try {
      const safeLat = Math.max(-89.85, Math.min(89.85, lat));
      const safeLon = Math.max(-180, Math.min(180, lon));
      const obs = new Astronomy.Observer(safeLat, safeLon, 0);
      const dayStartUTC = getUTCFromPolandLocal(year, monthIdx + 1, day, 0, 0);
      const dayEndUTC = getUTCFromPolandLocal(year, monthIdx + 1, day + 1, 0, 0);
      const dayEndMs = dayEndUTC.getTime();

      // Księżyc ma dobę ~24h 50m, więc raz w miesiącu zjawisko przechodzi tuż za północ kolejnej doby;
      // szukamy w oknie 1.45 doby, oznaczając ewentualne przejście za północ indeksem "+1".
      const riseEvt = Astronomy.SearchRiseSet(Astronomy.Body.Moon, obs, +1, dayStartUTC, 1.45);
      const setEvt = Astronomy.SearchRiseSet(Astronomy.Body.Moon, obs, -1, dayStartUTC, 1.45);
      const culminationEvt = Astronomy.SearchHourAngle(Astronomy.Body.Moon, obs, 0, dayStartUTC, +1);
      const lowerCulmEvt = Astronomy.SearchHourAngle(Astronomy.Body.Moon, obs, 12, dayStartUTC, +1);

      const riseDate = riseEvt?.date ?? null;
      const setDate = setEvt?.date ?? null;
      const culminationDate = culminationEvt?.time?.date ?? null;
      const culminationAlt = culminationEvt?.hor?.altitude ?? null;
      const lowerCulmDate = lowerCulmEvt?.time?.date ?? null;
      const lowerCulmAlt = lowerCulmEvt?.hor?.altitude ?? null;

      const riseNextDay = riseDate ? riseDate.getTime() >= dayEndMs : false;
      const setNextDay = setDate ? setDate.getTime() >= dayEndMs : false;
      const culmNextDay = culminationDate ? culminationDate.getTime() >= dayEndMs : false;
      const lowerNextDay = lowerCulmDate ? lowerCulmDate.getTime() >= dayEndMs : false;

      let polarState: 'above' | 'below' | null = null;
      if (!riseDate && !setDate && culminationAlt !== null) {
        polarState = culminationAlt > 0 ? 'above' : 'below';
      }

      const riseBase = formatClockHHMM(riseDate);
      const setBase = formatClockHHMM(setDate);
      const culmBase = formatClockHHMM(culminationDate);
      const lowerBase = formatClockHHMM(lowerCulmDate);

      const value = {
        moonriseText: riseBase ? `${riseBase}${riseNextDay ? '⁺¹' : ''}` : null,
        moonriseDate: riseDate,
        moonriseNextDay: riseNextDay,
        culminationText: culmBase ? `${culmBase}${culmNextDay ? '⁺¹' : ''}` : null,
        culminationDate,
        culminationAlt,
        culminationNextDay: culmNextDay,
        moonsetText: setBase ? `${setBase}${setNextDay ? '⁺¹' : ''}` : null,
        moonsetDate: setDate,
        moonsetNextDay: setNextDay,
        lowerCulmText: lowerBase ? `${lowerBase}${lowerNextDay ? '⁺¹' : ''}` : null,
        lowerCulmDate,
        lowerCulmAlt,
        lowerCulmNextDay: lowerNextDay,
        polarState,
      };
      lunarEventsCacheRef.current = { lat, lon, computedAt: now, value };
      return value;
    } catch {
      return {
        moonriseText: null,
        moonriseDate: null,
        moonriseNextDay: false,
        culminationText: null,
        culminationDate: null,
        culminationAlt: null,
        culminationNextDay: false,
        moonsetText: null,
        moonsetDate: null,
        moonsetNextDay: false,
        lowerCulmText: null,
        lowerCulmDate: null,
        lowerCulmAlt: null,
        lowerCulmNextDay: false,
        polarState: null as 'above' | 'below' | null,
      };
    }
  }, [year, monthIdx, day, lat, lon, isSimulating]);

  const lunarIllumPct = useMemo(() => {
    try {
      return Math.round(Astronomy.Illumination(Astronomy.Body.Moon, currentDate).phase_fraction * 100);
    } catch {
      return 0;
    }
  }, [currentDate]);

  const syzygyCacheRef = useRef<{ computedAt: number; value: LunarSyzygies } | null>(null);

  const lunarSyzygies = useMemo<LunarSyzygies>(() => {
    const t = currentDate.getTime();
    const now = performance.now();
    const cachedEntry = syzygyCacheRef.current;
    const cached = cachedEntry?.value ?? null;
    if (
      cached &&
      (isSimulating ||
        (cached.prevNew &&
          cached.nextNew &&
          cached.prevFull &&
          cached.nextFull &&
          t > cached.prevNew.getTime() + SYZYGY_STEP_OFFSET_MS &&
          t < cached.nextNew.getTime() - SYZYGY_STEP_OFFSET_MS &&
          t > cached.prevFull.getTime() + SYZYGY_STEP_OFFSET_MS &&
          t < cached.nextFull.getTime() - SYZYGY_STEP_OFFSET_MS))
    ) {
      return cached;
    }

    try {
      const prevNew =
        Astronomy.SearchMoonPhase(0, new Date(t - SYZYGY_STEP_OFFSET_MS), -35)?.date ?? null;
      const nextNew =
        Astronomy.SearchMoonPhase(0, new Date(t + SYZYGY_STEP_OFFSET_MS), 35)?.date ?? null;
      const prevFull =
        Astronomy.SearchMoonPhase(180, new Date(t - SYZYGY_STEP_OFFSET_MS), -35)?.date ?? null;
      const nextFull =
        Astronomy.SearchMoonPhase(180, new Date(t + SYZYGY_STEP_OFFSET_MS), 35)?.date ?? null;

      const result: LunarSyzygies = {
        prevNew,
        nextNew,
        prevFull,
        nextFull,
      };
      syzygyCacheRef.current = { computedAt: now, value: result };
      return result;
    } catch {
      return {
        prevNew: null,
        nextNew: null,
        prevFull: null,
        nextFull: null,
      };
    }
  }, [currentDate, isSimulating]);

  const eclipseCacheRef = useRef<{
    solar: AdjacentEclipsePair;
    lunar: AdjacentEclipsePair;
  } | null>(null);

  const adjacentEclipses = useMemo<{
    solar: AdjacentEclipsePair;
    lunar: AdjacentEclipsePair;
  }>(() => {
    const t = currentDate.getTime();
    const cached = eclipseCacheRef.current;
    if (
      cached &&
      (isSimulating ||
        ((!cached.solar.prev || t > cached.solar.prev.utcMs + ECLIPSE_STEP_OFFSET_MS) &&
          (!cached.solar.next || t < cached.solar.next.utcMs - ECLIPSE_STEP_OFFSET_MS) &&
          (!cached.lunar.prev || t > cached.lunar.prev.utcMs + ECLIPSE_STEP_OFFSET_MS) &&
          (!cached.lunar.next || t < cached.lunar.next.utcMs - ECLIPSE_STEP_OFFSET_MS)))
    ) {
      return cached;
    }

    const solar = findAdjacentSolarEclipses(currentDate);
    const lunar = findAdjacentLunarEclipses(currentDate);
    const nextVal = { solar, lunar };
    eclipseCacheRef.current = nextVal;
    return nextVal;
  }, [currentDate, isSimulating]);

  const prevNewParts = formatSyzygyPartsPl(lunarSyzygies.prevNew, year);
  const nextNewParts = formatSyzygyPartsPl(lunarSyzygies.nextNew, year);
  const prevFullParts = formatSyzygyPartsPl(lunarSyzygies.prevFull, year);
  const nextFullParts = formatSyzygyPartsPl(lunarSyzygies.nextFull, year);

  const prevSolarParts = formatEclipseDateShortPl(adjacentEclipses.solar.prev?.utcDate ?? null);
  const nextSolarParts = formatEclipseDateShortPl(adjacentEclipses.solar.next?.utcDate ?? null);
  const prevLunarParts = formatEclipseDateShortPl(adjacentEclipses.lunar.prev?.utcDate ?? null);
  const nextLunarParts = formatEclipseDateShortPl(adjacentEclipses.lunar.next?.utcDate ?? null);

  const triggerEclipseSelect = (target: EclipseNavTarget | null) => {
    if (!target) return;
    if (onSelectEclipse) {
      onSelectEclipse(target.utcDate, target.lat, target.lon, target.locationLabel);
    } else {
      onSelectSolarTime?.(target.utcDate);
    }
  };

  const gradId = 'blue-led-seg-grad';

  return (
    <div className="flex flex-col gap-1 p-2 bg-[#03060c] border border-slate-800/90 rounded-2xl shadow-[inset_0_1px_18px_rgba(2,6,23,0.95)] select-none">
      {/* Ukryta definicja gradientu segmentów LED */}
      <svg width="0" height="0" className="absolute pointer-events-none">
        <defs>
          <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#0284c7" />
            <stop offset="50%" stopColor="#38bdf8" />
            <stop offset="100%" stopColor="#0ea5e9" />
          </linearGradient>
        </defs>
      </svg>

      {/* Górny pasek informacyjny: dzień tygodnia i pełna data */}
      <div className="flex items-center justify-between text-[11px] border-b border-slate-800/80 pb-1">
        <span className="font-semibold text-sky-300 tracking-wide">{weekdayName}</span>
        <span className="font-mono tabular-nums text-slate-200 font-medium">{fullDateLabel}</span>
      </div>

      {/* Główny cyfrowy wyświetlacz godziny w kolorze niebieskim (7-segmentowy) */}
      <div className="py-1 px-2 bg-[#010307] border border-slate-900 rounded-xl flex items-center justify-center gap-1 sm:gap-1.5">
        <SevenSegmentDigit char={hourStr[0]} gradId={gradId} />
        <SevenSegmentDigit char={hourStr[1]} gradId={gradId} />

        {/* Dwukropek zegara cyfrowego */}
        <svg viewBox="0 0 18 100" className="w-2.5 h-[44px] sm:w-3 sm:h-[48px] shrink-0">
          <rect
            x="4"
            y="28"
            width="10"
            height="10"
            rx="2.5"
            fill="#0ea5e9"
            className="drop-shadow-[0_0_5px_rgba(56,189,248,0.55)]"
          />
          <rect
            x="4"
            y="62"
            width="10"
            height="10"
            rx="2.5"
            fill="#0ea5e9"
            className="drop-shadow-[0_0_5px_rgba(56,189,248,0.55)]"
          />
        </svg>

        <SevenSegmentDigit char={minStr[0]} gradId={gradId} />
        <SevenSegmentDigit char={minStr[1]} gradId={gradId} />
      </div>

      {/* Lokalizacja */}
      <div className="flex items-center justify-between text-[10px] text-slate-400 px-0.5">
        <span className="truncate max-w-[62%] text-slate-300 font-medium">{cityName}</span>
        <span className="font-mono tabular-nums text-slate-400">
          {Math.abs(lat).toFixed(2)}°{lat >= 0 ? 'N' : 'S'} · {Math.abs(lon).toFixed(2)}°{lon >= 0 ? 'E' : 'W'}
        </span>
      </div>

      {/* SŁOŃCE: Wschód, Górowanie, Zachód, Dołowanie */}
      <div className="pt-1 border-t border-slate-800/80 flex flex-col gap-0.5">
        <div className="flex items-center justify-between px-0.5 text-[10px] text-amber-300/90 font-semibold">
          <span className="flex items-center gap-1">
            <Sun className="w-3 h-3 text-amber-400 shrink-0" />
            <span>Słońce</span>
          </span>
          <span className="text-slate-500 font-normal">Kliknij, aby ustawić chwilę</span>
        </div>

        <div className="grid grid-cols-4 gap-1">
          <button
            type="button"
            disabled={!solarEvents.sunriseDate || !onSelectSolarTime}
            onClick={() => solarEvents.sunriseDate && onSelectSolarTime?.(solarEvents.sunriseDate)}
            title={
              solarEvents.sunriseDate
                ? 'Kliknij, aby ustawić dokładną chwilę wschodu Słońca'
                : 'Brak wschodu Słońca w tej dobie'
            }
            className="py-1 px-1 rounded-lg bg-slate-950/90 hover:bg-slate-900 border border-slate-800/90 flex flex-col items-center gap-0.5 transition-colors disabled:opacity-75 disabled:cursor-default cursor-pointer"
          >
            <span className="flex items-center gap-0.5 text-[9.5px] text-slate-400 font-medium">
              <Sunrise className="w-3 h-3 text-amber-400 shrink-0" />
              <span>Wschód</span>
            </span>
            <span className="font-mono tabular-nums text-xs font-bold text-amber-300">
              {solarEvents.sunriseText ??
                (solarEvents.polarState === 'day'
                  ? 'Dz. pol.'
                  : solarEvents.polarState === 'night'
                  ? 'Noc pol.'
                  : '—')}
            </span>
          </button>

          <button
            type="button"
            disabled={!solarEvents.culminationDate || !onSelectSolarTime}
            onClick={() =>
              solarEvents.culminationDate && onSelectSolarTime?.(solarEvents.culminationDate)
            }
            title={
              solarEvents.culminationDate
                ? 'Kliknij, aby ustawić chwilę górowania Słońca (południe słoneczne — Środek Nieba)'
                : 'Górowanie Słońca'
            }
            className="py-1 px-1 rounded-lg bg-slate-950/90 hover:bg-slate-900 border border-amber-500/30 flex flex-col items-center gap-0.5 transition-colors disabled:opacity-75 disabled:cursor-default cursor-pointer"
          >
            <span className="flex items-center gap-0.5 text-[9.5px] text-amber-200/90 font-medium">
              <Sun className="w-3 h-3 text-yellow-400 shrink-0" />
              <span>Górowanie</span>
            </span>
            <span className="font-mono tabular-nums text-xs font-bold text-yellow-300">
              {solarEvents.culminationText ?? '—'}
            </span>
            {solarEvents.culminationAlt !== null && (
              <span className="font-mono tabular-nums text-[9px] text-slate-400 leading-none">
                {solarEvents.culminationAlt >= 0 ? '+' : ''}
                {solarEvents.culminationAlt.toFixed(1)}°
              </span>
            )}
          </button>

          <button
            type="button"
            disabled={!solarEvents.sunsetDate || !onSelectSolarTime}
            onClick={() => solarEvents.sunsetDate && onSelectSolarTime?.(solarEvents.sunsetDate)}
            title={
              solarEvents.sunsetDate
                ? 'Kliknij, aby ustawić dokładną chwilę zachodu Słońca'
                : 'Brak zachodu Słońca w tej dobie'
            }
            className="py-1 px-1 rounded-lg bg-slate-950/90 hover:bg-slate-900 border border-slate-800/90 flex flex-col items-center gap-0.5 transition-colors disabled:opacity-75 disabled:cursor-default cursor-pointer"
          >
            <span className="flex items-center gap-0.5 text-[9.5px] text-slate-400 font-medium">
              <Sunset className="w-3 h-3 text-orange-400 shrink-0" />
              <span>Zachód</span>
            </span>
            <span className="font-mono tabular-nums text-xs font-bold text-orange-300">
              {solarEvents.sunsetText ??
                (solarEvents.polarState === 'day'
                  ? 'Dz. pol.'
                  : solarEvents.polarState === 'night'
                  ? 'Noc pol.'
                  : '—')}
            </span>
          </button>

          <button
            type="button"
            disabled={!solarEvents.lowerCulmDate || !onSelectSolarTime}
            onClick={() =>
              solarEvents.lowerCulmDate && onSelectSolarTime?.(solarEvents.lowerCulmDate)
            }
            title={
              solarEvents.lowerCulmDate
                ? 'Kliknij, aby ustawić chwilę dołowania Słońca (północ słoneczna — Dno Nieba po przeciwnej stronie bieguna)'
                : 'Dołowanie Słońca'
            }
            className="py-1 px-1 rounded-lg bg-slate-950/90 hover:bg-slate-900 border border-emerald-500/40 flex flex-col items-center gap-0.5 transition-colors disabled:opacity-75 disabled:cursor-default cursor-pointer"
          >
            <span className="flex items-center gap-0.5 text-[9.5px] text-emerald-300 font-medium">
              <ArrowDownToLine className="w-3 h-3 text-emerald-400 shrink-0" />
              <span>Dołowanie</span>
            </span>
            <span className="font-mono tabular-nums text-xs font-bold text-emerald-300">
              {solarEvents.lowerCulmText ?? '—'}
            </span>
            {solarEvents.lowerCulmAlt !== null && (
              <span className="font-mono tabular-nums text-[9px] text-slate-400 leading-none">
                {solarEvents.lowerCulmAlt >= 0 ? '+' : ''}
                {solarEvents.lowerCulmAlt.toFixed(1)}°
              </span>
            )}
          </button>
        </div>
      </div>

      {/* KSIĘŻYC: Wschód, Górowanie, Zachód, Dołowanie */}
      <div className="pt-1 border-t border-slate-800/80 flex flex-col gap-0.5">
        <div className="flex items-center justify-between px-0.5 text-[10px] text-sky-300/90 font-semibold">
          <span className="flex items-center gap-1">
            <Moon className="w-3 h-3 text-sky-300 shrink-0" />
            <span>Księżyc</span>
          </span>
          <span className="font-mono tabular-nums text-slate-400 font-normal">
            faza {lunarIllumPct}%
          </span>
        </div>

        <div className="grid grid-cols-4 gap-1">
          <button
            type="button"
            disabled={!lunarEvents.moonriseDate || !onSelectSolarTime}
            onClick={() => lunarEvents.moonriseDate && onSelectSolarTime?.(lunarEvents.moonriseDate)}
            title={
              lunarEvents.moonriseDate
                ? lunarEvents.moonriseNextDay
                  ? 'W tej dobie Księżyc wschodzi tuż po północy kolejnego dnia — kliknij, aby ustawić wschód Księżyca'
                  : 'Kliknij, aby ustawić dokładną chwilę wschodu Księżyca'
                : 'Brak wschodu Księżyca w tym oknie'
            }
            className="py-1 px-1 rounded-lg bg-slate-950/90 hover:bg-slate-900 border border-slate-800/90 flex flex-col items-center gap-0.5 transition-colors disabled:opacity-75 disabled:cursor-default cursor-pointer"
          >
            <span className="flex items-center gap-0.5 text-[9.5px] text-slate-400 font-medium">
              <Sunrise className="w-3 h-3 text-sky-400 shrink-0" />
              <span>Wschód</span>
            </span>
            <span className="font-mono tabular-nums text-xs font-bold text-sky-200">
              {lunarEvents.moonriseText ??
                (lunarEvents.polarState === 'above'
                  ? 'Nad hor.'
                  : lunarEvents.polarState === 'below'
                  ? 'Pod hor.'
                  : '—')}
            </span>
          </button>

          <button
            type="button"
            disabled={!lunarEvents.culminationDate || !onSelectSolarTime}
            onClick={() =>
              lunarEvents.culminationDate && onSelectSolarTime?.(lunarEvents.culminationDate)
            }
            title={
              lunarEvents.culminationDate
                ? 'Kliknij, aby ustawić dokładną chwilę górowania Księżyca'
                : 'Górowanie Księżyca'
            }
            className="py-1 px-1 rounded-lg bg-slate-950/90 hover:bg-slate-900 border border-sky-500/35 flex flex-col items-center gap-0.5 transition-colors disabled:opacity-75 disabled:cursor-default cursor-pointer"
          >
            <span className="flex items-center gap-0.5 text-[9.5px] text-sky-200/90 font-medium">
              <Moon className="w-3 h-3 text-cyan-300 shrink-0" />
              <span>Górowanie</span>
            </span>
            <span className="font-mono tabular-nums text-xs font-bold text-cyan-200">
              {lunarEvents.culminationText ?? '—'}
            </span>
            {lunarEvents.culminationAlt !== null && (
              <span className="font-mono tabular-nums text-[9px] text-slate-400 leading-none">
                {lunarEvents.culminationAlt >= 0 ? '+' : ''}
                {lunarEvents.culminationAlt.toFixed(1)}°
              </span>
            )}
          </button>

          <button
            type="button"
            disabled={!lunarEvents.moonsetDate || !onSelectSolarTime}
            onClick={() => lunarEvents.moonsetDate && onSelectSolarTime?.(lunarEvents.moonsetDate)}
            title={
              lunarEvents.moonsetDate
                ? lunarEvents.moonsetNextDay
                  ? 'W tej dobie Księżyc zachodzi tuż po północy kolejnego dnia — kliknij, aby ustawić zachód Księżyca'
                  : 'Kliknij, aby ustawić dokładną chwilę zachodu Księżyca'
                : 'Brak zachodu Księżyca w tym oknie'
            }
            className="py-1 px-1 rounded-lg bg-slate-950/90 hover:bg-slate-900 border border-slate-800/90 flex flex-col items-center gap-0.5 transition-colors disabled:opacity-75 disabled:cursor-default cursor-pointer"
          >
            <span className="flex items-center gap-0.5 text-[9.5px] text-slate-400 font-medium">
              <Sunset className="w-3 h-3 text-indigo-400 shrink-0" />
              <span>Zachód</span>
            </span>
            <span className="font-mono tabular-nums text-xs font-bold text-indigo-200">
              {lunarEvents.moonsetText ??
                (lunarEvents.polarState === 'above'
                  ? 'Nad hor.'
                  : lunarEvents.polarState === 'below'
                  ? 'Pod hor.'
                  : '—')}
            </span>
          </button>

          <button
            type="button"
            disabled={!lunarEvents.lowerCulmDate || !onSelectSolarTime}
            onClick={() =>
              lunarEvents.lowerCulmDate && onSelectSolarTime?.(lunarEvents.lowerCulmDate)
            }
            title={
              lunarEvents.lowerCulmDate
                ? 'Kliknij, aby ustawić chwilę dołowania Księżyca (najdalsze położenie Księżyca po przeciwnej stronie bieguna)'
                : 'Dołowanie Księżyca'
            }
            className="py-1 px-1 rounded-lg bg-slate-950/90 hover:bg-slate-900 border border-emerald-500/40 flex flex-col items-center gap-0.5 transition-colors disabled:opacity-75 disabled:cursor-default cursor-pointer"
          >
            <span className="flex items-center gap-0.5 text-[9.5px] text-emerald-300 font-medium">
              <ArrowDownToLine className="w-3 h-3 text-emerald-400 shrink-0" />
              <span>Dołowanie</span>
            </span>
            <span className="font-mono tabular-nums text-xs font-bold text-emerald-300">
              {lunarEvents.lowerCulmText ?? '—'}
            </span>
            {lunarEvents.lowerCulmAlt !== null && (
              <span className="font-mono tabular-nums text-[9px] text-slate-400 leading-none">
                {lunarEvents.lowerCulmAlt >= 0 ? '+' : ''}
                {lunarEvents.lowerCulmAlt.toFixed(1)}°
              </span>
            )}
          </button>
        </div>

        {/* Szybki skok do faz Księżyca: Poprzedni / Kolejny Nów i Poprzednia / Kolejna Pełnia */}
        <div className="grid grid-cols-4 gap-1 mt-1">
          <button
            type="button"
            aria-label="Poprzedni nów"
            disabled={!lunarSyzygies.prevNew || !onSelectSolarTime}
            onClick={() => lunarSyzygies.prevNew && onSelectSolarTime?.(lunarSyzygies.prevNew)}
            title={
              lunarSyzygies.prevNew
                ? `Kliknij, aby ustawić poprzedni nów Księżyca (${formatSyzygyFullPl(lunarSyzygies.prevNew)})`
                : 'Brak danych o poprzednim nowiu'
            }
            className="py-1 px-1 rounded-lg bg-slate-950/90 hover:bg-slate-900 border border-slate-800/90 hover:border-sky-500/45 flex flex-col items-center gap-0.5 transition-colors disabled:opacity-75 disabled:cursor-default cursor-pointer min-w-0"
          >
            <span className="flex items-center gap-0.5 text-[9.5px] text-sky-200/90 font-medium whitespace-nowrap">
              <ChevronLeft className="w-3 h-3 text-sky-400 shrink-0" />
              <span className="w-2 h-2 rounded-full bg-slate-950 border border-sky-400/80 shrink-0" />
              <span>Nów</span>
            </span>
            <span className="font-mono tabular-nums text-[11px] font-bold leading-tight text-sky-200">
              {prevNewParts?.date ?? '—'}
            </span>
            {prevNewParts && (
              <span className="font-mono tabular-nums text-[9.5px] text-slate-400 leading-none">
                {prevNewParts.time}
              </span>
            )}
          </button>

          <button
            type="button"
            aria-label="Kolejny nów"
            disabled={!lunarSyzygies.nextNew || !onSelectSolarTime}
            onClick={() => lunarSyzygies.nextNew && onSelectSolarTime?.(lunarSyzygies.nextNew)}
            title={
              lunarSyzygies.nextNew
                ? `Kliknij, aby ustawić kolejny nów Księżyca (${formatSyzygyFullPl(lunarSyzygies.nextNew)})`
                : 'Brak danych o kolejnym nowiu'
            }
            className="py-1 px-1 rounded-lg bg-slate-950/90 hover:bg-slate-900 border border-slate-800/90 hover:border-sky-500/45 flex flex-col items-center gap-0.5 transition-colors disabled:opacity-75 disabled:cursor-default cursor-pointer min-w-0"
          >
            <span className="flex items-center gap-0.5 text-[9.5px] text-sky-200/90 font-medium whitespace-nowrap">
              <span className="w-2 h-2 rounded-full bg-slate-950 border border-sky-400/80 shrink-0" />
              <span>Nów</span>
              <ChevronRight className="w-3 h-3 text-sky-400 shrink-0" />
            </span>
            <span className="font-mono tabular-nums text-[11px] font-bold leading-tight text-sky-200">
              {nextNewParts?.date ?? '—'}
            </span>
            {nextNewParts && (
              <span className="font-mono tabular-nums text-[9.5px] text-slate-400 leading-none">
                {nextNewParts.time}
              </span>
            )}
          </button>

          <button
            type="button"
            aria-label="Poprzednia pełnia"
            disabled={!lunarSyzygies.prevFull || !onSelectSolarTime}
            onClick={() => lunarSyzygies.prevFull && onSelectSolarTime?.(lunarSyzygies.prevFull)}
            title={
              lunarSyzygies.prevFull
                ? `Kliknij, aby ustawić poprzednią pełnię Księżyca (${formatSyzygyFullPl(lunarSyzygies.prevFull)})`
                : 'Brak danych o poprzedniej pełni'
            }
            className="py-1 px-1 rounded-lg bg-slate-950/90 hover:bg-slate-900 border border-amber-500/30 hover:border-amber-400/60 flex flex-col items-center gap-0.5 transition-colors disabled:opacity-75 disabled:cursor-default cursor-pointer min-w-0"
          >
            <span className="flex items-center gap-0.5 text-[9.5px] text-amber-200/90 font-medium whitespace-nowrap">
              <ChevronLeft className="w-3 h-3 text-amber-300 shrink-0" />
              <span className="w-2 h-2 rounded-full bg-amber-200 shadow-[0_0_5px_rgba(253,224,71,0.7)] shrink-0" />
              <span>Pełnia</span>
            </span>
            <span className="font-mono tabular-nums text-[11px] font-bold leading-tight text-amber-200">
              {prevFullParts?.date ?? '—'}
            </span>
            {prevFullParts && (
              <span className="font-mono tabular-nums text-[9.5px] text-slate-400 leading-none">
                {prevFullParts.time}
              </span>
            )}
          </button>

          <button
            type="button"
            aria-label="Kolejna pełnia"
            disabled={!lunarSyzygies.nextFull || !onSelectSolarTime}
            onClick={() => lunarSyzygies.nextFull && onSelectSolarTime?.(lunarSyzygies.nextFull)}
            title={
              lunarSyzygies.nextFull
                ? `Kliknij, aby ustawić kolejną pełnię Księżyca (${formatSyzygyFullPl(lunarSyzygies.nextFull)})`
                : 'Brak danych o kolejnej pełni'
            }
            className="py-1 px-1 rounded-lg bg-slate-950/90 hover:bg-slate-900 border border-amber-500/30 hover:border-amber-400/60 flex flex-col items-center gap-0.5 transition-colors disabled:opacity-75 disabled:cursor-default cursor-pointer min-w-0"
          >
            <span className="flex items-center gap-0.5 text-[9.5px] text-amber-200/90 font-medium whitespace-nowrap">
              <span className="w-2 h-2 rounded-full bg-amber-200 shadow-[0_0_5px_rgba(253,224,71,0.7)] shrink-0" />
              <span>Pełnia</span>
              <ChevronRight className="w-3 h-3 text-amber-300 shrink-0" />
            </span>
            <span className="font-mono tabular-nums text-[11px] font-bold leading-tight text-amber-200">
              {nextFullParts?.date ?? '—'}
            </span>
            {nextFullParts && (
              <span className="font-mono tabular-nums text-[9.5px] text-slate-400 leading-none">
                {nextFullParts.time}
              </span>
            )}
          </button>
        </div>

        {/* Szybki skok do zaćmień Słońca (lewo/prawo) i Księżyca (lewo/prawo) ze zmianą pozycji w miejsce zaćmienia */}
        <div className="grid grid-cols-4 gap-1 mt-1">
          <button
            type="button"
            aria-label="Poprzednie zaćmienie Słońca"
            disabled={!adjacentEclipses.solar.prev || (!onSelectEclipse && !onSelectSolarTime)}
            onClick={() => triggerEclipseSelect(adjacentEclipses.solar.prev)}
            title={
              adjacentEclipses.solar.prev
                ? `Poprzednie zaćmienie Słońca (${adjacentEclipses.solar.prev.typeLabel}) · ${formatSyzygyFullPl(adjacentEclipses.solar.prev.utcDate)} · ${adjacentEclipses.solar.prev.locationLabel} (${adjacentEclipses.solar.prev.lat.toFixed(1)}°, ${adjacentEclipses.solar.prev.lon.toFixed(1)}°) — kliknij, aby ustawić czas i przenieść pozycję w miejsce zaćmienia`
                : 'Brak wcześniejszego zaćmienia Słońca'
            }
            className="py-1 px-1 rounded-lg bg-slate-950/90 hover:bg-slate-900 border border-amber-500/35 hover:border-amber-400/75 flex flex-col items-center gap-0.5 transition-colors disabled:opacity-75 disabled:cursor-default cursor-pointer min-w-0"
          >
            <span className="flex items-center gap-0.5 text-[8.5px] text-amber-200 font-medium whitespace-nowrap">
              <ChevronLeft className="w-2.5 h-2.5 text-amber-400 shrink-0" />
              <svg viewBox="0 0 12 12" className="w-2.5 h-2.5 shrink-0" aria-hidden="true">
                <circle cx="6" cy="6" r="4.8" fill="none" stroke="#fbbf24" strokeWidth="1.3" opacity="0.85" />
                <circle cx="6" cy="6" r="3.4" fill="#090d16" />
              </svg>
              <span>Zaćm.☉</span>
            </span>
            <span className="font-mono tabular-nums text-[10px] font-bold leading-tight text-amber-200">
              {prevSolarParts?.date ?? '—'}
            </span>
            {prevSolarParts && (
              <span className="font-mono tabular-nums text-[8.5px] text-amber-300/75 leading-none whitespace-nowrap">
                {prevSolarParts.time} · {adjacentEclipses.solar.prev?.shortType}
              </span>
            )}
          </button>

          <button
            type="button"
            aria-label="Kolejne zaćmienie Słońca"
            disabled={!adjacentEclipses.solar.next || (!onSelectEclipse && !onSelectSolarTime)}
            onClick={() => triggerEclipseSelect(adjacentEclipses.solar.next)}
            title={
              adjacentEclipses.solar.next
                ? `Kolejne zaćmienie Słońca (${adjacentEclipses.solar.next.typeLabel}) · ${formatSyzygyFullPl(adjacentEclipses.solar.next.utcDate)} · ${adjacentEclipses.solar.next.locationLabel} (${adjacentEclipses.solar.next.lat.toFixed(1)}°, ${adjacentEclipses.solar.next.lon.toFixed(1)}°) — kliknij, aby ustawić czas i przenieść pozycję w miejsce zaćmienia`
                : 'Brak kolejnego zaćmienia Słońca'
            }
            className="py-1 px-1 rounded-lg bg-slate-950/90 hover:bg-slate-900 border border-amber-500/35 hover:border-amber-400/75 flex flex-col items-center gap-0.5 transition-colors disabled:opacity-75 disabled:cursor-default cursor-pointer min-w-0"
          >
            <span className="flex items-center gap-0.5 text-[8.5px] text-amber-200 font-medium whitespace-nowrap">
              <svg viewBox="0 0 12 12" className="w-2.5 h-2.5 shrink-0" aria-hidden="true">
                <circle cx="6" cy="6" r="4.8" fill="none" stroke="#fbbf24" strokeWidth="1.3" opacity="0.85" />
                <circle cx="6" cy="6" r="3.4" fill="#090d16" />
              </svg>
              <span>Zaćm.☉</span>
              <ChevronRight className="w-2.5 h-2.5 text-amber-400 shrink-0" />
            </span>
            <span className="font-mono tabular-nums text-[10px] font-bold leading-tight text-amber-200">
              {nextSolarParts?.date ?? '—'}
            </span>
            {nextSolarParts && (
              <span className="font-mono tabular-nums text-[8.5px] text-amber-300/75 leading-none whitespace-nowrap">
                {nextSolarParts.time} · {adjacentEclipses.solar.next?.shortType}
              </span>
            )}
          </button>

          <button
            type="button"
            aria-label="Poprzednie zaćmienie Księżyca"
            disabled={!adjacentEclipses.lunar.prev || (!onSelectEclipse && !onSelectSolarTime)}
            onClick={() => triggerEclipseSelect(adjacentEclipses.lunar.prev)}
            title={
              adjacentEclipses.lunar.prev
                ? `Poprzednie zaćmienie Księżyca (${adjacentEclipses.lunar.prev.typeLabel}) · ${formatSyzygyFullPl(adjacentEclipses.lunar.prev.utcDate)} · ${adjacentEclipses.lunar.prev.locationLabel} (${adjacentEclipses.lunar.prev.lat.toFixed(1)}°, ${adjacentEclipses.lunar.prev.lon.toFixed(1)}°) — kliknij, aby ustawić czas i przenieść pozycję w miejsce zenitu Księżyca`
                : 'Brak wcześniejszego zaćmienia Księżyca'
            }
            className="py-1 px-1 rounded-lg bg-slate-950/90 hover:bg-slate-900 border border-rose-500/35 hover:border-rose-400/75 flex flex-col items-center gap-0.5 transition-colors disabled:opacity-75 disabled:cursor-default cursor-pointer min-w-0"
          >
            <span className="flex items-center gap-0.5 text-[8.5px] text-rose-200 font-medium whitespace-nowrap">
              <ChevronLeft className="w-2.5 h-2.5 text-rose-400 shrink-0" />
              <svg viewBox="0 0 12 12" className="w-2.5 h-2.5 shrink-0" aria-hidden="true">
                <circle cx="6" cy="6" r="4.5" fill="#9f1239" stroke="#fb7185" strokeWidth="0.9" />
                <circle cx="4.5" cy="5.5" r="2.6" fill="#450a0a" opacity="0.65" />
              </svg>
              <span>Zaćm.☽</span>
            </span>
            <span className="font-mono tabular-nums text-[10px] font-bold leading-tight text-rose-200">
              {prevLunarParts?.date ?? '—'}
            </span>
            {prevLunarParts && (
              <span className="font-mono tabular-nums text-[8.5px] text-rose-300/75 leading-none whitespace-nowrap">
                {prevLunarParts.time} · {adjacentEclipses.lunar.prev?.shortType}
              </span>
            )}
          </button>

          <button
            type="button"
            aria-label="Kolejne zaćmienie Księżyca"
            disabled={!adjacentEclipses.lunar.next || (!onSelectEclipse && !onSelectSolarTime)}
            onClick={() => triggerEclipseSelect(adjacentEclipses.lunar.next)}
            title={
              adjacentEclipses.lunar.next
                ? `Kolejne zaćmienie Księżyca (${adjacentEclipses.lunar.next.typeLabel}) · ${formatSyzygyFullPl(adjacentEclipses.lunar.next.utcDate)} · ${adjacentEclipses.lunar.next.locationLabel} (${adjacentEclipses.lunar.next.lat.toFixed(1)}°, ${adjacentEclipses.lunar.next.lon.toFixed(1)}°) — kliknij, aby ustawić czas i przenieść pozycję w miejsce zenitu Księżyca`
                : 'Brak kolejnego zaćmienia Księżyca'
            }
            className="py-1 px-1 rounded-lg bg-slate-950/90 hover:bg-slate-900 border border-rose-500/35 hover:border-rose-400/75 flex flex-col items-center gap-0.5 transition-colors disabled:opacity-75 disabled:cursor-default cursor-pointer min-w-0"
          >
            <span className="flex items-center gap-0.5 text-[8.5px] text-rose-200 font-medium whitespace-nowrap">
              <svg viewBox="0 0 12 12" className="w-2.5 h-2.5 shrink-0" aria-hidden="true">
                <circle cx="6" cy="6" r="4.5" fill="#9f1239" stroke="#fb7185" strokeWidth="0.9" />
                <circle cx="4.5" cy="5.5" r="2.6" fill="#450a0a" opacity="0.65" />
              </svg>
              <span>Zaćm.☽</span>
              <ChevronRight className="w-2.5 h-2.5 text-rose-400 shrink-0" />
            </span>
            <span className="font-mono tabular-nums text-[10px] font-bold leading-tight text-rose-200">
              {nextLunarParts?.date ?? '—'}
            </span>
            {nextLunarParts && (
              <span className="font-mono tabular-nums text-[8.5px] text-rose-300/75 leading-none whitespace-nowrap">
                {nextLunarParts.time} · {adjacentEclipses.lunar.next?.shortType}
              </span>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
