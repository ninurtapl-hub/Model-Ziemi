import React, { useMemo, useState } from 'react';
import { Eye, EyeOff, List, SlidersHorizontal, Trash2, Waypoints } from 'lucide-react';
import { CelestialPosition } from '../../typy/astrologia';
import {
  CONNECTABLE_POINTS,
  CUSTOM_CHORD_GROUPS,
  CUSTOM_CHORD_GROUP_IDS,
  CustomChordGroupId,
  CustomGeometryStorageState,
  LiveAstroPatternId,
  buildLiveAstrologicalSourcePattern,
  computeCustomWheelGeometry,
  formatZodiacLonDeg,
  getConnectablePointMeta,
  resolveConnectablePointLon,
} from '../../narzedzia/wlasnaGeometriaKola';

interface CustomGeometryPanelProps {
  positions: CelestialPosition[];
  currentDate: Date;
  lat: number;
  lon: number;
  cityName: string;
  dateStr: string;
  timeStr: string;
  customGeometry: CustomGeometryStorageState;
  onUpdateCustomGeometry: (
    updater: (prev: CustomGeometryStorageState) => CustomGeometryStorageState
  ) => void;
  pendingFromId: string | null;
  onPendingFromIdChange: (id: string | null) => void;
  showAxes: boolean;
  onToggleAxes: (next?: boolean) => void;
  showCrossedChords: boolean;
  onToggleCrossedChords: (next?: boolean) => void;
  onJumpTo3D: () => void;
  onApplyPresetDateAndLocation?: (
    dateIsoUtc: string,
    lat: number,
    lon: number,
    cityName: string,
    speedMinutesPerSec?: number
  ) => void;
}

interface LiveSourcePresetDefinition {
  id: LiveAstroPatternId;
  title: string;
  sourceTag: string;
  subtitle: string;
  colors: CustomChordGroupId[];
}

const LIVE_SOURCE_PRESETS: LiveSourcePresetDefinition[] = [
  {
    id: 'dual_crossed_rectangles',
    title: 'Dwa prostokąty przekątne (Światła×Osie + Węzły×Lilith)',
    sourceTag: 'Układ z kosmogramu · Na bieżącej dacie',
    subtitle:
      'Obwód i przekątne Świateł oraz osi Wschód–Zachód z Fortuną i Duchem, skrzyżowane z prostokątem Węzłów oraz osi Lilith–Selena.',
    colors: ['A', 'I', 'G', 'H'],
  },
  {
    id: 'hermetic_mirror_trapezoids',
    title: 'Trapezy Fortuny i Ducha (Witte / Harding)',
    sourceTag: 'Hand · Harding i Harvey · Symetrie',
    subtitle:
      'Dwie pary równoległych cięciw (Ascendent–Księżyc || Słońce–Fortuna oraz Ascendent–Słońce || Księżyc–Duch) wyznaczające oś symetrii punktów środkowych.',
    colors: ['A', 'I', 'F', 'Q'],
  },
  {
    id: 'paulus_seven_lots',
    title: 'Siedem Punktów Hermetycznych (Paulus)',
    sourceTag: 'Paulus z Aleksandrii · Hand',
    subtitle:
      'Sprzężenie pięciu planet klasycznych z Ascendentem przez Ducha (Eros, Zwycięstwo) oraz Fortunę (Konieczność, Odwaga, Nemezis).',
    colors: ['Q', 'G', 'A', 'B', 'C'],
  },
  {
    id: 'three_great_circles_johndro',
    title: 'Trzy Wielkie Koła Lokalne (Holden / Johndro)',
    sourceTag: 'Holden · Johndro · Horyzont / Południk / Wertykał',
    subtitle:
      'Oś magnetyczna horyzontu (Ascendent–Descendent), południk (Górowanie–Dołowanie) i oś elektryczna pierwszego wertykału (Werteks–Antywerteks).',
    colors: ['I', 'A', 'Q', 'D'],
  },
  {
    id: 'ptolemy_antiscia_live',
    title: 'Drabina Antyscjonów (Ptolemeusz)',
    sourceTag: 'Czworoksiąg I.15–16 · Równa deklinacja',
    subtitle:
      'Równoległe cięciwy łączące na bieżącym kole punkty o równej deklinacji (lustro przesileń — Błękit) i równej odległości od równonocy (Bursztyn).',
    colors: ['I', 'B'],
  },
  {
    id: 'solar_retrograde_gates',
    title: 'Bramki ruchu wstecznego ze Słońcem (Rudhyar)',
    sourceTag: 'Rudhyar rozdz. 4 · Stacje i opozycja',
    subtitle:
      'Łączy Słońce z planetami znajdującymi się obecnie w ruchu wstecznym (pętla opozycji dla planet zewnętrznych i koniunkcja dolna dla wewnętrznych).',
    colors: ['D', 'Q', 'F'],
  },
];

