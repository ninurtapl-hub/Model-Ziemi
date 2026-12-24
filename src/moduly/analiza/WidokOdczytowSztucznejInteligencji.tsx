import React, { useState } from 'react';
import { CalculationResult, reduceNumerology } from '../../narzedzia/rachubaKosmogramu';
import {
  Sparkles,
  Compass,
  Home,
  GitMerge,
  Hash,
  Copy,
  Check,
  AlertCircle,
  Send,
  RefreshCw,
} from 'lucide-react';

interface AIAnalysisViewProps {
  calcData: CalculationResult;
  dateStr: string;
  timeStr: string;
  cityName: string;
  lat: number;
  lon: number;
}

type ReportCategory = 'interpretacja' | 'domy' | 'aspekty' | 'numerologia';

const TEN_MAIN_PLANETS = new Set([
  'Sun',
  'Moon',
  'Mercury',
  'Venus',
  'Mars',
  'Jupiter',
  'Saturn',
  'Uranus',
  'Neptune',
  'Pluto',
]);

const ELEMENT_LABELS_PL: Record<string, string> = {
  fire: 'Ogień',
  earth: 'Ziemia',
  air: 'Powietrze',
  water: 'Woda',
};

const MODALITY_LABELS_PL: Record<string, string> = {
  cardinal: 'Kardynalna',
  fixed: 'Stała',
  mutable: 'Zmienna',
};

function sumDigitsOfString(s: string): number {
  return s
    .replace(/\D/g, '')
    .split('')
    .reduce((acc, ch) => acc + (parseInt(ch, 10) || 0), 0);
}

