import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Play, Pause, RotateCcw, Sparkles } from 'lucide-react';
import {
  OSRODKI_PRYZMATU,
  OsrodekPryzmatuId,
  SCENARIUSZE_PRYZMATU,
  StanowiskoPryzmatuId,
  dlugoscFaliNaKolorHex,
  obliczStanowiskoBilardu,
  obliczStanowiskoKanaluPlateau,
  obliczStanowiskoPryzmatu,
  obliczStanowiskoPseudosfery,
  pobierzOsrodek,
} from './fizykaPryzmatuIKaustyk';
import {
  STORAGE_KEYS,
  loadPersistedState,
  savePersistedState,
} from './zapisStanuWarsztatu';
import type { ZlecenieEksperymentuMagnetycznego } from '../../narzedzia/nawigacjaWarsztatu';

interface StanPryzmatuZapis {
  stanowisko: StanowiskoPryzmatuId;
  osrodekId: OsrodekPryzmatuId;
  katLamiacyDeg: number;
  katPadaniaDeg: number;
  trybSwiatla: 'biale' | 'laser';
  dlugoscLaseraNm: number;
  drugiPryzmatNewtona: boolean;
  odlegloscEkranu: number;
  obrotKanaluDeg: number;
  liczbaPromieniPlateau: number;
  parametrTrafieniaB: number;
  liczbaOdbicK: number;
  splaszczenieElipsy: number;
  pochylenieUkosne3DDeg: number;
  trybPekPromieni: boolean;
  przesuniecieZrodlaB: number;
  silaKrzywizny: number;
  pokazSiatkeMobiusa: boolean;
  animujCzolaFal: boolean;
}

const DOMYSLNY_STAN: StanPryzmatuZapis = {
  stanowisko: 'pryzmat_dyspersja',
  osrodekId: 'szklo_flint',
  katLamiacyDeg: 60,
  katPadaniaDeg: 50,
  trybSwiatla: 'biale',
  dlugoscLaseraNm: 532,
  drugiPryzmatNewtona: false,
  odlegloscEkranu: 0.72,
  obrotKanaluDeg: 18,
  liczbaPromieniPlateau: 21,
  parametrTrafieniaB: 0.48,
  liczbaOdbicK: 8,
  splaszczenieElipsy: 0,
  pochylenieUkosne3DDeg: 0,
  trybPekPromieni: false,
  przesuniecieZrodlaB: 0,
  silaKrzywizny: 1.0,
  pokazSiatkeMobiusa: false,
  animujCzolaFal: true,
};

const ZAKLADKI_STANOWISK: Array<{
  id: StanowiskoPryzmatuId;
  tytul: string;
  podtytul: string;
}> = [
  {
    id: 'pryzmat_dyspersja',
    tytul: '1. Pryzmat i Lód',
    podtytul: 'Rozszczepienie barw, zwolnienie fali i uwięzienie wewnętrzne',
  },
  {
    id: 'kanal_plateau',
    tytul: '2. Kanał Plateau',
    podtytul: 'Wklęsły pryzmat hiperboliczny piany (Rys. 3.2c i Rys. 2–3)',
  },
  {
    id: 'bilard_cylindryczny',
    tytul: '3. Pręcik i Bilard',
    podtytul: 'Wielokąty gwiaździste Fareya i ukośny stożek 3D (Rys. 16)',
  },
  {
    id: 'soczewka_pseudosferyczna',
    tytul: '4. Nóżka Kieliszka',
    podtytul: 'Soczewka o ujemnej krzywiźnie i Pierścień Halo',
  },
];

export interface PracowniaPryzmatuIKaustykProps {
  externalExperimentRequest?: ZlecenieEksperymentuMagnetycznego | null;
}

