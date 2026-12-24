import React, { useState, useMemo } from 'react';
import { HDCenterId } from './typyProjektuCzlowieka';
import {
  calculateHumanDesign,
  GATES_DATABASE,
} from './obliczeniaProjektuCzlowieka';
import {
  Sparkles,
  Zap,
  Flame,
  Layers,
  Info,
  Copy,
  Check,
  Loader2,
} from 'lucide-react';

interface HumanDesignViewProps {
  birthDate: Date;
  lat: number;
  lon: number;
  cityName: string;
}

const CIRCUIT_LABELS_PL: Record<string, string> = {
  Individual: 'Indywidualny',
  Tribal: 'Plemienny',
  Collective: 'Kolektywny',
};

const CHANNEL_PATHS: Record<string, string> = {
  '64-47': 'M 255,95 L 255,140',
  '61-24': 'M 270,95 L 270,140',
  '63-4': 'M 285,95 L 285,140',
  '17-62': 'M 255,190 L 255,235',
  '43-23': 'M 270,190 L 270,235',
  '11-56': 'M 285,190 L 285,235',
  '7-31': 'M 255,305 L 255,365',
  '1-8': 'M 270,305 L 270,365',
  '13-33': 'M 285,305 L 285,365',
  '10-20': 'M 240,305 C 220,330 220,370 240,385',
  '20-34': 'M 245,305 C 190,360 190,460 240,510',
  '20-57': 'M 235,295 C 170,340 160,400 160,460',
  '16-48': 'M 240,285 C 140,320 135,380 145,465',
  '21-45': 'M 305,285 C 345,310 365,360 365,410',
  '36-35': 'M 305,275 C 410,310 420,380 405,465',
  '22-12': 'M 300,295 C 375,340 390,400 390,460',
  '25-51': 'M 300,385 L 345,415',
  '10-34': 'M 255,420 C 245,450 245,470 255,490',
  '10-57': 'M 240,410 C 200,430 185,455 175,470',
  '2-14': 'M 270,435 L 270,490',
  '15-5': 'M 260,430 L 260,490',
  '46-29': 'M 280,430 L 280,490',
  '26-44': 'M 345,435 C 290,460 210,460 175,475',
  '40-37': 'M 370,445 C 380,455 385,465 390,475',
  '34-57': 'M 180,495 L 240,510',
  '27-50': 'M 180,515 L 240,530',
  '59-6': 'M 300,520 L 360,505',
  '42-53': 'M 255,555 L 255,635',
  '3-60': 'M 270,555 L 270,635',
  '9-52': 'M 285,555 L 285,635',
  '18-58': 'M 145,525 C 135,570 170,625 240,655',
  '28-38': 'M 160,525 C 160,575 190,625 245,665',
  '32-54': 'M 175,525 C 185,575 210,625 250,675',
  '49-19': 'M 395,525 C 405,570 370,625 300,655',
  '55-39': 'M 380,525 C 380,575 350,625 295,665',
  '30-41': 'M 365,525 C 355,575 330,625 290,675',
};