function renderFormattedLine(line: string, idx: number): React.ReactNode {
  const trimmed = line.trim();
  if (!trimmed) {
    return <div key={idx} className="h-2" />;
  }

  const formatInlineBold = (text: string): React.ReactNode[] => {
    const parts = text.split(/(\*\*[^*]+\*\*)/g);
    return parts.map((part, i) => {
      if (part.startsWith('**') && part.endsWith('**')) {
        return (
          <strong key={i} className="text-white font-semibold">
            {part.slice(2, -2)}
          </strong>
        );
      }
      return <React.Fragment key={i}>{part}</React.Fragment>;
    });
  };

  if (trimmed.startsWith('#### ')) {
    return (
      <h5 key={idx} className="text-xs font-bold text-sky-300 mt-3 mb-1">
        {formatInlineBold(trimmed.slice(5))}
      </h5>
    );
  }
  if (trimmed.startsWith('### ')) {
    return (
      <h4
        key={idx}
        className="text-sm font-bold text-violet-300 mt-4 mb-1.5 pb-1 border-b border-slate-800/80"
      >
        {formatInlineBold(trimmed.slice(4))}
      </h4>
    );
  }
  if (trimmed.startsWith('## ') || trimmed.startsWith('# ')) {
    const content = trimmed.replace(/^#+\s*/, '');
    return (
      <h3
        key={idx}
        className="text-sm sm:text-base font-extrabold text-white mt-4 mb-2 pb-1 border-b border-violet-500/30"
      >
        {formatInlineBold(content)}
      </h3>
    );
  }
  if (trimmed.startsWith('- ') || trimmed.startsWith('* ')) {
    return (
      <div key={idx} className="flex items-start gap-2 pl-1 py-0.5 text-slate-200 leading-relaxed">
        <span className="text-violet-400 font-bold mt-0.5 shrink-0">•</span>
        <span>{formatInlineBold(trimmed.slice(2))}</span>
      </div>
    );
  }
  const numberedMatch = trimmed.match(/^(\d+)\.\s+(.*)$/);
  if (numberedMatch) {
    return (
      <div key={idx} className="flex items-start gap-2 pl-1 py-0.5 text-slate-200 leading-relaxed">
        <span className="text-sky-400 font-mono font-bold shrink-0">{numberedMatch[1]}.</span>
        <span>{formatInlineBold(numberedMatch[2])}</span>
      </div>
    );
  }

  return (
    <p key={idx} className="text-slate-200 leading-relaxed m-0 py-0.5">
      {formatInlineBold(trimmed)}
    </p>
  );
}

export const AIAnalysisView: React.FC<AIAnalysisViewProps> = ({
  calcData,
  dateStr,
  timeStr,
  cityName,
  lat,
  lon,
}) => {
  const [loading, setLoading] = useState(false);
  const [reportType, setReportType] = useState<ReportCategory>('interpretacja');
  const [resultText, setResultText] = useState<string>('');
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [customQuestion, setCustomQuestion] = useState<string>('');
  const [copied, setCopied] = useState(false);
  const [showArchetypeDetails, setShowArchetypeDetails] = useState(false);

  const buildContextPrompt = () => {
    const [yearPart = '', monthPart = '', dayPart = ''] = dateStr.split('-');
    const [hourPart = '', minPart = ''] = timeStr.split(':');

    const daySum = sumDigitsOfString(dayPart);
    const dayRed = reduceNumerology(daySum);
    const monthSum = sumDigitsOfString(monthPart);
    const monthRed = reduceNumerology(monthSum);
    const yearSum = sumDigitsOfString(yearPart);
    const yearRed = reduceNumerology(yearSum);

    let ctx = `[DANE KOSMOGRAMU I DATY URODZENIA]\n`;
    ctx += `Miejsce: ${cityName} (${Math.abs(lat).toFixed(2)}° ${lat >= 0 ? 'płn.' : 'płd.'}, ${Math.abs(lon).toFixed(2)}° ${lon >= 0 ? 'wsch.' : 'zach.'})\n`;
    ctx += `Data: ${dayPart}.${monthPart}.${yearPart} (RRRR-MM-DD: ${dateStr})\n`;
    ctx += `Godzina lokalna: ${hourPart}:${minPart}\n\n`;

    ctx += `[DOKŁADNE WYLICZENIA NUMEROLOGICZNE Z DATY I GODZINY]:\n`;
    ctx += `- Dzień urodzenia: ${dayPart} (suma cyfr: ${daySum}, po redukcji: ${dayRed})\n`;
    ctx += `- Miesiąc urodzenia: ${monthPart} (suma cyfr: ${monthSum}, po redukcji: ${monthRed})\n`;
    ctx += `- Rok urodzenia: ${yearPart} (suma cyfr: ${yearSum}, po redukcji: ${yearRed})\n`;
    ctx += `- Droga Życia z pełnej daty (${dayPart}.${monthPart}.${yearPart}): suma wszystkich cyfr daty = ${calcData.numerology.dateSum}, główna wibracja Drogi Życia = ${calcData.numerology.dateReduced}\n`;
    ctx += `- Wibracja godziny (${timeStr}): suma cyfr = ${calcData.numerology.timeSum}, po redukcji = ${calcData.numerology.timeReduced}\n`;
    ctx += `- Łączna wibracja daty i godziny: suma całkowita = ${calcData.numerology.portalSum}, po redukcji = ${calcData.numerology.portalReduced} (${calcData.numerology.archetype})\n\n`;

    ctx += `[ROZKŁAD ŻYWIOŁÓW I JAKOŚCI]:\n`;
    ctx += `- Żywioły: Ogień ${calcData.elements.fire}, Ziemia ${calcData.elements.earth}, Powietrze ${calcData.elements.air}, Woda ${calcData.elements.water} (przewaga: ${ELEMENT_LABELS_PL[calcData.elements.dominant] || calcData.elements.dominant})\n`;
    ctx += `- Jakości: Kardynalna ${calcData.modalities.cardinal}, Stała ${calcData.modalities.fixed}, Zmienna ${calcData.modalities.mutable} (przewaga: ${MODALITY_LABELS_PL[calcData.modalities.dominant] || calcData.modalities.dominant})\n\n`;

    ctx += `[WIERZCHOŁKI 12 DOMÓW ASTROLOGICZNYCH]:\n`;
    calcData.cusps.forEach((c) => {
      const planetsInHouse = calcData.positions
        .filter((p) => TEN_MAIN_PLANETS.has(p.id) && p.house === c.house)
        .map((p) => `${p.name} (${p.degInSign}° ${p.sign.name}${p.isRetro ? ', ruch wsteczny' : ''})`);
      const axisLabel =
        c.house === 1
          ? ' [Ascendent – Wschód]'
          : c.house === 4
          ? ' [Dół Nieba – IC]'
          : c.house === 7
          ? ' [Descendent – Zachód]'
          : c.house === 10
          ? ' [Górowanie – MC]'
          : '';
      ctx += `- Dom ${c.house}${axisLabel}: ${c.degInSign.toString().padStart(2, '0')}° ${c.sign.name} ${c.minInSign.toString().padStart(2, '0')}' | Planety w tym domu: ${
        planetsInHouse.length > 0 ? planetsInHouse.join(', ') : 'brak'
      }\n`;
    });
    ctx += `\n`;

    ctx += `[POZYCJE 10 GŁÓWNYCH PLANET]:\n`;
    calcData.positions
      .filter((p) => TEN_MAIN_PLANETS.has(p.id))
      .forEach((p) => {
        ctx += `- ${p.name}: ${p.degInSign.toString().padStart(2, '0')}° ${p.sign.name} ${p.minInSign.toString().padStart(2, '0')}'${p.isRetro ? ' (ruch wsteczny)' : ''} – Dom ${p.house}\n`;
      });
    ctx += `\n`;

    ctx += `[DODATKOWE PUNKTY I OSIE]:\n`;
    calcData.positions
      .filter((p) => !TEN_MAIN_PLANETS.has(p.id))
      .forEach((p) => {
        ctx += `- ${p.name}: ${p.degInSign.toString().padStart(2, '0')}° ${p.sign.name} ${p.minInSign.toString().padStart(2, '0')}' – Dom ${p.house}\n`;
      });
    ctx += `\n`;

    const mainAspects = calcData.aspects.filter(
      (a) => TEN_MAIN_PLANETS.has(a.p1.id) && TEN_MAIN_PLANETS.has(a.p2.id)
    );
    ctx += `[ASPEKTY POMIĘDZY 10 GŁÓWNYMI PLANETAMI (od najściślejszych)]:\n`;
    if (mainAspects.length === 0) {
      ctx += `- Brak głównych aspektów w przyjętym zakresie.\n`;
    } else {
      mainAspects.forEach((a) => {
        ctx += `- ${a.p1.name} – ${a.aspect.name} (${a.aspect.angle}°) – ${a.p2.name} | odchylenie: ${a.orbExact.toFixed(2)}°${a.isIgnition ? ' [bardzo ścisły]' : ''}\n`;
      });
    }

    if (calcData.patterns.length > 0) {
      ctx += `\n[UKŁADY WIELOKĄTNE I SKUPISKA PLANET]:\n`;
      calcData.patterns.forEach((pat) => {
        ctx += `- ${pat.name}: ${pat.description}\n`;
      });
    }

    return ctx;
  };

  const handleGenerate = async (typeToUse: ReportCategory = reportType) => {
    setLoading(true);
    setErrorMsg('');
    setResultText('');
    setReportType(typeToUse);

    const payload = {
      type: typeToUse,
      context: buildContextPrompt(),
      question: customQuestion.trim() || undefined,
    };

    try {
      const res = await fetch('/api/gemini/analyze-stream', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const errorData = await res.json().catch(() => ({}));
        throw new Error(errorData.error || `Błąd serwera (${res.status})`);
      }

      if (!res.body) {
        const fallbackRes = await fetch('/api/gemini/analyze', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        const data = await fallbackRes.json();
        if (!fallbackRes.ok) {
          throw new Error(data.error || 'Nie udało się wygenerować analizy.');
        }
        setResultText(data.text || '');
        return;
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      let accumulated = '';

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });

        const events = buffer.split('\n\n');
        buffer = events.pop() || '';

        for (const evt of events) {
          const line = evt
            .split('\n')
            .find((l) => l.startsWith('data: '));
          if (!line) continue;
          try {
            const parsed = JSON.parse(line.slice(6));
            if (parsed.error) {
              throw new Error(parsed.error);
            }
            if (parsed.chunk) {
              accumulated += parsed.chunk;
              setResultText(accumulated);
            }
          } catch (innerErr: any) {
            if (innerErr?.message && !innerErr.message.includes('JSON')) {
              throw innerErr;
            }
          }
        }
      }
    } catch (err: any) {
      console.error('Błąd generowania analizy:', err);
      setErrorMsg(err?.message || 'Nie udało się wygenerować analizy.');
    } finally {
      setLoading(false);
    }
  };

  const handleCopy = () => {
    if (!resultText) return;
    navigator.clipboard.writeText(resultText);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const reportButtons: {
    id: ReportCategory;
    title: string;
    subtitle: string;
    icon: React.ReactNode;
    activeClass: string;
    idleClass: string;
  }[] = [
    {
      id: 'interpretacja',
      title: 'Interpretacja kosmogramu',
      subtitle: 'Pełna synteza Słońca, Księżyca, Ascendentu i planet',
      icon: <Compass className="w-4 h-4 text-violet-300 shrink-0" />,
      activeClass:
        'bg-violet-600/30 border-violet-400 text-white shadow-lg shadow-violet-950/40',
      idleClass:
        'bg-slate-900/90 hover:bg-slate-800/90 border-violet-500/30 text-slate-200',
    },
    {
      id: 'domy',
      title: 'Domy astrologiczne',
      subtitle: 'Odczyt wszystkich 12 domów, osi i obsady sektorów',
      icon: <Home className="w-4 h-4 text-sky-300 shrink-0" />,
      activeClass:
        'bg-sky-600/30 border-sky-400 text-white shadow-lg shadow-sky-950/40',
      idleClass:
        'bg-slate-900/90 hover:bg-slate-800/90 border-sky-500/30 text-slate-200',
    },
    {
      id: 'aspekty',
      title: 'Aspekty planetarne',
      subtitle: 'Relacje kątowe pomiędzy 10 planetami i główne układy',
      icon: <GitMerge className="w-4 h-4 text-emerald-300 shrink-0" />,
      activeClass:
        'bg-emerald-600/30 border-emerald-400 text-white shadow-lg shadow-emerald-950/40',
      idleClass:
        'bg-slate-900/90 hover:bg-slate-800/90 border-emerald-500/30 text-slate-200',
    },
    {
      id: 'numerologia',
      title: 'Odczyt numerologiczny z daty urodzenia',
      subtitle: 'Droga Życia, dzień, miesiąc, rok i wibracja godziny',
      icon: <Hash className="w-4 h-4 text-amber-300 shrink-0" />,
      activeClass:
        'bg-amber-600/30 border-amber-400 text-white shadow-lg shadow-amber-950/40',
      idleClass:
        'bg-slate-900/90 hover:bg-slate-800/90 border-amber-500/30 text-slate-200',
    },
  ];

  const activeTitle =
    reportButtons.find((b) => b.id === reportType)?.title || 'Analiza kosmogramu';

  return (
    <div className="flex flex-col gap-4 text-xs w-full">
      <div className="p-3.5 bg-gradient-to-r from-violet-950/40 via-slate-900 to-slate-900 border border-violet-500/30 rounded-2xl flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <Sparkles className="w-4 h-4 text-violet-400" />
            <h3 className="font-bold text-white text-sm">Analiza Kosmogramu i Numerologii</h3>
          </div>
          <p className="text-slate-300 text-xs leading-relaxed m-0">
            Wybierz jeden z czterech zakresów poniżej, aby wygenerować szczegółowy odczyt dla ustawionej daty, godziny i lokalizacji.
          </p>
        </div>
        <div className="text-[11px] font-mono text-slate-300 bg-slate-950/80 border border-slate-800 px-2.5 py-1.5 rounded-lg shrink-0">
          {cityName} • {dateStr} {timeStr}
        </div>
      </div>

      {/* Kafelki numerologii: Wibracja Daty, Wibracja Czasu, Portal Dnia */}
      <div className="flex flex-col gap-2">
        <div className="grid grid-cols-3 gap-2 p-1.5 bg-violet-500/5 rounded-xl border border-violet-500/25">
          <button
            type="button"
            onClick={() => setShowArchetypeDetails((v) => !v)}
            className="bg-slate-900/75 hover:bg-slate-900 py-2 px-2 rounded-lg border border-slate-800 hover:border-violet-500/40 text-center cursor-pointer transition-colors"
            title="Kliknij, aby pokazać lub ukryć opis wibracji numerologicznej"
          >
            <div className="text-[10px] text-slate-400 uppercase tracking-tight leading-none">
              Wibracja Daty
            </div>
            <div className="font-mono tabular-nums text-sm font-bold text-violet-400 leading-tight mt-1">
              {calcData.numerology.dateSum}/{calcData.numerology.dateReduced}
            </div>
          </button>

          <button
            type="button"
            onClick={() => setShowArchetypeDetails((v) => !v)}
            className="bg-slate-900/75 hover:bg-slate-900 py-2 px-2 rounded-lg border border-slate-800 hover:border-violet-500/40 text-center cursor-pointer transition-colors"
            title="Kliknij, aby pokazać lub ukryć opis wibracji numerologicznej"
          >
            <div className="text-[10px] text-slate-400 uppercase tracking-tight leading-none">
              Wibracja Czasu
            </div>
            <div className="font-mono tabular-nums text-sm font-bold text-violet-400 leading-tight mt-1">
              {calcData.numerology.timeSum}/{calcData.numerology.timeReduced}
            </div>
          </button>

          <button
            type="button"
            onClick={() => setShowArchetypeDetails((v) => !v)}
            className="bg-slate-900/75 hover:bg-slate-900 py-2 px-2 rounded-lg border border-violet-500/40 hover:border-violet-400/70 text-center cursor-pointer transition-colors"
            title="Kliknij, aby pokazać lub ukryć opis portalu dnia"
          >
            <div className="text-[10px] text-violet-300 uppercase tracking-tight leading-none">
              Portal Dnia
            </div>
            <div className="font-mono tabular-nums text-sm font-bold text-violet-300 leading-tight mt-1">
              {calcData.numerology.portalSum}/{calcData.numerology.portalReduced}
            </div>
          </button>
        </div>

        {showArchetypeDetails && (
          <div className="p-3 bg-violet-950/40 border border-violet-500/30 rounded-xl text-xs flex flex-col gap-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="font-bold text-violet-200">{calcData.numerology.archetype}</span>
              <button
                type="button"
                onClick={() => setShowArchetypeDetails(false)}
                className="text-slate-400 hover:text-white text-xs cursor-pointer px-1"
                title="Zwiń opis archetypu"
              >
                ✕
              </button>
            </div>
            <p className="text-slate-300 text-xs leading-relaxed m-0">
              {calcData.numerology.description}
            </p>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        {reportButtons.map((btn) => {
          const isActive = reportType === btn.id && (loading || Boolean(resultText));
          return (
            <button
              key={btn.id}
              type="button"
              onClick={() => handleGenerate(btn.id)}
              disabled={loading}
              className={`p-3.5 rounded-xl border text-left flex items-start gap-3 transition-all disabled:opacity-55 cursor-pointer ${
                isActive ? btn.activeClass : btn.idleClass
              }`}
            >
              <div className="p-2 rounded-lg bg-slate-950/80 border border-slate-800 shrink-0 mt-0.5">
                {btn.icon}
              </div>
              <div className="min-w-0">
                <div className="font-bold text-xs sm:text-sm text-white leading-snug">
                  {btn.title}
                </div>
                <div className="text-[11px] text-slate-400 mt-0.5 leading-snug">
                  {btn.subtitle}
                </div>
              </div>
            </button>
          );
        })}
      </div>

      <div className="p-3 bg-slate-900/60 border border-slate-800 rounded-xl flex flex-col gap-2">
        <label className="text-[11px] font-semibold text-slate-300">
          Dodatkowe pytanie do wybranego odczytu (opcjonalnie):
        </label>
        <div className="flex gap-2">
          <input
            type="text"
            value={customQuestion}
            onChange={(e) => setCustomQuestion(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !loading) handleGenerate(reportType);
            }}
            placeholder="np. Na co zwrócić szczególną uwagę w pracy lub relacjach?"
            className="flex-1 bg-slate-950 text-white text-xs px-3 py-2 rounded-lg border border-slate-700 focus:outline-none focus:border-violet-400 placeholder:text-slate-500"
          />
          <button
            type="button"
            onClick={() => handleGenerate(reportType)}
            disabled={loading}
            className="px-3.5 py-2 bg-violet-600 hover:bg-violet-500 text-white rounded-lg font-bold flex items-center gap-1.5 transition-colors disabled:opacity-50 cursor-pointer shrink-0"
            title="Generuj z pytaniem"
          >
            <Send className="w-3.5 h-3.5" />
            <span>Generuj</span>
          </button>
        </div>
      </div>

      {loading && !resultText && (
        <div className="p-6 bg-slate-950/80 border border-violet-500/40 rounded-2xl flex flex-col items-center justify-center gap-3 text-center">
          <RefreshCw className="w-6 h-6 text-violet-400 animate-spin" />
          <div>
            <div className="text-violet-300 font-semibold text-xs">
              Trwa generowanie odczytu: {activeTitle}...
            </div>
            <div className="text-slate-400 text-[11px] mt-1">
              Przetwarzanie pozycji planet, wierzchołków domów, aspektów i liczb daty urodzenia
            </div>
          </div>
        </div>
      )}

      {errorMsg && (
        <div className="p-3.5 bg-rose-950/40 border border-rose-500/40 rounded-xl text-rose-300 flex items-start gap-2.5">
          <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
          <div>
            <span className="font-bold text-xs block">Błąd generowania odczytu:</span>
            <span className="text-[11px] leading-relaxed text-rose-200">{errorMsg}</span>
          </div>
        </div>
      )}

      {resultText && (
        <div className="relative p-4 sm:p-5 bg-slate-950/90 border border-slate-800 rounded-2xl flex flex-col gap-3 shadow-xl">
          <div className="flex items-center justify-between pb-2.5 border-b border-slate-800">
            <span className="text-xs font-bold text-violet-300 uppercase tracking-wider flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-violet-400" />
              <span>{activeTitle}</span>
              {loading && (
                <RefreshCw className="w-3 h-3 text-violet-400 animate-spin ml-1" />
              )}
            </span>
            <button
              type="button"
              onClick={handleCopy}
              className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-[11px] flex items-center gap-1.5 transition-colors cursor-pointer"
              title="Kopiuj treść odczytu"
            >
              {copied ? (
                <Check className="w-3.5 h-3.5 text-emerald-400" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
              <span>{copied ? 'Skopiowano' : 'Kopiuj tekst'}</span>
            </button>
          </div>
          <div className="text-xs sm:text-[13px] font-sans">
            {resultText.split('\n').map((line, idx) => renderFormattedLine(line, idx))}
          </div>
        </div>
      )}
    </div>
  );
};