type ChordsPanelSubTab = 'editor' | 'list';

export const CustomGeometryPanel: React.FC<CustomGeometryPanelProps> = ({
  positions,
  customGeometry,
  onUpdateCustomGeometry,
  pendingFromId,
  onPendingFromIdChange,
  showAxes,
  onToggleAxes,
  showCrossedChords,
  onToggleCrossedChords,
}) => {
  const [panelTab, setPanelTab] = useState<ChordsPanelSubTab>('editor');
  const [activeLiveId, setActiveLiveId] = useState<LiveAstroPatternId | null>(null);

  const computedGeo = useMemo(
    () =>
      computeCustomWheelGeometry(
        customGeometry.chords,
        customGeometry.visibleGroups,
        positions
      ),
    [customGeometry.chords, customGeometry.visibleGroups, positions]
  );

  const activeGroupMeta = CUSTOM_CHORD_GROUPS[customGeometry.activeGroup] || CUSTOM_CHORD_GROUPS.A;

  const totalChordsCount = customGeometry.chords.length;
  const enabledChordsCount = useMemo(
    () => customGeometry.chords.filter((c) => c.enabled !== false).length,
    [customGeometry.chords]
  );
  const disabledChordsCount = totalChordsCount - enabledChordsCount;

  const handlePointClick = (pointId: string) => {
    if (!pendingFromId) {
      onPendingFromIdChange(pointId);
      return;
    }
    if (pendingFromId === pointId) {
      onPendingFromIdChange(null);
      return;
    }

    const fromId = pendingFromId;
    const toId = pointId;

    onUpdateCustomGeometry((prev) => {
      const group = prev.activeGroup;
      const existingIdx = prev.chords.findIndex(
        (c) =>
          c.groupId === group &&
          ((c.fromId === fromId && c.toId === toId) ||
            (c.fromId === toId && c.toId === fromId))
      );
      const nextChords = [...prev.chords];
      if (existingIdx >= 0) {
        if (nextChords[existingIdx].enabled === false) {
          nextChords[existingIdx] = { ...nextChords[existingIdx], enabled: true };
        } else {
          nextChords.splice(existingIdx, 1);
        }
      } else {
        nextChords.push({
          id: `${group}_${fromId}_${toId}_${Date.now()}`,
          fromId,
          toId,
          groupId: group,
          enabled: true,
        });
      }
      return {
        ...prev,
        chords: nextChords,
        visibleGroups: {
          ...prev.visibleGroups,
          [group]: true,
        },
      };
    });

    if (customGeometry.chainMode) {
      onPendingFromIdChange(toId);
    } else {
      onPendingFromIdChange(null);
    }
  };

  const handleClearAll = () => {
    onUpdateCustomGeometry((prev) => ({
      ...prev,
      chords: [],
    }));
    onPendingFromIdChange(null);
    setActiveLiveId(null);
  };

  const handleToggleSingleChord = (chordId: string) => {
    onUpdateCustomGeometry((prev) => ({
      ...prev,
      chords: prev.chords.map((c) =>
        c.id === chordId ? { ...c, enabled: c.enabled === false ? true : false } : c
      ),
    }));
  };

  const handleDeleteSingleChord = (chordId: string) => {
    onUpdateCustomGeometry((prev) => ({
      ...prev,
      chords: prev.chords.filter((c) => c.id !== chordId),
    }));
  };

  const handleSetAllChordsEnabled = (enabled: boolean) => {
    onUpdateCustomGeometry((prev) => ({
      ...prev,
      chords: prev.chords.map((c) => ({ ...c, enabled })),
    }));
  };

  const handleDeleteDisabledChords = () => {
    onUpdateCustomGeometry((prev) => ({
      ...prev,
      chords: prev.chords.filter((c) => c.enabled !== false),
    }));
  };

  const handleShowAllGroups = () => {
    onUpdateCustomGeometry((prev) => {
      const allTrue = { ...prev.visibleGroups };
      CUSTOM_CHORD_GROUP_IDS.forEach((gid) => {
        allTrue[gid] = true;
      });
      return { ...prev, visibleGroups: allTrue };
    });
  };

  const handleIsolateActiveGroup = () => {
    onUpdateCustomGeometry((prev) => {
      const nextVis = { ...prev.visibleGroups };
      CUSTOM_CHORD_GROUP_IDS.forEach((gid) => {
        nextVis[gid] = gid === prev.activeGroup;
      });
      return { ...prev, visibleGroups: nextVis };
    });
  };

  const handleApplyLiveSourcePreset = (liveId: LiveAstroPatternId) => {
    onPendingFromIdChange(null);
    setActiveLiveId(liveId);
    const built = buildLiveAstrologicalSourcePattern(liveId, positions);
    onUpdateCustomGeometry((prev) => {
      const nextVisible = { ...prev.visibleGroups };
      built.chords.forEach((ch) => {
        nextVisible[ch.groupId] = true;
      });
      return {
        ...prev,
        activeGroup: built.activeGroup,
        visibleGroups: nextVisible,
        chords: built.chords.map((ch) => ({ ...ch, enabled: true })),
      };
    });
  };

  const usedGroups = useMemo(
    () =>
      CUSTOM_CHORD_GROUP_IDS.map((gid) => ({
        gid,
        meta: CUSTOM_CHORD_GROUPS[gid],
        count: customGeometry.chords.filter((c) => c.groupId === gid).length,
        enabledCount: customGeometry.chords.filter(
          (c) => c.groupId === gid && c.enabled !== false
        ).length,
        isVis: customGeometry.visibleGroups[gid],
      })).filter((item) => item.count > 0),
    [customGeometry.chords, customGeometry.visibleGroups]
  );

  const axesPoints = CONNECTABLE_POINTS.filter((p) => p.category === 'axes');
  const lightsPoints = CONNECTABLE_POINTS.filter((p) => p.category === 'lights_nodes');
  const hermeticLotsPoints = CONNECTABLE_POINTS.filter((p) => p.category === 'hermetic_lots');
  const planetPoints = CONNECTABLE_POINTS.filter((p) => p.category === 'planets');

  const renderPointRow = (title: string, list: typeof CONNECTABLE_POINTS) => (
    <div className="space-y-1">
      <div className="text-[11px] font-medium text-slate-400">{title}</div>
      <div className="flex flex-wrap gap-1.5">
        {list.map((pt) => {
          const isPending = pendingFromId === pt.id;
          const lonVal = resolveConnectablePointLon(pt.id, positions);
          const lonText = lonVal !== null ? formatZodiacLonDeg(lonVal) : '—';
          return (
            <button
              key={pt.id}
              type="button"
              onClick={() => handlePointClick(pt.id)}
              title={`${pt.label} · ${lonText}`}
              className={`min-w-[32px] h-7 px-2 rounded-lg font-mono text-xs font-semibold border cursor-pointer transition-colors flex items-center justify-center whitespace-nowrap ${
                isPending
                  ? 'bg-sky-500/25 text-white border-sky-300 shadow-[0_0_10px_rgba(56,189,248,0.35)]'
                  : 'bg-[#0b101b] hover:bg-slate-800/90 border-slate-800 hover:border-slate-600'
              }`}
            >
              <span style={{ color: isPending ? '#ffffff' : pt.color }}>{pt.shortLabel}</span>
            </button>
          );
        })}
      </div>
    </div>
  );

  const listBadgeText =
    disabledChordsCount > 0
      ? `${enabledChordsCount}/${totalChordsCount}`
      : `${totalChordsCount}`;

  return (
    <div className="w-full h-full overflow-y-auto overscroll-contain bg-[#05070a] text-slate-200 p-3 sm:p-4">
      <div className="w-full max-w-3xl mx-auto space-y-3.5 pb-5">
        {/* Nagłówek pracowni */}
        <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-slate-800">
          <div className="flex items-center gap-2 min-w-0">
            <Waypoints className="w-4 h-4 text-sky-400 shrink-0" />
            <h2 className="text-base font-bold text-white tracking-tight truncate">
              Pracownia Łączenia Punktów i Geometrii
            </h2>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {pendingFromId && (
              <button
                type="button"
                onClick={() => onPendingFromIdChange(null)}
                className="px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium cursor-pointer whitespace-nowrap"
              >
                Anuluj wybór
              </button>
            )}
            {totalChordsCount > 0 && (
              <button
                type="button"
                onClick={handleClearAll}
                className="flex items-center gap-1 px-2 py-1 rounded-lg bg-[#0b101b] hover:bg-slate-800 border border-slate-800 text-xs text-rose-300 hover:text-rose-200 cursor-pointer whitespace-nowrap"
                title="Wyczyść wszystkie narysowane cięciwy"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Wyczyść</span>
              </button>
            )}
          </div>
        </div>

        {/* Wewnętrzny przełącznik zakładek: Tworzenie i układy / Lista pojedynczych połączeń */}
        <div className="flex items-center gap-1 bg-slate-900/90 border border-slate-800 p-0.5 rounded-xl w-fit max-w-full">
          <button
            type="button"
            data-testid="chords-tab-editor"
            onClick={() => setPanelTab('editor')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap border ${
              panelTab === 'editor'
                ? 'bg-sky-500/25 text-sky-200 border-sky-400/80 shadow-sm'
                : 'bg-slate-950/85 text-slate-300 border-slate-800 hover:bg-slate-800 hover:text-white'
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5 shrink-0" />
            <span>Tworzenie i układy</span>
          </button>

          <button
            type="button"
            data-testid="chords-tab-list"
            onClick={() => setPanelTab('list')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap border ${
              panelTab === 'list'
                ? 'bg-sky-500/25 text-sky-200 border-sky-400/80 shadow-sm'
                : 'bg-slate-950/85 text-slate-300 border-slate-800 hover:bg-slate-800 hover:text-white'
            }`}
          >
            <List className="w-3.5 h-3.5 shrink-0" />
            <span>Lista połączeń</span>
            <span
              className={`ml-0.5 px-1.5 py-0.2 rounded-full text-[10px] font-mono tabular-nums ${
                panelTab === 'list'
                  ? 'bg-sky-400/25 text-sky-100'
                  : 'bg-slate-800 text-slate-300'
              }`}
            >
              {listBadgeText}
            </span>
          </button>
        </div>

        {panelTab === 'list' ? (
          <section data-testid="chords-list-section" className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs text-slate-300">
                Połączeń na liście:{' '}
                <strong className="text-white font-mono tabular-nums">{totalChordsCount}</strong>
                {totalChordsCount > 0 && (
                  <>
                    {' · '}Aktywnych:{' '}
                    <strong className="text-sky-300 font-mono tabular-nums">
                      {enabledChordsCount}
                    </strong>
                  </>
                )}
              </div>

              {totalChordsCount > 0 && (
                <div className="flex flex-wrap items-center gap-1.5">
                  {disabledChordsCount > 0 && (
                    <button
                      type="button"
                      onClick={() => handleSetAllChordsEnabled(true)}
                      className="px-2 py-1 rounded-lg bg-[#0b101b] hover:bg-slate-800 border border-slate-800 text-[11px] text-sky-300 cursor-pointer whitespace-nowrap"
                    >
                      Włącz wszystkie
                    </button>
                  )}
                  {enabledChordsCount > 0 && (
                    <button
                      type="button"
                      onClick={() => handleSetAllChordsEnabled(false)}
                      className="px-2 py-1 rounded-lg bg-[#0b101b] hover:bg-slate-800 border border-slate-800 text-[11px] text-slate-300 cursor-pointer whitespace-nowrap"
                    >
                      Wyłącz wszystkie
                    </button>
                  )}
                  {disabledChordsCount > 0 && (
                    <button
                      type="button"
                      onClick={handleDeleteDisabledChords}
                      className="px-2 py-1 rounded-lg bg-[#0b101b] hover:bg-slate-800 border border-slate-800 text-[11px] text-rose-300 hover:text-rose-200 cursor-pointer whitespace-nowrap"
                    >
                      Usuń wyłączone ({disabledChordsCount})
                    </button>
                  )}
                </div>
              )}
            </div>

            {totalChordsCount === 0 ? (
              <div className="rounded-xl border border-slate-800 bg-[#0b101b] p-5 text-center space-y-2.5">
                <p className="text-xs text-slate-400">
                  Brak zapisanych połączeń. Kliknij dwa punkty na kole kosmogramu albo wybierz gotowy
                  układ w zakładce tworzenia.
                </p>
                <button
                  type="button"
                  onClick={() => setPanelTab('editor')}
                  className="px-3 py-1.5 rounded-lg bg-sky-500/20 hover:bg-sky-500/30 border border-sky-400/60 text-xs font-semibold text-sky-200 cursor-pointer"
                >
                  Przejdź do tworzenia i układów
                </button>
              </div>
            ) : (
              <div className="space-y-1.5">
                {customGeometry.chords.map((ch, idx) => {
                  const meta = CUSTOM_CHORD_GROUPS[ch.groupId] || CUSTOM_CHORD_GROUPS.A;
                  const fromMeta = getConnectablePointMeta(ch.fromId);
                  const toMeta = getConnectablePointMeta(ch.toId);
                  const isEnabled = ch.enabled !== false;
                  const isGroupVisible = customGeometry.visibleGroups[ch.groupId] !== false;

                  const fromLon = resolveConnectablePointLon(ch.fromId, positions);
                  const toLon = resolveConnectablePointLon(ch.toId, positions);
                  let arcText = '—';
                  if (fromLon !== null && toLon !== null) {
                    let diff = Math.abs(toLon - fromLon) % 360;
                    if (diff > 180) diff = 360 - diff;
                    arcText = `${diff.toFixed(1).replace('.', ',')}°`;
                  }

                  return (
                    <div
                      key={ch.id}
                      data-testid={`chord-list-row-${idx}`}
                      className={`flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl border transition-colors ${
                        isEnabled && isGroupVisible
                          ? 'bg-[#0b101b] border-slate-800 hover:border-slate-700'
                          : 'bg-[#070a11] border-slate-800/60 opacity-60'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0 flex-1">
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0 border border-white/30"
                          style={{ backgroundColor: meta.swatchColor }}
                          title={`Barwa warstwy: ${meta.colorName}`}
                        />
                        <div className="min-w-0 flex-1">
                          <div
                            className={`flex flex-wrap items-center gap-1.5 text-xs ${
                              isEnabled ? 'text-slate-100' : 'text-slate-400 line-through'
                            }`}
                          >
                            <span
                              className="font-mono font-bold"
                              style={{ color: isEnabled ? fromMeta.color : '#94a3b8' }}
                            >
                              {fromMeta.shortLabel}
                            </span>
                            <span className="truncate font-medium">{fromMeta.label}</span>
                            <span className="text-slate-500 font-mono">↔</span>
                            <span
                              className="font-mono font-bold"
                              style={{ color: isEnabled ? toMeta.color : '#94a3b8' }}
                            >
                              {toMeta.shortLabel}
                            </span>
                            <span className="truncate font-medium">{toMeta.label}</span>
                          </div>
                          <div className="flex flex-wrap items-center gap-2 mt-0.5 text-[10px] text-slate-400">
                            <span>{meta.colorName}</span>
                            <span>·</span>
                            <span className="font-mono tabular-nums text-slate-300">
                              Łuk {arcText}
                            </span>
                            {!isGroupVisible && (
                              <>
                                <span>·</span>
                                <button
                                  type="button"
                                  onClick={() =>
                                    onUpdateCustomGeometry((prev) => ({
                                      ...prev,
                                      visibleGroups: {
                                        ...prev.visibleGroups,
                                        [ch.groupId]: true,
                                      },
                                    }))
                                  }
                                  className="text-amber-300 hover:text-amber-200 underline cursor-pointer"
                                >
                                  warstwa ukryta (odkryj)
                                </button>
                              </>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          data-testid={`chord-toggle-${idx}`}
                          aria-label={
                            isEnabled ? 'Wyłącz to połączenie' : 'Włącz to połączenie'
                          }
                          aria-pressed={isEnabled}
                          onClick={() => handleToggleSingleChord(ch.id)}
                          title={isEnabled ? 'Wyłącz to połączenie' : 'Włącz to połączenie'}
                          className={`w-7 h-7 rounded-lg border flex items-center justify-center cursor-pointer transition-colors ${
                            isEnabled
                              ? 'bg-sky-500/20 border-sky-400/60 text-sky-200 hover:bg-sky-500/30'
                              : 'bg-slate-900 border-slate-800 text-slate-500 hover:text-slate-200 hover:border-slate-600'
                          }`}
                        >
                          {isEnabled ? (
                            <Eye className="w-3.5 h-3.5" />
                          ) : (
                            <EyeOff className="w-3.5 h-3.5" />
                          )}
                        </button>

                        <button
                          type="button"
                          data-testid={`chord-delete-${idx}`}
                          aria-label="Usuń to połączenie"
                          onClick={() => handleDeleteSingleChord(ch.id)}
                          title="Usuń to połączenie"
                          className="w-7 h-7 rounded-lg border bg-slate-950/90 border-slate-800 text-rose-300/80 hover:text-rose-200 hover:bg-rose-500/15 hover:border-rose-400/50 flex items-center justify-center cursor-pointer transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        ) : (
          <>
            {/* Sekcja 1: Paleta barw + tryb Pary / Łańcuch */}
            <section className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <h3 className="text-xs font-semibold text-slate-300">Paleta barw połączeń</h3>
                  <span className="text-xs text-slate-500">·</span>
                  <span className="text-xs font-medium text-white">{activeGroupMeta.colorName}</span>
                </div>
                <div className="flex items-center gap-1.5 flex-wrap">
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateCustomGeometry((prev) => ({
                        ...prev,
                        chainMode: !prev.chainMode,
                      }))
                    }
                    className={`px-2.5 py-1 rounded-lg border text-[11px] font-mono cursor-pointer transition-colors whitespace-nowrap ${
                      customGeometry.chainMode
                        ? 'bg-amber-500/20 text-amber-200 border-amber-400/60'
                        : 'bg-[#0b101b] text-slate-300 border-slate-800 hover:border-slate-600'
                    }`}
                    title="Tryb łańcucha pozwala rysować wielokąty i gwiazdy jednym ciągiem bez odrywania (A → B → C → A)"
                  >
                    {customGeometry.chainMode ? 'Tryb: Łańcuch (A→B→C)' : 'Tryb: Pary (A↔B)'}
                  </button>
                  <button
                    type="button"
                    onClick={handleShowAllGroups}
                    className="px-2 py-1 rounded-lg bg-[#0b101b] hover:bg-slate-800 border border-slate-800 text-[11px] text-slate-300 cursor-pointer whitespace-nowrap"
                  >
                    Pokaż wszystkie
                  </button>
                  <button
                    type="button"
                    onClick={handleIsolateActiveGroup}
                    className="px-2 py-1 rounded-lg bg-[#0b101b] hover:bg-slate-800 border border-slate-800 text-[11px] text-slate-300 cursor-pointer whitespace-nowrap"
                  >
                    Tylko aktywny
                  </button>
                </div>
              </div>

              {/* Kompaktowy jednoliniowy pasek barw */}
              <div className="bg-[#1b1c20] border border-slate-800/90 rounded-xl px-2.5 py-2 overflow-x-auto">
                <div className="flex items-center justify-between gap-1.5 min-w-max sm:min-w-0">
                  {CUSTOM_CHORD_GROUP_IDS.map((gid) => {
                    const meta = CUSTOM_CHORD_GROUPS[gid];
                    const isActive = customGeometry.activeGroup === gid;
                    const isVis = customGeometry.visibleGroups[gid];
                    const count = customGeometry.chords.filter((c) => c.groupId === gid).length;

                    return (
                      <button
                        key={gid}
                        type="button"
                        onClick={() =>
                          onUpdateCustomGeometry((prev) => ({
                            ...prev,
                            activeGroup: gid,
                            visibleGroups: { ...prev.visibleGroups, [gid]: true },
                          }))
                        }
                        title={`${meta.colorName} (${count} ${
                          count === 1 ? 'cięciwa' : 'cięciw'
                        })`}
                        className={`relative w-5 h-5 sm:w-5.5 sm:h-5.5 rounded-full shrink-0 cursor-pointer transition-transform duration-150 hover:scale-115 flex items-center justify-center ${
                          isActive
                            ? 'ring-2 ring-white ring-offset-[2px] ring-offset-[#1b1c20] scale-110 z-10'
                            : 'border border-white/25 hover:border-white/60'
                        } ${!isVis && !isActive ? 'opacity-35' : ''}`}
                        style={{ backgroundColor: meta.swatchColor }}
                      >
                        {count > 0 && (
                          <span className="absolute -bottom-1 -right-1 min-w-[13px] h-3.5 px-0.5 rounded-full bg-slate-950/95 border border-slate-600 text-[8px] font-mono tabular-nums font-bold text-white flex items-center justify-center leading-none">
                            {count}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Kompaktowy pasek używanych warstw */}
              {usedGroups.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                  <span className="text-[11px] text-slate-400 mr-1">Użyte warstwy:</span>
                  {usedGroups.map(({ gid, meta, count, enabledCount, isVis }) => {
                    const isActive = customGeometry.activeGroup === gid;
                    return (
                      <div
                        key={gid}
                        title={meta.colorName}
                        className={`inline-flex items-center gap-1.5 px-1.5 py-0.5 rounded-lg border text-xs ${
                          isActive
                            ? 'bg-slate-900 border-sky-400/70 text-white'
                            : 'bg-[#0b101b] border-slate-800 text-slate-300'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateCustomGeometry((prev) => ({
                              ...prev,
                              activeGroup: gid,
                              visibleGroups: { ...prev.visibleGroups, [gid]: true },
                            }))
                          }
                          title={`${meta.colorName} (${enabledCount}/${count})`}
                          className="inline-flex items-center gap-1 cursor-pointer"
                        >
                          <span
                            className="w-2.5 h-2.5 rounded-full border border-white/30 shrink-0"
                            style={{ backgroundColor: meta.swatchColor }}
                          />
                          <span className="font-mono tabular-nums text-[10px] text-slate-300">
                            ({enabledCount === count ? count : `${enabledCount}/${count}`})
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateCustomGeometry((prev) => ({
                              ...prev,
                              visibleGroups: {
                                ...prev.visibleGroups,
                                [gid]: !prev.visibleGroups[gid],
                              },
                            }))
                          }
                          className="text-slate-400 hover:text-white cursor-pointer"
                          title={isVis ? `Ukryj ${meta.colorName}` : `Pokaż ${meta.colorName}`}
                        >
                          {isVis ? (
                            <Eye className="w-3.5 h-3.5 text-sky-300" />
                          ) : (
                            <EyeOff className="w-3.5 h-3.5 text-slate-600" />
                          )}
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            {/* Sekcja 2: Szybkie łączenie punktów */}
            <section className="space-y-2.5 pt-3 border-t border-slate-800/80">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xs font-semibold text-slate-300">
                  Szybki wybór punktów (kliknij 1. i 2. punkt)
                </h3>
                <span className="text-[11px] text-slate-500">
                  Działa zamiennie z klikaniem na kole
                </span>
              </div>

              <div className="space-y-2">
                {renderPointRow('Osie główne', axesPoints)}
                {renderPointRow('Światła, węzły, rdzeń i oczka', lightsPoints)}
                {renderPointRow('Punkty hermetyczne (Paulus z Aleksandrii)', hermeticLotsPoints)}
                {renderPointRow('Planety', planetPoints)}
              </div>
            </section>

            {/* Sekcja 3: Warstwy geometryczne wynikowe + osie tła */}
            <section className="space-y-2.5 pt-3 border-t border-slate-800/80">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-2">
                  <h3 className="text-xs font-semibold text-slate-300">
                    Warstwy analizy geometrycznej
                  </h3>
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateCustomGeometry((prev) => ({
                          ...prev,
                          showIntersections: !prev.showIntersections,
                        }))
                      }
                      className={`px-2.5 py-2 rounded-lg border text-xs font-medium cursor-pointer text-left transition-colors ${
                        customGeometry.showIntersections
                          ? 'bg-sky-500/15 text-sky-200 border-sky-500/50'
                          : 'bg-[#0b101b] text-slate-400 border-slate-800 hover:border-slate-700'
                      }`}
                    >
                      Oczka przecięć ({computedGeo.intersections.length})
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateCustomGeometry((prev) => ({
                          ...prev,
                          showSymmetryAxes: !prev.showSymmetryAxes,
                        }))
                      }
                      className={`px-2.5 py-2 rounded-lg border text-xs font-medium cursor-pointer text-left transition-colors ${
                        customGeometry.showSymmetryAxes
                          ? 'bg-sky-500/15 text-sky-200 border-sky-500/50'
                          : 'bg-[#0b101b] text-slate-400 border-slate-800 hover:border-slate-700'
                      }`}
                    >
                      Osie symetrii oczek
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateCustomGeometry((prev) => ({
                          ...prev,

                          showEyeletBridge: !prev.showEyeletBridge,
                        }))
                      }
                      className={`px-2.5 py-2 rounded-lg border text-xs font-medium cursor-pointer text-left transition-colors ${
                        customGeometry.showEyeletBridge
                          ? 'bg-amber-500/15 text-amber-200 border-amber-500/50'
                          : 'bg-[#0b101b] text-slate-400 border-slate-800 hover:border-slate-700'
                      }`}
                    >
                      Mostek i środek S
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateCustomGeometry((prev) => ({
                          ...prev,
                          showChordMidpoints: !prev.showChordMidpoints,
                        }))
                      }
                      className={`px-2.5 py-2 rounded-lg border text-xs font-medium cursor-pointer text-left transition-colors ${
                        customGeometry.showChordMidpoints
                          ? 'bg-purple-500/15 text-purple-200 border-purple-500/50'
                          : 'bg-[#0b101b] text-slate-400 border-slate-800 hover:border-slate-700'
                      }`}
                    >
                      Kąty i środki cięciw
                    </button>
                  </div>
                </div>

                <div className="space-y-2">
                  <h3 className="text-xs font-semibold text-slate-300">
                    Widoczność osi tła (synchronizacja)
                  </h3>
                  <div className="grid grid-cols-1 gap-1.5">
                    <div className="grid grid-cols-2 gap-1.5">
                      <button
                        type="button"
                        onClick={() => onToggleCrossedChords()}
                        className={`px-2.5 py-2 rounded-lg border text-xs font-medium cursor-pointer text-left transition-colors ${
                          showCrossedChords
                            ? 'bg-teal-500/15 text-teal-200 border-teal-500/50'
                            : 'bg-[#0b101b] text-slate-400 border-slate-800 hover:border-slate-700'
                        }`}
                      >
                        Cięciwy ⊗ / ⦶: {showCrossedChords ? 'WŁ' : 'WYŁ'}
                      </button>
                      <button
                        type="button"
                        onClick={() => onToggleAxes()}
                        className={`px-2.5 py-2 rounded-lg border text-xs font-medium cursor-pointer text-left transition-colors ${
                          showAxes
                            ? 'bg-emerald-500/15 text-emerald-200 border-emerald-500/50'
                            : 'bg-[#0b101b] text-slate-400 border-slate-800 hover:border-slate-700'
                        }`}
                      >
                        Osie główne: {showAxes ? 'WŁ' : 'WYŁ'}
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        const anyOn = showAxes || showCrossedChords;
                        onToggleAxes(!anyOn);
                        onToggleCrossedChords(!anyOn);
                      }}
                      className="px-2.5 py-2 rounded-lg border bg-[#0b101b] hover:bg-slate-800 border-slate-700 text-sky-300 text-xs font-medium cursor-pointer transition-colors"
                    >
                      {showAxes || showCrossedChords
                        ? 'Ukryj wszystkie osie tła (czyste pole badań)'
                        : 'Przywróć osie główne i cięciwy ⊗ / ⦶'}
                    </button>
                  </div>
                </div>
              </div>
            </section>

            {/* Sekcja 4: Dynamiczne układy ze źródeł astrologicznych (na bieżącej dacie i lokalizacji) */}
            <section className="space-y-2.5 pt-3 border-t border-slate-800/80">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-xs font-semibold text-sky-300">
                  Układy ze źródeł astrologicznych (na bieżącej dacie)
                </h3>
                <span className="text-[11px] text-slate-500">
                  Przeliczane na żywo dla aktualnego czasu i miejsca
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {LIVE_SOURCE_PRESETS.map((preset) => {
                  const isSelected = activeLiveId === preset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      title={preset.subtitle}
                      onClick={() => handleApplyLiveSourcePreset(preset.id)}
                      className={`p-2.5 rounded-xl border text-left cursor-pointer transition-colors space-y-1 ${
                        isSelected
                          ? 'bg-slate-900/95 border-sky-400/80 shadow-[0_0_14px_rgba(56,189,248,0.16)]'
                          : 'bg-[#0b101b] hover:bg-slate-900 border-slate-800 hover:border-sky-400/50'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className="text-xs font-semibold text-slate-100 leading-snug">
                          {preset.title}
                        </span>
                        <span className="flex items-center gap-1 shrink-0 pt-0.5">
                          {preset.colors.map((cid) => (
                            <span
                              key={cid}
                              className="w-2.5 h-2.5 rounded-full border border-white/30"
                              style={{ backgroundColor: CUSTOM_CHORD_GROUPS[cid].swatchColor }}
                            />
                          ))}
                        </span>
                      </div>
                      <div className="text-[11px] text-sky-300/90 font-medium">
                        {preset.sourceTag}
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>
          </>
        )}
      </div>
    </div>
  );
};