export const HumanDesignView: React.FC<HumanDesignViewProps> = ({
  birthDate,
  lat,
  lon,
  cityName,
}) => {
  const [selectedCenter, setSelectedCenter] = useState<HDCenterId | null>(null);
  const [selectedGate, setSelectedGate] = useState<number | null>(null);
  const [selectedChannel, setSelectedChannel] = useState<string | null>(null);
  const [activeSideTab, setActiveSideTab] = useState<'overview' | 'centers' | 'activations' | 'ai'>('overview');

  const [aiLoading, setAiLoading] = useState(false);
  const [aiText, setAiText] = useState<string>('');
  const [aiError, setAiError] = useState<string>('');
  const [aiQuestion, setAiQuestion] = useState<string>('');
  const [copied, setCopied] = useState(false);

  const hd = useMemo(() => {
    return calculateHumanDesign(birthDate, lat, lon);
  }, [birthDate, lat, lon]);

  const designDateStr = useMemo(() => {
    const d = hd.designDate;
    return `${d.getUTCFullYear()}-${(d.getUTCMonth() + 1).toString().padStart(2, '0')}-${d.getUTCDate().toString().padStart(2, '0')} ${d.getUTCHours().toString().padStart(2, '0')}:${d.getUTCMinutes().toString().padStart(2, '0')} UTC`;
  }, [hd.designDate]);

  const handleGenerateAi = async () => {
    setAiLoading(true);
    setAiError('');
    setAiText('');
    try {
      let promptContext = `[PROJEKT CZŁOWIEKA - METRYKA OSOBOWOŚCI I CIAŁA]\n`;
      promptContext += `Lokalizacja: ${cityName} (szer: ${lat.toFixed(2)}, dł: ${lon.toFixed(2)})\n`;
      promptContext += `Data narodzin: ${birthDate.toISOString().replace('T', ' ').slice(0, 16)} UTC\n`;
      promptContext += `Data Projektu (Ciała): ${designDateStr}\n\n`;
      promptContext += `[TYP ENERGETYCZNY I STRUKTURA]:\n`;
      promptContext += `- Typ: ${hd.typePl} (${hd.type})\n`;
      promptContext += `- Strategia: ${hd.strategyPl}\n`;
      promptContext += `- Autorytet: ${hd.authorityPl}\n`;
      promptContext += `- Profil: ${hd.profile} - ${hd.profileNamePl}\n`;
      promptContext += `- Definicja: ${hd.definitionPl}\n`;
      promptContext += `- Krzyż Wcielenia: ${hd.incarnationCrossPl}\n`;
      const activeChannelsList = hd.channels.filter((c) => c.isFullyActive);
      if (activeChannelsList.length > 0) {
        promptContext += `- Aktywne kanały (${activeChannelsList.length}): ${activeChannelsList
          .map((c) => `${c.id} (${c.namePl})`)
          .join(', ')}\n`;
      }
      promptContext += `- Główne bramy Osobowości: ${hd.personalityActivations
        .slice(0, 4)
        .map((a) => `${a.planetName} ${a.gate}.${a.line}`)
        .join(', ')}\n`;
      promptContext += `- Główne bramy Projektu (Ciała): ${hd.designActivations
        .slice(0, 4)
        .map((a) => `${a.planetName} ${a.gate}.${a.line}`)
        .join(', ')}\n\n`;

      const res = await fetch('/api/gemini/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: 'humandesign',
          context: promptContext,
          question: aiQuestion.trim() || undefined,
        }),
      });
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || `Błąd serwera (${res.status})`);
      }
      const data = await res.json();
      setAiText(data.text || 'Otrzymano pustą odpowiedź.');
    } catch (err: any) {
      setAiError(err.message || 'Błąd połączenia z modułem analizy.');
    } finally {
      setAiLoading(false);
    }
  };

  const handleCopy = () => {
    if (!aiText) return;
    navigator.clipboard.writeText(aiText);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const centerDetail = selectedCenter ? hd.centers[selectedCenter] : null;
  const gateDetail = selectedGate ? GATES_DATABASE[selectedGate] : null;
  const channelDetail = selectedChannel ? hd.channels.find((ch) => ch.id === selectedChannel) : null;

  return (
    <div className="w-full h-full flex flex-col bg-[#05070a] text-slate-100 overflow-hidden select-none">
      <div className="px-4 py-3 border-b border-slate-800/80 bg-slate-950/80 backdrop-blur-md flex flex-wrap items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-tr from-amber-500/20 via-sky-500/20 to-red-500/20 border border-amber-500/30 flex items-center justify-center text-amber-300">
            <Zap className="w-4 h-4" />
          </div>
          <div>
            <h1 className="text-sm sm:text-base font-bold text-white tracking-tight flex items-center gap-2">
              <span>Projekt Człowieka — Wykres Centrów</span>
              <span className="text-xs px-2 py-0.5 rounded bg-sky-950/70 border border-sky-500/30 text-sky-300 font-mono">
                {hd.typePl}
              </span>
              <span className="text-xs px-2 py-0.5 rounded bg-amber-950/70 border border-amber-500/30 text-amber-300 font-mono">
                {hd.profile}
              </span>
            </h1>
            <p className="text-[11px] text-slate-400">
              Synteza Astrologii, I Czing (64 Bramy) i 9 Centrów Energetycznych
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:flex sm:items-center gap-2 py-1 w-full lg:w-auto">
          <div className="px-2.5 py-1 bg-slate-900/90 border border-slate-800 rounded-lg text-left">
            <span className="text-[9px] uppercase tracking-wider text-slate-400 block font-semibold">Strategia</span>
            <span className="text-xs font-semibold text-sky-300 sm:truncate sm:max-w-[200px] block leading-snug" title={hd.strategyPl}>
              {hd.strategyPl}
            </span>
          </div>
          <div className="px-2.5 py-1 bg-slate-900/90 border border-slate-800 rounded-lg text-left">
            <span className="text-[9px] uppercase tracking-wider text-slate-400 block font-semibold">Autorytet</span>
            <span className="text-xs font-semibold text-amber-300 sm:truncate sm:max-w-[190px] block leading-snug" title={hd.authorityPl}>
              {hd.authorityPl}
            </span>
          </div>
        </div>
      </div>

      <div className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-y-auto lg:overflow-hidden overscroll-contain">
        {/* Lewa kolumna (Ciało), Środek (Wykres), Prawa kolumna (Osobowość) */}
        <div className="shrink-0 lg:shrink lg:flex-1 flex flex-col md:flex-row items-center justify-start md:justify-center p-2 sm:p-4 bg-[radial-gradient(ellipse_at_center,_#0f172a_0%,_#05070a_100%)] lg:overflow-y-auto">
          {/* Projekt (Ciało) */}
          <div className="w-full md:w-44 shrink-0 flex flex-col gap-1 p-2 bg-slate-950/60 border border-rose-950/50 rounded-xl mb-3 md:mb-0 shadow-lg">
            <div className="flex items-center justify-between pb-1.5 mb-1 border-b border-rose-900/30">
              <span className="text-[11px] font-bold text-rose-400 uppercase tracking-wide flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-rose-500"></span>
                Projekt (Ciało)
              </span>
              <span className="text-[9px] font-mono text-rose-400/70">88° przed</span>
            </div>
            <div className="space-y-1 overflow-y-auto max-h-[160px] md:max-h-[580px] pr-1">
              {hd.designActivations.map((act) => {
                const isSelected = selectedGate === act.gate;
                return (
                  <button
                    key={act.planetId}
                    onClick={() => {
                      setSelectedGate(act.gate);
                      setSelectedCenter(GATES_DATABASE[act.gate]?.center || null);
                      setActiveSideTab('activations');
                    }}
                    className={`w-full flex items-center justify-between px-2 py-1 rounded text-left transition-all cursor-pointer ${
                      isSelected
                        ? 'bg-rose-500/25 border border-rose-400 text-white'
                        : 'bg-slate-900/40 hover:bg-rose-500/10 border border-transparent text-slate-300'
                    }`}
                  >
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="text-rose-400 font-bold text-xs">{act.symbol}</span>
                      <span className="text-[10px] text-slate-300 truncate">{act.planetName}</span>
                    </div>
                    <span className="text-[11px] font-mono font-bold text-rose-300">
                      {act.gate}.{act.line}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Wykres SVG 9 Centrów */}
          <div className="flex-1 flex items-center justify-center p-2 relative max-w-[500px] h-[520px] sm:h-[620px] w-full">
            <svg viewBox="0 0 540 760" className="w-full h-full max-h-[620px] drop-shadow-[0_0_25px_rgba(0,0,0,0.8)]">
              <defs>
                <pattern id="striped-activation" width="10" height="10" patternTransform="rotate(45 0 0)" patternUnits="userSpaceOnUse">
                  <line x1="0" y1="0" x2="0" y2="10" stroke="#ef4444" strokeWidth="5" />
                  <line x1="5" y1="0" x2="5" y2="10" stroke="#38bdf8" strokeWidth="5" />
                </pattern>
                <filter id="center-glow" x="-20%" y="-20%" width="140%" height="140%">
                  <feGaussianBlur stdDeviation="6" result="blur" />
                  <feComposite in="SourceGraphic" in2="blur" operator="over" />
                </filter>
              </defs>

              <ellipse cx="270" cy="380" rx="210" ry="340" fill="none" stroke="#1e293b" strokeWidth="1" strokeDasharray="4 6" opacity="0.4" />
              <line x1="270" y1="30" x2="270" y2="730" stroke="#1e293b" strokeWidth="1" opacity="0.3" />

              {/* Kanały */}
              <g className="channels-layer">
                {hd.channels.map((ch) => {
                  const pathD = CHANNEL_PATHS[ch.id];
                  if (!pathD) return null;
                  const isFully = ch.isFullyActive;
                  const hasPers = ch.gate1Personality || ch.gate2Personality;
                  const hasDes = ch.gate1Design || ch.gate2Design;
                  const isChannelSelected = selectedChannel === ch.id;
                  let strokeColor = '#1e293b';
                  let strokeWidth = 4;
                  let strokeDash = 'none';

                  if (isFully) {
                    strokeWidth = 6;
                    if (hasPers && hasDes) {
                      strokeColor = 'url(#striped-activation)';
                    } else if (hasDes) {
                      strokeColor = '#ef4444';
                    } else {
                      strokeColor = '#38bdf8';
                    }
                  } else if (hasPers || hasDes) {
                    strokeWidth = 4;
                    strokeColor = hasDes ? '#ef4444' : '#38bdf8';
                    strokeDash = '3 3';
                  }

                  return (
                    <g
                      key={ch.id}
                      className="cursor-pointer"
                      onClick={() => {
                        setSelectedChannel(ch.id);
                        setActiveSideTab('activations');
                      }}
                    >
                      <path d={pathD} fill="none" stroke="transparent" strokeWidth="18" className="cursor-pointer" />
                      <path
                        d={pathD}
                        fill="none"
                        stroke={strokeColor}
                        strokeWidth={isChannelSelected ? 8 : strokeWidth}
                        strokeDasharray={strokeDash}
                        strokeLinecap="round"
                        opacity={isFully ? 0.95 : hasPers || hasDes ? 0.6 : 0.25}
                      />
                    </g>
                  );
                })}
              </g>

              {/* 9 Centrów */}
              <g className="centers-layer">
                {/* Głowa */}
                <g onClick={() => setSelectedCenter('head')} className="cursor-pointer">
                  <polygon
                    points="235,50 305,50 270,100"
                    fill={hd.centers.head.isDefined ? '#eab308' : '#090d16'}
                    stroke={selectedCenter === 'head' ? '#fde047' : hd.centers.head.isDefined ? '#facc15' : '#475569'}
                    strokeWidth={selectedCenter === 'head' ? 3.5 : 2}
                  />
                  <text x="270" y="72" textAnchor="middle" fill={hd.centers.head.isDefined ? '#713f12' : '#94a3b8'} fontSize="11" fontWeight="bold">
                    GŁOWA
                  </text>
                </g>

                {/* Ajna */}
                <g onClick={() => setSelectedCenter('ajna')} className="cursor-pointer">
                  <polygon
                    points="235,140 305,140 270,195"
                    fill={hd.centers.ajna.isDefined ? '#22c55e' : '#090d16'}
                    stroke={selectedCenter === 'ajna' ? '#86efac' : hd.centers.ajna.isDefined ? '#4ade80' : '#475569'}
                    strokeWidth={selectedCenter === 'ajna' ? 3.5 : 2}
                  />
                  <text x="270" y="163" textAnchor="middle" fill={hd.centers.ajna.isDefined ? '#14532d' : '#94a3b8'} fontSize="11" fontWeight="bold">
                    AJNA
                  </text>
                </g>

                {/* Gardło */}
                <g onClick={() => setSelectedCenter('throat')} className="cursor-pointer">
                  <rect
                    x="235"
                    y="235"
                    width="70"
                    height="70"
                    rx="5"
                    fill={hd.centers.throat.isDefined ? '#d97706' : '#090d16'}
                    stroke={selectedCenter === 'throat' ? '#fcd34d' : hd.centers.throat.isDefined ? '#fbbf24' : '#475569'}
                    strokeWidth={selectedCenter === 'throat' ? 3.5 : 2}
                  />
                  <text x="270" y="274" textAnchor="middle" fill={hd.centers.throat.isDefined ? '#fff' : '#94a3b8'} fontSize="11" fontWeight="bold">
                    GARDŁO
                  </text>
                </g>

                {/* G */}
                <g onClick={() => setSelectedCenter('g')} className="cursor-pointer">
                  <polygon
                    points="270,355 315,395 270,435 225,395"
                    fill={hd.centers.g.isDefined ? '#eab308' : '#090d16'}
                    stroke={selectedCenter === 'g' ? '#fde047' : hd.centers.g.isDefined ? '#facc15' : '#475569'}
                    strokeWidth={selectedCenter === 'g' ? 3.5 : 2}
                  />
                  <text x="270" y="398" textAnchor="middle" fill={hd.centers.g.isDefined ? '#713f12' : '#94a3b8'} fontSize="11" fontWeight="bold">
                    G
                  </text>
                </g>

                {/* Serce */}
                <g onClick={() => setSelectedCenter('heart')} className="cursor-pointer">
                  <polygon
                    points="340,435 385,410 375,455"
                    fill={hd.centers.heart.isDefined ? '#ef4444' : '#090d16'}
                    stroke={selectedCenter === 'heart' ? '#fca5a5' : hd.centers.heart.isDefined ? '#f87171' : '#475569'}
                    strokeWidth={selectedCenter === 'heart' ? 3.5 : 2}
                  />
                  <text x="365" y="435" textAnchor="middle" fill={hd.centers.heart.isDefined ? '#fff' : '#94a3b8'} fontSize="9" fontWeight="bold">
                    SERCE
                  </text>
                </g>

                {/* Śledziona */}
                <g onClick={() => setSelectedCenter('spleen')} className="cursor-pointer">
                  <polygon
                    points="130,450 130,535 185,492"
                    fill={hd.centers.spleen.isDefined ? '#b45309' : '#090d16'}
                    stroke={selectedCenter === 'spleen' ? '#fde68a' : hd.centers.spleen.isDefined ? '#f59e0b' : '#475569'}
                    strokeWidth={selectedCenter === 'spleen' ? 3.5 : 2}
                  />
                  <text x="152" y="496" textAnchor="middle" fill={hd.centers.spleen.isDefined ? '#fff' : '#94a3b8'} fontSize="9" fontWeight="bold">
                    ŚLEDZIONA
                  </text>
                </g>

                {/* Splot Słoneczny */}
                <g onClick={() => setSelectedCenter('solar')} className="cursor-pointer">
                  <polygon
                    points="410,450 410,535 355,492"
                    fill={hd.centers.solar.isDefined ? '#f97316' : '#090d16'}
                    stroke={selectedCenter === 'solar' ? '#fed7aa' : hd.centers.solar.isDefined ? '#fb923c' : '#475569'}
                    strokeWidth={selectedCenter === 'solar' ? 3.5 : 2}
                  />
                  <text x="387" y="496" textAnchor="middle" fill={hd.centers.solar.isDefined ? '#fff' : '#94a3b8'} fontSize="9" fontWeight="bold">
                    SPLOT
                  </text>
                </g>

                {/* Sakrum */}
                <g onClick={() => setSelectedCenter('sacral')} className="cursor-pointer">
                  <rect
                    x="235"
                    y="485"
                    width="70"
                    height="70"
                    rx="5"
                    fill={hd.centers.sacral.isDefined ? '#ef4444' : '#090d16'}
                    stroke={selectedCenter === 'sacral' ? '#fca5a5' : hd.centers.sacral.isDefined ? '#f87171' : '#475569'}
                    strokeWidth={selectedCenter === 'sacral' ? 3.5 : 2}
                  />
                  <text x="270" y="524" textAnchor="middle" fill={hd.centers.sacral.isDefined ? '#fff' : '#94a3b8'} fontSize="11" fontWeight="bold">
                    SAKRUM
                  </text>
                </g>

                {/* Korzeń */}
                <g onClick={() => setSelectedCenter('root')} className="cursor-pointer">
                  <rect
                    x="235"
                    y="630"
                    width="70"
                    height="70"
                    rx="5"
                    fill={hd.centers.root.isDefined ? '#78350f' : '#090d16'}
                    stroke={selectedCenter === 'root' ? '#d97706' : hd.centers.root.isDefined ? '#b45309' : '#475569'}
                    strokeWidth={selectedCenter === 'root' ? 3.5 : 2}
                  />
                  <text x="270" y="669" textAnchor="middle" fill={hd.centers.root.isDefined ? '#fff' : '#94a3b8'} fontSize="11" fontWeight="bold">
                    KORZEŃ
                  </text>
                </g>
              </g>
            </svg>
          </div>

          {/* Osobowość (Umysł) */}
          <div className="w-full md:w-44 shrink-0 flex flex-col gap-1 p-2 bg-slate-950/60 border border-sky-950/50 rounded-xl mt-3 md:mt-0 shadow-lg">
            <div className="flex items-center justify-between pb-1.5 mb-1 border-b border-sky-900/30">
              <span className="text-[11px] font-bold text-sky-400 uppercase tracking-wide flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-sky-400"></span>
                Osobowość (Umysł)
              </span>
              <span className="text-[9px] font-mono text-sky-400/70">Urodzenie</span>
            </div>
            <div className="space-y-1 overflow-y-auto max-h-[160px] md:max-h-[580px] pl-1">
              {hd.personalityActivations.map((act) => {
                const isSelected = selectedGate === act.gate;
                return (
                  <button
                    key={act.planetId}
                    onClick={() => {
                      setSelectedGate(act.gate);
                      setSelectedCenter(GATES_DATABASE[act.gate]?.center || null);
                      setActiveSideTab('activations');
                    }}
                    className={`w-full flex items-center justify-between px-2 py-1 rounded text-left transition-all cursor-pointer ${
                      isSelected
                        ? 'bg-sky-500/25 border border-sky-400 text-white'
                        : 'bg-slate-900/40 hover:bg-sky-500/10 border border-transparent text-slate-300'
                    }`}
                  >
                    <span className="text-[11px] font-mono font-bold text-sky-300">
                      {act.gate}.{act.line}
                    </span>
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="text-[10px] text-slate-300 truncate">{act.planetName}</span>
                      <span className="text-sky-400 font-bold text-xs">{act.symbol}</span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Prawy panel informacyjny */}
        <div className="w-full lg:w-96 xl:w-[420px] shrink-0 border-t lg:border-t-0 lg:border-l border-slate-800 bg-slate-950/70 flex flex-col min-h-[380px] lg:min-h-0 lg:h-full">
          <div className="flex border-b border-slate-800 shrink-0 bg-slate-900/40">
            <button
              onClick={() => setActiveSideTab('overview')}
              className={`flex-1 py-2.5 px-2 text-[11px] font-bold uppercase transition-colors border-b-2 cursor-pointer flex items-center justify-center gap-1.5 ${
                activeSideTab === 'overview'
                  ? 'text-amber-400 border-amber-400 bg-amber-400/5'
                  : 'text-slate-400 border-transparent hover:text-slate-200'
              }`}
            >
              <Info className="w-3.5 h-3.5" />
              <span>Profil i Rola</span>
            </button>
            <button
              onClick={() => setActiveSideTab('centers')}
              className={`flex-1 py-2.5 px-2 text-[11px] font-bold uppercase transition-colors border-b-2 cursor-pointer flex items-center justify-center gap-1.5 ${
                activeSideTab === 'centers'
                  ? 'text-sky-400 border-sky-400 bg-sky-400/5'
                  : 'text-slate-400 border-transparent hover:text-slate-200'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              <span>9 Centrów</span>
            </button>
            <button
              onClick={() => setActiveSideTab('activations')}
              className={`flex-1 py-2.5 px-2 text-[11px] font-bold uppercase transition-colors border-b-2 cursor-pointer flex items-center justify-center gap-1.5 ${
                activeSideTab === 'activations'
                  ? 'text-rose-400 border-rose-400 bg-rose-400/5'
                  : 'text-slate-400 border-transparent hover:text-slate-200'
              }`}
            >
              <Flame className="w-3.5 h-3.5" />
              <span>Bramy</span>
            </button>
            <button
              onClick={() => setActiveSideTab('ai')}
              className={`flex-1 py-2.5 px-2 text-[11px] font-bold uppercase transition-colors border-b-2 cursor-pointer flex items-center justify-center gap-1.5 ${
                activeSideTab === 'ai'
                  ? 'text-violet-400 border-violet-400 bg-violet-400/10'
                  : 'text-violet-400/70 border-transparent hover:text-violet-300'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Odczyt</span>
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-4 space-y-4">
            {activeSideTab === 'overview' && (
              <div className="space-y-4">
                <div className="p-3.5 bg-gradient-to-br from-slate-900 to-slate-950 border border-slate-800 rounded-xl space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] uppercase font-bold tracking-wider text-amber-400">
                      Typ Energetyczny
                    </span>
                    <span className="text-xs font-mono text-slate-400">
                      {hd.definedCenterCount} / 9 zdefiniowane
                    </span>
                  </div>
                  <h3 className="text-lg font-bold text-white flex items-center gap-2">
                    {hd.typePl}
                  </h3>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    Strategia: <strong className="text-sky-300">{hd.strategyPl}</strong>
                  </p>
                </div>

                <div className="p-3.5 bg-slate-900/60 border border-slate-800 rounded-xl space-y-1.5">
                  <span className="text-[10px] uppercase font-bold tracking-wider text-sky-400">
                    Profil {hd.profile}
                  </span>
                  <h4 className="text-sm font-bold text-white">{hd.profileNamePl}</h4>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    Krzyż Wcielenia: <strong className="text-amber-300">{hd.incarnationCrossPl}</strong>
                  </p>
                </div>
              </div>
            )}

            {activeSideTab === 'centers' && (
              <div className="space-y-3">
                {centerDetail ? (
                  <div className="p-3.5 bg-slate-900/90 border border-sky-500/40 rounded-xl space-y-2.5">
                    <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                      <div>
                        <h3 className="text-sm font-bold text-white">{centerDetail.namePl}</h3>
                        <span className="text-[10px] text-slate-400">{centerDetail.subtitlePl}</span>
                      </div>
                      <span
                        className={`text-[10px] px-2 py-0.5 rounded font-mono font-bold ${
                          centerDetail.isDefined
                            ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                            : 'bg-slate-800 text-slate-400 border border-slate-700'
                        }`}
                      >
                        {centerDetail.isDefined ? 'ZDEFINIOWANE' : 'OTWARTE'}
                      </span>
                    </div>
                    <p className="text-xs text-slate-300 leading-relaxed">
                      {centerDetail.isDefined ? centerDetail.definedDescPl : centerDetail.openDescPl}
                    </p>
                    <p className="text-[11px] text-slate-400">
                      Temat: <span className="text-sky-300">{centerDetail.themePl}</span>
                    </p>
                  </div>
                ) : (
                  <div className="p-3 bg-slate-900/40 border border-slate-800/80 rounded-xl text-center text-xs text-slate-400">
                    Kliknij centrum na schemacie lub wybierz z poniższej listy.
                  </div>
                )}

                <div className="grid grid-cols-1 gap-1.5">
                  {(Object.keys(hd.centers) as HDCenterId[]).map((cid) => {
                    const c = hd.centers[cid];
                    const isActive = selectedCenter === cid;
                    return (
                      <button
                        key={cid}
                        type="button"
                        onClick={() => setSelectedCenter(cid)}
                        className={`w-full px-3 py-2 rounded-lg border text-left flex items-center justify-between transition-colors cursor-pointer ${
                          isActive
                            ? 'bg-sky-500/15 border-sky-400/60 text-white'
                            : 'bg-slate-900/50 border-slate-800/80 text-slate-300 hover:border-slate-700'
                        }`}
                      >
                        <span className="text-xs font-semibold">{c.namePl}</span>
                        <span
                          className={`text-[10px] font-mono px-1.5 py-0.5 rounded ${
                            c.isDefined
                              ? 'bg-emerald-500/15 text-emerald-300'
                              : 'bg-slate-800 text-slate-400'
                          }`}
                        >
                          {c.isDefined ? 'Zdefiniowane' : 'Otwarte'}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {activeSideTab === 'activations' && (
              <div className="space-y-3.5">
                {gateDetail && (
                  <div className="p-3.5 bg-slate-900/90 border border-rose-500/40 rounded-xl space-y-2">
                    <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                      <div>
                        <span className="text-[10px] font-mono uppercase text-rose-400 block">
                          Brama {gateDetail.gate} · {gateDetail.centerPl}
                        </span>
                        <h3 className="text-sm font-bold text-white">{gateDetail.namePl}</h3>
                      </div>
                      <span className="text-[10px] px-2 py-0.5 rounded bg-amber-500/15 border border-amber-500/30 text-amber-300 font-semibold">
                        {gateDetail.archetype}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-400">
                      Heksagram I Czing: <span className="text-slate-200">{gateDetail.nameIChing}</span> · Kwartał {gateDetail.quarterPl}
                    </div>
                    <p className="text-xs text-slate-300 leading-relaxed">
                      {gateDetail.descriptionPl}
                    </p>
                  </div>
                )}

                {channelDetail && (
                  <div className="p-3.5 bg-slate-900/90 border border-sky-500/40 rounded-xl space-y-2">
                    <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                      <div>
                        <span className="text-[10px] font-mono uppercase text-sky-400 block">
                          Kanał {channelDetail.id} · Obwód {CIRCUIT_LABELS_PL[channelDetail.circuit] || channelDetail.circuit}
                        </span>
                        <h3 className="text-sm font-bold text-white">{channelDetail.namePl}</h3>
                      </div>
                      <span
                        className={`text-[10px] px-2 py-0.5 rounded font-mono font-bold ${
                          channelDetail.isFullyActive
                            ? 'bg-emerald-500/20 text-emerald-300'
                            : 'bg-slate-800 text-slate-400'
                        }`}
                      >
                        {channelDetail.isFullyActive ? 'AKTYWNY' : 'CZĘŚCIOWY'}
                      </span>
                    </div>
                    <p className="text-xs text-slate-300 leading-relaxed">
                      {channelDetail.descriptionPl}
                    </p>
                  </div>
                )}

                <div className="space-y-1.5">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                    Zdefiniowane Kanały ({hd.activeChannelCount})
                  </span>
                  {hd.channels.filter((c) => c.isFullyActive).length > 0 ? (
                    <div className="space-y-1">
                      {hd.channels
                        .filter((c) => c.isFullyActive)
                        .map((ch) => (
                          <button
                            key={ch.id}
                            type="button"
                            onClick={() => setSelectedChannel(ch.id)}
                            className={`w-full px-3 py-2 rounded-lg border text-left flex items-center justify-between transition-colors cursor-pointer ${
                              selectedChannel === ch.id
                                ? 'bg-sky-500/20 border-sky-400 text-white'
                                : 'bg-slate-900/60 border-slate-800 text-slate-200 hover:border-slate-700'
                            }`}
                          >
                            <span className="text-xs font-semibold truncate pr-2">{ch.namePl}</span>
                            <span className="text-[11px] font-mono font-bold text-amber-300 shrink-0">
                              {ch.id}
                            </span>
                          </button>
                        ))}
                    </div>
                  ) : (
                    <div className="p-2.5 rounded-lg bg-slate-900/40 border border-slate-800 text-[11px] text-slate-400">
                      Brak w pełni zamkniętych kanałów (układ refleksyjny).
                    </div>
                  )}
                </div>

                <div className="space-y-1.5">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                    Aktywowane Bramy — kliknij, aby wyświetlić opis
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {Array.from(
                      new Set([
                        ...hd.personalityActivations.map((a) => a.gate),
                        ...hd.designActivations.map((a) => a.gate),
                      ])
                    )
                      .sort((a, b) => a - b)
                      .map((gateNum) => {
                        const inPers = hd.personalityActivations.some((a) => a.gate === gateNum);
                        const inDes = hd.designActivations.some((a) => a.gate === gateNum);
                        const isGateSelected = selectedGate === gateNum;
                        return (
                          <button
                            key={gateNum}
                            type="button"
                            onClick={() => {
                              setSelectedGate(gateNum);
                              setSelectedCenter(GATES_DATABASE[gateNum]?.center || null);
                            }}
                            className={`px-2 py-1 rounded-md text-[11px] font-mono font-bold border transition-colors cursor-pointer ${
                              isGateSelected
                                ? 'bg-amber-500/25 border-amber-400 text-white'
                                : inPers && inDes
                                ? 'bg-violet-500/20 border-violet-500/50 text-violet-200'
                                : inDes
                                ? 'bg-rose-500/15 border-rose-500/40 text-rose-300'
                                : 'bg-sky-500/15 border-sky-500/40 text-sky-300'
                            }`}
                            title={GATES_DATABASE[gateNum]?.namePl || `Brama ${gateNum}`}
                          >
                            {gateNum}
                          </button>
                        );
                      })}
                  </div>
                </div>
              </div>
            )}

            {activeSideTab === 'ai' && (
              <div className="space-y-4">
                <input
                  type="text"
                  value={aiQuestion}
                  onChange={(e) => setAiQuestion(e.target.value)}
                  placeholder="Zadaj pytanie do analizy..."
                  className="w-full px-3 py-2 bg-slate-900 border border-slate-800 rounded-lg text-xs text-white placeholder-slate-500 focus:outline-none focus:border-violet-500"
                />
                <button
                  onClick={handleGenerateAi}
                  disabled={aiLoading}
                  className="w-full py-2.5 px-3 bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-500 text-white text-xs font-bold rounded-lg flex items-center justify-center gap-2 cursor-pointer transition-all disabled:opacity-50"
                >
                  {aiLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                  <span>Generuj Pełną Analizę Projektu Człowieka</span>
                </button>
                {aiError && (
                  <div className="p-3 bg-rose-950/50 border border-rose-500/40 rounded-xl text-xs text-rose-200">
                    {aiError}
                  </div>
                )}
                {aiText && (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] uppercase font-bold tracking-wider text-violet-300">
                        Wynik analizy
                      </span>
                      <button
                        type="button"
                        onClick={handleCopy}
                        className="px-2 py-1 rounded bg-slate-900 hover:bg-slate-800 border border-slate-700 text-[10px] font-semibold text-slate-300 flex items-center gap-1 cursor-pointer"
                      >
                        {copied ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                        <span>{copied ? 'Skopiowano' : 'Kopiuj'}</span>
                      </button>
                    </div>
                    <div className="p-3 bg-slate-900/80 border border-slate-800 rounded-xl text-xs text-slate-200 leading-relaxed whitespace-pre-line max-h-[300px] overflow-y-auto">
                      {aiText}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
