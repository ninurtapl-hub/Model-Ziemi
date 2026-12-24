import React, { useState, useEffect, useRef, useMemo } from 'react';
import { NumerologyData } from '../typy/astrologia';
import { adjustDateTimeSegment, getPolandLocalDate, getUTCFromPolandLocal } from '../narzedzia/rachubaKosmogramu';
import { Search, MapPin, Play, Pause, ChevronDown, ChevronUp, RotateCcw, Calendar, Radio, Plus, X, ArrowLeftRight } from 'lucide-react';

interface DateTimeLocationControlsProps {
  currentDate: Date;
  cityName?: string;
  lat?: number;
  lon?: number;
  numerology?: NumerologyData;
  isSimulating: boolean;
  simSpeed: number;
  simDirection?: 1 | -1;
  simStepUnit?: 'minute' | 'hour' | 'day';
  onSimSpeedChange?: (speedMinutesPerSec: number) => void;
  onSimStepUnitChange?: (unit: 'minute' | 'hour' | 'day') => void;
  onToggleSimDirection?: () => void;
  isRealTimeLive?: boolean;
  onToggleRealTimeLive?: () => void;
  onDateTimeChange: (newDate: Date) => void;
  onSetNow: () => void;
  onStartSimulation: (speedMinutes?: number) => void;
  onStopSimulation: () => void;
  onCitySearch?: (city: string) => void;
  onManualCoordsChange?: (lat: number, lon: number) => void;
  hideNumerology?: boolean;
  hideLocation?: boolean;
}

interface SavedLocationSlot {
  name: string;
  lat: number;
  lon: number;
}

const BASE_CITY: SavedLocationSlot = { name: 'Warszawa', lat: 52.23, lon: 21.01 };
const MERIDIAN_ZERO_POINTS: { id: string; name: string; lat: number; lon: number; hint: string }[] = [
  { id: '1', name: '1 • Biegun Płn.', lat: 90.0, lon: 0.0, hint: '1: Biegun Północny (90,00° N, 0,00°)' },
  { id: '2', name: '2 • Koło Podb. Płn.', lat: 66.56, lon: 0.0, hint: '2: Koło Podbiegunowe Północne (66,56° N, 0,00°)' },
  { id: '3', name: '3 • Zwrotnik Raka', lat: 23.44, lon: 0.0, hint: '3: Zwrotnik Raka (23,44° N, 0,00°)' },
  { id: '4', name: '4 • Równik', lat: 0.0, lon: 0.0, hint: '4: Równik (0,00°, 0,00°)' },
  { id: '5', name: '5 • Zwrotnik Koz.', lat: -23.44, lon: 0.0, hint: '5: Zwrotnik Koziorożca (23,44° S, 0,00°)' },
  { id: '6', name: '6 • Koło Podb. Płd.', lat: -66.56, lon: 0.0, hint: '6: Koło Podbiegunowe Południowe (66,56° S, 0,00°)' },
  { id: '7', name: '7 • Biegun Płd.', lat: -90.0, lon: 0.0, hint: '7: Biegun Południowy (90,00° S, 0,00°)' },
];
const MAX_CUSTOM_SLOTS = 6;
const SAVED_LOCATIONS_STORAGE_KEY = 'kosmogram_saved_locations_v1';

type DateSegment = 'day' | 'month' | 'year' | 'hour' | 'minute';

const SEGMENT_LABELS_PL: Record<DateSegment, string> = {
  day: 'Dzień',
  month: 'Miesiąc',
  year: 'Rok',
  hour: 'Godzina',
  minute: 'Minuta',
};

const SPEED_PRESET_TICKS: {
  label: string;
  minutesPerSec: number;
  unit: 'minute' | 'hour' | 'day';
  title: string;
}[] = [
  { label: '1', minutesPerSec: 10, unit: 'minute', title: 'Prędkość 1: 10 minut na sekundę' },
  { label: '2', minutesPerSec: 30, unit: 'minute', title: 'Prędkość 2: 30 minut na sekundę' },
  { label: '3', minutesPerSec: 60, unit: 'minute', title: 'Prędkość 3: 60 minut na sekundę' },
  { label: '4', minutesPerSec: 240, unit: 'hour', title: 'Prędkość 4: 4 godziny na sekundę (stała minuta)' },
  { label: '5', minutesPerSec: 720, unit: 'hour', title: 'Prędkość 5: 12 godzin na sekundę (stała minuta)' },
  { label: '6', minutesPerSec: 1440, unit: 'hour', title: 'Prędkość 6: 24 godziny na sekundę (stała minuta)' },
  { label: '7', minutesPerSec: 8640, unit: 'day', title: 'Prędkość 7: 6 dni na sekundę (stała godzina)' },
  { label: '8', minutesPerSec: 21600, unit: 'day', title: 'Prędkość 8: 15 dni na sekundę (stała godzina)' },
  { label: '9', minutesPerSec: 43200, unit: 'day', title: 'Prędkość 9: 30 dni na sekundę (stała godzina)' },
];

function formatSimSpeedPl(
  speedMinPerSec: number,
  direction: 1 | -1,
  unit: 'minute' | 'hour' | 'day' = 'minute'
): string {
  const prefix = direction < 0 ? '−' : '';
  if (unit === 'minute' && speedMinPerSec <= 60) {
    const val = Number.isInteger(speedMinPerSec)
      ? `${speedMinPerSec}`
      : speedMinPerSec.toFixed(1).replace('.', ',');
    return `${prefix}${val} min/s`;
  }
  if (unit === 'hour' || speedMinPerSec < 1440) {
    const hours = speedMinPerSec / 60;
    const rounded = Math.round(hours * 10) / 10;
    const val = Number.isInteger(rounded) ? `${rounded}` : rounded.toFixed(1).replace('.', ',');
    return `${prefix}${val} godz/s`;
  }
  const days = speedMinPerSec / 1440;
  const rounded = Math.round(days * 10) / 10;
  const val = Number.isInteger(rounded) ? `${rounded}` : rounded.toFixed(1).replace('.', ',');
  const unitLabel = rounded === 1 ? 'dzień/s' : Number.isInteger(rounded) ? 'dni/s' : 'dnia/s';
  return `${prefix}${val} ${unitLabel}`;
}

