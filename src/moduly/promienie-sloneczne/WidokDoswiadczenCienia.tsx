import React, { useState } from 'react';
import { Columns3, Compass, Orbit, Sun } from 'lucide-react';
import { CelestialPosition } from '../../typy/astrologia';
import { SolarRayOpticsSimulator3D } from './pracownie/SymulatorOptykiPromieni3D';
import { SevenPillarsTorusLab } from './pracownie/PracowniaOsmiuSlupowTorusa';
import { ObeliskAnalemmaLab } from './pracownie/PracowniaAnalemmyObelisku';
import { AntarcticWaveguideLab } from './pracownie/PracowniaFalowoduAntarktydy';

export interface ShadowExperimentsViewProps {
  positions: CelestialPosition[];
  currentDate: Date;
  lat: number;
  lon: number;
  cityName: string;
  onSelectLocation: (newLat: number, newLon: number, newCity: string) => void;
  onDateTimeChange?: (newDate: Date) => void;
  onJumpTo3D: () => void;
}

type ShadowLabModuleId = 'rays3d' | 'pillars' | 'obelisk' | 'antarctica';

const LAB_TABS: Array<{
  id: ShadowLabModuleId;
  label: string;
  title: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  {
    id: 'rays3d',
    label: 'Promienie 3D',
    title: 'Trójwymiarowy symulator promieni słonecznych, płaskiej Tarczy Zodiaku, kopuły obserwatora i torusów',
    icon: Sun,
  },
  {
    id: 'pillars',
    label: '8 Słupów',
    title: 'Przekrój Torusa Rogowego i 8 słupów (12:00 + 00:00)',
    icon: Columns3,
  },
  {
    id: 'obelisk',
    label: 'Analemma',
    title: 'Obelisk, ślad cienia i pionowa ósemka analemmy',
    icon: Compass,
  },
  {
    id: 'antarctica',
    label: 'Antarktyda 360°',
    title: 'Kołowy pierścień Antarktydy i całodobowe Słońce polarne',
    icon: Orbit,
  },
];

export const ShadowExperimentsView: React.FC<ShadowExperimentsViewProps> = ({
  positions,
  currentDate,
  lat,
  lon,
  cityName,
  onSelectLocation,
  onDateTimeChange,
  onJumpTo3D,
}) => {
  const [activeModule, setActiveModule] = useState<ShadowLabModuleId>('rays3d');

  return (
    <div className="w-full h-full flex flex-col overflow-hidden bg-[#05070a]">
      {/* Kompaktowy pasek przełączania 4 stanowisk */}
      <div className="shrink-0 bg-slate-950/95 border-b border-slate-800/80 px-2.5 sm:px-4 py-1 flex items-center gap-1 overflow-x-auto no-scrollbar">
        {LAB_TABS.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeModule === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              title={tab.title}
              onClick={() => setActiveModule(tab.id)}
              className={`px-2.5 py-1 rounded-lg text-xs font-medium flex items-center gap-1.5 border transition-colors cursor-pointer shrink-0 ${
                isActive
                  ? 'bg-sky-500/20 border-sky-400/75 text-sky-100 shadow-[0_0_8px_rgba(56,189,248,0.18)]'
                  : 'bg-slate-900/80 border-slate-800 text-slate-400 hover:bg-slate-800 hover:text-slate-200'
              }`}
            >
              <Icon className="w-3.5 h-3.5 shrink-0" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {activeModule === 'rays3d' ? (
        <div className="relative flex-1 min-h-0 w-full overflow-hidden bg-[#05070a]">
          <SolarRayOpticsSimulator3D
            positions={positions}
            currentDate={currentDate}
            lat={lat}
            lon={lon}
          />
        </div>
      ) : (
        <div className="flex-1 min-h-0 w-full overflow-y-auto bg-[#05070a]">
          <div className="w-full max-w-[1440px] mx-auto px-3 sm:px-5 py-4 pb-10">
            {activeModule === 'pillars' && (
              <SevenPillarsTorusLab
                currentDate={currentDate}
                lat={lat}
                lon={lon}
                cityName={cityName}
                onSelectLocation={onSelectLocation}
                onDateTimeChange={onDateTimeChange}
                onJumpTo3D={onJumpTo3D}
              />
            )}

            {activeModule === 'obelisk' && (
              <ObeliskAnalemmaLab
                currentDate={currentDate}
                lat={lat}
                lon={lon}
                cityName={cityName}
                onSelectLocation={onSelectLocation}
                onDateTimeChange={onDateTimeChange}
                onJumpTo3D={onJumpTo3D}
              />
            )}

            {activeModule === 'antarctica' && (
              <AntarcticWaveguideLab
                currentDate={currentDate}
                lat={lat}
                lon={lon}
                cityName={cityName}
                onSelectLocation={onSelectLocation}
                onDateTimeChange={onDateTimeChange}
                onJumpTo3D={onJumpTo3D}
              />
            )}
          </div>
        </div>
      )}
    </div>
  );
};