export const PracowniaPryzmatuIKaustyk: React.FC<PracowniaPryzmatuIKaustykProps> = ({
  externalExperimentRequest,
}) => {
  const [stan, setStan] = useState<StanPryzmatuZapis>(() => {
    const saved = loadPersistedState<StanPryzmatuZapis>(STORAGE_KEYS.prismCaustics);
    return {
      ...DOMYSLNY_STAN,
      ...(saved ?? {}),
    };
  });

  const [aktywnyScenariuszId, setAktywnyScenariuszId] = useState<string>('pryzmat_flint_60');
  const mainCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const screenCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const fazaAnimacjiRef = useRef<number>(0);
  const przeciaganieRef = useRef<boolean>(false);
  const ostatniZnacznikRef = useRef<number>(0);

  useEffect(() => {
    savePersistedState<StanPryzmatuZapis>(STORAGE_KEYS.prismCaustics, stan);
  }, [stan]);

  const zastosujScenariusz = (scenId: string) => {
    const sc = SCENARIUSZE_PRYZMATU.find((s) => s.id === scenId);
    if (!sc) return;
    setAktywnyScenariuszId(sc.id);
    setStan((prev) => ({
      ...prev,
      stanowisko: sc.stanowisko,
      osrodekId: sc.osrodekId,
      ...(sc.katLamiacyDeg !== undefined ? { katLamiacyDeg: sc.katLamiacyDeg } : {}),
      ...(sc.katPadaniaDeg !== undefined ? { katPadaniaDeg: sc.katPadaniaDeg } : {}),
      ...(sc.trybSwiatla !== undefined ? { trybSwiatla: sc.trybSwiatla } : {}),
      ...(sc.dlugoscLaseraNm !== undefined ? { dlugoscLaseraNm: sc.dlugoscLaseraNm } : {}),
      ...(sc.drugiPryzmatNewtona !== undefined
        ? { drugiPryzmatNewtona: sc.drugiPryzmatNewtona }
        : {}),
      ...(sc.obrotKanaluDeg !== undefined ? { obrotKanaluDeg: sc.obrotKanaluDeg } : {}),
      ...(sc.parametrTrafieniaB !== undefined
        ? { parametrTrafieniaB: sc.parametrTrafieniaB }
        : {}),
      ...(sc.liczbaOdbicK !== undefined ? { liczbaOdbicK: sc.liczbaOdbicK } : {}),
      ...(sc.splaszczenieElipsy !== undefined
        ? { splaszczenieElipsy: sc.splaszczenieElipsy }
        : {}),
      ...(sc.pochylenieUkosne3DDeg !== undefined
        ? { pochylenieUkosne3DDeg: sc.pochylenieUkosne3DDeg }
        : {}),
      ...(sc.trybPekPromieni !== undefined ? { trybPekPromieni: sc.trybPekPromieni } : {}),
      ...(sc.przesuniecieZrodlaB !== undefined
        ? { przesuniecieZrodlaB: sc.przesuniecieZrodlaB }
        : {}),
    }));
  };

  useEffect(() => {
    if (
      !externalExperimentRequest ||
      externalExperimentRequest.podzakladka !== 'pryzmat-i-kaustyki' ||
      externalExperimentRequest.znacznikCzasu === ostatniZnacznikRef.current
    ) {
      return;
    }
    ostatniZnacznikRef.current = externalExperimentRequest.znacznikCzasu;

    if (externalExperimentRequest.presetPryzmatuId) {
      zastosujScenariusz(externalExperimentRequest.presetPryzmatuId);
      return;
    }
    if (externalExperimentRequest.stanowiskoPryzmatu) {
      setStan((prev) => ({
        ...prev,
        stanowisko: externalExperimentRequest.stanowiskoPryzmatu!,
      }));
    }
  }, [externalExperimentRequest]);

  const osrodek = useMemo(() => pobierzOsrodek(stan.osrodekId), [stan.osrodekId]);

  const wynikPryzmat = useMemo(
    () =>
      stan.stanowisko === 'pryzmat_dyspersja'
        ? obliczStanowiskoPryzmatu({
            osrodekId: stan.osrodekId,
            katLamiacyDeg: stan.katLamiacyDeg,
            katPadaniaDeg: stan.katPadaniaDeg,
            trybSwiatla: stan.trybSwiatla,
            dlugoscLaseraNm: stan.dlugoscLaseraNm,
            drugiPryzmatNewtona: stan.drugiPryzmatNewtona,
            odlegloscEkranu: stan.odlegloscEkranu,
          })
        : null,
    [
      stan.stanowisko,
      stan.osrodekId,
      stan.katLamiacyDeg,
      stan.katPadaniaDeg,
      stan.trybSwiatla,
      stan.dlugoscLaseraNm,
      stan.drugiPryzmatNewtona,
      stan.odlegloscEkranu,
    ]
  );

  const wynikPlateau = useMemo(
    () =>
      stan.stanowisko === 'kanal_plateau'
        ? obliczStanowiskoKanaluPlateau({
            osrodekId: stan.osrodekId,
            obrotKanaluDeg: stan.obrotKanaluDeg,
            liczbaPromieni: stan.liczbaPromieniPlateau,
            dlugoscLaseraNm: stan.dlugoscLaseraNm,
          })
        : null,
    [stan.stanowisko, stan.osrodekId, stan.obrotKanaluDeg, stan.liczbaPromieniPlateau, stan.dlugoscLaseraNm]
  );

  const wynikBilard = useMemo(
    () =>
      stan.stanowisko === 'bilard_cylindryczny'
        ? obliczStanowiskoBilardu({
            osrodekId: stan.osrodekId,
            parametrTrafieniaB: stan.parametrTrafieniaB,
            liczbaOdbicK: stan.liczbaOdbicK,
            splaszczenieElipsy: stan.splaszczenieElipsy,
            pochylenieUkosne3DDeg: stan.pochylenieUkosne3DDeg,
            trybPekPromieni: stan.trybPekPromieni,
            dlugoscLaseraNm: stan.dlugoscLaseraNm,
          })
        : null,
    [
      stan.stanowisko,
      stan.osrodekId,
      stan.parametrTrafieniaB,
      stan.liczbaOdbicK,
      stan.splaszczenieElipsy,
      stan.pochylenieUkosne3DDeg,
      stan.trybPekPromieni,
      stan.dlugoscLaseraNm,
    ]
  );

  const wynikPseudosfera = useMemo(
    () =>
      stan.stanowisko === 'soczewka_pseudosferyczna'
        ? obliczStanowiskoPseudosfery({
            osrodekId: stan.osrodekId,
            przesuniecieZrodlaB: stan.przesuniecieZrodlaB,
            silaKrzywizny: stan.silaKrzywizny,
            dlugoscLaseraNm: stan.dlugoscLaseraNm,
          })
        : null,
    [
      stan.stanowisko,
      stan.osrodekId,
      stan.przesuniecieZrodlaB,
      stan.silaKrzywizny,
      stan.dlugoscLaseraNm,
    ]
  );

  // Rysowanie głównego przekroju optycznego + animacja czół falowych
  useEffect(() => {
    let rafId = 0;
    const rysujKlatke = () => {
      const canvas = mainCanvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);

      // Tło ciemni optycznej z subtelną siatką pomiarową
      ctx.fillStyle = '#040814';
      ctx.fillRect(0, 0, w, h);

      ctx.strokeStyle = 'rgba(148, 163, 184, 0.08)';
      ctx.lineWidth = 1;
      for (let gx = 40; gx < w; gx += 40) {
        ctx.beginPath();
        ctx.moveTo(gx, 0);
        ctx.lineTo(gx, h);
        ctx.stroke();
      }
      for (let gy = 40; gy < h; gy += 40) {
        ctx.beginPath();
        ctx.moveTo(0, gy);
        ctx.lineTo(w, gy);
        ctx.stroke();
      }

      const scale = Math.min(w / 2.75, h / 1.95);
      const cx = w * 0.5;
      const cy = h * 0.52;
      const toX = (x: number) => cx + x * scale;
      const toY = (y: number) => cy + y * scale;

      const faza = fazaAnimacjiRef.current;
      const rysujCzolaNaOdcinku = (
        x1: number,
        y1: number,
        x2: number,
        y2: number,
        wewnatrz: boolean,
        kolor: string
      ) => {
        if (!stan.animujCzolaFal) return;
        const dx = x2 - x1;
        const dy = y2 - y1;
        const len = Math.hypot(dx, dy);
        if (len < 18) return;
        const ux = dx / len;
        const uy = dy / len;
        const nx = -uy;
        const ny = ux;
        // Wewnątrz gęstego ośrodka odstęp grzbietów fali jest mniejszy (odwrotnie proporcjonalny do oporu ośrodka)
        const czynnikZwolnienia =
          stan.osrodekId === 'kondensat' ? 3.2 : Math.max(1.0, osrodek.nZielen);
        const odstep = wewnatrz ? Math.max(7, 26 / czynnikZwolnienia) : 26;
        const przesuw = ((faza * (wewnatrz ? 26 / czynnikZwolnienia : 26)) % odstep + odstep) % odstep;

        ctx.strokeStyle = kolor;
        ctx.globalAlpha = wewnatrz ? 0.52 : 0.34;
        ctx.lineWidth = 1.4;
        for (let d = przesuw; d < len; d += odstep) {
          const px = x1 + ux * d;
          const py = y1 + uy * d;
          ctx.beginPath();
          ctx.moveTo(px - nx * 5.5, py - ny * 5.5);
          ctx.lineTo(px + nx * 5.5, py + ny * 5.5);
          ctx.stroke();
        }
        ctx.globalAlpha = 1;
      };

      // 1. Pryzmat trójkątny
      if (wynikPryzmat) {
        const rysujTrojkat = (verts: [{ x: number; y: number }, { x: number; y: number }, { x: number; y: number }]) => {
          ctx.beginPath();
          ctx.moveTo(toX(verts[0].x), toY(verts[0].y));
          ctx.lineTo(toX(verts[1].x), toY(verts[1].y));
          ctx.lineTo(toX(verts[2].x), toY(verts[2].y));
          ctx.closePath();
          ctx.fillStyle = osrodek.barwaSzkla;
          ctx.fill();
          ctx.strokeStyle = 'rgba(186, 230, 253, 0.72)';
          ctx.lineWidth = 2;
          ctx.stroke();
        };

        rysujTrojkat(wynikPryzmat.wierzcholkiPryzmatu1);
        if (wynikPryzmat.wierzcholkiPryzmatu2) {
          rysujTrojkat(wynikPryzmat.wierzcholkiPryzmatu2);
        }

        // Linia ekranu rzutowego po prawej
        const sx = toX(wynikPryzmat.xEkranu);
        ctx.strokeStyle = 'rgba(248, 250, 252, 0.45)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(sx, toY(-0.82));
        ctx.lineTo(sx, toY(0.82));
        ctx.stroke();

        // Promienie i czoła falowe
        for (let i = 0; i < wynikPryzmat.odcinki.length; i++) {
          const seg = wynikPryzmat.odcinki[i];
          const x1 = toX(seg.od.x);
          const y1 = toY(seg.od.y);
          const x2 = toX(seg.do.x);
          const y2 = toY(seg.do.y);

          ctx.strokeStyle = seg.kolorHex;
          ctx.globalAlpha = seg.jasnosc;
          ctx.lineWidth = seg.typ === 'padajacy' ? 3.2 : seg.typ === 'odbity' ? 1.4 : 2.2;
          ctx.beginPath();
          ctx.moveTo(x1, y1);
          ctx.lineTo(x2, y2);
          ctx.stroke();
          ctx.globalAlpha = 1;

          if (seg.typ === 'padajacy' || (i === 2 && seg.wewnatrzOsrodka)) {
            rysujCzolaNaOdcinku(x1, y1, x2, y2, seg.wewnatrzOsrodka, seg.kolorHex);
          }
        }

        // Etykiety pomocnicze
        ctx.fillStyle = '#94a3b8';
        ctx.font = '11px ui-monospace, SFMono-Regular, monospace';
        ctx.fillText(`Ośrodek: ${osrodek.krotkaNazwa}`, 14, 22);
        ctx.fillText(`Kąt łamiący: ${stan.katLamiacyDeg}°`, 14, 38);
        ctx.fillText(`Ekran`, sx - 16, toY(-0.85));
      }

      // 2. Wklęsły kanał piany Plateau
      if (wynikPlateau) {
        // Rysujemy trzy bańki powietrza ograniczające wklęsły trójkąt cieczowy w środku
        for (let k = 0; k < 3; k++) {
          const b = wynikPlateau.banki[k];
          ctx.beginPath();
          ctx.arc(toX(b.cx), toY(b.cy), b.r * scale, 0, Math.PI * 2);
          ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
          ctx.fill();
          ctx.strokeStyle = 'rgba(56, 189, 248, 0.45)';
          ctx.lineWidth = 1.6;
          ctx.stroke();
        }

        // Subtelne oznaczenie środka kanału cieczowego
        ctx.beginPath();
        ctx.arc(cx, cy, Math.max(8, wynikPlateau.promienWpisany * scale * 1.6), 0, Math.PI * 2);
        ctx.fillStyle = osrodek.barwaSzkla;
        ctx.fill();

        for (let i = 0; i < wynikPlateau.odcinki.length; i++) {
          const seg = wynikPlateau.odcinki[i];
          ctx.strokeStyle = seg.kolorHex;
          ctx.globalAlpha = seg.jasnosc;
          ctx.lineWidth = seg.typ === 'odbity' ? 1.4 : seg.wewnatrzOsrodka ? 2.1 : 1.7;
          ctx.beginPath();
          ctx.moveTo(toX(seg.od.x), toY(seg.od.y));
          ctx.lineTo(toX(seg.do.x), toY(seg.do.y));
          ctx.stroke();
          ctx.globalAlpha = 1;
        }

        ctx.fillStyle = '#94a3b8';
        ctx.font = '11px ui-monospace, SFMono-Regular, monospace';
        ctx.fillText('Wklęsły trójkątny kanał cieczy między trzema bańkami (Plateau)', 14, 22);
        ctx.fillStyle = '#fde047';
        ctx.fillText('Żółte wiązki: odbicia zewnętrzne (ogniska poboczne)', 14, 38);
      }

      // 3. Pręcik szklany — otwarty bilard optyczny i wielokąty gwiaździste Fareya
      if (wynikBilard) {
        ctx.beginPath();
        ctx.ellipse(
          cx,
          cy,
          wynikBilard.polosX * scale,
          wynikBilard.polosY * scale,
          0,
          0,
          Math.PI * 2
        );
        ctx.fillStyle = osrodek.barwaSzkla;
        ctx.fill();
        ctx.strokeStyle = 'rgba(186, 230, 253, 0.78)';
        ctx.lineWidth = 2.2;
        ctx.stroke();

        // Obwiednia kaustyczna (delikatne punkty zbieżności)
        ctx.fillStyle = 'rgba(250, 204, 21, 0.35)';
        for (let i = 0; i < wynikBilard.punktyKaustyki.length; i++) {
          const p = wynikBilard.punktyKaustyki[i];
          ctx.beginPath();
          ctx.arc(toX(p.x), toY(p.y), 2.4, 0, Math.PI * 2);
          ctx.fill();
        }

        for (let i = 0; i < wynikBilard.odcinki.length; i++) {
          const seg = wynikBilard.odcinki[i];
          const x1 = toX(seg.od.x);
          const y1 = toY(seg.od.y);
          const x2 = toX(seg.do.x);
          const y2 = toY(seg.do.y);

          ctx.strokeStyle = seg.kolorHex;
          ctx.globalAlpha = seg.jasnosc;
          ctx.lineWidth = seg.typ === 'padajacy' ? 2.6 : seg.wewnatrzOsrodka ? 2.0 : 1.5;
          ctx.beginPath();
          ctx.moveTo(x1, y1);
          ctx.lineTo(x2, y2);
          ctx.stroke();
          ctx.globalAlpha = 1;

          if (!stan.trybPekPromieni && i < 2) {
            rysujCzolaNaOdcinku(x1, y1, x2, y2, seg.wewnatrzOsrodka, seg.kolorHex);
          }
        }

        ctx.fillStyle = '#94a3b8';
        ctx.font = '11px ui-monospace, SFMono-Regular, monospace';
        ctx.fillText(`Układ cięciw: ${wynikBilard.etykietaWielokata}`, 14, 22);
        ctx.fillText(
          `Kąt kroku cięciwy: ${wynikBilard.katObrotuCieciwyDeg.toFixed(1)}°`,
          14,
          38
        );
      }

      // 4. Soczewka pseudosferyczna („nóżka kieliszka”)
      if (wynikPseudosfera) {
        ctx.beginPath();
        wynikPseudosfera.profilGorny.forEach((pt, idx) => {
          if (idx === 0) ctx.moveTo(toX(pt.x), toY(pt.y));
          else ctx.lineTo(toX(pt.x), toY(pt.y));
        });
        for (let idx = wynikPseudosfera.profilDolny.length - 1; idx >= 0; idx--) {
          const pt = wynikPseudosfera.profilDolny[idx];
          ctx.lineTo(toX(pt.x), toY(pt.y));
        }
        ctx.closePath();
        ctx.fillStyle = osrodek.barwaSzkla;
        ctx.fill();
        ctx.strokeStyle = 'rgba(186, 230, 253, 0.8)';
        ctx.lineWidth = 2;
        ctx.stroke();

        // Oś optyczna
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)';
        ctx.setLineDash([5, 5]);
        ctx.beginPath();
        ctx.moveTo(toX(-1.25), cy);
        ctx.lineTo(toX(1.25), cy);
        ctx.stroke();
        ctx.setLineDash([]);

        for (let i = 0; i < wynikPseudosfera.odcinki.length; i++) {
          const seg = wynikPseudosfera.odcinki[i];
          ctx.strokeStyle = seg.kolorHex;
          ctx.globalAlpha = seg.jasnosc;
          ctx.lineWidth = seg.wewnatrzOsrodka ? 2.0 : 1.5;
          ctx.beginPath();
          ctx.moveTo(toX(seg.od.x), toY(seg.od.y));
          ctx.lineTo(toX(seg.do.x), toY(seg.do.y));
          ctx.stroke();
          ctx.globalAlpha = 1;
        }

        // Punkt źródła po lewej
        const srcY = toY(stan.przesuniecieZrodlaB * 0.42);
        ctx.fillStyle = '#fde047';
        ctx.beginPath();
        ctx.arc(toX(-1.12), srcY, 6, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#94a3b8';
        ctx.font = '11px ui-monospace, SFMono-Regular, monospace';
        ctx.fillText('Przekrój soczewki o ujemnej krzywiźnie (stopka kieliszka)', 14, 22);
        ctx.fillText('Przeciągnij źródło w pionie, aby zamknąć Pierścień Halo', 14, 38);
      }

      if (stan.animujCzolaFal) {
        fazaAnimacjiRef.current += 0.025;
        rafId = window.requestAnimationFrame(rysujKlatke);
      }
    };

    rysujKlatke();
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [stan, osrodek, wynikPryzmat, wynikPlateau, wynikBilard, wynikPseudosfera]);

  // Rysowanie prawego podglądu: ekran widma / okrąg okołolaserowy / stożek 3D / obraz Pierścienia Halo
  useEffect(() => {
    const canvas = screenCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const w = canvas.width;
    const h = canvas.height;
    ctx.fillStyle = '#030712';
    ctx.fillRect(0, 0, w, h);

    if (wynikPryzmat) {
      ctx.fillStyle = '#cbd5e1';
      ctx.font = 'bold 11px sans-serif';
      ctx.fillText('Obraz na ekranie rzutowym', 12, 18);

      const midY = h * 0.54;
      const scaleY = h * 0.52;
      for (let i = 0; i < wynikPryzmat.trafieniaEkranu.length; i++) {
        const t = wynikPryzmat.trafieniaEkranu[i];
        if (t.uwiezionyWewnatrz) continue;
        const py = midY + t.yEkranu * scaleY;
        const grad = ctx.createRadialGradient(w * 0.5, py, 2, w * 0.5, py, 34);
        grad.addColorStop(0, t.kolorHex);
        grad.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = grad;
        ctx.fillRect(w * 0.14, py - 14, w * 0.72, 28);

        ctx.fillStyle = '#ffffff';
        ctx.globalAlpha = 0.65;
        ctx.fillRect(w * 0.24, py - 2, w * 0.52, 4);
        ctx.globalAlpha = 1;
      }

      if (wynikPryzmat.czyCalkowiteOdbicie) {
        ctx.fillStyle = '#f43f5e';
        ctx.font = 'bold 12px sans-serif';
        ctx.fillText('Całkowite odbicie wewnętrzne!', 14, h - 18);
      }
      return;
    }

    if (wynikPlateau) {
      const cx = w * 0.5;
      const cy = h * 0.54;
      const R = Math.min(w, h) * 0.34;
      ctx.fillStyle = '#cbd5e1';
      ctx.font = 'bold 11px sans-serif';
      ctx.fillText('Rzut na ekran: krąg i ogniska odbite', 12, 18);

      const kol = dlugoscFaliNaKolorHex(stan.dlugoscLaseraNm);
      ctx.strokeStyle = kol;
      ctx.lineWidth = 2.2;
      ctx.globalAlpha = 0.75;
      ctx.beginPath();
      ctx.arc(cx, cy, R, 0, Math.PI * 2);
      ctx.stroke();

      // 6 promieni dyfrakcyjnych od trójkątnego przekroju kanału (Rys. 3b)
      const rot = (stan.obrotKanaluDeg * Math.PI) / 180;
      ctx.lineWidth = 1.2;
      ctx.globalAlpha = 0.45;
      for (let s = 0; s < 6; s++) {
        const a = rot + (s * Math.PI) / 3;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx + Math.cos(a) * R * 1.28, cy + Math.sin(a) * R * 1.28);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;

      // Plamki odbite na obwodzie okręgu (ogniska poboczne)
      for (let i = 0; i < wynikPlateau.katyOdbicDeg.length; i += 3) {
        const rad = (wynikPlateau.katyOdbicDeg[i] * Math.PI) / 180;
        const px = cx + Math.cos(rad) * R;
        const py = cy + Math.sin(rad) * R;
        ctx.fillStyle = '#fef08a';
        ctx.beginPath();
        ctx.arc(px, py, 3.2, 0, Math.PI * 2);
        ctx.fill();
      }
      return;
    }

    if (wynikBilard) {
      const cx = w * 0.5;
      const cy = h * 0.56;
      const R = Math.min(w, h) * 0.34;
      const kol = dlugoscFaliNaKolorHex(stan.dlugoscLaseraNm);

      ctx.fillStyle = '#cbd5e1';
      ctx.font = 'bold 11px sans-serif';
      ctx.fillText('Stożek przestrzenny z pręcika (Rys. 16)', 12, 18);

      const tiltFactor = Math.sin((wynikBilard.katStozka3DDeg * Math.PI) / 180);
      const rx = R * (0.32 + 0.68 * tiltFactor);
      const ry = R * 0.85;

      ctx.strokeStyle = kol;
      ctx.lineWidth = 2.6;
      ctx.globalAlpha = 0.85;
      ctx.beginPath();
      ctx.ellipse(cx, cy, Math.max(8, rx), ry, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;

      // Kropka bezpośredniego promienia na obwodzie stożka
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(cx + Math.max(8, rx), cy, 4.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#94a3b8';
      ctx.font = '11px ui-monospace, SFMono-Regular, monospace';
      ctx.fillText(`Pochylenie 3D: ${wynikBilard.katStozka3DDeg.toFixed(0)}°`, 12, h - 14);
      return;
    }

    if (wynikPseudosfera) {
      const cx = w * 0.5;
      const cy = h * 0.54;
      const R = Math.min(w, h) * 0.42;

      ctx.fillStyle = '#cbd5e1';
      ctx.font = 'bold 11px sans-serif';
      ctx.fillText(
        stan.pokazSiatkeMobiusa
          ? 'Zniekształcenie 3 linii tła (Rys. 6c)'
          : wynikPseudosfera.czyZamknietyPierscien
            ? 'Zamknięty Pierścień Halo (widok w osi)'
            : 'Dwa łuki świetlne (widok poza osią)',
        12,
        18
      );

      // Obrys krawędzi soczewki
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.3)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(cx, cy, R, 0, Math.PI * 2);
      ctx.stroke();

      if (stan.pokazSiatkeMobiusa) {
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 2.0;
        wynikPseudosfera.linieSiatkiMobiusa.forEach((linia) => {
          ctx.beginPath();
          linia.forEach((pt, idx) => {
            const px = cx + pt.x * R;
            const py = cy + pt.y * R;
            if (idx === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          });
          ctx.stroke();
        });
      } else {
        const kol = dlugoscFaliNaKolorHex(stan.dlugoscLaseraNm);
        for (let i = 0; i < wynikPseudosfera.punktyObrazuHalo.length; i++) {
          const p = wynikPseudosfera.punktyObrazuHalo[i];
          ctx.fillStyle = kol;
          ctx.globalAlpha = p.jasnosc * 0.92;
          ctx.beginPath();
          ctx.arc(cx + p.x * R, cy + p.y * R, 3.6, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = 1;
      }
    }
  }, [stan, wynikPryzmat, wynikPlateau, wynikBilard, wynikPseudosfera]);

  // Interaktywne przeciąganie na głównym płótnie
  const obsluzWskaznik = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = mainCanvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const ny = ((e.clientY - rect.top) / Math.max(1, rect.height)) * 2 - 1;
    if (stan.stanowisko === 'pryzmat_dyspersja') {
      const kat = Math.round(Math.max(-70, Math.min(70, ny * -70)));
      setStan((prev) => ({ ...prev, katPadaniaDeg: kat }));
    } else if (stan.stanowisko === 'kanal_plateau') {
      const obr = Math.round(((ny + 1) * 0.5) * 120);
      setStan((prev) => ({ ...prev, obrotKanaluDeg: obr }));
    } else if (stan.stanowisko === 'bilard_cylindryczny') {
      const bVal = Math.round(Math.max(-0.96, Math.min(0.96, ny * 1.1)) * 100) / 100;
      setStan((prev) => ({ ...prev, parametrTrafieniaB: bVal }));
    } else if (stan.stanowisko === 'soczewka_pseudosferyczna') {
      const bVal = Math.round(Math.max(-1.0, Math.min(1.0, ny * 1.15)) * 100) / 100;
      setStan((prev) => ({ ...prev, przesuniecieZrodlaB: bVal }));
    }
  };

  const aktualnyScenariusz = SCENARIUSZE_PRYZMATU.find((s) => s.id === aktywnyScenariuszId);

  return (
    <div className="flex flex-col lg:flex-row h-full w-full bg-slate-950 text-slate-100 overflow-y-auto lg:overflow-hidden">
      {/* Lewa i środkowa strefa robocza */}
      <div className="flex-1 min-w-0 min-h-0 flex flex-col p-2.5 sm:p-3 gap-2.5 overflow-y-auto">
        {/* Pasek wyboru 4 stanowisk optycznych */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 shrink-0">
          {ZAKLADKI_STANOWISK.map((tab) => {
            const active = stan.stanowisko === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStan((prev) => ({ ...prev, stanowisko: tab.id }))}
                className={`px-2.5 py-2 rounded-xl border text-left transition cursor-pointer ${
                  active
                    ? 'bg-sky-500/20 border-sky-400/80 text-sky-100'
                    : 'bg-slate-900/90 border-slate-800 text-slate-400 hover:text-slate-200 hover:border-slate-700'
                }`}
              >
                <div className="text-xs font-bold leading-tight">{tab.tytul}</div>
                <div className="text-[10px] text-slate-400 mt-0.5 line-clamp-1">
                  {tab.podtytul}
                </div>
              </button>
            );
          })}
        </div>

        {/* Gotowe scenariusze badawcze jednym kliknięciem */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 shrink-0">
          <Sparkles className="w-3.5 h-3.5 text-amber-400 shrink-0" />
          {SCENARIUSZE_PRYZMATU.map((sc) => (
            <button
              key={sc.id}
              type="button"
              onClick={() => zastosujScenariusz(sc.id)}
              className={`px-2.5 py-1 rounded-lg border text-[11px] font-semibold whitespace-nowrap shrink-0 transition cursor-pointer ${
                aktywnyScenariuszId === sc.id
                  ? 'bg-amber-500/20 border-amber-400/75 text-amber-100'
                  : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-white'
              }`}
            >
              {sc.etykieta}
            </button>
          ))}
        </div>

        {/* Główne płótno przekroju + podgląd ekranu / obserwatora */}
        <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1.65fr)_minmax(240px,0.9fr)] gap-2.5 flex-1 min-h-[300px]">
          <div className="relative rounded-2xl border border-slate-800 bg-slate-950 overflow-hidden flex items-center justify-center min-h-[280px]">
            <canvas
              ref={mainCanvasRef}
              width={760}
              height={460}
              onPointerDown={(e) => {
                przeciaganieRef.current = true;
                e.currentTarget.setPointerCapture(e.pointerId);
                obsluzWskaznik(e);
              }}
              onPointerMove={(e) => {
                if (!przeciaganieRef.current) return;
                obsluzWskaznik(e);
              }}
              onPointerUp={() => {
                przeciaganieRef.current = false;
              }}
              className="w-full h-full object-contain cursor-ns-resize touch-none"
            />
            <button
              type="button"
              onClick={() =>
                setStan((prev) => ({ ...prev, animujCzolaFal: !prev.animujCzolaFal }))
              }
              className="absolute right-2.5 bottom-2.5 px-2.5 py-1 rounded-lg bg-slate-900/90 border border-slate-700 text-[11px] font-semibold text-slate-200 hover:text-white flex items-center gap-1.5 cursor-pointer"
            >
              {stan.animujCzolaFal ? (
                <>
                  <Pause className="w-3.5 h-3.5 text-sky-400" />
                  <span>Wstrzymaj czoła fal</span>
                </>
              ) : (
                <>
                  <Play className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Pokaż ruch czół fal</span>
                </>
              )}
            </button>
          </div>

          <div className="flex flex-col gap-2.5 min-h-[240px]">
            <div className="rounded-2xl border border-slate-800 bg-slate-950 overflow-hidden flex-1 min-h-[190px] flex items-center justify-center">
              <canvas
                ref={screenCanvasRef}
                width={320}
                height={260}
                className="w-full h-full object-contain"
              />
            </div>

            {/* Zwięzła karta odczytów fizycznych */}
            <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-3 space-y-1.5 text-xs">
              <div className="font-bold text-sky-300">Odczyty z pomiaru</div>
              {wynikPryzmat && (
                <>
                  <div className="flex justify-between text-slate-300">
                    <span>Prędkość czerwieni w ośrodku:</span>
                    <span className="font-mono text-rose-300">
                      {Math.round(wynikPryzmat.predkoscCzerwienKmS).toLocaleString('pl-PL')} km/s
                    </span>
                  </div>
                  <div className="flex justify-between text-slate-300">
                    <span>Prędkość fioletu w ośrodku:</span>
                    <span className="font-mono text-violet-300">
                      {Math.round(wynikPryzmat.predkoscFioletKmS).toLocaleString('pl-PL')} km/s
                    </span>
                  </div>
                  <div className="flex justify-between text-slate-300">
                    <span>Kąt graniczny uwięzienia:</span>
                    <span className="font-mono text-amber-300">
                      {wynikPryzmat.katGranicznyDeg.toFixed(1)}°
                    </span>
                  </div>
                  {wynikPryzmat.odchylenieCzerwienDeg !== null && (
                    <div className="flex justify-between text-slate-300">
                      <span>Rozpiętość kątowa widma:</span>
                      <span className="font-mono text-emerald-300">
                        {wynikPryzmat.szerokoscWidmaDeg.toFixed(2)}°
                      </span>
                    </div>
                  )}
                </>
              )}
              {wynikPlateau && (
                <>
                  <div className="flex justify-between text-slate-300">
                    <span>Wiązki odbite na zewnątrz:</span>
                    <span className="font-mono text-amber-300">
                      {wynikPlateau.katyOdbicDeg.length}
                    </span>
                  </div>
                  <div className="flex justify-between text-slate-300">
                    <span>Wiązki załamane przez klin:</span>
                    <span className="font-mono text-emerald-300">
                      {wynikPlateau.katyWyjsciaDeg.length}
                    </span>
                  </div>
                </>
              )}
              {wynikBilard && (
                <>
                  <div className="text-slate-200 font-semibold">
                    {wynikBilard.etykietaWielokata}
                  </div>
                  <div className="flex justify-between text-slate-300">
                    <span>Kąt kroku cięciwy:</span>
                    <span className="font-mono text-sky-300">
                      {wynikBilard.katObrotuCieciwyDeg.toFixed(1)}°
                    </span>
                  </div>
                </>
              )}
              {wynikPseudosfera && (
                <>
                  <div className="flex justify-between text-slate-300">
                    <span>Stan obrazu:</span>
                    <span className="font-semibold text-amber-300">
                      {wynikPseudosfera.czyZamknietyPierscien
                        ? 'Pełny Pierścień Halo'
                        : 'Dwa rozdzielone łuki'}
                    </span>
                  </div>
                  <div className="flex justify-between text-slate-300">
                    <span>Przesunięcie źródła od osi:</span>
                    <span className="font-mono text-sky-300">
                      {Math.abs(stan.przesuniecieZrodlaB).toFixed(2)}
                    </span>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Opis mechanizmu fizycznego */}
        <div className="rounded-xl border border-slate-800 bg-slate-900/65 px-3.5 py-2.5 text-xs text-slate-300 leading-relaxed shrink-0">
          <span className="font-bold text-amber-300 mr-1.5">Mechanizm fizyczny:</span>
          {aktualnyScenariusz && aktualnyScenariusz.stanowisko === stan.stanowisko
            ? aktualnyScenariusz.opis
            : osrodek.opisFizyczny}
        </div>
      </div>

      {/* Prawy panel sterowania parametrami */}
      <aside className="w-full lg:w-72 shrink-0 border-t lg:border-t-0 lg:border-l border-slate-800 bg-slate-900/90 p-3 flex flex-col gap-3 overflow-y-auto">
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-bold uppercase tracking-wider text-slate-300">
            Nastawy optyki ośrodka
          </h2>
          <button
            type="button"
            onClick={() => setStan(DOMYSLNY_STAN)}
            title="Przywróć domyślne nastawy"
            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Wybór ośrodka */}
        <div className="space-y-1.5">
          <label className="text-[11px] font-semibold text-slate-400 block">
            Ośrodek materialny bryły
          </label>
          <select
            value={stan.osrodekId}
            onChange={(e) =>
              setStan((prev) => ({
                ...prev,
                osrodekId: e.target.value as OsrodekPryzmatuId,
              }))
            }
            className="w-full px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-xs text-slate-100"
          >
            {OSRODKI_PRYZMATU.map((o) => (
              <option key={o.id} value={o.id}>
                {o.nazwa}
              </option>
            ))}
          </select>
          <p className="text-[11px] text-slate-400 leading-snug">{osrodek.opisFizyczny}</p>
        </div>

        {/* Kontrolki zależne od stanowiska */}
        {stan.stanowisko === 'pryzmat_dyspersja' && (
          <div className="space-y-3 pt-2 border-t border-slate-800">
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => setStan((prev) => ({ ...prev, trybSwiatla: 'biale' }))}
                className={`py-1.5 rounded-lg border text-xs font-semibold cursor-pointer ${
                  stan.trybSwiatla === 'biale'
                    ? 'bg-amber-500/20 border-amber-400 text-amber-100'
                    : 'bg-slate-950 border-slate-800 text-slate-400'
                }`}
              >
                Wiązka biała
              </button>
              <button
                type="button"
                onClick={() => setStan((prev) => ({ ...prev, trybSwiatla: 'laser' }))}
                className={`py-1.5 rounded-lg border text-xs font-semibold cursor-pointer ${
                  stan.trybSwiatla === 'laser'
                    ? 'bg-emerald-500/20 border-emerald-400 text-emerald-100'
                    : 'bg-slate-950 border-slate-800 text-slate-400'
                }`}
              >
                Laser jednobarwny
              </button>
            </div>

            {stan.trybSwiatla === 'laser' && (
              <div className="space-y-1">
                <div className="flex justify-between text-xs">
                  <span className="text-slate-400">Barwa lasera</span>
                  <span className="font-mono text-sky-300">{stan.dlugoscLaseraNm} nm</span>
                </div>
                <input
                  type="range"
                  min={405}
                  max={660}
                  step={5}
                  value={stan.dlugoscLaseraNm}
                  onChange={(e) =>
                    setStan((prev) => ({ ...prev, dlugoscLaseraNm: Number(e.target.value) }))
                  }
                  className="w-full accent-emerald-400"
                />
              </div>
            )}

            <div className="space-y-1">
              <div className="flex justify-between text-xs">
                <span className="text-slate-400">Kąt łamiący pryzmatu</span>
                <span className="font-mono text-sky-300">{stan.katLamiacyDeg}°</span>
              </div>
              <input
                type="range"
                min={20}
                max={95}
                step={1}
                value={stan.katLamiacyDeg}
                onChange={(e) =>
                  setStan((prev) => ({ ...prev, katLamiacyDeg: Number(e.target.value) }))
                }
                className="w-full accent-sky-400"
              />
              <div className="grid grid-cols-3 gap-1 pt-0.5">
                {[
                  { kat: 45, opis: '45°' },
                  { kat: 60, opis: '60° (lód/szkło)' },
                  { kat: 90, opis: '90° (halo 46°)' },
                ].map((k) => (
                  <button
                    key={k.kat}
                    type="button"
                    onClick={() => setStan((prev) => ({ ...prev, katLamiacyDeg: k.kat }))}
                    className="py-1 rounded bg-slate-950 border border-slate-800 text-[10px] text-slate-300 hover:border-sky-500 cursor-pointer"
                  >
                    {k.opis}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1">
              <div className="flex justify-between text-xs">
                <span className="text-slate-400">Kąt padania wiązki</span>
                <span className="font-mono text-sky-300">{stan.katPadaniaDeg}°</span>
              </div>
              <input
                type="range"
                min={-70}
                max={70}
                step={1}
                value={stan.katPadaniaDeg}
                onChange={(e) =>
                  setStan((prev) => ({ ...prev, katPadaniaDeg: Number(e.target.value) }))
                }
                className="w-full accent-sky-400"
              />
            </div>

            <div className="space-y-1">
              <div className="flex justify-between text-xs">
                <span className="text-slate-400">Odległość ekranu</span>
                <span className="font-mono text-sky-300">
                  {Math.round(stan.odlegloscEkranu * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={0.2}
                max={1.0}
                step={0.02}
                value={stan.odlegloscEkranu}
                onChange={(e) =>
                  setStan((prev) => ({ ...prev, odlegloscEkranu: Number(e.target.value) }))
                }
                className="w-full accent-sky-400"
              />
            </div>

            <label className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg bg-slate-950 border border-slate-800 text-xs cursor-pointer">
              <span className="text-slate-200">Drugi odwrócony pryzmat</span>
              <input
                type="checkbox"
                checked={stan.drugiPryzmatNewtona}
                onChange={(e) =>
                  setStan((prev) => ({
                    ...prev,
                    drugiPryzmatNewtona: e.target.checked,
                  }))
                }
                className="accent-sky-400"
              />
            </label>
          </div>
        )}

        {stan.stanowisko === 'kanal_plateau' && (
          <div className="space-y-3 pt-2 border-t border-slate-800">
            <div className="space-y-1">
              <div className="flex justify-between text-xs">
                <span className="text-slate-400">Obrót kanału piany</span>
                <span className="font-mono text-sky-300">{stan.obrotKanaluDeg}°</span>
              </div>
              <input
                type="range"
                min={0}
                max={120}
                step={1}
                value={stan.obrotKanaluDeg}
                onChange={(e) =>
                  setStan((prev) => ({ ...prev, obrotKanaluDeg: Number(e.target.value) }))
                }
                className="w-full accent-sky-400"
              />
            </div>
            <div className="space-y-1">
              <div className="flex justify-between text-xs">
                <span className="text-slate-400">Gęstość pęku promieni</span>
                <span className="font-mono text-sky-300">{stan.liczbaPromieniPlateau}</span>
              </div>
              <input
                type="range"
                min={9}
                max={35}
                step={2}
                value={stan.liczbaPromieniPlateau}
                onChange={(e) =>
                  setStan((prev) => ({
                    ...prev,
                    liczbaPromieniPlateau: Number(e.target.value),
                  }))
                }
                className="w-full accent-sky-400"
              />
            </div>
            <div className="space-y-1">
              <div className="flex justify-between text-xs">
                <span className="text-slate-400">Barwa lasera</span>
                <span className="font-mono text-emerald-300">{stan.dlugoscLaseraNm} nm</span>
              </div>
              <input
                type="range"
                min={405}
                max={660}
                step={5}
                value={stan.dlugoscLaseraNm}
                onChange={(e) =>
                  setStan((prev) => ({ ...prev, dlugoscLaseraNm: Number(e.target.value) }))
                }
                className="w-full accent-emerald-400"
              />
            </div>
          </div>
        )}

        {stan.stanowisko === 'bilard_cylindryczny' && (
          <div className="space-y-3 pt-2 border-t border-slate-800">
            <div className="space-y-1">
              <div className="flex justify-between text-xs">
                <span className="text-slate-400">Położenie trafienia w pręcik</span>
                <span className="font-mono text-sky-300">
                  {stan.parametrTrafieniaB.toFixed(2)}
                </span>
              </div>
              <input
                type="range"
                min={-0.95}
                max={0.95}
                step={0.01}
                value={stan.parametrTrafieniaB}
                onChange={(e) =>
                  setStan((prev) => ({
                    ...prev,
                    parametrTrafieniaB: Number(e.target.value),
                  }))
                }
                className="w-full accent-sky-400"
              />
            </div>

            <div className="space-y-1">
              <div className="flex justify-between text-xs">
                <span className="text-slate-400">Liczba odbić wewnętrznych</span>
                <span className="font-mono text-sky-300">{stan.liczbaOdbicK}</span>
              </div>
              <input
                type="range"
                min={1}
                max={12}
                step={1}
                value={stan.liczbaOdbicK}
                onChange={(e) =>
                  setStan((prev) => ({ ...prev, liczbaOdbicK: Number(e.target.value) }))
                }
                className="w-full accent-sky-400"
              />
            </div>

            <div className="space-y-1">
              <div className="flex justify-between text-xs">
                <span className="text-slate-400">Spłaszczenie przekroju elipsy</span>
                <span className="font-mono text-sky-300">
                  {Math.round(stan.splaszczenieElipsy * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={0.3}
                step={0.02}
                value={stan.splaszczenieElipsy}
                onChange={(e) =>
                  setStan((prev) => ({
                    ...prev,
                    splaszczenieElipsy: Number(e.target.value),
                  }))
                }
                className="w-full accent-sky-400"
              />
            </div>

            <div className="space-y-1">
              <div className="flex justify-between text-xs">
                <span className="text-slate-400">Ukośne pochylenie 3D (Rys. 16)</span>
                <span className="font-mono text-amber-300">
                  {stan.pochylenieUkosne3DDeg}°
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={60}
                step={2}
                value={stan.pochylenieUkosne3DDeg}
                onChange={(e) =>
                  setStan((prev) => ({
                    ...prev,
                    pochylenieUkosne3DDeg: Number(e.target.value),
                  }))
                }
                className="w-full accent-amber-400"
              />
            </div>

            <label className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg bg-slate-950 border border-slate-800 text-xs cursor-pointer">
              <span className="text-slate-200">Pełny pęk równoległych wiązek</span>
              <input
                type="checkbox"
                checked={stan.trybPekPromieni}
                onChange={(e) =>
                  setStan((prev) => ({ ...prev, trybPekPromieni: e.target.checked }))
                }
                className="accent-sky-400"
              />
            </label>
          </div>
        )}

        {stan.stanowisko === 'soczewka_pseudosferyczna' && (
          <div className="space-y-3 pt-2 border-t border-slate-800">
            <div className="space-y-1">
              <div className="flex justify-between text-xs">
                <span className="text-slate-400">Przesunięcie źródła od osi</span>
                <span className="font-mono text-amber-300">
                  {stan.przesuniecieZrodlaB.toFixed(2)}
                </span>
              </div>
              <input
                type="range"
                min={-1.0}
                max={1.0}
                step={0.02}
                value={stan.przesuniecieZrodlaB}
                onChange={(e) =>
                  setStan((prev) => ({
                    ...prev,
                    przesuniecieZrodlaB: Number(e.target.value),
                  }))
                }
                className="w-full accent-amber-400"
              />
              <div className="grid grid-cols-3 gap-1 pt-0.5">
                {[
                  { b: 0.75, opis: 'Poza osią' },
                  { b: 0.22, opis: '2 łuki' },
                  { b: 0, opis: 'Pierścień' },
                ].map((opt) => (
                  <button
                    key={opt.opis}
                    type="button"
                    onClick={() =>
                      setStan((prev) => ({ ...prev, przesuniecieZrodlaB: opt.b }))
                    }
                    className="py-1 rounded bg-slate-950 border border-slate-800 text-[10px] text-slate-300 hover:border-amber-400 cursor-pointer"
                  >
                    {opt.opis}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1">
              <div className="flex justify-between text-xs">
                <span className="text-slate-400">Krzywizna stopki kieliszka</span>
                <span className="font-mono text-sky-300">
                  {Math.round(stan.silaKrzywizny * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={0.5}
                max={1.5}
                step={0.05}
                value={stan.silaKrzywizny}
                onChange={(e) =>
                  setStan((prev) => ({
                    ...prev,
                    silaKrzywizny: Number(e.target.value),
                  }))
                }
                className="w-full accent-sky-400"
              />
            </div>

            <label className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg bg-slate-950 border border-slate-800 text-xs cursor-pointer">
              <span className="text-slate-200">Test 3 linii równoległych (Rys. 6c)</span>
              <input
                type="checkbox"
                checked={stan.pokazSiatkeMobiusa}
                onChange={(e) =>
                  setStan((prev) => ({
                    ...prev,
                    pokazSiatkeMobiusa: e.target.checked,
                  }))
                }
                className="accent-sky-400"
              />
            </label>
          </div>
        )}
      </aside>
    </div>
  );
};