export const DateTimeLocationControls: React.FC<DateTimeLocationControlsProps> = ({
  currentDate,
  cityName = 'Warszawa',
  lat = 52.23,
  lon = 21.01,
  numerology,
  isSimulating,
  simSpeed,
  simDirection = 1,
  simStepUnit = 'minute',
  onSimSpeedChange,
  onSimStepUnitChange,
  onToggleSimDirection,
  isRealTimeLive = false,
  onToggleRealTimeLive,
  onDateTimeChange,
  onSetNow,
  onStartSimulation,
  onStopSimulation,
  onCitySearch = () => {},
  onManualCoordsChange = () => {},
  hideNumerology = false,
  hideLocation = false,
}) => {
  const [showManualCoords, setShowManualCoords] = useState(false);
  const [cityInput, setCityInput] = useState(cityName);
  const [isSearchingLocation, setIsSearchingLocation] = useState(false);
  const [showArchetypeModal, setShowArchetypeModal] = useState(false);

  const [customSlots, setCustomSlots] = useState<(SavedLocationSlot | null)[]>(() => {
    try {
      const raw = localStorage.getItem(SAVED_LOCATIONS_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          const arr: (SavedLocationSlot | null)[] = Array(MAX_CUSTOM_SLOTS).fill(null);
          for (let i = 0; i < MAX_CUSTOM_SLOTS; i++) {
            if (parsed[i] && typeof parsed[i].name === 'string') {
              arr[i] = {
                name: parsed[i].name,
                lat: Number(parsed[i].lat) || 0,
                lon: Number(parsed[i].lon) || 0,
              };
            }
          }
          return arr;
        }
      }
    } catch {}
    return Array(MAX_CUSTOM_SLOTS).fill(null);
  });

  const persistSlots = (next: (SavedLocationSlot | null)[]) => {
    setCustomSlots(next);
    try {
      localStorage.setItem(SAVED_LOCATIONS_STORAGE_KEY, JSON.stringify(next));
    } catch {}
  };

  const handleSaveToSlot = (targetIdx?: number) => {
    const label =
      (cityInput && cityInput.trim()) ||
      cityName ||
      `${Math.abs(lat).toFixed(1)}°${lat >= 0 ? 'N' : 'S'}, ${Math.abs(lon).toFixed(1)}°${lon >= 0 ? 'E' : 'W'}`;
    const entry: SavedLocationSlot = {
      name: label.slice(0, 18),
      lat: Math.round(lat * 100) / 100,
      lon: Math.round(lon * 100) / 100,
    };
    const next = [...customSlots];
    if (targetIdx !== undefined && targetIdx >= 0 && targetIdx < MAX_CUSTOM_SLOTS) {
      next[targetIdx] = entry;
    } else {
      const emptyIdx = next.findIndex((s) => s === null);
      if (emptyIdx !== -1) {
        next[emptyIdx] = entry;
      } else {
        next[MAX_CUSTOM_SLOTS - 1] = entry;
      }
    }
    persistSlots(next);
  };

  const handleClearSlot = (idx: number, e: React.MouseEvent) => {
    e.stopPropagation();
    const next = [...customSlots];
    next[idx] = null;
    persistSlots(next);
  };

  // Referencje pól segmentów daty i czasu
  const dayRef = useRef<HTMLInputElement | null>(null);
  const monthRef = useRef<HTMLInputElement | null>(null);
  const yearRef = useRef<HTMLInputElement | null>(null);
  const hourRef = useRef<HTMLInputElement | null>(null);
  const minuteRef = useRef<HTMLInputElement | null>(null);
  const [activeSegment, setActiveSegment] = useState<DateSegment>('year');

  const activeSegmentRef = useRef<DateSegment>(activeSegment);
  activeSegmentRef.current = activeSegment;
  const currentDateRef = useRef<Date>(currentDate);
  currentDateRef.current = currentDate;
  const onDateTimeChangeRef = useRef(onDateTimeChange);
  onDateTimeChangeRef.current = onDateTimeChange;

  const pl = useMemo(() => getPolandLocalDate(currentDate), [currentDate]);
  const defaultDay = pl.getUTCDate().toString().padStart(2, '0');
  const defaultMonth = (pl.getUTCMonth() + 1).toString().padStart(2, '0');
  const defaultYear = pl.getUTCFullYear().toString();
  const defaultHour = pl.getUTCHours().toString().padStart(2, '0');
  const defaultMinute = pl.getUTCMinutes().toString().padStart(2, '0');

  const typedBufferRef = useRef<string>('');
  const [typingOverride, setTypingOverride] = useState<{ segment: DateSegment; text: string } | null>(null);

  const clearTypingOverrideIfNeeded = () => {
    typedBufferRef.current = '';
    setTypingOverride((prev) => (prev === null ? prev : null));
  };

  const dayVal = typingOverride?.segment === 'day' ? typingOverride.text : defaultDay;
  const monthVal = typingOverride?.segment === 'month' ? typingOverride.text : defaultMonth;
  const yearVal = typingOverride?.segment === 'year' ? typingOverride.text : defaultYear;
  const hourVal = typingOverride?.segment === 'hour' ? typingOverride.text : defaultHour;
  const minuteVal = typingOverride?.segment === 'minute' ? typingOverride.text : defaultMinute;

  const repeatRafRef = useRef<number | null>(null);
  const pendingRepeatRef = useRef<{ segment: DateSegment; delta: number } | null>(null);

  const cancelPendingRepeat = () => {
    if (repeatRafRef.current !== null) {
      cancelAnimationFrame(repeatRafRef.current);
      repeatRafRef.current = null;
    }
    pendingRepeatRef.current = null;
  };

  const stepSegment = (segment: DateSegment, delta: number, isRepeat = false) => {
    clearTypingOverrideIfNeeded();
    if (!isRepeat) {
      cancelPendingRepeat();
      const updated = adjustDateTimeSegment(currentDateRef.current, segment, delta);
      currentDateRef.current = updated;
      onDateTimeChangeRef.current(updated);
      return;
    }

    if (pendingRepeatRef.current && pendingRepeatRef.current.segment === segment) {
      pendingRepeatRef.current.delta += delta;
    } else {
      pendingRepeatRef.current = { segment, delta };
    }

    if (repeatRafRef.current === null) {
      repeatRafRef.current = requestAnimationFrame(() => {
        repeatRafRef.current = null;
        const pending = pendingRepeatRef.current;
        pendingRepeatRef.current = null;
        if (!pending || pending.delta === 0) return;
        const updated = adjustDateTimeSegment(
          currentDateRef.current,
          pending.segment,
          pending.delta
        );
        currentDateRef.current = updated;
        onDateTimeChangeRef.current(updated);
      });
    }
  };

  const focusSegment = (seg: DateSegment) => {
    setActiveSegment(seg);
    clearTypingOverrideIfNeeded();
    const refMap: Record<DateSegment, React.RefObject<HTMLInputElement | null>> = {
      day: dayRef,
      month: monthRef,
      year: yearRef,
      hour: hourRef,
      minute: minuteRef,
    };
    const el = refMap[seg].current;
    if (el) {
      el.focus();
      el.select();
    }
  };

  const handleSegmentKeyDown = (seg: DateSegment, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      if (seg === 'day') focusSegment('month');
      else if (seg === 'month') focusSegment('year');
      else if (seg === 'year') focusSegment('hour');
      else if (seg === 'hour') focusSegment('minute');
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      if (seg === 'minute') focusSegment('hour');
      else if (seg === 'hour') focusSegment('year');
      else if (seg === 'year') focusSegment('month');
      else if (seg === 'month') focusSegment('day');
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      stepSegment(seg, 1, e.repeat);
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      stepSegment(seg, -1, e.repeat);
    } else if (e.key === 'Backspace') {
      clearTypingOverrideIfNeeded();
    } else if (/^[0-9]$/.test(e.key)) {
      e.preventDefault();
      const digit = e.key;
      let newBuffer = typedBufferRef.current + digit;
      typedBufferRef.current = newBuffer;
      let curY = pl.getUTCFullYear();
      let curM = pl.getUTCMonth() + 1;
      let curD = pl.getUTCDate();
      let curH = pl.getUTCHours();
      let curMin = pl.getUTCMinutes();

      if (seg === 'day') {
        let num = parseInt(newBuffer, 10);
        if (newBuffer.length >= 2 || num > 3) {
          num = Math.max(1, Math.min(31, num));
          const updated = getUTCFromPolandLocal(curY, curM, num, curH, curMin);
          setTypingOverride(null);
          typedBufferRef.current = '';
          onDateTimeChange(updated);
          focusSegment('month');
        } else {
          setTypingOverride({ segment: 'day', text: newBuffer.padStart(2, '0') });
        }
      } else if (seg === 'month') {
        let num = parseInt(newBuffer, 10);
        if (newBuffer.length >= 2 || num > 1) {
          num = Math.max(1, Math.min(12, num));
          const updated = getUTCFromPolandLocal(curY, num, curD, curH, curMin);
          setTypingOverride(null);
          typedBufferRef.current = '';
          onDateTimeChange(updated);
          focusSegment('year');
        } else {
          setTypingOverride({ segment: 'month', text: newBuffer.padStart(2, '0') });
        }
      } else if (seg === 'year') {
        if (newBuffer.length >= 4) {
          let num = parseInt(newBuffer, 10);
          if (num > 100 && num < 3000) {
            const updated = getUTCFromPolandLocal(num, curM, curD, curH, curMin);
            setTypingOverride(null);
            typedBufferRef.current = '';
            onDateTimeChange(updated);
            focusSegment('hour');
          }
        } else {
          setTypingOverride({ segment: 'year', text: newBuffer });
        }
      } else if (seg === 'hour') {
        let num = parseInt(newBuffer, 10);
        if (newBuffer.length >= 2 || num > 2) {
          num = Math.max(0, Math.min(23, num));
          const updated = getUTCFromPolandLocal(curY, curM, curD, num, curMin);
          setTypingOverride(null);
          typedBufferRef.current = '';
          onDateTimeChange(updated);
          focusSegment('minute');
        } else {
          setTypingOverride({ segment: 'hour', text: newBuffer.padStart(2, '0') });
        }
      } else if (seg === 'minute') {
        let num = parseInt(newBuffer, 10);
        if (newBuffer.length >= 2 || num > 5) {
          num = Math.max(0, Math.min(59, num));
          const updated = getUTCFromPolandLocal(curY, curM, curD, curH, num);
          setTypingOverride(null);
          typedBufferRef.current = '';
          onDateTimeChange(updated);
        } else {
          setTypingOverride({ segment: 'minute', text: newBuffer.padStart(2, '0') });
        }
      }
    }
  };

  const holdTimerRef = useRef<number | null>(null);
  const holdIntervalRef = useRef<number | null>(null);
  const stopHolding = () => {
    if (holdTimerRef.current !== null) {
      clearTimeout(holdTimerRef.current);
      holdTimerRef.current = null;
    }
    if (holdIntervalRef.current !== null) {
      clearInterval(holdIntervalRef.current);
      holdIntervalRef.current = null;
    }
    cancelPendingRepeat();
  };
  const startHolding = (delta: number) => {
    stopHolding();
    stepSegment(activeSegmentRef.current, delta, false);
    holdTimerRef.current = window.setTimeout(() => {
      holdIntervalRef.current = window.setInterval(() => {
        stepSegment(activeSegmentRef.current, delta, true);
      }, 70);
    }, 260);
  };

  useEffect(() => {
    return () => {
      stopHolding();
    };
  }, []);

  useEffect(() => {
    setCityInput(cityName);
  }, [cityName]);

  const clampedAbsLat = Math.min(90, Math.abs(lat));
  let latDeg = Math.floor(clampedAbsLat);
  let latMin = Math.round((clampedAbsLat - latDeg) * 60);
  if (latMin >= 60) {
    latDeg = Math.min(90, latDeg + 1);
    latMin = 0;
  }
  if (latDeg >= 90) latMin = 0;
  const latDir = lat >= 0 ? 1 : -1;

  const clampedAbsLon = Math.min(180, Math.abs(lon));
  let lonDeg = Math.floor(clampedAbsLon);
  let lonMin = Math.round((clampedAbsLon - lonDeg) * 60);
  if (lonMin >= 60) {
    lonDeg = Math.min(180, lonDeg + 1);
    lonMin = 0;
  }
  if (lonDeg >= 180) lonMin = 0;
  const lonDir = lon >= 0 ? 1 : -1;

  const handleManualChange = (
    newLatDeg: number,
    newLatMin: number,
    newLatDir: number,
    newLonDeg: number,
    newLonMin: number,
    newLonDir: number
  ) => {
    const safeLatDeg = Math.max(0, Math.min(90, newLatDeg));
    const safeLatMin = safeLatDeg >= 90 ? 0 : Math.max(0, Math.min(59, newLatMin));
    const safeLonDeg = Math.max(0, Math.min(180, newLonDeg));
    const safeLonMin = safeLonDeg >= 180 ? 0 : Math.max(0, Math.min(59, newLonMin));
    const calcLat = Math.max(-90, Math.min(90, (safeLatDeg + safeLatMin / 60) * newLatDir));
    const calcLon = Math.max(-180, Math.min(180, (safeLonDeg + safeLonMin / 60) * newLonDir));
    onManualCoordsChange(calcLat, calcLon);
    const posStr = `Pozycja (${Math.abs(calcLat).toFixed(2)}° ${calcLat >= 0 ? 'N' : 'S'}, ${Math.abs(calcLon).toFixed(2)}° ${calcLon >= 0 ? 'E' : 'W'})`;
    setCityInput(posStr);
    onCitySearch(posStr);
  };

  const handleSearchSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cityInput.trim()) return;
    setIsSearchingLocation(true);
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(
          cityInput.trim()
        )}`
      );
      const data = await res.json();
      if (data && data.length > 0) {
        const newLat = parseFloat(data[0].lat);
        const newLon = parseFloat(data[0].lon);
        onManualCoordsChange(newLat, newLon);
        onCitySearch(cityInput.trim());
      }
    } catch {
      // Ignorujemy błąd sieciowy wyszukiwarki zewnętrznej, aby nie wywoływać okna błędu
    } finally {
      setIsSearchingLocation(false);
    }
  };

  return (
    <div className="flex flex-col gap-1">
      {/* Sterowanie datą i czasem */}
      <div className="flex flex-col gap-0.5 p-1.5 bg-slate-900/95 rounded-xl border border-slate-700/80 shadow-sm">
        <div className="flex items-center justify-between text-[10.5px] text-slate-400 font-medium px-0.5">
          <span className="flex items-center gap-1 text-slate-300 font-semibold">
            <Calendar className="w-3 h-3 text-sky-400" />
            <span>Data i Czas (Nawigacja)</span>
          </span>
          <div className="flex items-center gap-1">
            {onToggleRealTimeLive && (
              <button
                onClick={onToggleRealTimeLive}
                className={`px-1.5 py-0.5 rounded-md text-[9.5px] font-bold flex items-center gap-1 transition-all cursor-pointer border ${
                  isRealTimeLive
                    ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/50 ring-1 ring-emerald-400/40'
                    : 'bg-slate-800 text-slate-400 border-slate-700 hover:text-white'
                }`}
                title="Włącz/wyłącz śledzenie efemeryd w czasie rzeczywistym"
              >
                <Radio className={`w-2.5 h-2.5 ${isRealTimeLive ? 'text-emerald-400 animate-pulse' : 'text-slate-400'}`} />
                <span>{isRealTimeLive ? 'Live Efemerydy' : 'Tryb Live'}</span>
              </button>
            )}
            <button
              onClick={onSetNow}
              className="px-1.5 py-0.5 bg-sky-500/15 hover:bg-sky-500/25 text-sky-300 border border-sky-500/30 rounded-md text-[9.5px] font-semibold flex items-center gap-1 transition-colors cursor-pointer"
              title="Ustaw obecną chwilę"
            >
              <RotateCcw className="w-2.5 h-2.5" />
              <span>Teraz</span>
            </button>
          </div>
        </div>

        {/* Edytor segmentów daty i czasu */}
        <div className="flex items-center justify-between gap-1 bg-slate-950 rounded-lg border border-slate-700/90 px-2.5 py-1 focus-within:border-sky-400 transition-colors">
          <div className="flex items-center gap-1 font-mono text-sm font-bold text-white select-none">
            {/* Dzień */}
            <input
              ref={dayRef}
              type="text"
              value={dayVal}
              onFocus={() => {
                setActiveSegment('day');
                dayRef.current?.select();
              }}
              onKeyDown={(e) => handleSegmentKeyDown('day', e)}
              onChange={() => {}}
              className={`w-7 text-center bg-transparent rounded focus:outline-none cursor-pointer transition-colors ${
                activeSegment === 'day' ? 'bg-sky-500/30 text-sky-200 ring-1 ring-sky-400' : 'hover:bg-slate-800'
              }`}
            />
            <span className="text-slate-500">.</span>

            {/* Miesiąc */}
            <input
              ref={monthRef}
              type="text"
              value={monthVal}
              onFocus={() => {
                setActiveSegment('month');
                monthRef.current?.select();
              }}
              onKeyDown={(e) => handleSegmentKeyDown('month', e)}
              onChange={() => {}}
              className={`w-7 text-center bg-transparent rounded focus:outline-none cursor-pointer transition-colors ${
                activeSegment === 'month' ? 'bg-sky-500/30 text-sky-200 ring-1 ring-sky-400' : 'hover:bg-slate-800'
              }`}
            />
            <span className="text-slate-500">.</span>

            {/* Rok */}
            <input
              ref={yearRef}
              type="text"
              value={yearVal}
              onFocus={() => {
                setActiveSegment('year');
                yearRef.current?.select();
              }}
              onKeyDown={(e) => handleSegmentKeyDown('year', e)}
              onChange={() => {}}
              className={`w-14 text-center bg-transparent rounded focus:outline-none cursor-pointer transition-colors ${
                activeSegment === 'year' ? 'bg-sky-500/30 text-sky-200 ring-1 ring-sky-400' : 'hover:bg-slate-800'
              }`}
            />

            <span className="mx-2 text-slate-600 font-sans">|</span>

            {/* Godzina */}
            <input
              ref={hourRef}
              type="text"
              value={hourVal}
              onFocus={() => {
                setActiveSegment('hour');
                hourRef.current?.select();
              }}
              onKeyDown={(e) => handleSegmentKeyDown('hour', e)}
              onChange={() => {}}
              className={`w-7 text-center bg-transparent rounded focus:outline-none cursor-pointer transition-colors ${
                activeSegment === 'hour' ? 'bg-sky-500/30 text-sky-200 ring-1 ring-sky-400' : 'hover:bg-slate-800'
              }`}
            />
            <span className="text-slate-500">:</span>

            {/* Minuta */}
            <input
              ref={minuteRef}
              type="text"
              value={minuteVal}
              onFocus={() => {
                setActiveSegment('minute');
                minuteRef.current?.select();
              }}
              onKeyDown={(e) => handleSegmentKeyDown('minute', e)}
              onChange={() => {}}
              className={`w-7 text-center bg-transparent rounded focus:outline-none cursor-pointer transition-colors ${
                activeSegment === 'minute' ? 'bg-sky-500/30 text-sky-200 ring-1 ring-sky-400' : 'hover:bg-slate-800'
              }`}
            />
          </div>

          <div className="flex flex-col gap-0.5 shrink-0 pl-1">
            <button
              type="button"
              onMouseDown={() => startHolding(1)}
              onMouseUp={stopHolding}
              onMouseLeave={stopHolding}
              onTouchStart={() => startHolding(1)}
              onTouchEnd={stopHolding}
              className="w-6 h-4 bg-slate-800 hover:bg-sky-600 active:bg-sky-500 text-slate-300 hover:text-white rounded flex items-center justify-center transition-colors cursor-pointer select-none text-[9px] font-bold"
              title="Zwiększ zaznaczoną pozycję"
            >
              ▲
            </button>
            <button
              type="button"
              onMouseDown={() => startHolding(-1)}
              onMouseUp={stopHolding}
              onMouseLeave={stopHolding}
              onTouchStart={() => startHolding(-1)}
              onTouchEnd={stopHolding}
              className="w-6 h-4 bg-slate-800 hover:bg-sky-600 active:bg-sky-500 text-slate-300 hover:text-white rounded flex items-center justify-center transition-colors cursor-pointer select-none text-[9px] font-bold"
              title="Zmniejsz zaznaczoną pozycję"
            >
              ▼
            </button>
          </div>
        </div>

        <div className="flex items-center justify-between text-[10px] text-slate-500 px-1">
          <span>Strzałki ◄ ► przełączają, ▲ ▼ zmieniają</span>
          <span className="font-mono text-sky-400">Wybrano: {SEGMENT_LABELS_PL[activeSegment]}</span>
        </div>
      </div>

      {/* Płynny napęd czasu: włącznik + kierunek + 9 stopni prędkości */}
      <div className="flex flex-col gap-1 p-1.5 bg-slate-900/95 rounded-xl border border-slate-700/80 shadow-sm">
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => (isSimulating ? onStopSimulation() : onStartSimulation(simSpeed))}
            className={`flex-1 py-1 px-2 rounded-lg text-[10.5px] font-bold transition-all flex items-center justify-center gap-1 cursor-pointer border ${
              isSimulating
                ? 'bg-rose-600/90 hover:bg-rose-500 text-white border-rose-400/50 shadow-md shadow-rose-950/50'
                : 'bg-emerald-600/90 hover:bg-emerald-500 text-white border-emerald-400/40'
            }`}
            title={isSimulating ? 'Zatrzymaj płynny bieg czasu' : 'Uruchom płynny bieg czasu'}
          >
            {isSimulating ? (
              <>
                <Pause className="w-3 h-3 fill-current" />
                <span>Zatrzymaj</span>
              </>
            ) : (
              <>
                <Play className="w-3 h-3 fill-current" />
                <span>Uruchom czas</span>
              </>
            )}
          </button>

          {onToggleSimDirection && (
            <button
              type="button"
              onClick={onToggleSimDirection}
              className={`px-1.5 py-1 rounded-lg text-[10px] font-bold transition-colors flex items-center gap-1 cursor-pointer border ${
                simDirection < 0
                  ? 'bg-amber-500/20 text-amber-200 border-amber-400/50 hover:bg-amber-500/30'
                  : 'bg-slate-800 text-slate-300 border-slate-700 hover:bg-slate-700 hover:text-white'
              }`}
              title={simDirection < 0 ? 'Kierunek: wstecz (kliknij, aby zawrócić naprzód)' : 'Kierunek: naprzód (kliknij, aby cofać czas)'}
            >
              <ArrowLeftRight className="w-3 h-3" />
              <span>{simDirection < 0 ? 'Wstecz' : 'Naprzód'}</span>
            </button>
          )}

          <div
            className={`min-w-[76px] px-1.5 py-1 rounded-lg text-[10.5px] font-mono font-bold text-center border ${
              isSimulating
                ? 'bg-sky-500/20 text-sky-200 border-sky-400/50'
                : 'bg-slate-950/90 text-slate-200 border-slate-700/80'
            }`}
            title="Aktualna prędkość płynnego upływu czasu"
          >
            {formatSimSpeedPl(simSpeed, simDirection, simStepUnit)}
          </div>
        </div>

        {/* 9 stopni prędkości: 1–3 minuty, 4–6 godziny, 7–9 dni */}
        <div className="grid grid-cols-9 gap-1 px-0.5">
          {SPEED_PRESET_TICKS.map((preset) => {
            const isPresetActive =
              preset.unit === simStepUnit &&
              Math.abs(simSpeed - preset.minutesPerSec) / preset.minutesPerSec < 0.08;
            const colorClass = isPresetActive
              ? preset.unit === 'day'
                ? 'bg-amber-500/25 text-amber-200 border-amber-400/60'
                : preset.unit === 'hour'
                  ? 'bg-emerald-500/25 text-emerald-200 border-emerald-400/60'
                  : 'bg-sky-500/25 text-sky-200 border-sky-400/60'
              : preset.unit === 'day'
                ? 'bg-slate-950/70 text-amber-300/75 border-amber-500/25 hover:text-amber-200 hover:bg-slate-800/80'
                : preset.unit === 'hour'
                  ? 'bg-slate-950/70 text-emerald-300/75 border-emerald-500/25 hover:text-emerald-200 hover:bg-slate-800/80'
                  : 'bg-slate-950/70 text-slate-400 border-slate-800 hover:text-slate-200 hover:bg-slate-800/80';
            return (
              <button
                key={preset.label}
                type="button"
                onClick={() => {
                  onSimStepUnitChange?.(preset.unit);
                  if (onSimSpeedChange) {
                    onSimSpeedChange(preset.minutesPerSec);
                  } else if (isSimulating) {
                    onStartSimulation(preset.minutesPerSec);
                  }
                }}
                title={preset.title}
                className={`py-0.5 rounded text-[10.5px] font-mono font-bold transition-colors cursor-pointer border ${colorClass}`}
              >
                {preset.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Wyszukiwanie lokalizacji */}
      {!hideLocation && (
      <div className="flex flex-col gap-1 p-1.5 bg-slate-900/60 rounded-xl border border-slate-800">
        <form onSubmit={handleSearchSubmit} className="flex gap-1.5">
          <div className="relative flex-1">
            <input
              type="text"
              value={cityInput}
              onChange={(e) => setCityInput(e.target.value)}
              placeholder="Wyszukaj miasto..."
              className="w-full bg-slate-800 text-white border border-slate-700 pl-7 pr-2 py-1.5 rounded-lg text-xs focus:outline-none focus:border-sky-400 transition-colors"
            />
            <MapPin className="w-3.5 h-3.5 text-slate-400 absolute left-2 top-2" />
          </div>
          <button
            type="submit"
            disabled={isSearchingLocation}
            className="px-2.5 py-1.5 bg-sky-600 hover:bg-sky-500 text-white rounded-lg text-xs font-semibold flex items-center gap-1 transition-colors disabled:opacity-50 cursor-pointer"
          >
            <Search className="w-3 h-3" />
            <span>{isSearchingLocation ? '...' : 'Szukaj'}</span>
          </button>
        </form>

        <div className="flex items-center gap-1 flex-wrap pt-0.5">
          {/* Stała baza: Warszawa */}
          <button
            type="button"
            onClick={() => {
              setCityInput(BASE_CITY.name);
              onCitySearch(BASE_CITY.name);
              onManualCoordsChange(BASE_CITY.lat, BASE_CITY.lon);
            }}
            title={`Warszawa (${BASE_CITY.lat}°N, ${BASE_CITY.lon}°E)`}
            className={`px-1.5 py-0.5 rounded text-[10px] font-semibold transition-colors cursor-pointer border ${
              Math.abs(lat - BASE_CITY.lat) < 0.05 && Math.abs(lon - BASE_CITY.lon) < 0.05
                ? 'bg-sky-600/30 border-sky-500/60 text-sky-200'
                : 'bg-slate-800/90 border-slate-700/70 hover:bg-slate-700 text-slate-200 hover:text-white'
            }`}
          >
            {BASE_CITY.name}
          </button>

          {/* Punkty badawcze 1–7 na południku 0° (od Bieguna Północnego do Południowego) */}
          {MERIDIAN_ZERO_POINTS.map((pt) => {
            const isPtActive = Math.abs(lat - pt.lat) < 0.05 && Math.abs(lon - pt.lon) < 0.05;
            return (
              <button
                key={pt.id}
                type="button"
                onClick={() => {
                  setCityInput(pt.name);
                  onCitySearch(pt.name);
                  onManualCoordsChange(pt.lat, pt.lon);
                }}
                title={pt.hint}
                className={`min-w-[20px] px-1.5 py-0.5 rounded text-[10px] font-mono font-bold transition-colors cursor-pointer border ${
                  isPtActive
                    ? 'bg-amber-500/30 border-amber-400/80 text-amber-200'
                    : 'bg-slate-800/90 border-slate-700/70 hover:bg-slate-700 text-slate-300 hover:text-white'
                }`}
              >
                {pt.id}
              </button>
            );
          })}

          {/* Zapisane własne miasta (jeśli użytkownik dodał) */}
          {customSlots.map(
            (slot, idx) =>
              slot && (
                <div
                  key={idx}
                  onClick={() => {
                    setCityInput(slot.name);
                    onCitySearch(slot.name);
                    onManualCoordsChange(slot.lat, slot.lon);
                  }}
                  title={`${slot.name} (${slot.lat.toFixed(2)}°, ${slot.lon.toFixed(2)}°) — kliknij aby wczytać`}
                  className={`group flex items-center gap-0.5 pl-1.5 pr-1 py-0.5 rounded text-[10px] transition-colors cursor-pointer border ${
                    cityName === slot.name && Math.abs(lat - slot.lat) < 0.05
                      ? 'bg-sky-600/30 border-sky-500/60 text-sky-200'
                      : 'bg-slate-800/80 border-slate-700/60 hover:bg-slate-700 text-slate-300 hover:text-white'
                  }`}
                >
                  <span className="truncate max-w-[68px]">{slot.name}</span>
                  <button
                    type="button"
                    onClick={(e) => handleClearSlot(idx, e)}
                    title="Usuń z tej pozycji"
                    className="text-slate-500 hover:text-rose-400 transition-colors ml-0.5 cursor-pointer"
                  >
                    <X className="w-2.5 h-2.5" />
                  </button>
                </div>
              )
          )}

          {/* Kompaktowy przycisk zapisu własnego punktu */}
          <button
            type="button"
            onClick={() => handleSaveToSlot()}
            title="Zapisz bieżące miasto / współrzędne do własnej listy"
            className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-emerald-600/20 hover:bg-emerald-600/35 text-emerald-300 border border-emerald-500/40 flex items-center gap-0.5 transition-colors cursor-pointer"
          >
            <Plus className="w-2.5 h-2.5" />
          </button>
        </div>

        <div className="flex items-center justify-between pt-1 border-t border-slate-800/80 text-[10px] text-slate-400">
          <span className="font-mono">
            {Math.abs(lat).toFixed(2)}° {lat >= 0 ? 'N' : 'S'}, {Math.abs(lon).toFixed(2)}° {lon >= 0 ? 'E' : 'W'}
          </span>
          <button
            onClick={() => setShowManualCoords(!showManualCoords)}
            className="text-sky-400 hover:text-sky-300 flex items-center gap-0.5 font-medium cursor-pointer"
          >
            <span>Ręczne stopnie / minuty</span>
            {showManualCoords ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
          </button>
        </div>

        {showManualCoords && (
          <div className="mt-2 p-2.5 bg-slate-950/70 rounded-xl border border-slate-800 flex flex-col gap-2.5 text-xs">
            <div className="flex items-center gap-1.5 justify-between bg-slate-900/60 p-1.5 rounded-lg border border-slate-800/80">
              <span className="text-slate-400 font-semibold w-9 text-left">Szer:</span>
              <div className="flex items-center gap-0.5">
                <button
                  type="button"
                  onClick={() => handleManualChange(Math.max(0, latDeg - 5), latMin, latDir, lonDeg, lonMin, lonDir)}
                  className="px-1.5 h-6 bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white rounded text-[10px] font-bold cursor-pointer"
                >
                  -5
                </button>
                <button
                  type="button"
                  onClick={() => handleManualChange(Math.max(0, latDeg - 1), latMin, latDir, lonDeg, lonMin, lonDir)}
                  className="w-5 h-6 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded flex items-center justify-center font-bold text-xs cursor-pointer"
                >
                  -
                </button>
                <input
                  type="number"
                  min="0"
                  max="90"
                  value={latDeg}
                  onChange={(e) =>
                    handleManualChange(
                      Math.max(0, Math.min(90, parseInt(e.target.value) || 0)),
                      latMin,
                      latDir,
                      lonDeg,
                      lonMin,
                      lonDir
                    )
                  }
                  className="w-10 bg-slate-800 text-white text-center rounded p-1 text-xs border border-slate-700 font-mono font-bold"
                />
                <button
                  type="button"
                  onClick={() => handleManualChange(Math.min(90, latDeg + 1), latMin, latDir, lonDeg, lonMin, lonDir)}
                  className="w-5 h-6 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded flex items-center justify-center font-bold text-xs cursor-pointer"
                >
                  +
                </button>
                <button
                  type="button"
                  onClick={() => handleManualChange(Math.min(90, latDeg + 5), latMin, latDir, lonDeg, lonMin, lonDir)}
                  className="px-1.5 h-6 bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white rounded text-[10px] font-bold cursor-pointer"
                >
                  +5
                </button>
                <span className="text-slate-400 font-bold ml-0.5">°</span>
              </div>
              <div className="flex items-center gap-0.5">
                <input
                  type="number"
                  min="0"
                  max="59"
                  value={latMin}
                  onChange={(e) =>
                    handleManualChange(
                      latDeg,
                      Math.max(0, Math.min(59, parseInt(e.target.value) || 0)),
                      latDir,
                      lonDeg,
                      lonMin,
                      lonDir
                    )
                  }
                  className="w-9 bg-slate-800 text-white text-center rounded p-1 text-xs border border-slate-700 font-mono"
                />
                <span className="text-slate-400 font-bold">&apos;</span>
              </div>
              <select
                value={latDir}
                onChange={(e) =>
                  handleManualChange(
                    latDeg,
                    latMin,
                    parseInt(e.target.value),
                    lonDeg,
                    lonMin,
                    lonDir
                  )
                }
                className="bg-slate-800 text-white font-bold rounded p-1 text-xs border border-slate-700 cursor-pointer"
              >
                <option value="1">N</option>
                <option value="-1">S</option>
              </select>
            </div>

            <div className="flex items-center gap-1.5 justify-between bg-slate-900/60 p-1.5 rounded-lg border border-slate-800/80">
              <span className="text-slate-400 font-semibold w-9 text-left">Dł:</span>
              <div className="flex items-center gap-0.5">
                <button
                  type="button"
                  onClick={() => handleManualChange(latDeg, latMin, latDir, Math.max(0, lonDeg - 5), lonMin, lonDir)}
                  className="px-1.5 h-6 bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white rounded text-[10px] font-bold cursor-pointer"
                >
                  -5
                </button>
                <button
                  type="button"
                  onClick={() => handleManualChange(latDeg, latMin, latDir, Math.max(0, lonDeg - 1), lonMin, lonDir)}
                  className="w-5 h-6 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded flex items-center justify-center font-bold text-xs cursor-pointer"
                >
                  -
                </button>
                <input
                  type="number"
                  min="0"
                  max="180"
                  value={lonDeg}
                  onChange={(e) =>
                    handleManualChange(
                      latDeg,
                      latMin,
                      latDir,
                      Math.max(0, Math.min(180, parseInt(e.target.value) || 0)),
                      lonMin,
                      lonDir
                    )
                  }
                  className="w-10 bg-slate-800 text-white text-center rounded p-1 text-xs border border-slate-700 font-mono font-bold"
                />
                <button
                  type="button"
                  onClick={() => handleManualChange(latDeg, latMin, latDir, Math.min(180, lonDeg + 1), lonMin, lonDir)}
                  className="w-5 h-6 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded flex items-center justify-center font-bold text-xs cursor-pointer"
                >
                  +
                </button>
                <button
                  type="button"
                  onClick={() => handleManualChange(latDeg, latMin, latDir, Math.min(180, lonDeg + 5), lonMin, lonDir)}
                  className="px-1.5 h-6 bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white rounded text-[10px] font-bold cursor-pointer"
                >
                  +5
                </button>
                <span className="text-slate-400 font-bold ml-0.5">°</span>
              </div>
              <div className="flex items-center gap-0.5">
                <input
                  type="number"
                  min="0"
                  max="59"
                  value={lonMin}
                  onChange={(e) =>
                    handleManualChange(
                      latDeg,
                      latMin,
                      latDir,
                      lonDeg,
                      Math.max(0, Math.min(59, parseInt(e.target.value) || 0)),
                      lonDir
                    )
                  }
                  className="w-9 bg-slate-800 text-white text-center rounded p-1 text-xs border border-slate-700 font-mono"
                />
                <span className="text-slate-400 font-bold">&apos;</span>
              </div>
              <select
                value={lonDir}
                onChange={(e) =>
                  handleManualChange(
                    latDeg,
                    latMin,
                    latDir,
                    lonDeg,
                    lonMin,
                    parseInt(e.target.value)
                  )
                }
                className="bg-slate-800 text-white font-bold rounded p-1 text-xs border border-slate-700 cursor-pointer"
              >
                <option value="1">E</option>
                <option value="-1">W</option>
              </select>
            </div>
          </div>
        )}
      </div>
      )}

      {/* Numerologia (gdy nie przeniesiona na sam dół panelu bocznego) */}
      {!hideNumerology && numerology && (
        <>
          <div className="grid grid-cols-3 gap-1.5 p-1 bg-violet-500/5 rounded-lg border border-violet-500/20">
            <div
              onClick={() => setShowArchetypeModal(!showArchetypeModal)}
              className="bg-slate-900/60 hover:bg-slate-900 py-1 px-1 rounded border border-slate-800 text-center cursor-pointer transition-colors"
              title="Wibracja Daty"
            >
              <div className="text-[8px] text-slate-400 uppercase tracking-tight">Wibracja Daty</div>
              <div className="font-mono text-[11px] font-bold text-violet-400 leading-tight">
                {numerology.dateSum}/{numerology.dateReduced}
              </div>
            </div>
            <div
              onClick={() => setShowArchetypeModal(!showArchetypeModal)}
              className="bg-slate-900/60 hover:bg-slate-900 py-1 px-1 rounded border border-slate-800 text-center cursor-pointer transition-colors"
              title="Wibracja Czasu"
            >
              <div className="text-[8px] text-slate-400 uppercase tracking-tight">Wibracja Czasu</div>
              <div className="font-mono text-[11px] font-bold text-violet-400 leading-tight">
                {numerology.timeSum}/{numerology.timeReduced}
              </div>
            </div>
            <div
              onClick={() => setShowArchetypeModal(!showArchetypeModal)}
              className="bg-slate-900/60 hover:bg-slate-900 py-1 px-1 rounded border border-violet-500/40 text-center cursor-pointer transition-colors"
              title="Portal Dnia"
            >
              <div className="text-[8px] text-violet-300 uppercase tracking-tight">Portal Dnia</div>
              <div className="font-mono text-[11px] font-bold text-violet-300 leading-tight">
                {numerology.portalSum}/{numerology.portalReduced}
              </div>
            </div>
          </div>

          {showArchetypeModal && (
            <div className="p-3 bg-violet-950/40 border border-violet-500/30 rounded-xl text-xs flex flex-col gap-1.5 animate-fadeIn">
              <div className="flex items-center justify-between">
                <span className="font-bold text-violet-200">{numerology.archetype}</span>
                <button
                  onClick={() => setShowArchetypeModal(false)}
                  className="text-slate-400 hover:text-white text-[11px] cursor-pointer"
                >
                  ✕
                </button>
              </div>
              <p className="text-slate-300 text-[11px] leading-relaxed m-0">{numerology.description}</p>
            </div>
          )}
        </>
      )}
    </div>
  );
};
