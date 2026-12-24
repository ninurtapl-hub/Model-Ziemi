import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import {
  ArrowUpDown,
  Compass,
  Disc,
  Eye,
  Layers,
  Orbit,
  Pause,
  Play,
  RotateCcw,
  Scissors,
  SlidersHorizontal,
  Sparkles,
  Sun,
  X,
} from 'lucide-react';
import { MobileBottomLeftDock } from '../../komponenty/MobilnyDolnyLewyDok';
import { PHI } from '../../narzedzia/slownikModelu';

type TrybKreślony = 'A' | 'B' | 'C';
type TrybZegaraSilnika = 'doba-i-rok' | 'pokaz-korbowy';
type UjecieKamery = 'ukosne' | 'przekroj' | 'wlot-leja' | 'dolna-misa';
type TrybOkienkaPrzekladni = 'trojka-w-czworce' | 'wiertlo-soczewkowe' | 'merkury-i-rozeta';

const PROMIEN_MISY = 4.25;
const PROMIEN_OKA_POLNOCY = 0.1;
const PROMIEN_KRZYWIZNY_MISY = Math.sqrt(PHI) * PROMIEN_MISY; // ok. 1,27202 * R
const ZLOTE_PI_LEJA = 4 / Math.sqrt(PHI); // ok. 3,1446055

function wzniesienieWkleslejMisy(r: number): number {
  const bezpieczneR = Math.max(0, Math.min(PROMIEN_MISY, r));
  const podPierwiastkiem = Math.max(
    0,
    PROMIEN_KRZYWIZNY_MISY * PROMIEN_KRZYWIZNY_MISY - bezpieczneR * bezpieczneR
  );
  return PROMIEN_KRZYWIZNY_MISY - Math.sqrt(podPierwiastkiem);
}

const POZIOM_DNA_MISY = 2.05;
const PROMIEN_ROWNIKA = PROMIEN_MISY * 0.5; // 2,125
const WZNIESIENIE_ROWNIKA = wzniesienieWkleslejMisy(PROMIEN_ROWNIKA);
const WYSOKOSC_ROWNIKA_OD_SERCA = POZIOM_DNA_MISY + WZNIESIENIE_ROWNIKA;
// Stożek Werteksu startuje z pełnego promienia PROMIEN_MISY na poziomie Serca Ziemi (y = 0)
// i zwęża się do połowy (PROMIEN_ROWNIKA) dokładnie na wysokości Równika obu mis:
const SZCZYT_WERTEKSU_Y = 2.0 * WYSOKOSC_ROWNIKA_OD_SERCA;

const PROMIEN_RAKA = PROMIEN_MISY * ((90 - 23.44) / 180);
const PROMIEN_KOZIOROZCA = PROMIEN_MISY * ((90 + 23.44) / 180);

function formatujPl(wartosc: number, cyfry = 2): string {
  if (!Number.isFinite(wartosc)) return '0';
  return wartosc.toFixed(cyfry).replace('.', ',');
}

function zwolnijObiekt3D(korzen: THREE.Object3D | null): void {
  if (!korzen) return;
  korzen.traverse((obiekt: any) => {
    if (obiekt.geometry && typeof obiekt.geometry.dispose === 'function') {
      obiekt.geometry.dispose();
    }
    if (obiekt.material) {
      if (Array.isArray(obiekt.material)) {
        obiekt.material.forEach((m: THREE.Material) => m.dispose());
      } else if (typeof obiekt.material.dispose === 'function') {
        obiekt.material.dispose();
      }
    }
  });
}

function zbudujTloGwiazd(): THREE.Points {
  const liczba = 420;
  const pozycje = new Float32Array(liczba * 3);
  let ziarno = 31337;
  const losuj = () => {
    ziarno = (ziarno * 16807) % 2147483647;
    return (ziarno - 1) / 2147483646;
  };
  for (let i = 0; i < liczba; i++) {
    const r = 38 + losuj() * 48;
    const th = losuj() * Math.PI * 2;
    const ph = Math.acos(2 * losuj() - 1);
    pozycje[i * 3] = r * Math.sin(ph) * Math.cos(th);
    pozycje[i * 3 + 1] = r * Math.cos(ph);
    pozycje[i * 3 + 2] = r * Math.sin(ph) * Math.sin(th);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pozycje, 3));
  return new THREE.Points(
    geo,
    new THREE.PointsMaterial({ color: 0xcbd5e1, size: 0.11, transparent: true, opacity: 0.38 })
  );
}

function dodajOdcinkiLinii(
  cel: THREE.Group,
  wspolrzedne: number[],
  kolor: number,
  przezroczystosc: number
): THREE.LineSegments | null {
  if (wspolrzedne.length < 6) return null;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(wspolrzedne, 3));
  const linie = new THREE.LineSegments(
    geo,
    new THREE.LineBasicMaterial({
      color: kolor,
      transparent: true,
      opacity: przezroczystosc,
      depthWrite: false,
    })
  );
  cel.add(linie);
  return linie;
}

function dodajPetleLinii(
  cel: THREE.Group,
  punkty: THREE.Vector3[],
  kolor: number,
  przezroczystosc: number
): THREE.LineLoop | null {
  if (punkty.length < 3) return null;
  const petla = new THREE.LineLoop(
    new THREE.BufferGeometry().setFromPoints(punkty),
    new THREE.LineBasicMaterial({
      color: kolor,
      transparent: true,
      opacity: przezroczystosc,
      depthWrite: false,
    })
  );
  cel.add(petla);
  return petla;
}

function zbudujSiatkeKreślonejMisy(znakY: 1 | -1): THREE.Group {
  const grupa = new THREE.Group();
  const kolorSiatki = znakY > 0 ? 0x10b981 : 0x38bdf8;

  // 24 południkowe łuki wklęsłej misy wyciętej z łuku złotego wrzeciona
  const poludniki: number[] = [];
  const liczbaPoludnikow = 24;
  const krokiR = 20;
  for (let m = 0; m < liczbaPoludnikow; m++) {
    const az = (m / liczbaPoludnikow) * Math.PI * 2;
    const ca = Math.cos(az);
    const sa = Math.sin(az);
    for (let ir = 0; ir < krokiR; ir++) {
      const r0 = PROMIEN_OKA_POLNOCY + (ir / krokiR) * (PROMIEN_MISY - PROMIEN_OKA_POLNOCY);
      const r1 = PROMIEN_OKA_POLNOCY + ((ir + 1) / krokiR) * (PROMIEN_MISY - PROMIEN_OKA_POLNOCY);
      const y0 = znakY * wzniesienieWkleslejMisy(r0);
      const y1 = znakY * wzniesienieWkleslejMisy(r1);
      poludniki.push(r0 * ca, y0, -r0 * sa, r1 * ca, y1, -r1 * sa);
    }
  }
  dodajOdcinkiLinii(grupa, poludniki, kolorSiatki, 0.34);

  // Delikatne równoleżniki pomocnicze tarczy wklęsłej misy
  for (const uPom of [0.16, 0.38, 0.62, 0.86]) {
    const r = uPom * PROMIEN_MISY;
    const y = znakY * wzniesienieWkleslejMisy(r);
    const pkt: THREE.Vector3[] = [];
    for (let i = 0; i < 84; i++) {
      const a = (i / 84) * Math.PI * 2;
      pkt.push(new THREE.Vector3(r * Math.cos(a), y, -r * Math.sin(a)));
    }
    dodajPetleLinii(grupa, pkt, kolorSiatki, 0.22);
  }

  // Cztery główne kręgi na wklęsłej misie: Rak, Równik (styk z Werteksem!), Koziorożec oraz Obrzeże
  const glowneKregi: Array<{ r: number; kolor: number; op: number }> = [
    { r: PROMIEN_OKA_POLNOCY, kolor: znakY > 0 ? 0xf43f5e : 0x38bdf8, op: 0.95 },
    { r: PROMIEN_RAKA, kolor: 0xf87171, op: 0.88 },
    { r: PROMIEN_ROWNIKA, kolor: 0x2dd4bf, op: 0.98 },
    { r: PROMIEN_KOZIOROZCA, kolor: 0x60a5fa, op: 0.88 },
    { r: PROMIEN_MISY, kolor: 0xe2e8f0, op: 0.82 },
  ];
  for (const krag of glowneKregi) {
    const y = znakY * wzniesienieWkleslejMisy(krag.r);
    const pkt: THREE.Vector3[] = [];
    for (let i = 0; i < 96; i++) {
      const a = (i / 96) * Math.PI * 2;
      pkt.push(new THREE.Vector3(krag.r * Math.cos(a), y, -krag.r * Math.sin(a)));
    }
    dodajPetleLinii(grupa, pkt, krag.kolor, krag.op);
  }

  return grupa;
}

function zbudujKreślonyTorusRogowy(znakY: 1 | -1, kolorHex: number): THREE.Group {
  const grupa = new THREE.Group();
  const rGlowny = PROMIEN_MISY * 0.5; // 2,125 — dotyka środkiem Bieguna w dnie misy (0) i sięga obrzeża (4,25)
  const rRuryPoziom = PROMIEN_MISY * 0.5;
  const rRuryPion = 1.38;
  const przesuniecieY = znakY * 1.08;

  // 16 południkowych kół stycznych w Biegunie misy
  const odcinkiZwykle: number[] = [];
  const odcinkiGlowne: number[] = [];
  const liczbaZeber = 16;
  const segV = 48;

  for (let m = 0; m < liczbaZeber; m++) {
    const u = (m / liczbaZeber) * Math.PI * 2;
    const cu = Math.cos(u);
    const su = Math.sin(u);
    const czyOsGlowna = m === 0 || m === liczbaZeber / 2;
    const bufor = czyOsGlowna ? odcinkiGlowne : odcinkiZwykle;

    for (let iv = 0; iv < segV; iv++) {
      const v0 = (iv / segV) * Math.PI * 2;
      const v1 = ((iv + 1) / segV) * Math.PI * 2;
      const r0 = rGlowny + rRuryPoziom * Math.cos(v0);
      const y0 = przesuniecieY + rRuryPion * Math.sin(v0);
      const r1 = rGlowny + rRuryPoziom * Math.cos(v1);
      const y1 = przesuniecieY + rRuryPion * Math.sin(v1);
      bufor.push(r0 * cu, y0, -r0 * su, r1 * cu, y1, -r1 * su);
    }
  }
  dodajOdcinkiLinii(grupa, odcinkiZwykle, kolorHex, 0.34);
  dodajOdcinkiLinii(grupa, odcinkiGlowne, kolorHex, 0.88);

  // Równoleżniki rury torusa rogowego
  for (const katV of [0, Math.PI * 0.35, Math.PI * 0.65, -Math.PI * 0.35]) {
    const r = rGlowny + rRuryPoziom * Math.cos(katV);
    const y = przesuniecieY + rRuryPion * Math.sin(katV);
    const pkt: THREE.Vector3[] = [];
    for (let i = 0; i < 84; i++) {
      const a = (i / 84) * Math.PI * 2;
      pkt.push(new THREE.Vector3(r * Math.cos(a), y, -r * Math.sin(a)));
    }
    dodajPetleLinii(grupa, pkt, kolorHex, katV === 0 ? 0.45 : 0.2);
  }

  return grupa;
}

function zbudujKreśloneKroploweSerce(promienBazowy = 0.44): THREE.Group {
  const grupa = new THREE.Group();
  const eps3 = -0.12 * promienBazowy;
  const odcinki: number[] = [];
  const poludniki = 12;
  const krokiA = 28;

  for (let j = 0; j < poludniki; j++) {
    const phi = (j / poludniki) * Math.PI * 2;
    const cp = Math.cos(phi);
    const sp = Math.sin(phi);
    let poprz: THREE.Vector3 | null = null;
    for (let i = 0; i <= krokiA; i++) {
      const alpha = (i / krokiA) * Math.PI;
      const ca = Math.cos(alpha);
      const sa = Math.sin(alpha);
      const sa2 = sa * sa;
      // Lekka trójdzielna modulacja Reuleaux na obwodzie Serca Ziemi
      const mod3 = 1 + 0.08 * Math.cos(3 * phi) * sa;
      const rho = (promienBazowy - 5 * eps3 * ca * ca * ca) * sa * mod3;
      const y = promienBazowy * ca - 5 * eps3 * sa2 * sa2 + 2.5 * eps3 * sa2 + eps3;
      const p = new THREE.Vector3(rho * cp, y, -rho * sp);
      if (poprz) odcinki.push(poprz.x, poprz.y, poprz.z, p.x, p.y, p.z);
      poprz = p;
    }
  }

  for (const fracA of [0.25, 0.5, 0.75]) {
    const alpha = fracA * Math.PI;
    const ca = Math.cos(alpha);
    const sa = Math.sin(alpha);
    const sa2 = sa * sa;
    const y = promienBazowy * ca - 5 * eps3 * sa2 * sa2 + 2.5 * eps3 * sa2 + eps3;
    const pkt: THREE.Vector3[] = [];
    for (let s = 0; s < 64; s++) {
      const phi = (s / 64) * Math.PI * 2;
      const mod3 = 1 + 0.08 * Math.cos(3 * phi) * sa;
      const rho = (promienBazowy - 5 * eps3 * ca * ca * ca) * sa * mod3;
      pkt.push(new THREE.Vector3(rho * Math.cos(phi), y, -rho * Math.sin(phi)));
    }
    dodajPetleLinii(grupa, pkt, 0xfb7185, fracA === 0.5 ? 0.95 : 0.65);
  }

  dodajOdcinkiLinii(grupa, odcinki, 0xf43f5e, 0.85);
  return grupa;
}

// Wspólny rysownik mini-panelu przekładni korbowej 2D (używany w trybie A oraz B)
function rysujPrzekladnieKorbowa2D(
  plotno: HTMLCanvasElement,
  tryb: TrybOkienkaPrzekladni,
  czasSek: number
): void {
  const ctx = plotno.getContext('2d');
  if (!ctx) return;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const rect = plotno.getBoundingClientRect();
  const w = Math.max(180, Math.floor((rect.width || 250) * dpr));
  const h = Math.max(140, Math.floor((rect.height || 185) * dpr));
  if (plotno.width !== w || plotno.height !== h) {
    plotno.width = w;
    plotno.height = h;
  }
  ctx.clearRect(0, 0, w, h);

  const cx = w * 0.5;
  const cy = h * 0.5;
  const R = Math.min(w, h) * 0.37;

  if (tryb === 'trojka-w-czworce') {
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.88)';
    ctx.lineWidth = 2.0 * dpr;
    ctx.strokeRect(cx - R, cy - R, R * 2, R * 2);

    ctx.strokeStyle = 'rgba(148, 163, 184, 0.22)';
    ctx.lineWidth = 1.0 * dpr;
    ctx.beginPath();
    ctx.moveTo(cx - R, cy);
    ctx.lineTo(cx + R, cy);
    ctx.moveTo(cx, cy - R);
    ctx.lineTo(cx, cy + R);
    ctx.stroke();

    const phi = czasSek * 0.9;
    const kappa = 0.115;
    const h0 = R * 0.99;
    const ecc = h0 * kappa;
    const ocx = cx - ecc * Math.cos(3 * phi);
    const ocy = cy + ecc * Math.sin(3 * phi);

    ctx.strokeStyle = 'rgba(244, 63, 94, 0.72)';
    ctx.lineWidth = 1.4 * dpr;
    ctx.beginPath();
    ctx.arc(cx, cy, ecc, 0, Math.PI * 2);
    ctx.stroke();

    ctx.beginPath();
    for (let s = 0; s <= 150; s++) {
      const th = (s / 150) * Math.PI * 2;
      const hv = h0 * (1 + kappa * Math.cos(3 * (th - phi)));
      const hp = -3 * h0 * kappa * Math.sin(3 * (th - phi));
      const px = ocx + hv * Math.cos(th) - hp * Math.sin(th);
      const py = ocy + hv * Math.sin(th) + hp * Math.cos(th);
      if (s === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fillStyle = 'rgba(52, 211, 153, 0.14)';
    ctx.fill();
    ctx.strokeStyle = '#34d399';
    ctx.lineWidth = 2.2 * dpr;
    ctx.stroke();

    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 2.4 * dpr;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(ocx, ocy);
    ctx.stroke();

    ctx.fillStyle = '#f43f5e';
    ctx.beginPath();
    ctx.arc(ocx, ocy, 3.8 * dpr, 0, Math.PI * 2);
    ctx.fill();
  } else if (tryb === 'wiertlo-soczewkowe') {
    const rTri = R * 1.12;
    ctx.beginPath();
    for (let k = 0; k < 3; k++) {
      const a = -Math.PI / 2 + (k * 2 * Math.PI) / 3;
      const px = cx + rTri * Math.cos(a);
      const py = cy + rTri * Math.sin(a);
      if (k === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.strokeStyle = 'rgba(248, 250, 252, 0.88)';
    ctx.lineWidth = 2.0 * dpr;
    ctx.stroke();

    ctx.beginPath();
    for (let s = 0; s <= 120; s++) {
      const ph = (s / 120) * Math.PI * 2;
      const a = -Math.PI / 2 + ph;
      const rr = rTri * (0.27 - 0.02 * Math.cos(3 * ph));
      const px = cx + rr * Math.cos(a);
      const py = cy + rr * Math.sin(a);
      if (s === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 1.8 * dpr;
    ctx.stroke();

    const crankPhi = czasSek * 1.5;
    const aNow = -Math.PI / 2 + crankPhi;
    const rrNow = rTri * (0.27 - 0.02 * Math.cos(3 * crankPhi));
    const lcx = cx + rrNow * Math.cos(aNow);
    const lcy = cy + rrNow * Math.sin(aNow);
    const lensSpin = -crankPhi * 0.5;

    const halfL = rTri * 0.74;
    const arcR = Math.sqrt(3) * rTri;
    const dOff = Math.sqrt(arcR * arcR - halfL * halfL);
    const spanDeg = (Math.asin(halfL / arcR) * 180) / Math.PI;

    ctx.beginPath();
    for (let s = 0; s <= 36; s++) {
      const a = ((-spanDeg + (2 * spanDeg * s) / 36) * Math.PI) / 180;
      const lx = arcR * Math.cos(a) - dOff;
      const ly = arcR * Math.sin(a);
      const px = lcx + lx * Math.cos(lensSpin) - ly * Math.sin(lensSpin);
      const py = lcy + lx * Math.sin(lensSpin) + ly * Math.cos(lensSpin);
      if (s === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    for (let s = 0; s <= 36; s++) {
      const a = ((spanDeg - (2 * spanDeg * s) / 36) * Math.PI) / 180;
      const lx = -(arcR * Math.cos(a) - dOff);
      const ly = arcR * Math.sin(a);
      const px = lcx + lx * Math.cos(lensSpin) - ly * Math.sin(lensSpin);
      const py = lcy + lx * Math.sin(lensSpin) + ly * Math.cos(lensSpin);
      ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fillStyle = 'rgba(250, 204, 21, 0.16)';
    ctx.fill();
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 2.2 * dpr;
    ctx.stroke();

    ctx.strokeStyle = '#f43f5e';
    ctx.lineWidth = 2.2 * dpr;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(lcx, lcy);
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(lcx, lcy, 3.4 * dpr, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Czterolistna rozeta poddyskowa (4) + trójlistna epitrochoida Merkurego (3) + przeciwbieżna Wenus
    ctx.beginPath();
    for (let s = 0; s <= 160; s++) {
      const a = (s / 160) * Math.PI * 2;
      const rr = R * (0.28 + 0.45 * Math.abs(Math.cos(2 * a)));
      const px = cx + rr * Math.cos(a);
      const py = cy + rr * Math.sin(a);
      if (s === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.55)';
    ctx.lineWidth = 1.5 * dpr;
    ctx.stroke();

    ctx.beginPath();
    for (let s = 0; s <= 200; s++) {
      const a = (s / 200) * Math.PI * 2;
      const px = cx + R * 0.62 * Math.cos(a) + R * 0.24 * Math.cos(4 * a);
      const py = cy + R * 0.62 * Math.sin(a) + R * 0.24 * Math.sin(4 * a);
      if (s === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 1.9 * dpr;
    ctx.stroke();

    const aSun = czasSek * 1.1;
    const sx = cx + R * 0.62 * Math.cos(aSun);
    const sy = cy + R * 0.62 * Math.sin(aSun);
    const mx = sx + R * 0.24 * Math.cos(4 * aSun);
    const my = sy + R * 0.24 * Math.sin(4 * aSun);
    const vx = sx + R * 0.38 * Math.cos(-2.618 * aSun);
    const vy = sy + R * 0.38 * Math.sin(-2.618 * aSun);

    ctx.fillStyle = '#f59e0b';
    ctx.beginPath();
    ctx.arc(sx, sy, 5.2 * dpr, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#c084fc';
    ctx.beginPath();
    ctx.arc(mx, my, 3.6 * dpr, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#34d399';
    ctx.beginPath();
    ctx.arc(vx, vy, 4.2 * dpr, 0, Math.PI * 2);
    ctx.fill();
  }
}

export const WidokDwochMisIKorby3D: React.FC = () => {
  const [trybKreślony, setTrybKreślony] = useState<TrybKreślony>('A');

  // Refy dla Trybu A (czysta siatka liniowa Three.js na czarnym tle #030508 jak Wrzeciono 3D m=3)
  const kontener3DRef = useRef<HTMLDivElement | null>(null);
  const kameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const kontrolkiRef = useRef<OrbitControls | null>(null);
  const plaszczyznaCieciaRef = useRef(new THREE.Plane(new THREE.Vector3(0, 0, -1), 0));
  const synchronizujCiecieRef = useRef<((aktywne: boolean) => void) | null>(null);
  const okienkoPrzekladniARef = useRef<HTMLCanvasElement | null>(null);

  // Refy dla Trybu B (dokładne kreślone płótno z czatu 1:1)
  const plotnoCzatu3DRef = useRef<HTMLCanvasElement | null>(null);
  const plotnoCzatuPrzekladniRef = useRef<HTMLCanvasElement | null>(null);
  const kameraCzatuRef = useRef({
    yaw: 0.52,
    pitch: 0.34,
    roll: 0.0,
    docelowyRoll: 0.0,
    zoom: 1.0,
    przeciaganie: false,
    poprzX: 0,
    poprzY: 0,
  });

  // Ref dla Trybu C (żywa kreślona plansza 3 paneli 2D)
  const plotnoPlanszy3PaneliRef = useRef<HTMLCanvasElement | null>(null);

  const [wstrzymano, setWstrzymano] = useState<boolean>(false);
  const [przekroj180, setPrzekroj180] = useState<boolean>(false);
  const [trybZegara, setTrybZegara] = useState<TrybZegaraSilnika>('pokaz-korbowy');
  const [ujecieKamery, setUjecieKamery] = useState<UjecieKamery>('ukosne');
  const [pokazUstawienia, setPokazUstawienia] = useState<boolean>(false);
  const [pokazOkienkoPrzekladni, setPokazOkienkoPrzekladni] = useState<boolean>(true);
  const [trybPrzekladni, setTrybPrzekladni] = useState<TrybOkienkaPrzekladni>('trojka-w-czworce');

  const [predkosc, setPredkosc] = useState<number>(1.0);
  const [katKolysaniaMisDeg, setKatKolysaniaMisDeg] = useState<number>(18.0);
  const [mimosrodKorby, setMimosrodKorby] = useState<number>(0.42);
  const [skretHelisyS, setSkretHelisyS] = useState<number>(0.52);
  const [recznaFazaRokuDeg, setRecznaFazaRokuDeg] = useState<number>(-1);

  const [pokazMisy, setPokazMisy] = useState<boolean>(true);
  const [pokazTorusyWschodZachod, setPokazTorusyWschodZachod] = useState<boolean>(true);
  const [pokazWrzecionoWerteksu, setPokazWrzecionoWerteksu] = useState<boolean>(true);
  const [pokazHiperboleGorowania, setPokazHiperboleGorowania] = useState<boolean>(true);
  const [pokazSloncaIPlanety, setPokazSloncaIPlanety] = useState<boolean>(true);
  const [pokazDzetyIRozete, setPokazDzetyIRozete] = useState<boolean>(true);

  const [odczytPoryRoku, setOdczytPoryRoku] = useState<string>(
    'Górna Misa: Lato (18,0° — Rak) · Dolna Misa: Zima (54,0° — Koziorożec)'
  );

  const stanAnimRef = useRef({
    wstrzymano,
    trybZegara,
    predkosc,
    katKolysaniaMisDeg,
    mimosrodKorby,
    skretHelisyS,
    recznaFazaRokuDeg,
    pokazMisy,
    pokazTorusyWschodZachod,
    pokazWrzecionoWerteksu,
    pokazHiperboleGorowania,
    pokazSloncaIPlanety,
    pokazDzetyIRozete,
    pokazOkienkoPrzekladni,
    trybPrzekladni,
    czasSek: 0,
  });

  useEffect(() => {
    stanAnimRef.current.wstrzymano = wstrzymano;
    stanAnimRef.current.trybZegara = trybZegara;
    stanAnimRef.current.predkosc = predkosc;
    stanAnimRef.current.katKolysaniaMisDeg = katKolysaniaMisDeg;
    stanAnimRef.current.mimosrodKorby = mimosrodKorby;
    stanAnimRef.current.skretHelisyS = skretHelisyS;
    stanAnimRef.current.recznaFazaRokuDeg = recznaFazaRokuDeg;
    stanAnimRef.current.pokazMisy = pokazMisy;
    stanAnimRef.current.pokazTorusyWschodZachod = pokazTorusyWschodZachod;
    stanAnimRef.current.pokazWrzecionoWerteksu = pokazWrzecionoWerteksu;
    stanAnimRef.current.pokazHiperboleGorowania = pokazHiperboleGorowania;
    stanAnimRef.current.pokazSloncaIPlanety = pokazSloncaIPlanety;
    stanAnimRef.current.pokazDzetyIRozete = pokazDzetyIRozete;
    stanAnimRef.current.pokazOkienkoPrzekladni = pokazOkienkoPrzekladni;
    stanAnimRef.current.trybPrzekladni = trybPrzekladni;
  }, [
    wstrzymano,
    trybZegara,
    predkosc,
    katKolysaniaMisDeg,
    mimosrodKorby,
    skretHelisyS,
    recznaFazaRokuDeg,
    pokazMisy,
    pokazTorusyWschodZachod,
    pokazWrzecionoWerteksu,
    pokazHiperboleGorowania,
    pokazSloncaIPlanety,
    pokazDzetyIRozete,
    pokazOkienkoPrzekladni,
    trybPrzekladni,
  ]);

  const ustawKamere = (ujecie: UjecieKamery) => {
    setUjecieKamery(ujecie);

    // Kamera dla Trybu B (płótno z czatu)
    const kc = kameraCzatuRef.current;
    if (ujecie === 'ukosne') {
      kc.yaw = 0.52;
      kc.pitch = 0.34;
      kc.docelowyRoll = 0;
    } else if (ujecie === 'przekroj') {
      kc.yaw = 0.0;
      kc.pitch = 0.02;
      kc.docelowyRoll = 0;
    } else if (ujecie === 'wlot-leja') {
      kc.yaw = 0.0;
      kc.pitch = 1.42;
      kc.docelowyRoll = 0;
    } else if (ujecie === 'dolna-misa') {
      kc.docelowyRoll = Math.PI;
      kc.pitch = -0.34;
    }

    // Kamera dla Trybu A (siatka liniowa Three.js)
    const kam = kameraRef.current;
    const ktr = kontrolkiRef.current;
    if (!kam || !ktr) return;

    if (ujecie === 'ukosne') {
      kam.up.set(0, 1, 0);
      kam.position.set(11.8, 6.4, 14.2);
    } else if (ujecie === 'przekroj') {
      kam.up.set(0, 1, 0);
      kam.position.set(0.0, 0.3, 18.4);
    } else if (ujecie === 'wlot-leja') {
      kam.up.set(0, 1, 0);
      kam.position.set(0.0, 18.8, 0.08);
    } else if (ujecie === 'dolna-misa') {
      kam.up.set(0, -1, 0);
      kam.position.set(-11.8, -6.4, 14.2);
    }
    ktr.target.set(0, 0, 0);
    ktr.update();
  };

  // ===========================================================================
  // TRYB A: CZYSTA KREŚLONA SIATKA LINIOWA 3D (STYL WRZECIONA 3D m=3 NA #030508)
  // Zero pełnych tekstur, zero mglistych brył, zero pływających tabliczek Sprite
  // ===========================================================================
  useEffect(() => {
    if (trybKreślony !== 'A') return;
    const kontener = kontener3DRef.current;
    if (!kontener) return;

    const szer = kontener.clientWidth || window.innerWidth;
    const wys = kontener.clientHeight || window.innerHeight;

    const scena = new THREE.Scene();
    scena.background = new THREE.Color(0x030508);

    const kamera = new THREE.PerspectiveCamera(42, szer / wys, 0.1, 280);
    kamera.position.set(11.8, 6.4, 14.2);
    kameraRef.current = kamera;

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setSize(szer, wys);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.localClippingEnabled = true;
    kontener.innerHTML = '';
    kontener.appendChild(renderer.domElement);

    const kontrolki = new OrbitControls(kamera, renderer.domElement);
    kontrolki.enableDamping = true;
    kontrolki.dampingFactor = 0.06;
    kontrolki.minDistance = 3.5;
    kontrolki.maxDistance = 52.0;
    kontrolki.target.set(0, 0, 0);
    kontrolki.update();
    kontrolkiRef.current = kontrolki;

    const tloGwiazd = zbudujTloGwiazd();
    scena.add(tloGwiazd);

    const korzenSceny = new THREE.Group();
    scena.add(korzenSceny);

    // Oś pionowa odniesienia
    dodajOdcinkiLinii(korzenSceny, [0, -7.2, 0, 0, 7.2, 0], 0x475569, 0.42);

    // 1. Węzeł Serca Ziemi, opaska bizmutu, czterolistna rozeta (4) i stożkowe dżety Ducha / Szczęścia
    const wezelSerca = new THREE.Group();
    korzenSceny.add(wezelSerca);

    const siatkaSerca = zbudujKreśloneKroploweSerce(0.42);
    wezelSerca.add(siatkaSerca);

    // Opaska z bizmutu wokół Serca Ziemi (podwójny pierścień liniowy)
    for (const rBiz of [1.14, 1.22]) {
      const pktBiz: THREE.Vector3[] = [];
      for (let i = 0; i < 84; i++) {
        const a = (i / 84) * Math.PI * 2;
        pktBiz.push(new THREE.Vector3(rBiz * Math.cos(a), 0, -rBiz * Math.sin(a)));
      }
      dodajPetleLinii(wezelSerca, pktBiz, 0x7dd3fc, rBiz === 1.14 ? 0.72 : 0.36);
    }

    const grupaDzetowIRozety = new THREE.Group();
    wezelSerca.add(grupaDzetowIRozety);

    // Czterolistna rozeta węzłowa (4 płaty co 90 stopni)
    {
      const pktRozety: THREE.Vector3[] = [];
      for (let i = 0; i < 160; i++) {
        const a = (i / 160) * Math.PI * 2;
        const rr = 0.56 + 1.52 * Math.abs(Math.cos(2 * a));
        pktRozety.push(new THREE.Vector3(rr * Math.cos(a), 0, -rr * Math.sin(a)));
      }
      dodajPetleLinii(grupaDzetowIRozety, pktRozety, 0x38bdf8, 0.76);
    }

    // Dwa przeciwsobne poziome stożki dżetów (Punkt Ducha − i Punkt Fortuny +, od progu 0,382 do 1,000)
    const osDzetow = new THREE.Group();
    grupaDzetowIRozety.add(osDzetow);
    for (const znakX of [1, -1] as const) {
      const kolor = znakX > 0 ? 0xe879f9 : 0x10b981;
      const xProg = znakX * (PROMIEN_MISY * 0.382);
      const xKoniec = znakX * (PROMIEN_MISY * 1.15);
      const rWylot = 0.62;
      const zebraDzetu: number[] = [];

      // Oś główna dżetu
      zebraDzetu.push(znakX * 0.44, 0, 0, znakX * (PROMIEN_MISY * 1.28), 0, 0);

      // Tworzące stożka rozładowania Russella
      const liczbaTworzacych = 10;
      for (let k = 0; k < liczbaTworzacych; k++) {
        const a = (k / liczbaTworzacych) * Math.PI * 2;
        zebraDzetu.push(
          xProg,
          0,
          0,
          xKoniec,
          rWylot * Math.cos(a),
          rWylot * Math.sin(a)
        );
      }
      dodajOdcinkiLinii(osDzetow, zebraDzetu, kolor, 0.68);

      // Pierścienie przekrojowe stożka dżetu
      for (const uStozka of [0.35, 0.68, 1.0]) {
        const xx = xProg + (xKoniec - xProg) * uStozka;
        const rr = rWylot * uStozka;
        const pktKrag: THREE.Vector3[] = [];
        for (let i = 0; i < 36; i++) {
          const a = (i / 36) * Math.PI * 2;
          pktKrag.push(new THREE.Vector3(xx, rr * Math.cos(a), rr * Math.sin(a)));
        }
        dodajPetleLinii(osDzetow, pktKrag, kolor, uStozka === 1.0 ? 0.88 : 0.42);
      }
    }

    // 2. Dwustożkowe wrzeciono Werteksu (środek na wysokości Serca Ziemi, przebija oba Równiki!)
    const grupaWerteksu = new THREE.Group();
    wezelSerca.add(grupaWerteksu);
    {
      // Obręcz podstawy wrzeciona Werteksu w płaszczyźnie bezwładności Serca Ziemi
      const pktBazy: THREE.Vector3[] = [];
      for (let i = 0; i < 96; i++) {
        const a = (i / 96) * Math.PI * 2;
        pktBazy.push(new THREE.Vector3(PROMIEN_MISY * Math.cos(a), 0, -PROMIEN_MISY * Math.sin(a)));
      }
      dodajPetleLinii(grupaWerteksu, pktBazy, 0xfacc15, 0.42);

      for (const znakY of [1, -1] as const) {
        const promienie: number[] = [];
        const liczbaPromieni = 20;
        for (let i = 0; i < liczbaPromieni; i++) {
          const a = (i / liczbaPromieni) * Math.PI * 2;
          promienie.push(
            PROMIEN_MISY * Math.cos(a),
            0,
            -PROMIEN_MISY * Math.sin(a),
            0,
            znakY * SZCZYT_WERTEKSU_Y,
            0
          );
        }
        dodajOdcinkiLinii(grupaWerteksu, promienie, 0x2dd4bf, 0.36);

        // Poziome pierścienie stożka Werteksu (w tym dokładny pierścień przecięcia z Równikiem u = 0,5!)
        for (const uW of [0.25, 0.5, 0.75]) {
          const yy = znakY * SZCZYT_WERTEKSU_Y * uW;
          const rr = PROMIEN_MISY * (1 - uW);
          const pktP: THREE.Vector3[] = [];
          for (let i = 0; i < 84; i++) {
            const a = (i / 84) * Math.PI * 2;
            pktP.push(new THREE.Vector3(rr * Math.cos(a), yy, -rr * Math.sin(a)));
          }
          dodajPetleLinii(
            grupaWerteksu,
            pktP,
            uW === 0.5 ? 0x5eead4 : 0x2dd4bf,
            uW === 0.5 ? 0.95 : 0.24
          );
        }

        // Mały znacznik punktowy szczytu Werteksu i Antywerteksu
        const kulkaSzczytu = new THREE.Mesh(
          new THREE.SphereGeometry(0.09, 12, 12),
          new THREE.MeshBasicMaterial({ color: 0x5eead4 })
        );
        kulkaSzczytu.position.set(0, znakY * SZCZYT_WERTEKSU_Y, 0);
        grupaWerteksu.add(kulkaSzczytu);
      }

      // Podwójna przeciwbieżna skrętka dielektryczna na wrzecionie Werteksu
      for (const skret of [1, -1] as const) {
        const odcHelisy: number[] = [];
        const kroki = 140;
        let poprz: THREE.Vector3 | null = null;
        for (let i = 0; i <= kroki; i++) {
          const u = -1 + (2 * i) / kroki;
          const y = u * SZCZYT_WERTEKSU_Y;
          const r = PROMIEN_MISY * (1 - Math.abs(u));
          const a = skret * u * Math.PI * 3;
          const p = new THREE.Vector3(r * Math.cos(a), y, -r * Math.sin(a));
          if (poprz) odcHelisy.push(poprz.x, poprz.y, poprz.z, p.x, p.y, p.z);
          poprz = p;
        }
        dodajOdcinkiLinii(grupaWerteksu, odcHelisy, skret > 0 ? 0x5eead4 : 0xfde047, 0.75);
      }
    }

    // 3. Hiperbola Górowania–Dołowania (72 stopnie, brak punktu zero na mapie) + spirale 3,1446
    const grupaHiperboli = new THREE.Group();
    korzenSceny.add(grupaHiperboli);
    const taliaA = 0.38;
    const rozchylenieB = taliaA / Math.tan((36 * Math.PI) / 180);
    const maksWysHip = 6.25;
    {
      const zebraHip: number[] = [];
      const liczbaZeber = 20;
      const krokiY = 44;
      for (let m = 0; m < liczbaZeber; m++) {
        const u = (m / liczbaZeber) * Math.PI * 2;
        const cu = Math.cos(u);
        const su = Math.sin(u);
        let poprz: THREE.Vector3 | null = null;
        for (let iy = 0; iy <= krokiY; iy++) {
          const y = -maksWysHip + (2 * maksWysHip * iy) / krokiY;
          const r = taliaA * Math.sqrt(1 + (y / rozchylenieB) * (y / rozchylenieB));
          const p = new THREE.Vector3(r * cu, y, -r * su);
          if (poprz) zebraHip.push(poprz.x, poprz.y, poprz.z, p.x, p.y, p.z);
          poprz = p;
        }
      }
      dodajOdcinkiLinii(grupaHiperboli, zebraHip, 0xf59e0b, 0.25);

      for (const uPoziom of [-0.85, -0.55, -0.28, 0, 0.28, 0.55, 0.85]) {
        const y = uPoziom * maksWysHip;
        const r = taliaA * Math.sqrt(1 + (y / rozchylenieB) * (y / rozchylenieB));
        const pktH: THREE.Vector3[] = [];
        for (let i = 0; i < 84; i++) {
          const a = (i / 84) * Math.PI * 2;
          pktH.push(new THREE.Vector3(r * Math.cos(a), y, -r * Math.sin(a)));
        }
        dodajPetleLinii(
          grupaHiperboli,
          pktH,
          uPoziom === 0 ? 0xfef08a : 0xf59e0b,
          uPoziom === 0 ? 0.85 : 0.22
        );
      }

      // Cztery strugi spiralne wkręcające się z góry i z dołu w głąb leja ze złotym pi 3,1446
      for (const znakY of [1, -1] as const) {
        for (const fazaStart of [0, Math.PI]) {
          const odcSpirali: number[] = [];
          const kroki = 160;
          let poprz: THREE.Vector3 | null = null;
          for (let i = 0; i <= kroki; i++) {
            const u = i / kroki;
            const y = znakY * maksWysHip * (1 - u);
            const r = taliaA * Math.sqrt(1 + (y / rozchylenieB) * (y / rozchylenieB));
            const kat = fazaStart + znakY * u * ZLOTE_PI_LEJA * 6.0;
            const p = new THREE.Vector3(r * Math.cos(kat), y, -r * Math.sin(kat));
            if (poprz) odcSpirali.push(poprz.x, poprz.y, poprz.z, p.x, p.y, p.z);
            poprz = p;
          }
          dodajOdcinkiLinii(
            grupaHiperboli,
            odcSpirali,
            znakY > 0 ? 0xfde047 : 0x38bdf8,
            fazaStart === 0 ? 0.78 : 0.38
          );
        }
      }
    }

    // 4. Górna i Dolna Wklęsła Misa Ziemi + Czerwony i Niebieski Torus Rogowy ASC–DSC
    const kolyskaGornejMisy = new THREE.Group();
    const obrotGornejMisy = new THREE.Group();
    kolyskaGornejMisy.add(obrotGornejMisy);
    korzenSceny.add(kolyskaGornejMisy);

    const kolyskaDolnejMisy = new THREE.Group();
    const obrotDolnejMisy = new THREE.Group();
    kolyskaDolnejMisy.add(obrotDolnejMisy);
    korzenSceny.add(kolyskaDolnejMisy);

    const siatkaGornejMisy = zbudujSiatkeKreślonejMisy(1);
    const siatkaDolnejMisy = zbudujSiatkeKreślonejMisy(-1);
    obrotGornejMisy.add(siatkaGornejMisy);
    obrotDolnejMisy.add(siatkaDolnejMisy);

    const torusCzerwonyGorny = zbudujKreślonyTorusRogowy(1, 0xf43f5e);
    const torusNiebieskiDolny = zbudujKreślonyTorusRogowy(-1, 0x38bdf8);
    kolyskaGornejMisy.add(torusCzerwonyGorny);
    kolyskaDolnejMisy.add(torusNiebieskiDolny);

    // 5. Magnetyczny wał korbowy obu Słońc (z osią S-kształtną jak w Wrzecionie 3D m=3) + Merkury (3) i Wenus
    const grupaSloncIPlanet = new THREE.Group();
    korzenSceny.add(grupaSloncIPlanet);

    const tworzKreśloneSlonce = () => {
      const wezel = new THREE.Group();
      wezel.add(
        new THREE.Mesh(
          new THREE.SphereGeometry(0.14, 14, 14),
          new THREE.MeshBasicMaterial({ color: 0xfbbf24 })
        )
      );
      // Dwa prostopadłe południki pokazujące własną rotację Słońca wokół jego osi
      for (const katP of [0, Math.PI * 0.5]) {
        const pkt: THREE.Vector3[] = [];
        for (let i = 0; i < 36; i++) {
          const a = (i / 36) * Math.PI * 2;
          const r = 0.24 * Math.sin(a);
          const y = 0.24 * Math.cos(a);
          pkt.push(new THREE.Vector3(r * Math.cos(katP), y, -r * Math.sin(katP)));
        }
        dodajPetleLinii(wezel, pkt, 0xfef08a, 0.72);
      }
      return wezel;
    };

    const kulkaSloncaGornego = tworzKreśloneSlonce();
    const kulkaSloncaDolnego = tworzKreśloneSlonce();
    const kulkaMerkurego = new THREE.Mesh(
      new THREE.SphereGeometry(0.085, 14, 14),
      new THREE.MeshBasicMaterial({ color: 0xc084fc })
    );
    const kulkaWenus = new THREE.Mesh(
      new THREE.SphereGeometry(0.1, 14, 14),
      new THREE.MeshBasicMaterial({ color: 0x34d399 })
    );
    grupaSloncIPlanet.add(kulkaSloncaGornego, kulkaSloncaDolnego, kulkaMerkurego, kulkaWenus);

    // Tory kołowe obu czopów Słońc oraz współliniowe orbity obu Mis i Serca Ziemi
    const odlegloscSlonca = 6.35;
    const polKatKielicha = (36 * Math.PI) / 180;
    const promienToruSlonca = odlegloscSlonca * Math.sin(polKatKielicha);
    const wysokoscToruSlonca = odlegloscSlonca * Math.cos(polKatKielicha);
    const promienOrbityMisyBazowy = (POZIOM_DNA_MISY / wysokoscToruSlonca) * promienToruSlonca;

    // Grupa torów orbit wokół osi układu (przesuwana z orbitą Serca dla orbit względnych + stały tor Serca)
    const toryOrbitWzglednych = new THREE.Group();
    korzenSceny.add(toryOrbitWzglednych);

    for (const znakY of [1, -1] as const) {
      const pktToruSlonca: THREE.Vector3[] = [];
      const pktToruMisy: THREE.Vector3[] = [];
      for (let i = 0; i < 96; i++) {
        const a = (i / 96) * Math.PI * 2;
        pktToruSlonca.push(
          new THREE.Vector3(
            promienToruSlonca * Math.cos(a),
            znakY * wysokoscToruSlonca,
            -promienToruSlonca * Math.sin(a)
          )
        );
        pktToruMisy.push(
          new THREE.Vector3(
            promienOrbityMisyBazowy * Math.cos(a),
            znakY * POZIOM_DNA_MISY,
            -promienOrbityMisyBazowy * Math.sin(a)
          )
        );
      }
      dodajPetleLinii(toryOrbitWzglednych, pktToruSlonca, 0xfbbf24, 0.36);
      dodajPetleLinii(
        toryOrbitWzglednych,
        pktToruMisy,
        znakY > 0 ? 0x34d399 : 0x38bdf8,
        0.55
      );
    }

    // Wyraźny okrąg orbity samego Serca Ziemi wokół geometrycznego środka układu
    const torOrbitySerca: THREE.LineLoop = (() => {
      const pkt: THREE.Vector3[] = [];
      for (let i = 0; i < 72; i++) {
        const a = (i / 72) * Math.PI * 2;
        pkt.push(new THREE.Vector3(Math.cos(a), 0, -Math.sin(a)));
      }
      return dodajPetleLinii(korzenSceny, pkt, 0xf43f5e, 0.55)!;
    })();

    // Dynamiczna linia prostego wykorbienia wału korbowego + śrubowa oś S-kształtna + ślad 3 pętli Merkurego
    const liczbaPktOsS = 49;
    const geoOsiS = new THREE.BufferGeometry();
    geoOsiS.setAttribute('position', new THREE.BufferAttribute(new Float32Array(liczbaPktOsS * 3), 3));
    const liniaOsiS = new THREE.Line(
      geoOsiS,
      new THREE.LineBasicMaterial({ color: 0xf43f5e, transparent: true, opacity: 0.92 })
    );
    grupaSloncIPlanet.add(liniaOsiS);

    const geoRamieniaKorby = new THREE.BufferGeometry();
    geoRamieniaKorby.setAttribute('position', new THREE.BufferAttribute(new Float32Array(3 * 3), 3));
    const liniaRamieniaKorby = new THREE.Line(
      geoRamieniaKorby,
      new THREE.LineBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0.85 })
    );
    grupaSloncIPlanet.add(liniaRamieniaKorby);

    const krokiMerkurego = 128;
    const geoSladuMerkurego = new THREE.BufferGeometry();
    geoSladuMerkurego.setAttribute(
      'position',
      new THREE.BufferAttribute(new Float32Array((krokiMerkurego + 1) * 3), 3)
    );
    const liniaSladuMerkurego = new THREE.Line(
      geoSladuMerkurego,
      new THREE.LineBasicMaterial({ color: 0xc084fc, transparent: true, opacity: 0.65 })
    );
    grupaSloncIPlanet.add(liniaSladuMerkurego);

    const krokiWenus = 128;
    const geoSladuWenus = new THREE.BufferGeometry();
    geoSladuWenus.setAttribute(
      'position',
      new THREE.BufferAttribute(new Float32Array((krokiWenus + 1) * 3), 3)
    );
    const liniaSladuWenus = new THREE.Line(
      geoSladuWenus,
      new THREE.LineBasicMaterial({ color: 0x34d399, transparent: true, opacity: 0.42 })
    );
    grupaSloncIPlanet.add(liniaSladuWenus);

    const synchronizujCiecie = (aktywne: boolean) => {
      const plaszczyzny = aktywne ? [plaszczyznaCieciaRef.current] : null;
      korzenSceny.traverse((obiekt: any) => {
        if (!obiekt?.material) return;
        const materialy = Array.isArray(obiekt.material) ? obiekt.material : [obiekt.material];
        materialy.forEach((m: THREE.Material) => {
          m.clippingPlanes = plaszczyzny;
          m.needsUpdate = true;
        });
      });
    };
    synchronizujCiecieRef.current = synchronizujCiecie;
    synchronizujCiecie(przekroj180);

    const obserwatorRozmiaru = new ResizeObserver(() => {
      const w = kontener.clientWidth || window.innerWidth;
      const h = kontener.clientHeight || window.innerHeight;
      if (w <= 0 || h <= 0) return;
      kamera.aspect = w / h;
      kamera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    obserwatorRozmiaru.observe(kontener);

    let idRamki = 0;
    let poprzCzas = performance.now();
    let licznikOdczytu = 0;
    const ośPochylenia = new THREE.Vector3();

    const animuj = (teraz: number) => {
      idRamki = requestAnimationFrame(animuj);
      const dt = Math.min(0.05, (teraz - poprzCzas) / 1000);
      poprzCzas = teraz;

      const s = stanAnimRef.current;
      if (!s.wstrzymano) {
        s.czasSek += dt * s.predkosc;
      }
      const t = s.czasSek;

      siatkaGornejMisy.visible = s.pokazMisy;
      siatkaDolnejMisy.visible = s.pokazMisy;
      torusCzerwonyGorny.visible = s.pokazTorusyWschodZachod;
      torusNiebieskiDolny.visible = s.pokazTorusyWschodZachod;
      grupaWerteksu.visible = s.pokazWrzecionoWerteksu;
      grupaHiperboli.visible = s.pokazHiperboleGorowania;
      grupaSloncIPlanet.visible = s.pokazSloncaIPlanety;
      grupaDzetowIRozety.visible = s.pokazDzetyIRozete;

      // Zegar dobowy na własnej osi misy kontra roczny obrót wału korbowego obu Słońc
      const omegaKorby = s.trybZegara === 'doba-i-rok' ? t * 0.45 : t * 1.15;
      const obrotWlasnyMisy = s.trybZegara === 'doba-i-rok' ? t * 2.8 : t * 0.72;
      const fazaPoryRoku =
        s.recznaFazaRokuDeg >= 0
          ? (s.recznaFazaRokuDeg * Math.PI) / 180
          : s.trybZegara === 'doba-i-rok'
          ? omegaKorby
          : t * 0.22;

      // Mimośrodowa orbita i rotacja własna Serca Ziemi wokół środka układu
      const rSerca = Math.max(0.12, s.mimosrodKorby * 0.9);
      const serceX = rSerca * Math.cos(omegaKorby * 3);
      const serceY = 0.08 * Math.sin(t * 2.0);
      const serceZ = -rSerca * Math.sin(omegaKorby * 3);
      wezelSerca.position.set(serceX, serceY, serceZ);
      toryOrbitWzglednych.position.set(serceX, serceY, serceZ);
      torOrbitySerca.scale.set(rSerca, 1, rSerca);
      siatkaSerca.rotation.y = t * 2.2;
      grupaDzetowIRozety.rotation.y = omegaKorby * 0.85;
      grupaWerteksu.rotation.y = -t * 0.45;
      grupaHiperboli.rotation.y = t * 0.48;

      // Pełna współliniowa orbita i rotacja własna obu Mis Ziemi — zero przełamania osi!
      const katPochyleniaRad = (s.katKolysaniaMisDeg * Math.PI) / 180;
      const kierunekUklonu = omegaKorby + fazaPoryRoku;
      ośPochylenia.set(-Math.sin(kierunekUklonu), 0, -Math.cos(kierunekUklonu)).normalize();

      const bxGora = serceX + promienOrbityMisyBazowy * Math.cos(omegaKorby);
      const byGora = serceY + POZIOM_DNA_MISY;
      const bzGora = serceZ - promienOrbityMisyBazowy * Math.sin(omegaKorby);

      const bxDol = serceX - promienOrbityMisyBazowy * Math.cos(omegaKorby);
      const byDol = serceY - POZIOM_DNA_MISY;
      const bzDol = serceZ + promienOrbityMisyBazowy * Math.sin(omegaKorby);

      kolyskaGornejMisy.position.set(bxGora, byGora, bzGora);
      kolyskaGornejMisy.quaternion.setFromAxisAngle(ośPochylenia, katPochyleniaRad);
      obrotGornejMisy.rotation.y = obrotWlasnyMisy;
      torusCzerwonyGorny.rotation.y = obrotWlasnyMisy * 0.45;

      kolyskaDolnejMisy.position.set(bxDol, byDol, bzDol);
      kolyskaDolnejMisy.quaternion.setFromAxisAngle(ośPochylenia, katPochyleniaRad);
      obrotDolnejMisy.rotation.y = -obrotWlasnyMisy;
      torusNiebieskiDolny.rotation.y = -obrotWlasnyMisy * 0.45;

      // Czopy Górnego i Dolnego Słońca w kielichu 72 stopni + ich własna rotacja osiowa
      const sxGora = serceX + promienToruSlonca * Math.cos(omegaKorby);
      const syGora = serceY + wysokoscToruSlonca;
      const szGora = serceZ - promienToruSlonca * Math.sin(omegaKorby);

      const sxDol = serceX - promienToruSlonca * Math.cos(omegaKorby);
      const syDol = serceY - wysokoscToruSlonca;
      const szDol = serceZ + promienToruSlonca * Math.sin(omegaKorby);

      kulkaSloncaGornego.position.set(sxGora, syGora, szGora);
      kulkaSloncaGornego.rotation.y = t * 2.6;
      kulkaSloncaDolnego.position.set(sxDol, syDol, szDol);
      kulkaSloncaDolnego.rotation.y = -t * 2.6;

      // Aktualizacja prostego wykorbienia wału korbowego
      const pozKorby = geoRamieniaKorby.getAttribute('position') as THREE.BufferAttribute;
      pozKorby.setXYZ(0, sxGora, syGora, szGora);
      pozKorby.setXYZ(1, serceX, serceY, serceZ);
      pozKorby.setXYZ(2, sxDol, syDol, szDol);
      pozKorby.needsUpdate = true;

      // Aktualizacja śrubowej osi S-kształtnej (jak w Wrzecionie 3D m=3) łączącej oba Słońca przez Serce Ziemi
      const pozOsiS = geoOsiS.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < liczbaPktOsS; i++) {
        const u = -1 + (2 * i) / (liczbaPktOsS - 1); // -1 (dół) .. +1 (góra)
        const wygiecieS = Math.sin(u * Math.PI) * s.skretHelisyS * 1.45;
        const katS = omegaKorby + u * s.skretHelisyS;
        const rLokal = Math.abs(u) * promienToruSlonca + wygiecieS;
        const znak = u >= 0 ? 1 : -1;
        const px = serceX + znak * rLokal * Math.cos(katS);
        const py = serceY + u * wysokoscToruSlonca;
        const pz = serceZ - znak * rLokal * Math.sin(katS);
        pozOsiS.setXYZ(i, px, py, pz);
      }
      pozOsiS.needsUpdate = true;

      // Trójlistna epitrochoida Merkurego (3 pętle Wankla wokół toru Górnego Słońca) + przeciwbieżna Wenus
      const rMerk = 0.72;
      const rWen = 1.18;
      const pozSladuM = geoSladuMerkurego.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i <= krokiMerkurego; i++) {
        const a = (i / krokiMerkurego) * Math.PI * 2;
        const bx = serceX + promienToruSlonca * Math.cos(a);
        const bz = serceZ - promienToruSlonca * Math.sin(a);
        pozSladuM.setXYZ(
          i,
          bx + rMerk * Math.cos(4 * a),
          syGora + 0.14 * Math.sin(3 * a),
          bz - rMerk * Math.sin(4 * a)
        );
      }
      pozSladuM.needsUpdate = true;

      const pozSladuW = geoSladuWenus.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i <= krokiWenus; i++) {
        const a = (i / krokiWenus) * Math.PI * 2;
        const bx = serceX + promienToruSlonca * Math.cos(a);
        const bz = serceZ - promienToruSlonca * Math.sin(a);
        pozSladuW.setXYZ(
          i,
          bx + rWen * Math.cos(-1.6 * a),
          syGora - 0.1 * Math.cos(2 * a),
          bz - rWen * Math.sin(-1.6 * a)
        );
      }
      pozSladuW.needsUpdate = true;

      kulkaMerkurego.position.set(
        sxGora + rMerk * Math.cos(omegaKorby * 4),
        syGora + 0.14 * Math.sin(omegaKorby * 3),
        szGora - rMerk * Math.sin(omegaKorby * 4)
      );
      kulkaWenus.position.set(
        sxGora + rWen * Math.cos(-omegaKorby * PHI * PHI),
        syGora - 0.1 * Math.cos(omegaKorby * 2),
        szGora - rWen * Math.sin(-omegaKorby * PHI * PHI)
      );

      // Rysowanie opcjonalnego narożnego okienka przekładni korbowej 2D
      if (s.pokazOkienkoPrzekladni && okienkoPrzekladniARef.current) {
        rysujPrzekladnieKorbowa2D(okienkoPrzekladniARef.current, s.trybPrzekladni, t);
      }

      licznikOdczytu++;
      if (licznikOdczytu % 15 === 0) {
        const cPora = Math.cos(fazaPoryRoku);
        const katGora = 36 - s.katKolysaniaMisDeg * cPora;
        const katDol = 36 + s.katKolysaniaMisDeg * cPora;
        let opis = `Równonoc (Góra ${formatujPl(katGora, 1)}° · Dół ${formatujPl(katDol, 1)}° — Równik)`;
        if (cPora > 0.55) {
          opis = `Górna Misa: Lato (${formatujPl(katGora, 1)}° — Rak) · Dolna Misa: Zima (${formatujPl(katDol, 1)}°)`;
        } else if (cPora < -0.55) {
          opis = `Górna Misa: Zima (${formatujPl(katGora, 1)}° — Koziorożec) · Dolna Misa: Lato (${formatujPl(katDol, 1)}°)`;
        }
        setOdczytPoryRoku(opis);
      }

      kontrolki.update();
      renderer.render(scena, kamera);
    };
    idRamki = requestAnimationFrame(animuj);

    return () => {
      cancelAnimationFrame(idRamki);
      obserwatorRozmiaru.disconnect();
      synchronizujCiecieRef.current = null;
      kontrolki.dispose();
      zwolnijObiekt3D(korzenSceny);
      zwolnijObiekt3D(tloGwiazd);
      renderer.dispose();
      kameraRef.current = null;
      kontrolkiRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [trybKreślony]);

  useEffect(() => {
    synchronizujCiecieRef.current?.(przekroj180);
  }, [przekroj180]);

  // ===========================================================================
  // TRYB B: NASZE KREŚLONE PŁÓTNO Z CZATU 1:1 (PŁÓTNO 3D + PANEL PRZEKŁADNI 2D)
  // ===========================================================================
  useEffect(() => {
    if (trybKreślony !== 'B') return;
    let idRamki = 0;
    let poprzCzas = performance.now();

    const rzutuj3D = (x: number, y: number, z: number, w: number, h: number, skalaBazowa: number) => {
      const kc = kameraCzatuRef.current;
      const cy = Math.cos(kc.yaw);
      const sy = Math.sin(kc.yaw);
      const x1 = x * cy + z * sy;
      const z1 = -x * sy + z * cy;

      const cp = Math.cos(kc.pitch);
      const sp = Math.sin(kc.pitch);
      const y2 = y * cp - z1 * sp;
      const z2 = y * sp + z1 * cp;

      const cr = Math.cos(kc.roll);
      const sr = Math.sin(kc.roll);
      const x3 = x1 * cr - y2 * sr;
      const y3 = x1 * sr + y2 * cr;

      const ogniskowa = 7.2;
      const dystans = ogniskowa + z2;
      if (dystans < 0.4) return null;
      const persp = (ogniskowa / dystans) * skalaBazowa * kc.zoom;
      return {
        sx: w * 0.5 + x3 * persp,
        sy: h * 0.5 - y3 * persp,
        z: z2,
        p: persp,
      };
    };

    const przeksztalcPunktMisy = (
      lx: number,
      ly: number,
      lz: number,
      katWlasny: number,
      pochylMag: number,
      pochylKier: number,
      przes: { x: number; y: number; z: number }
    ) => {
      const cs = Math.cos(katWlasny);
      const ss = Math.sin(katWlasny);
      const rx = lx * cs - lz * ss;
      const rz = lx * ss + lz * cs;
      const ry = ly;

      const kx = -Math.sin(pochylKier);
      const kz = Math.cos(pochylKier);
      const ct = Math.cos(pochylMag);
      const st = Math.sin(pochylMag);
      const dot = rx * kx + rz * kz;

      return {
        x: rx * ct + -kz * ry * st + kx * dot * (1 - ct) + przes.x,
        y: ry * ct + (kz * rx - kx * rz) * st + przes.y,
        z: rz * ct + kx * ry * st + kz * dot * (1 - ct) + przes.z,
      };
    };

    const petla = (teraz: number) => {
      idRamki = requestAnimationFrame(petla);
      const dt = Math.min(0.05, (teraz - poprzCzas) / 1000);
      poprzCzas = teraz;

      const s = stanAnimRef.current;
      if (!s.wstrzymano) {
        s.czasSek += dt * s.predkosc;
      }
      const timeSec = s.czasSek;

      const kc = kameraCzatuRef.current;
      kc.roll += (kc.docelowyRoll - kc.roll) * Math.min(1, dt * 7);

      const plotno = plotnoCzatu3DRef.current;
      if (plotno) {
        const ctx = plotno.getContext('2d');
        if (ctx) {
          const dpr = Math.min(window.devicePixelRatio || 1, 2);
          const rect = plotno.getBoundingClientRect();
          const w = Math.max(260, Math.floor((rect.width || 700) * dpr));
          const h = Math.max(220, Math.floor((rect.height || 500) * dpr));
          if (plotno.width !== w || plotno.height !== h) {
            plotno.width = w;
            plotno.height = h;
          }
          ctx.clearRect(0, 0, w, h);

          const skalaBazowa = Math.min(w, h) * 0.17;
          const omegaCrank = s.trybZegara === 'doba-i-rok' ? timeSec * 0.45 : timeSec * 1.25;
          const seasonPhase =
            s.recznaFazaRokuDeg >= 0
              ? (s.recznaFazaRokuDeg * Math.PI) / 180
              : s.trybZegara === 'doba-i-rok'
              ? omegaCrank
              : timeSec * 0.2;

          const heartSinkWave = (timeSec * 0.55) % 1.0;
          const heartPos = {
            x: 0.14 * Math.cos(omegaCrank * 3),
            y: 0.05 * Math.sin(timeSec * 2.1),
            z: 0.14 * Math.sin(omegaCrank * 3),
          };

          type Prymityw =
            | {
                typ: 'linia';
                z: number;
                a: { sx: number; sy: number };
                b: { sx: number; sy: number };
                kolor: string;
                szer: number;
                kreski: number[] | null;
              }
            | {
                typ: 'punkt';
                z: number;
                p: { sx: number; sy: number };
                r: number;
                wypelnienie: string;
                obrys: string | null;
                napis: string | null;
                kolorNapisu: string;
              };

          const kolejka: Prymityw[] = [];
          const dodajLinie3D = (
            pA: { x: number; y: number; z: number },
            pB: { x: number; y: number; z: number },
            kolor: string,
            szerPx: number,
            kreski?: number[]
          ) => {
            const a = rzutuj3D(pA.x, pA.y, pA.z, w, h, skalaBazowa);
            const b = rzutuj3D(pB.x, pB.y, pB.z, w, h, skalaBazowa);
            if (!a || !b) return;
            kolejka.push({
              typ: 'linia',
              z: (a.z + b.z) * 0.5,
              a,
              b,
              kolor,
              szer: szerPx * dpr,
              kreski: kreski || null,
            });
          };

          const dodajKropke3D = (
            pt: { x: number; y: number; z: number },
            promienSwiata: number,
            wypelnienie: string,
            obrys: string | null,
            napis?: string,
            kolorNapisu?: string
          ) => {
            const p = rzutuj3D(pt.x, pt.y, pt.z, w, h, skalaBazowa);
            if (!p) return;
            kolejka.push({
              typ: 'punkt',
              z: p.z,
              p,
              r: Math.max(2.5 * dpr, promienSwiata * p.p),
              wypelnienie,
              obrys,
              napis: napis || null,
              kolorNapisu: kolorNapisu || '#f8fafc',
            });
          };

          // 1. Hiperbola Górowania–Dołowania 72 st. + złote spirale 3,1446
          if (s.pokazHiperboleGorowania) {
            const hypRings = 16;
            const hypSegs = 28;
            const maxY = 2.45;
            const waistA = 0.16;
            const flareB = waistA / Math.tan((36 * Math.PI) / 180);

            for (let iy = -hypRings; iy < hypRings; iy++) {
              const y0 = (iy / hypRings) * maxY;
              const y1 = ((iy + 1) / hypRings) * maxY;
              const r0 = waistA * Math.sqrt(1 + (y0 / flareB) * (y0 / flareB));
              const r1 = waistA * Math.sqrt(1 + (y1 / flareB) * (y1 / flareB));

              for (let is = 0; is < hypSegs; is += 2) {
                const a0 = (is / hypSegs) * Math.PI * 2 + timeSec * 0.35;
                const a1 = ((is + 1) / hypSegs) * Math.PI * 2 + timeSec * 0.35;
                dodajLinie3D(
                  { x: r0 * Math.cos(a0), y: y0, z: r0 * Math.sin(a0) },
                  { x: r1 * Math.cos(a0), y: y1, z: r1 * Math.sin(a0) },
                  'rgba(251, 191, 36, 0.22)',
                  1.0
                );
                if (iy % 3 === 0) {
                  dodajLinie3D(
                    { x: r0 * Math.cos(a0), y: y0, z: r0 * Math.sin(a0) },
                    { x: r0 * Math.cos(a1), y: y0, z: r0 * Math.sin(a1) },
                    'rgba(251, 191, 36, 0.24)',
                    1.0
                  );
                }
              }
            }

            for (const dirY of [1, -1]) {
              let prevPt: { x: number; y: number; z: number } | null = null;
              for (let k = 0; k <= 90; k++) {
                const u = (k / 90 + heartSinkWave) % 1.0;
                const yy = dirY * maxY * (1 - u);
                const rr = waistA * Math.sqrt(1 + (yy / flareB) * (yy / flareB));
                const ang = u * ZLOTE_PI_LEJA * 6 * dirY + timeSec * 2.2;
                const pt = {
                  x: heartPos.x * u + rr * Math.cos(ang),
                  y: heartPos.y * u + yy,
                  z: heartPos.z * u + rr * Math.sin(ang),
                };
                if (prevPt && u > 0.03) {
                  dodajLinie3D(
                    prevPt,
                    pt,
                    dirY > 0 ? 'rgba(253, 224, 71, 0.78)' : 'rgba(125, 211, 252, 0.78)',
                    1.9
                  );
                }
                prevPt = pt;
              }
            }
          }

          // 2. Dwustożkowe Wrzeciono Werteksu (przebija oba Równiki!)
          const rDisk = 1.44;
          const yVxApex = 1.96;
          if (s.pokazWrzecionoWerteksu) {
            const vxSpokes = 16;
            for (let k = 0; k < vxSpokes; k++) {
              const a0 = (k / vxSpokes) * Math.PI * 2 - timeSec * 0.45;
              const a1 = ((k + 1) / vxSpokes) * Math.PI * 2 - timeSec * 0.45;
              const base0 = {
                x: heartPos.x + rDisk * Math.cos(a0),
                y: heartPos.y,
                z: heartPos.z + rDisk * Math.sin(a0),
              };
              const base1 = {
                x: heartPos.x + rDisk * Math.cos(a1),
                y: heartPos.y,
                z: heartPos.z + rDisk * Math.sin(a1),
              };
              const topApex = { x: heartPos.x, y: heartPos.y + yVxApex, z: heartPos.z };
              const botApex = { x: heartPos.x, y: heartPos.y - yVxApex, z: heartPos.z };

              dodajLinie3D(base0, topApex, 'rgba(45, 212, 191, 0.36)', 1.2);
              dodajLinie3D(base0, botApex, 'rgba(45, 212, 191, 0.36)', 1.2);
              dodajLinie3D(base0, base1, 'rgba(250, 204, 21, 0.42)', 1.4);
            }

            for (const helicity of [1, -1]) {
              let prev: { x: number; y: number; z: number } | null = null;
              for (let st = 0; st <= 64; st++) {
                const u = -1 + 2 * (st / 64);
                const yy = heartPos.y + u * yVxApex;
                const rr = rDisk * (1 - Math.abs(u));
                const ang = helicity * (u * Math.PI * 3 + timeSec * 1.4);
                const pt = {
                  x: heartPos.x + rr * Math.cos(ang),
                  y: yy,
                  z: heartPos.z + rr * Math.sin(ang),
                };
                if (prev) {
                  dodajLinie3D(
                    prev,
                    pt,
                    helicity > 0 ? 'rgba(94, 234, 212, 0.85)' : 'rgba(253, 224, 71, 0.65)',
                    1.8
                  );
                }
                prev = pt;
              }
            }

            dodajKropke3D(
              { x: heartPos.x, y: heartPos.y + yVxApex, z: heartPos.z },
              0.06,
              '#2dd4bf',
              '#ffffff',
              'Werteks',
              '#5eead4'
            );
            dodajKropke3D(
              { x: heartPos.x, y: heartPos.y - yVxApex, z: heartPos.z },
              0.06,
              '#2dd4bf',
              '#ffffff',
              'Antywerteks',
              '#5eead4'
            );
          }

          // 3. Górna i Dolna Wklęsła Misa Ziemi (pełna współliniowa orbita + własna rotacja!) + Torusy ASC–DSC
          const tiltRad = (s.katKolysaniaMisDeg * Math.PI) / 180;
          const tiltDir = omegaCrank + seasonPhase;
          const sunConeHalfRadB = (36 * Math.PI) / 180;
          const sunDistB = 2.22;
          const sunRB = sunDistB * Math.sin(sunConeHalfRadB);
          const sunYB = sunDistB * Math.cos(sunConeHalfRadB);
          const bowlOrbR = (0.78 / sunYB) * sunRB;

          // Tor orbity Serca Ziemi
          {
            let prevH: { x: number; y: number; z: number } | null = null;
            for (let st = 0; st <= 40; st++) {
              const a = (st / 40) * Math.PI * 2;
              const pt = { x: 0.14 * Math.cos(a), y: 0, z: 0.14 * Math.sin(a) };
              if (prevH) dodajLinie3D(prevH, pt, 'rgba(244, 63, 94, 0.45)', 1.2, [3, 3]);
              prevH = pt;
            }
          }

          for (const signY of [1, -1] as const) {
            const poleBaseY = signY * 0.78;
            const depthBowl = 0.68;
            const centerOff = {
              x: heartPos.x + signY * bowlOrbR * Math.cos(omegaCrank),
              y: heartPos.y + poleBaseY,
              z: heartPos.z + signY * bowlOrbR * Math.sin(omegaCrank),
            };
            const ownSpin =
              signY * (s.trybZegara === 'doba-i-rok' ? timeSec * 2.6 : timeSec * 0.95);

            if (s.pokazMisy) {
              // Kołowy tor orbity bieguna danej misy
              let prevOrb: { x: number; y: number; z: number } | null = null;
              for (let st = 0; st <= 44; st++) {
                const a = (st / 44) * Math.PI * 2;
                const ptOrb = {
                  x: heartPos.x + bowlOrbR * Math.cos(a),
                  y: heartPos.y + poleBaseY,
                  z: heartPos.z + bowlOrbR * Math.sin(a),
                };
                if (prevOrb) {
                  dodajLinie3D(
                    prevOrb,
                    ptOrb,
                    signY > 0 ? 'rgba(52, 211, 153, 0.5)' : 'rgba(56, 189, 248, 0.5)',
                    1.3,
                    [4, 4]
                  );
                }
                prevOrb = ptOrb;
              }
              // Południkowe łuki wklęsłej misy
              for (let m = 0; m < 16; m++) {
                const a = (m / 16) * Math.PI * 2;
                let prev: { x: number; y: number; z: number } | null = null;
                for (let ir = 0; ir <= 10; ir++) {
                  const u = ir / 10;
                  const pt = przeksztalcPunktMisy(
                    u * rDisk * Math.cos(a),
                    signY * depthBowl * u * u,
                    u * rDisk * Math.sin(a),
                    ownSpin,
                    tiltRad,
                    tiltDir,
                    centerOff
                  );
                  if (prev) {
                    dodajLinie3D(
                      prev,
                      pt,
                      signY > 0 ? 'rgba(16, 185, 129, 0.38)' : 'rgba(56, 189, 248, 0.38)',
                      1.1
                    );
                  }
                  prev = pt;
                }
              }

              const rings = [
                { u: 0.26, col: 'rgba(248, 113, 113, 0.92)', lw: 1.9 },
                { u: 0.5, col: 'rgba(45, 212, 191, 0.98)', lw: 2.7 },
                { u: 0.74, col: 'rgba(96, 165, 250, 0.92)', lw: 1.9 },
                { u: 1.0, col: 'rgba(248, 250, 252, 0.85)', lw: 2.1 },
              ];
              for (const rg of rings) {
                let prev: { x: number; y: number; z: number } | null = null;
                const rr = rg.u * rDisk;
                const yy = signY * depthBowl * (rg.u * rg.u);
                for (let ia = 0; ia <= 48; ia++) {
                  const a = (ia / 48) * Math.PI * 2;
                  const pt = przeksztalcPunktMisy(
                    rr * Math.cos(a),
                    yy,
                    rr * Math.sin(a),
                    ownSpin,
                    tiltRad,
                    tiltDir,
                    centerOff
                  );
                  if (prev) dodajLinie3D(prev, pt, rg.col, rg.lw);
                  prev = pt;
                }
              }

              const polePt = przeksztalcPunktMisy(0, 0, 0, ownSpin, tiltRad, tiltDir, centerOff);
              dodajKropke3D(
                polePt,
                0.052,
                signY > 0 ? '#f43f5e' : '#38bdf8',
                '#ffffff',
                signY > 0 ? 'Biegun Górnej Misy' : 'Biegun Dolnej Misy',
                signY > 0 ? '#fda4af' : '#7dd3fc'
              );
            }

            if (s.pokazTorusyWschodZachod) {
              const rMajorHorn = rDisk * 0.5;
              const rTubeHornY = 0.44;
              const hornStroke =
                signY > 0 ? 'rgba(244, 63, 94, 0.5)' : 'rgba(56, 189, 248, 0.5)';
              const meridians = 10;
              for (let im = 0; im < meridians; im++) {
                const az = (im / meridians) * Math.PI * 2;
                let prev: { x: number; y: number; z: number } | null = null;
                const czyGlowna = im === 0 || im === meridians / 2;
                for (let it = 0; it <= 28; it++) {
                  const v = (it / 28) * Math.PI * 2;
                  const rad = rMajorHorn * (1 + Math.cos(v));
                  const yy = signY * (0.26 + rTubeHornY * Math.sin(v));
                  const pt = przeksztalcPunktMisy(
                    rad * Math.cos(az),
                    yy,
                    rad * Math.sin(az),
                    ownSpin * 0.4,
                    tiltRad,
                    tiltDir,
                    centerOff
                  );
                  if (prev) {
                    dodajLinie3D(
                      prev,
                      pt,
                      czyGlowna
                        ? signY > 0
                          ? 'rgba(244, 63, 94, 0.92)'
                          : 'rgba(56, 189, 248, 0.92)'
                        : hornStroke,
                      czyGlowna ? 2.3 : 1.1
                    );
                  }
                  prev = pt;
                }
              }
            }
          }

          // 4. Wał korbowy obu Słońc + Merkury (3) i Wenus
          if (s.pokazSloncaIPlanety) {
            const sunConeHalfRad = (36 * Math.PI) / 180;
            const sunDist = 2.22;
            const sunR = sunDist * Math.sin(sunConeHalfRad);
            const sunY = sunDist * Math.cos(sunConeHalfRad);

            const topSun = {
              x: heartPos.x + sunR * Math.cos(omegaCrank),
              y: heartPos.y + sunY,
              z: heartPos.z + sunR * Math.sin(omegaCrank),
            };
            const botSun = {
              x: heartPos.x - sunR * Math.cos(omegaCrank),
              y: heartPos.y - sunY,
              z: heartPos.z - sunR * Math.sin(omegaCrank),
            };

            dodajLinie3D(topSun, heartPos, 'rgba(251, 191, 36, 0.92)', 2.8);
            dodajLinie3D(heartPos, botSun, 'rgba(251, 191, 36, 0.92)', 2.8);

            for (const sy of [sunY, -sunY]) {
              let prev: { x: number; y: number; z: number } | null = null;
              for (let st = 0; st <= 44; st++) {
                const a = (st / 44) * Math.PI * 2;
                const pt = {
                  x: heartPos.x + sunR * Math.cos(a),
                  y: heartPos.y + sy,
                  z: heartPos.z + sunR * Math.sin(a),
                };
                if (prev) dodajLinie3D(prev, pt, 'rgba(251, 191, 36, 0.34)', 1.2, [4, 4]);
                prev = pt;
              }
            }

            dodajKropke3D(topSun, 0.12, '#f59e0b', '#fef08a', 'Górne Słońce', '#fde047');
            dodajKropke3D(botSun, 0.12, '#f59e0b', '#fef08a', 'Dolne Słońce', '#fde047');

            const rMerc = 0.24;
            const rVen = 0.39;
            let prevM: { x: number; y: number; z: number } | null = null;
            for (let st = 0; st <= 96; st++) {
              const a = (st / 96) * Math.PI * 2;
              const sx = heartPos.x + sunR * Math.cos(a);
              const sz = heartPos.z + sunR * Math.sin(a);
              const pt = {
                x: sx + rMerc * Math.cos(4 * a),
                y: heartPos.y + sunY + 0.06 * Math.sin(3 * a),
                z: sz + rMerc * Math.sin(4 * a),
              };
              if (prevM) dodajLinie3D(prevM, pt, 'rgba(192, 132, 252, 0.58)', 1.4);
              prevM = pt;
            }

            dodajKropke3D(
              {
                x: topSun.x + rMerc * Math.cos(omegaCrank * 4),
                y: topSun.y + 0.05 * Math.sin(omegaCrank * 4),
                z: topSun.z + rMerc * Math.sin(omegaCrank * 4),
              },
              0.048,
              '#c084fc',
              '#ffffff',
              'Merkury (3)',
              '#e9d5ff'
            );
            dodajKropke3D(
              {
                x: topSun.x + rVen * Math.cos(-omegaCrank * PHI * PHI),
                y: topSun.y - 0.04 * Math.cos(omegaCrank * 2),
                z: topSun.z + rVen * Math.sin(-omegaCrank * PHI * PHI),
              },
              0.058,
              '#34d399',
              '#ffffff',
              'Wenus',
              '#6ee7b7'
            );
          }

          // 5. Rozeta (4), Dżety Ducha / Szczęścia oraz Serce Ziemi
          {
            let prevBis: { x: number; y: number; z: number } | null = null;
            for (let st = 0; st <= 40; st++) {
              const a = (st / 40) * Math.PI * 2;
              const pt = {
                x: heartPos.x + 0.42 * Math.cos(a),
                y: heartPos.y,
                z: heartPos.z + 0.42 * Math.sin(a),
              };
              if (prevBis) dodajLinie3D(prevBis, pt, 'rgba(186, 230, 253, 0.85)', 2.2);
              prevBis = pt;
            }

            if (s.pokazDzetyIRozete) {
              let prevRos: { x: number; y: number; z: number } | null = null;
              for (let st = 0; st <= 80; st++) {
                const a = (st / 80) * Math.PI * 2 + timeSec * 0.7;
                const rr = 0.22 + 0.56 * Math.abs(Math.cos(2 * a));
                const pt = {
                  x: heartPos.x + rr * Math.cos(a),
                  y: heartPos.y,
                  z: heartPos.z + rr * Math.sin(a),
                };
                if (prevRos) dodajLinie3D(prevRos, pt, 'rgba(56, 189, 248, 0.62)', 1.5);
                prevRos = pt;
              }

              const jetAngle = omegaCrank * 0.85;
              const jetLen = 2.02;
              for (const side of [1, -1]) {
                const a = jetAngle + (side > 0 ? 0 : Math.PI);
                const col = side > 0 ? 'rgba(232, 121, 249, 0.88)' : 'rgba(16, 185, 129, 0.88)';
                const hex = side > 0 ? '#e879f9' : '#10b981';
                const lbl = side > 0 ? 'Dżet Ducha (−)' : 'Dżet Fortuny (+)';
                for (const spread of [-0.07, 0, 0.07]) {
                  dodajLinie3D(
                    {
                      x: heartPos.x + 0.15 * Math.cos(a),
                      y: heartPos.y,
                      z: heartPos.z + 0.15 * Math.sin(a),
                    },
                    {
                      x: heartPos.x + jetLen * Math.cos(a + spread),
                      y: heartPos.y + spread * 0.85,
                      z: heartPos.z + jetLen * Math.sin(a + spread),
                    },
                    col,
                    spread === 0 ? 2.8 : 1.4
                  );
                }
                dodajKropke3D(
                  {
                    x: heartPos.x + jetLen * Math.cos(a),
                    y: heartPos.y,
                    z: heartPos.z + jetLen * Math.sin(a),
                  },
                  0.062,
                  hex,
                  '#ffffff',
                  lbl,
                  hex
                );
              }
            }

            dodajKropke3D(heartPos, 0.11, '#f43f5e', '#ffffff', 'Serce Ziemi', '#ffe4e6');
          }

          kolejka.sort((p, q) => q.z - p.z);
          for (const el of kolejka) {
            if (el.typ === 'linia') {
              ctx.beginPath();
              if (el.kreski) ctx.setLineDash(el.kreski);
              else ctx.setLineDash([]);
              ctx.moveTo(el.a.sx, el.a.sy);
              ctx.lineTo(el.b.sx, el.b.sy);
              ctx.strokeStyle = el.kolor;
              ctx.lineWidth = el.szer;
              ctx.stroke();
              ctx.setLineDash([]);
            } else {
              ctx.beginPath();
              ctx.arc(el.p.sx, el.p.sy, el.r, 0, Math.PI * 2);
              ctx.fillStyle = el.wypelnienie;
              ctx.fill();
              if (el.obrys) {
                ctx.strokeStyle = el.obrys;
                ctx.lineWidth = 1.5 * dpr;
                ctx.stroke();
              }
              if (el.napis) {
                ctx.font = `600 ${Math.round(11.5 * dpr)}px system-ui, -apple-system, sans-serif`;
                ctx.fillStyle = el.kolorNapisu;
                ctx.fillText(el.napis, el.p.sx + el.r + 5 * dpr, el.p.sy + 4 * dpr);
              }
            }
          }
        }
      }

      if (plotnoCzatuPrzekladniRef.current) {
        rysujPrzekladnieKorbowa2D(plotnoCzatuPrzekladniRef.current, s.trybPrzekladni, timeSec);
      }
    };
    idRamki = requestAnimationFrame(petla);
    return () => cancelAnimationFrame(idRamki);
  }, [trybKreślony]);

  // ===========================================================================
  // TRYB C: KREŚLONA PLANSZA 3 PANELI 2D (NA ŻYWO ANIMOWANA SYNTETYCZNA PLANSZA)
  // ===========================================================================
  useEffect(() => {
    if (trybKreślony !== 'C') return;
    let idRamki = 0;
    let poprzCzas = performance.now();

    const obroc2D = (lx: number, ly: number, cx: number, cy: number, kat: number) => {
      const ca = Math.cos(kat);
      const sa = Math.sin(kat);
      return { x: cx + lx * ca - ly * sa, y: cy + lx * sa + ly * ca };
    };

    const rysujPastylke = (
      ctx: CanvasRenderingContext2D,
      x: number,
      y: number,
      tekst: string,
      kolorTekstu: string,
      rozmiarPx: number,
      pogrubiony = true
    ) => {
      ctx.font = `${pogrubiony ? '700' : '500'} ${rozmiarPx}px system-ui, -apple-system, sans-serif`;
      const m = ctx.measureText(tekst);
      const pw = m.width + rozmiarPx * 1.1;
      const ph = rozmiarPx * 1.55;
      const rx = x - pw * 0.5;
      const ry = y - ph * 0.5;
      const rad = Math.max(4, rozmiarPx * 0.38);

      ctx.fillStyle = 'rgba(7, 11, 20, 0.86)';
      ctx.beginPath();
      ctx.moveTo(rx + rad, ry);
      ctx.lineTo(rx + pw - rad, ry);
      ctx.quadraticCurveTo(rx + pw, ry, rx + pw, ry + rad);
      ctx.lineTo(rx + pw, ry + ph - rad);
      ctx.quadraticCurveTo(rx + pw, ry + ph, rx + pw - rad, ry + ph);
      ctx.lineTo(rx + rad, ry + ph);
      ctx.quadraticCurveTo(rx, ry + ph, rx, ry + ph - rad);
      ctx.lineTo(rx, ry + rad);
      ctx.quadraticCurveTo(rx, ry, rx + rad, ry);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = kolorTekstu;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(tekst, x, y + 1);
    };

    const petla = (teraz: number) => {
      idRamki = requestAnimationFrame(petla);
      const dt = Math.min(0.05, (teraz - poprzCzas) / 1000);
      poprzCzas = teraz;

      const s = stanAnimRef.current;
      if (!s.wstrzymano) {
        s.czasSek += dt * s.predkosc;
      }
      const t = s.czasSek;

      const plotno = plotnoPlanszy3PaneliRef.current;
      if (!plotno) return;
      const ctx = plotno.getContext('2d');
      if (!ctx) return;

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const rect = plotno.getBoundingClientRect();
      const W = Math.max(320, Math.floor((rect.width || 1100) * dpr));
      const H = Math.max(280, Math.floor((rect.height || 680) * dpr));
      if (plotno.width !== W || plotno.height !== H) {
        plotno.width = W;
        plotno.height = H;
      }

      ctx.fillStyle = '#030508';
      ctx.fillRect(0, 0, W, H);

      const marg = Math.round(12 * dpr);
      const czySzeroki = W >= H * 1.12;

      const p1 = czySzeroki
        ? { x: marg, y: marg, w: Math.floor(W * 0.52) - marg * 1.5, h: H - marg * 2 }
        : { x: marg, y: marg, w: W - marg * 2, h: Math.floor(H * 0.54) - marg };
      const p2 = czySzeroki
        ? {
            x: p1.x + p1.w + marg,
            y: marg,
            w: W - (p1.x + p1.w + marg * 2),
            h: Math.floor((H - marg * 3) * 0.5),
          }
        : {
            x: marg,
            y: p1.y + p1.h + marg,
            w: Math.floor((W - marg * 3) * 0.5),
            h: H - (p1.y + p1.h + marg * 2),
          };
      const p3 = czySzeroki
        ? {
            x: p2.x,
            y: p2.y + p2.h + marg,
            w: p2.w,
            h: H - (p2.y + p2.h + marg * 2),
          }
        : {
            x: p2.x + p2.w + marg,
            y: p2.y,
            w: W - (p2.x + p2.w + marg * 2),
            h: p2.h,
          };

      const obrysujRamke = (box: { x: number; y: number; w: number; h: number }, kolor: string) => {
        ctx.fillStyle = 'rgba(10, 15, 27, 0.92)';
        ctx.strokeStyle = kolor;
        ctx.lineWidth = 1.5 * dpr;
        ctx.beginPath();
        ctx.roundRect(box.x, box.y, box.w, box.h, 12 * dpr);
        ctx.fill();
        ctx.stroke();
      };

      obrysujRamke(p1, 'rgba(56, 189, 248, 0.38)');
      obrysujRamke(p2, 'rgba(250, 204, 21, 0.38)');
      obrysujRamke(p3, 'rgba(52, 211, 153, 0.38)');

      // -----------------------------------------------------------------------
      // PANEL 1: ŻYWY PRZEKRÓJ PIONOWY DWÓCH WKLĘSŁYCH MIS, WERTEKSU I KORBY
      // -----------------------------------------------------------------------
      {
        const cx1 = p1.x + p1.w * 0.5;
        const cy1 = p1.y + p1.h * 0.53;
        const sk = Math.min(p1.w, p1.h * 0.88) / 860;
        const fsNagl = Math.max(10 * dpr, Math.round(16 * sk));
        const fsMaly = Math.max(8.5 * dpr, Math.round(11.5 * sk));

        ctx.fillStyle = '#7dd3fc';
        ctx.font = `700 ${fsNagl}px system-ui, sans-serif`;
        ctx.textAlign = 'center';
        ctx.fillText('1. PRZEKRÓJ SILNIKA DWÓCH WKLĘSŁYCH MIS I TRZECH OSI', cx1, p1.y + 20 * dpr);

        // Osie symetrii
        ctx.strokeStyle = 'rgba(71, 85, 105, 0.55)';
        ctx.lineWidth = 1.2 * dpr;
        ctx.beginPath();
        ctx.moveTo(cx1, p1.y + 42 * dpr);
        ctx.lineTo(cx1, p1.y + p1.h - 22 * dpr);
        ctx.stroke();

        ctx.strokeStyle = 'rgba(250, 204, 21, 0.45)';
        ctx.beginPath();
        ctx.moveTo(p1.x + 22 * dpr, cy1);
        ctx.lineTo(p1.x + p1.w - 22 * dpr, cy1);
        ctx.stroke();

        // Poziomy stożek 36 stopni (po 18 stopni kołysania mis)
        const wBloch = 355 * sk;
        const hBloch = wBloch * Math.tan((18 * Math.PI) / 180);
        for (const znak of [-1, 1]) {
          ctx.beginPath();
          ctx.moveTo(cx1, cy1);
          ctx.lineTo(cx1 + znak * wBloch, cy1 - hBloch);
          ctx.lineTo(cx1 + znak * wBloch, cy1 + hBloch);
          ctx.closePath();
          ctx.fillStyle = 'rgba(250, 204, 21, 0.06)';
          ctx.fill();
          ctx.strokeStyle = 'rgba(250, 204, 21, 0.36)';
          ctx.lineWidth = 1.2 * dpr;
          ctx.stroke();
        }

        // Hiperbola Górowania–Dołowania 72 stopnie (brak punktu zero!)
        const hHyp = 365 * sk;
        const aWaist = 20 * sk;
        const bFlare = aWaist / Math.tan((36 * Math.PI) / 180);
        for (const znak of [-1, 1]) {
          ctx.beginPath();
          for (let k = -80; k <= 80; k++) {
            const yy = (k / 80) * hHyp;
            const xx = aWaist * Math.sqrt(1 + (yy / bFlare) * (yy / bFlare));
            if (k === -80) ctx.moveTo(cx1 + znak * xx, cy1 + yy);
            else ctx.lineTo(cx1 + znak * xx, cy1 + yy);
          }
          ctx.strokeStyle = 'rgba(251, 191, 36, 0.85)';
          ctx.lineWidth = 2.0 * dpr;
          ctx.stroke();
        }

        // Pełna orbita i własna rotacja każdego piętra (Serca Ziemi, obu Mis i obu Słońc) — ZERO przełamania osi!
        const faza = s.recznaFazaRokuDeg >= 0 ? (s.recznaFazaRokuDeg * Math.PI) / 180 : t * 0.9;
        const rOrbSerca = Math.max(8 * sk, s.mimosrodKorby * 52 * sk);
        const sxSerca = cx1 + rOrbSerca * Math.sin(faza * 3);
        const sySerca = cy1 + rOrbSerca * 0.22 * Math.cos(faza * 3);

        const sunDist = 330 * sk;
        const katKielichaRad = (34 * Math.PI) / 180;
        const rOrbSlonca = sunDist * Math.sin(katKielichaRad);
        const hOrbSlonca = sunDist * Math.cos(katKielichaRad);

        const yBiegun = 126 * sk;
        const rOrbMisy = (yBiegun / hOrbSlonca) * rOrbSlonca;
        const katMis = ((s.katKolysaniaMisDeg * Math.PI) / 180) * Math.sin(faza);

        // Pionowe dwustożkowe wrzeciono Werteksu osadzone w orbitującym Sercu Ziemi
        const rDiskPx = 232 * sk;
        const yVxPx = 332 * sk;
        ctx.beginPath();
        ctx.moveTo(sxSerca, sySerca - yVxPx);
        ctx.lineTo(sxSerca + rDiskPx, sySerca);
        ctx.lineTo(sxSerca, sySerca + yVxPx);
        ctx.lineTo(sxSerca - rDiskPx, sySerca);
        ctx.closePath();
        ctx.fillStyle = 'rgba(45, 212, 191, 0.08)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(45, 212, 191, 0.88)';
        ctx.lineWidth = 2.0 * dpr;
        ctx.stroke();

        // Rzuty kołowych orbit: Serca Ziemi, obu Mis oraz obu Słońc
        const rysujElipseOrbity = (ox: number, oy: number, rx: number, kolor: string) => {
          ctx.save();
          ctx.setLineDash([4 * dpr, 4 * dpr]);
          ctx.strokeStyle = kolor;
          ctx.lineWidth = 1.3 * dpr;
          ctx.beginPath();
          ctx.ellipse(ox, oy, rx, Math.max(4 * dpr, rx * 0.18), 0, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        };
        rysujElipseOrbity(cx1, cy1, rOrbSerca, 'rgba(244, 63, 94, 0.6)');
        rysujElipseOrbity(sxSerca, sySerca - yBiegun, rOrbMisy, 'rgba(52, 211, 153, 0.55)');
        rysujElipseOrbity(sxSerca, sySerca + yBiegun, rOrbMisy, 'rgba(56, 189, 248, 0.55)');
        rysujElipseOrbity(sxSerca, sySerca - hOrbSlonca, rOrbSlonca, 'rgba(251, 191, 36, 0.4)');
        rysujElipseOrbity(sxSerca, sySerca + hOrbSlonca, rOrbSlonca, 'rgba(251, 191, 36, 0.4)');

        const rysujMise2D = (znakY: -1 | 1, kolorTorusa: string, napisMisy: string) => {
          const glebMisy = 88 * sk;
          // Górna misa (znakY = -1) orbituje zgodnie z Górnym Słońcem (+sin), dolna (znakY = +1) w przeciwfazie (-sin)
          const znakOrb = znakY < 0 ? 1 : -1;
          const pxBiegun = sxSerca + znakOrb * rOrbMisy * Math.sin(faza);
          const pyBiegun = sySerca + znakY * yBiegun + znakOrb * rOrbMisy * 0.18 * Math.cos(faza);
          const pochylLokal = katMis;

          // Dwa koła przekrojowe torusa rogowego styczne w Biegunie misy
          const rRog = rDiskPx * 0.5;
          for (const strona of [-1, 1]) {
            ctx.beginPath();
            for (let st = 0; st <= 64; st++) {
              const a = (st / 64) * Math.PI * 2;
              const lx = strona * rRog + rRog * Math.cos(a);
              const ly = znakY * (34 * sk + 68 * sk * Math.sin(a));
              const p = obroc2D(lx, ly, pxBiegun, pyBiegun, pochylLokal);
              if (st === 0) ctx.moveTo(p.x, p.y);
              else ctx.lineTo(p.x, p.y);
            }
            ctx.closePath();
            ctx.strokeStyle = kolorTorusa;
            ctx.lineWidth = 1.4 * dpr;
            ctx.stroke();
          }

          // Łuk wklęsłej misy + tylny łuk soczewki
          ctx.beginPath();
          for (let st = -40; st <= 40; st++) {
            const u = st / 40;
            const p = obroc2D(
              u * rDiskPx,
              znakY * (glebMisy * u * u - 24 * sk * (1 - u * u)),
              pxBiegun,
              pyBiegun,
              pochylLokal
            );
            if (st === -40) ctx.moveTo(p.x, p.y);
            else ctx.lineTo(p.x, p.y);
          }
          ctx.strokeStyle = 'rgba(148, 163, 184, 0.45)';
          ctx.lineWidth = 1.3 * dpr;
          ctx.stroke();

          ctx.beginPath();
          for (let st = -40; st <= 40; st++) {
            const u = st / 40;
            const p = obroc2D(u * rDiskPx, znakY * glebMisy * u * u, pxBiegun, pyBiegun, pochylLokal);
            if (st === -40) ctx.moveTo(p.x, p.y);
            else ctx.lineTo(p.x, p.y);
          }
          ctx.strokeStyle = '#34d399';
          ctx.lineWidth = 3.6 * dpr;
          ctx.stroke();

          // Obracające się znaczniki południków na łuku misy (widoczna na żywo własna rotacja misy!)
          const katRotacjiMisy = t * 2.4 * znakOrb;
          for (let m = 0; m < 6; m++) {
            const az = katRotacjiMisy + (m * Math.PI) / 3;
            const uRot = 0.82 * Math.sin(az);
            const pRot = obroc2D(
              uRot * rDiskPx,
              znakY * glebMisy * uRot * uRot,
              pxBiegun,
              pyBiegun,
              pochylLokal
            );
            ctx.fillStyle = Math.cos(az) >= 0 ? '#fef08a' : 'rgba(148, 163, 184, 0.45)';
            ctx.beginPath();
            ctx.arc(pRot.x, pRot.y, 2.6 * dpr, 0, Math.PI * 2);
            ctx.fill();
          }

          // Punkty Równika obu mis
          for (const strona of [-0.5, 0.5]) {
            const pEq = obroc2D(
              strona * rDiskPx,
              znakY * glebMisy * 0.25,
              pxBiegun,
              pyBiegun,
              pochylLokal
            );
            ctx.fillStyle = '#2dd4bf';
            ctx.beginPath();
            ctx.arc(pEq.x, pEq.y, 4.2 * dpr, 0, Math.PI * 2);
            ctx.fill();
          }

          // Biegun w dnie orbitującej misy (przez który przechodzi nieprzełamana oś wału!)
          ctx.fillStyle = znakY < 0 ? '#f43f5e' : '#38bdf8';
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 1.6 * dpr;
          ctx.beginPath();
          ctx.arc(pxBiegun, pyBiegun, 4.5 * dpr, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();

          rysujPastylke(ctx, pxBiegun, pyBiegun + znakY * 112 * sk, napisMisy, '#a7f3d0', fsMaly);
          return { x: pxBiegun, y: pyBiegun };
        };

        const bGora = rysujMise2D(-1, 'rgba(244, 63, 94, 0.72)', 'GÓRNA MISA (orbita + rotacja)');
        const bDol = rysujMise2D(1, 'rgba(56, 189, 248, 0.72)', 'DOLNA MISA (orbita + rotacja)');

        // Górne i Dolne Słońce na swoich orbitach — idealnie współliniowe z biegunami obu orbitujących mis i Sercem Ziemi!
        const sTop = {
          x: sxSerca + rOrbSlonca * Math.sin(faza),
          y: sySerca - hOrbSlonca + rOrbSlonca * 0.18 * Math.cos(faza),
        };
        const sBot = {
          x: sxSerca - rOrbSlonca * Math.sin(faza),
          y: sySerca + hOrbSlonca - rOrbSlonca * 0.18 * Math.cos(faza),
        };

        // Prosta, NIEPRZEŁAMANA oś łącząca Górne Słońce -> Biegun Górnej Misy -> Serce Ziemi -> Biegun Dolnej Misy -> Dolne Słońce
        ctx.strokeStyle = '#fbbf24';
        ctx.lineWidth = 2.6 * dpr;
        ctx.beginPath();
        ctx.moveTo(sTop.x, sTop.y);
        ctx.lineTo(bGora.x, bGora.y);
        ctx.lineTo(sxSerca, sySerca);
        ctx.lineTo(bDol.x, bDol.y);
        ctx.lineTo(sBot.x, sBot.y);
        ctx.stroke();

        for (const [idxSl, sl] of [sTop, sBot].entries()) {
          const promSl = 9 * sk + 3 * dpr;
          ctx.fillStyle = '#f59e0b';
          ctx.strokeStyle = '#fef08a';
          ctx.lineWidth = 2 * dpr;
          ctx.beginPath();
          ctx.arc(sl.x, sl.y, promSl, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();

          // Widoczna rotacja własna Słońca
          const katSl = t * 3.2 * (idxSl === 0 ? 1 : -1);
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 1.4 * dpr;
          ctx.beginPath();
          ctx.moveTo(sl.x - promSl * 0.75 * Math.cos(katSl), sl.y - promSl * 0.75 * Math.sin(katSl));
          ctx.lineTo(sl.x + promSl * 0.75 * Math.cos(katSl), sl.y + promSl * 0.75 * Math.sin(katSl));
          ctx.stroke();
        }

        // Dżety Ducha (−) i Fortuny (+) wychodzące z orbitującego Serca Ziemi
        for (const znakX of [-1, 1]) {
          const kolorDzetu = znakX < 0 ? '#e879f9' : '#10b981';
          ctx.strokeStyle = kolorDzetu;
          ctx.lineWidth = 2.4 * dpr;
          ctx.beginPath();
          ctx.moveTo(sxSerca + znakX * 20 * sk, sySerca);
          ctx.lineTo(sxSerca + znakX * 335 * sk, sySerca);
          ctx.stroke();
          rysujPastylke(
            ctx,
            sxSerca + znakX * 235 * sk,
            sySerca + (znakX < 0 ? -18 * sk : 18 * sk),
            znakX < 0 ? 'Dżet Ducha (−)' : 'Dżet Fortuny (+)',
            kolorDzetu,
            fsMaly
          );
        }

        const promSerca = 10 * sk + 3 * dpr;
        ctx.fillStyle = '#f43f5e';
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2 * dpr;
        ctx.beginPath();
        ctx.arc(sxSerca, sySerca, promSerca, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Widoczna rotacja własna Serca Ziemi
        const katRotSerca = t * 3.8;
        ctx.strokeStyle = '#ffe4e6';
        ctx.lineWidth = 1.5 * dpr;
        ctx.beginPath();
        ctx.moveTo(
          sxSerca - promSerca * 0.7 * Math.cos(katRotSerca),
          sySerca - promSerca * 0.7 * Math.sin(katRotSerca)
        );
        ctx.lineTo(
          sxSerca + promSerca * 0.7 * Math.cos(katRotSerca),
          sySerca + promSerca * 0.7 * Math.sin(katRotSerca)
        );
        ctx.stroke();

        rysujPastylke(ctx, sxSerca, sySerca - yVxPx - 14 * sk, 'WERTEKS', '#5eead4', fsMaly);
        rysujPastylke(ctx, sxSerca, sySerca + yVxPx + 14 * sk, 'ANTYWERTEKS', '#5eead4', fsMaly);
        rysujPastylke(ctx, sxSerca, sySerca - 34 * sk, 'SERCE ZIEMI (orbita + rotacja)', '#ffe4e6', fsMaly);
      }

      // -----------------------------------------------------------------------
      // PANEL 2: WIERTŁO SOCZEWKOWE Z FILMU (2A) ORAZ TRÓJKA W CZWÓRCE (2B)
      // -----------------------------------------------------------------------
      {
        const cx2 = p2.x + p2.w * 0.5;
        const fsNagl = Math.max(9.5 * dpr, Math.round(Math.min(p2.w, p2.h) * 0.052));
        ctx.fillStyle = '#fde047';
        ctx.font = `700 ${fsNagl}px system-ui, sans-serif`;
        ctx.textAlign = 'center';
        ctx.fillText('2. PRZEŁOŻENIE WIERTŁA SOCZEWKOWEGO ORAZ TRÓJKA W CZWÓRCE', cx2, p2.y + 19 * dpr);

        const rSub = Math.min(p2.w * 0.2, p2.h * 0.31);
        const ySub = p2.y + p2.h * 0.56;

        // 2A: Dwułukowa soczewka w trójkącie równobocznym
        const lx2 = p2.x + p2.w * 0.26;
        const rTri = rSub * 1.12;
        ctx.beginPath();
        for (let k = 0; k < 3; k++) {
          const a = -Math.PI / 2 + (k * 2 * Math.PI) / 3;
          if (k === 0) ctx.moveTo(lx2 + rTri * Math.cos(a), ySub + rTri * Math.sin(a));
          else ctx.lineTo(lx2 + rTri * Math.cos(a), ySub + rTri * Math.sin(a));
        }
        ctx.closePath();
        ctx.strokeStyle = '#f8fafc';
        ctx.lineWidth = 2 * dpr;
        ctx.stroke();

        const crankPhi = t * 1.45;
        const aNow = -Math.PI / 2 + crankPhi;
        const rrNow = rTri * (0.27 - 0.02 * Math.cos(3 * crankPhi));
        const lcx = lx2 + rrNow * Math.cos(aNow);
        const lcy = ySub + rrNow * Math.sin(aNow);
        const lensSpin = -crankPhi * 0.5;
        const halfL = rTri * 0.74;
        const arcR = Math.sqrt(3) * rTri;
        const dOff = Math.sqrt(arcR * arcR - halfL * halfL);
        const spanDeg = (Math.asin(halfL / arcR) * 180) / Math.PI;

        ctx.beginPath();
        for (let st = 0; st <= 32; st++) {
          const a = ((-spanDeg + (2 * spanDeg * st) / 32) * Math.PI) / 180;
          const p = obroc2D(arcR * Math.cos(a) - dOff, arcR * Math.sin(a), lcx, lcy, lensSpin);
          if (st === 0) ctx.moveTo(p.x, p.y);
          else ctx.lineTo(p.x, p.y);
        }
        for (let st = 0; st <= 32; st++) {
          const a = ((spanDeg - (2 * spanDeg * st) / 32) * Math.PI) / 180;
          const p = obroc2D(-(arcR * Math.cos(a) - dOff), arcR * Math.sin(a), lcx, lcy, lensSpin);
          ctx.lineTo(p.x, p.y);
        }
        ctx.closePath();
        ctx.fillStyle = 'rgba(250, 204, 21, 0.16)';
        ctx.fill();
        ctx.strokeStyle = '#facc15';
        ctx.lineWidth = 2.2 * dpr;
        ctx.stroke();

        ctx.strokeStyle = '#f43f5e';
        ctx.beginPath();
        ctx.moveTo(lx2, ySub);
        ctx.lineTo(lcx, lcy);
        ctx.stroke();

        // 2B: Gładki wirnik Reuleaux (3) w kwadracie (4)
        const rx2 = p2.x + p2.w * 0.74;
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 2 * dpr;
        ctx.strokeRect(rx2 - rSub, ySub - rSub, rSub * 2, rSub * 2);

        const phi = t * 0.9;
        const kappa = 0.115;
        const ecc = rSub * kappa;
        const ocx = rx2 - ecc * Math.cos(3 * phi);
        const ocy = ySub + ecc * Math.sin(3 * phi);

        ctx.beginPath();
        for (let st = 0; st <= 140; st++) {
          const th = (st / 140) * Math.PI * 2;
          const hv = rSub * (1 + kappa * Math.cos(3 * (th - phi)));
          const hp = -3 * rSub * kappa * Math.sin(3 * (th - phi));
          const px = ocx + hv * Math.cos(th) - hp * Math.sin(th);
          const py = ocy + hv * Math.sin(th) + hp * Math.cos(th);
          if (st === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fillStyle = 'rgba(52, 211, 153, 0.14)';
        ctx.fill();
        ctx.strokeStyle = '#34d399';
        ctx.lineWidth = 2.2 * dpr;
        ctx.stroke();
      }

      // -----------------------------------------------------------------------
      // PANEL 3: MERKURY (3 PĘTLE), ROZETA SERCA (4) ORAZ ZŁOTE PI 3,1446 W LEJU
      // -----------------------------------------------------------------------
      {
        const cx3 = p3.x + p3.w * 0.5;
        const fsNagl = Math.max(9.5 * dpr, Math.round(Math.min(p3.w, p3.h) * 0.052));
        ctx.fillStyle = '#6ee7b7';
        ctx.font = `700 ${fsNagl}px system-ui, sans-serif`;
        ctx.textAlign = 'center';
        ctx.fillText('3. TRÓJKA MERKUREGO NA CZWÓRCE ROZETY ORAZ ZŁOTE PI 3,1446', cx3, p3.y + 19 * dpr);

        const rSub = Math.min(p3.w * 0.2, p3.h * 0.31);
        const ySub = p3.y + p3.h * 0.56;

        // 3A: Rozeta 4-listna + 3-listna epitrochoida Merkurego + przeciwbieżna Wenus
        const lx3 = p3.x + p3.w * 0.26;
        ctx.beginPath();
        for (let st = 0; st <= 160; st++) {
          const a = (st / 160) * Math.PI * 2;
          const rr = rSub * (0.36 + 0.58 * Math.abs(Math.cos(2 * a)));
          if (st === 0) ctx.moveTo(lx3 + rr * Math.cos(a), ySub + rr * Math.sin(a));
          else ctx.lineTo(lx3 + rr * Math.cos(a), ySub + rr * Math.sin(a));
        }
        ctx.closePath();
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.55)';
        ctx.lineWidth = 1.6 * dpr;
        ctx.stroke();

        ctx.beginPath();
        for (let st = 0; st <= 200; st++) {
          const a = (st / 200) * Math.PI * 2;
          const px = lx3 + rSub * 0.68 * Math.cos(a) + rSub * 0.27 * Math.cos(4 * a);
          const py = ySub + rSub * 0.68 * Math.sin(a) + rSub * 0.27 * Math.sin(4 * a);
          if (st === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.strokeStyle = '#facc15';
        ctx.lineWidth = 2.0 * dpr;
        ctx.stroke();

        const aSun = t * 1.1;
        const sx = lx3 + rSub * 0.68 * Math.cos(aSun);
        const sy = ySub + rSub * 0.68 * Math.sin(aSun);
        ctx.fillStyle = '#c084fc';
        ctx.beginPath();
        ctx.arc(
          sx + rSub * 0.27 * Math.cos(4 * aSun),
          sy + rSub * 0.27 * Math.sin(4 * aSun),
          4 * dpr,
          0,
          Math.PI * 2
        );
        ctx.fill();

        // 3B: Lej o krzywiźnie pierwiastka ze złotej proporcji (1,272) -> złote pi 3,1446
        const rx3 = p3.x + p3.w * 0.74;
        const szerLeja = rSub * 0.88;
        const wysLeja = szerLeja * 1.272;
        const yGora = ySub - wysLeja * 0.5;
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.45)';
        ctx.lineWidth = 1.4 * dpr;
        ctx.strokeRect(rx3 - szerLeja, yGora, szerLeja * 2, wysLeja);

        for (const znak of [-1, 1]) {
          ctx.beginPath();
          for (let k = 0; k <= 40; k++) {
            const u = k / 40;
            const yy = yGora + u * wysLeja;
            const ww = szerLeja * (1 - 0.84 * u);
            if (k === 0) ctx.moveTo(rx3 + znak * ww, yy);
            else ctx.lineTo(rx3 + znak * ww, yy);
          }
          ctx.strokeStyle = '#fbbf24';
          ctx.lineWidth = 2.2 * dpr;
          ctx.stroke();
        }
        rysujPastylke(
          ctx,
          rx3,
          ySub,
          'Złote pi leja: 3,1446',
          '#fde047',
          Math.max(8.5 * dpr, Math.round(fsNagl * 0.78))
        );
      }
    };

    idRamki = requestAnimationFrame(petla);
    return () => cancelAnimationFrame(idRamki);
  }, [trybKreślony]);

  const opisPrzekladni =
    trybPrzekladni === 'trojka-w-czworce'
      ? 'Trójdzielny wirnik obraca się wokół własnej osi (+1), a środek goni po korbie przeciwbieżnie (−3) — cztery takty co 90° i dwanaście kroków Zodiaku.'
      : trybPrzekladni === 'wiertlo-soczewkowe'
      ? 'Mechanizm z filmu o wierceniu trójkątnym: dwułukowa soczewka (jak łuk misy z 4. zrzutu) obiega na zębatce 8 do 48 trójdzielną pętlę przeciwbieżnie do obrotu własnego.'
      : 'Góra: trzy pętle rocznej epitrochoidy Merkurego co 120° i przeciwbieżna Wenus. Dół: czterolistna rozeta węzłowa Serca Ziemi.';

  return (
    <div
      data-testid="widok-dwoch-mis-i-korby-3d"
      className="flex-1 relative min-h-0 overflow-hidden bg-[#030508] select-none flex flex-col"
    >
      {/* GÓRNY PASEK PRZEŁĄCZANIA KREŚLONYCH WIZUALIZACJI (A / B / C), KAMERY I PRZEKROJU 180° */}
      <div className="absolute top-2 left-2 z-20 flex flex-wrap items-center gap-1.5 max-w-[calc(100%-3.5rem)] pointer-events-auto">
        <div className="flex items-center gap-0.5 bg-slate-950/92 border border-slate-800 p-0.5 rounded-xl shadow-xl">
          {(
            [
              { id: 'A', etykieta: 'A: Kreślona Siatka 3D' },
              { id: 'B', etykieta: 'B: Płótno z Czatu 1:1' },
              { id: 'C', etykieta: 'C: Plansza 3 Paneli 2D' },
            ] as Array<{ id: TrybKreślony; etykieta: string }>
          ).map((el) => (
            <button
              key={el.id}
              type="button"
              data-testid={`dwie-misy-tryb-${el.id}`}
              onClick={() => setTrybKreślony(el.id)}
              className={`h-6 px-2.5 rounded-lg text-[10.5px] font-bold transition-colors cursor-pointer whitespace-nowrap ${
                trybKreślony === el.id
                  ? 'bg-emerald-500/25 text-emerald-200 border border-emerald-400/80'
                  : 'text-slate-400 hover:text-white border border-transparent'
              }`}
            >
              {el.etykieta}
            </button>
          ))}
        </div>

        {trybKreślony !== 'C' && (
          <div className="flex items-center gap-0.5 bg-slate-950/92 border border-slate-800 p-0.5 rounded-xl shadow-xl">
            {(
              [
                { id: 'ukosne', etykieta: 'Całość 3D' },
                { id: 'przekroj', etykieta: 'Z boku' },
                { id: 'wlot-leja', etykieta: 'Z góry' },
                { id: 'dolna-misa', etykieta: 'Góra Dolnego Dysku' },
              ] as Array<{ id: UjecieKamery; etykieta: string }>
            ).map((el) => (
              <button
                key={el.id}
                type="button"
                data-testid={`dwie-misy-kamera-${el.id}`}
                onClick={() => ustawKamere(el.id)}
                className={`h-6 px-2 rounded-lg text-[10.5px] font-bold transition-colors cursor-pointer whitespace-nowrap ${
                  ujecieKamery === el.id
                    ? 'bg-sky-500/25 text-sky-200 border border-sky-400/80'
                    : 'text-slate-400 hover:text-white border border-transparent'
                }`}
              >
                {el.etykieta}
              </button>
            ))}
          </div>
        )}

        {trybKreślony === 'A' && (
          <>
            <button
              type="button"
              data-testid="dwie-misy-przekroj-180"
              onClick={() => setPrzekroj180((v) => !v)}
              className={`h-7 px-2.5 rounded-xl text-[10.5px] font-bold border flex items-center gap-1.5 transition-colors cursor-pointer shadow-xl ${
                przekroj180
                  ? 'bg-rose-500/25 border-rose-400/80 text-rose-200'
                  : 'bg-slate-950/92 border-slate-800 text-slate-300 hover:text-white hover:border-slate-600'
              }`}
            >
              <Scissors className="w-3.5 h-3.5 shrink-0" />
              <span>Przekrój 180°</span>
            </button>

            <button
              type="button"
              onClick={() =>
                setTrybZegara((poprz) =>
                  poprz === 'doba-i-rok' ? 'pokaz-korbowy' : 'doba-i-rok'
                )
              }
              className="h-7 px-2.5 rounded-xl text-[10.5px] font-bold border bg-slate-950/92 border-amber-400/45 text-amber-200 hover:border-amber-300 flex items-center gap-1.5 cursor-pointer shadow-xl"
              title="Przełącz między rozdzieleniem doby (24h na osi misy) od roku (wał korbowy Słońc) a poglądowym pokazem korbowym"
            >
              <ArrowUpDown className="w-3.5 h-3.5 text-amber-300 shrink-0" />
              <span>
                {trybZegara === 'doba-i-rok'
                  ? 'Doba (misa) + Rok (korba)'
                  : 'Pokaz zataczania korby'}
              </span>
            </button>
          </>
        )}
      </div>

      {/* WIDOK A: CZYSTA SIATKA LINIOWA THREE.JS NA #030508 */}
      {trybKreślony === 'A' && (
        <>
          <div
            ref={kontener3DRef}
            data-testid="dwie-misy-plotno-3d"
            className="w-full h-full touch-none cursor-grab active:cursor-grabbing"
          />

          {/* Kompaktowe kreślone okienko przekładni 2D w lewym dolnym rogu */}
          {pokazOkienkoPrzekladni && (
            <div
              data-testid="dwie-misy-okienko-przekladni"
              className="hidden md:flex flex-col gap-1.5 absolute bottom-11 left-2.5 z-20 w-64 p-2.5 rounded-2xl bg-slate-950/90 border border-slate-800/90 shadow-2xl backdrop-blur-md"
            >
              <div className="flex items-center justify-between gap-1">
                <span className="text-[10.5px] font-bold text-emerald-200">
                  Kreślona przekładnia 2D
                </span>
                <button
                  type="button"
                  onClick={() => setPokazOkienkoPrzekladni(false)}
                  className="p-0.5 rounded text-slate-400 hover:text-white cursor-pointer"
                  title="Ukryj okienko przekładni"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="grid grid-cols-3 gap-1 text-[9.5px] font-bold">
                {(
                  [
                    { id: 'trojka-w-czworce', nazwa: '3 w 4' },
                    { id: 'wiertlo-soczewkowe', nazwa: 'Wiertło' },
                    { id: 'merkury-i-rozeta', nazwa: 'Planety' },
                  ] as Array<{ id: TrybOkienkaPrzekladni; nazwa: string }>
                ).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setTrybPrzekladni(t.id)}
                    className={`py-1 rounded-lg border cursor-pointer ${
                      trybPrzekladni === t.id
                        ? 'bg-emerald-500/25 border-emerald-400/80 text-emerald-200'
                        : 'bg-slate-900/80 border-slate-800 text-slate-400 hover:text-white'
                    }`}
                  >
                    {t.nazwa}
                  </button>
                ))}
              </div>
              <div className="rounded-xl overflow-hidden border border-slate-800 bg-[#050811]">
                <canvas ref={okienkoPrzekladniARef} className="w-full block h-40" />
              </div>
              <div className="text-[10px] leading-snug text-slate-400">{opisPrzekladni}</div>
            </div>
          )}
        </>
      )}

      {/* WIDOK B: NASZE KREŚLONE PŁÓTNO Z CZATU 1:1 */}
      {trybKreślony === 'B' && (
        <div className="flex-1 min-h-0 pt-11 pb-10 px-2.5 grid grid-cols-1 lg:grid-cols-12 gap-2.5 overflow-y-auto">
          <div className="lg:col-span-8 rounded-2xl border border-slate-800/90 bg-[#050811] relative overflow-hidden flex flex-col min-h-[360px]">
            <canvas
              ref={plotnoCzatu3DRef}
              onPointerDown={(e) => {
                const kc = kameraCzatuRef.current;
                kc.przeciaganie = true;
                kc.poprzX = e.clientX;
                kc.poprzY = e.clientY;
                e.currentTarget.setPointerCapture(e.pointerId);
              }}
              onPointerMove={(e) => {
                const kc = kameraCzatuRef.current;
                if (!kc.przeciaganie) return;
                const dx = e.clientX - kc.poprzX;
                const dy = e.clientY - kc.poprzY;
                kc.poprzX = e.clientX;
                kc.poprzY = e.clientY;
                const znak = Math.cos(kc.roll) >= 0 ? 1 : -1;
                kc.yaw += dx * 0.007 * znak;
                kc.pitch = Math.max(-1.48, Math.min(1.48, kc.pitch + dy * 0.007 * znak));
              }}
              onPointerUp={() => {
                kameraCzatuRef.current.przeciaganie = false;
              }}
              onWheel={(e) => {
                const kc = kameraCzatuRef.current;
                kc.zoom = Math.max(0.55, Math.min(1.75, kc.zoom - e.deltaY * 0.0008));
              }}
              className="w-full flex-1 block cursor-grab active:cursor-grabbing touch-none"
            />
          </div>

          <div className="lg:col-span-4 flex flex-col gap-2.5 min-h-0">
            <div className="rounded-2xl border border-slate-800/90 bg-slate-950/90 p-3 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-emerald-200">
                  Przekładnia Korbowa: Wiertło i 3 w 4
                </span>
                <select
                  value={trybPrzekladni}
                  onChange={(e) => setTrybPrzekladni(e.target.value as TrybOkienkaPrzekladni)}
                  className="text-[11px] rounded-lg px-2 py-1 bg-slate-900 border border-slate-700 text-slate-200"
                >
                  <option value="trojka-w-czworce">Trójka w Czwórce (Reuleaux)</option>
                  <option value="wiertlo-soczewkowe">Wiertło z filmu (Soczewka)</option>
                  <option value="merkury-i-rozeta">Merkury (3) i Rozeta (4)</option>
                </select>
              </div>
              <div className="rounded-xl overflow-hidden border border-slate-800 bg-[#050811]">
                <canvas ref={plotnoCzatuPrzekladniRef} className="w-full block h-48" />
              </div>
              <p className="text-[11px] text-slate-400 leading-relaxed">{opisPrzekladni}</p>
            </div>

            <div className="rounded-2xl border border-slate-800/90 bg-slate-950/90 p-3 space-y-1.5 text-[11px] text-slate-300">
              <div className="font-bold text-slate-100 mb-1">Warstwy kreślonego silnika</div>
              {[
                { stan: pokazMisy, ustaw: setPokazMisy, opis: 'Górna i Dolna Wklęsła Misa Ziemi (36°)' },
                {
                  stan: pokazTorusyWschodZachod,
                  ustaw: setPokazTorusyWschodZachod,
                  opis: 'Czerwony i Niebieski Torus Wschód–Zachód',
                },
                {
                  stan: pokazWrzecionoWerteksu,
                  ustaw: setPokazWrzecionoWerteksu,
                  opis: 'Dwustożkowy Werteks przez oba równiki',
                },
                {
                  stan: pokazHiperboleGorowania,
                  ustaw: setPokazHiperboleGorowania,
                  opis: 'Hiperbola 72° i spirala leja (3,1446)',
                },
                {
                  stan: pokazSloncaIPlanety,
                  ustaw: setPokazSloncaIPlanety,
                  opis: 'Wał korbowy obu Słońc, Merkury i Wenus',
                },
                {
                  stan: pokazDzetyIRozete,
                  ustaw: setPokazDzetyIRozete,
                  opis: 'Dżety Ducha (−) i Fortuny (+) oraz rozeta (4)',
                },
              ].map((w, idx) => (
                <label key={idx} className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={w.stan}
                    onChange={(e) => w.ustaw(e.target.checked)}
                    className="accent-emerald-400"
                  />
                  <span>{w.opis}</span>
                </label>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* WIDOK C: KREŚLONA PLANSZA 3 PANELI 2D NA ŻYWO */}
      {trybKreślony === 'C' && (
        <div className="flex-1 min-h-0 pt-10 pb-9 px-2">
          <canvas ref={plotnoPlanszy3PaneliRef} className="w-full h-full block rounded-xl" />
        </div>
      )}

      {/* DOLNY PASEK ODCZYTU NA ŻYWO */}
      <div className="absolute bottom-2 left-1/2 -translate-x-1/2 z-20 hidden sm:flex items-center gap-2.5 px-3 py-1.5 rounded-xl bg-slate-950/90 border border-slate-800 text-[10.5px] text-slate-300 shadow-xl backdrop-blur-md whitespace-nowrap">
        <span className="font-bold text-amber-200 flex items-center gap-1.5">
          <Sparkles className="w-3 h-3 text-amber-300" />
          {odczytPoryRoku}
        </span>
        <span className="text-slate-700">|</span>
        <span>
          Złote pi leja: <strong className="text-emerald-300">{formatujPl(ZLOTE_PI_LEJA, 4)}</strong>
        </span>
        <span className="text-slate-700">|</span>
        <span>
          Werteks tnie oba równiki:{' '}
          <strong className="text-teal-300">{formatujPl(PROMIEN_ROWNIKA, 3)} jedn.</strong>
        </span>
      </div>

      {/* PRAWY DOK IKON (STYL WRZECIONA 3D m=3) */}
      <MobileBottomLeftDock
        desktopContainerClassName="absolute right-2.5 top-1/2 -translate-y-1/2 z-20 max-h-[calc(100%-0.75rem)] overflow-y-auto no-scrollbar"
        panelClassName="flex flex-col items-center gap-1 bg-slate-950/92 border border-slate-800/85 p-1 rounded-xl shadow-2xl backdrop-blur-md"
        triggerTestId="dwie-misy-mobile-menu-trigger"
        mobilePanelTestId="dwie-misy-mobile-menu"
        ariaLabel="Sterowanie widoku Dwie Misy i Korba 3D"
      >
        <button
          type="button"
          onClick={() => setPokazMisy((v) => !v)}
          title="Pokaż / ukryj Górną i Dolną Wklęsłą Misę Ziemi"
          className={`w-7 h-7 rounded-lg flex items-center justify-center border cursor-pointer ${
            pokazMisy
              ? 'bg-emerald-500/25 border-emerald-400/80 text-emerald-200'
              : 'bg-slate-900/85 border-slate-800 text-slate-400 hover:text-white'
          }`}
        >
          <Disc className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={() => setPokazTorusyWschodZachod((v) => !v)}
          title="Pokaż / ukryj Czerwony i Niebieski Torus Wschód–Zachód na biegunach obu mis"
          className={`w-7 h-7 rounded-lg flex items-center justify-center border cursor-pointer ${
            pokazTorusyWschodZachod
              ? 'bg-rose-500/25 border-rose-400/80 text-rose-200'
              : 'bg-slate-900/85 border-slate-800 text-slate-400 hover:text-white'
          }`}
        >
          <Orbit className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={() => setPokazWrzecionoWerteksu((v) => !v)}
          title="Pokaż / ukryj dwustożkowe Wrzeciono Werteksu przebijające oba równiki"
          className={`w-7 h-7 rounded-lg flex items-center justify-center border cursor-pointer ${
            pokazWrzecionoWerteksu
              ? 'bg-teal-500/25 border-teal-400/80 text-teal-200'
              : 'bg-slate-900/85 border-slate-800 text-slate-400 hover:text-white'
          }`}
        >
          <Compass className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={() => setPokazSloncaIPlanety((v) => !v)}
          title="Pokaż / ukryj wał korbowy obu Słońc, oś S-kształtną, Merkurego i Wenus"
          className={`w-7 h-7 rounded-lg flex items-center justify-center border cursor-pointer ${
            pokazSloncaIPlanety
              ? 'bg-amber-500/25 border-amber-400/80 text-amber-200'
              : 'bg-slate-900/85 border-slate-800 text-slate-400 hover:text-white'
          }`}
        >
          <Sun className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={() => setPokazOkienkoPrzekladni((v) => !v)}
          title="Pokaż / ukryj narożne okienko przekładni korbowej 2D"
          className={`w-7 h-7 rounded-lg flex items-center justify-center border cursor-pointer ${
            pokazOkienkoPrzekladni
              ? 'bg-sky-500/25 border-sky-400/80 text-sky-200'
              : 'bg-slate-900/85 border-slate-800 text-slate-400 hover:text-white'
          }`}
        >
          <Eye className="w-3.5 h-3.5" />
        </button>

        <div className="w-5 h-px bg-slate-800 my-0.5 shrink-0" />

        <button
          type="button"
          data-testid="dwie-misy-start-pauza"
          onClick={() => setWstrzymano((v) => !v)}
          title={wstrzymano ? 'Wznów ruch silnika' : 'Zatrzymaj ruch silnika'}
          className={`w-7 h-7 rounded-lg flex items-center justify-center border cursor-pointer ${
            !wstrzymano
              ? 'bg-emerald-500/25 border-emerald-400/80 text-emerald-200'
              : 'bg-slate-900/85 border-slate-800 text-slate-400 hover:text-white'
          }`}
        >
          {wstrzymano ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
        </button>
        <button
          type="button"
          onClick={() => ustawKamere('ukosne')}
          title="Przywróć wyjściowy kadr kamery"
          className="w-7 h-7 rounded-lg flex items-center justify-center border bg-slate-900/85 border-slate-800 text-slate-400 hover:text-white cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          data-testid="dwie-misy-ustawienia"
          onClick={() => setPokazUstawienia((v) => !v)}
          title="Suwaki prędkości, kołysania mis, mimośrodu korby i skrętu S"
          className={`w-7 h-7 rounded-lg flex items-center justify-center border cursor-pointer ${
            pokazUstawienia
              ? 'bg-purple-500/25 border-purple-400/80 text-purple-200'
              : 'bg-slate-900/85 border-slate-800 text-slate-400 hover:text-white'
          }`}
        >
          <SlidersHorizontal className="w-3.5 h-3.5" />
        </button>
      </MobileBottomLeftDock>

      {/* SZUFLADA PARAMETRÓW KORBOWYCH */}
      {pokazUstawienia && (
        <div
          data-testid="dwie-misy-panel-ustawien"
          className="fixed bottom-14 left-2 right-2 md:left-auto md:right-14 md:bottom-auto md:top-14 md:w-76 max-h-[76dvh] z-40 bg-slate-950/95 border border-slate-800 rounded-2xl shadow-2xl backdrop-blur-md flex flex-col overflow-hidden"
        >
          <div className="px-3.5 py-2.5 border-b border-slate-800 flex items-center justify-between bg-slate-900/60">
            <div className="flex items-center gap-2 text-xs font-bold text-white">
              <Layers className="w-3.5 h-3.5 text-emerald-300" />
              <span>Parametry Dwóch Mis i Korby</span>
            </div>
            <button
              type="button"
              onClick={() => setPokazUstawienia(false)}
              className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="overflow-y-auto p-3.5 space-y-3 text-[11px] text-slate-300">
            <div>
              <div className="flex justify-between mb-1">
                <span>Prędkość biegu</span>
                <span className="font-mono text-emerald-200">{formatujPl(predkosc, 1)}x</span>
              </div>
              <input
                type="range"
                min={0.1}
                max={3.0}
                step={0.1}
                value={predkosc}
                onChange={(e) => setPredkosc(parseFloat(e.target.value))}
                className="w-full accent-emerald-400 cursor-pointer"
              />
            </div>

            <div>
              <div className="flex justify-between mb-1">
                <span>Kołysanie mis (półkąt; 18° daje pas 36°)</span>
                <span className="font-mono text-sky-200">{formatujPl(katKolysaniaMisDeg, 1)}°</span>
              </div>
              <input
                type="range"
                min={0}
                max={24}
                step={0.5}
                value={katKolysaniaMisDeg}
                onChange={(e) => setKatKolysaniaMisDeg(parseFloat(e.target.value))}
                className="w-full accent-sky-400 cursor-pointer"
              />
            </div>

            <div>
              <div className="flex justify-between mb-1">
                <span>Mimośród wału korbowego</span>
                <span className="font-mono text-amber-200">{formatujPl(mimosrodKorby, 2)}</span>
              </div>
              <input
                type="range"
                min={0}
                max={0.95}
                step={0.02}
                value={mimosrodKorby}
                onChange={(e) => setMimosrodKorby(parseFloat(e.target.value))}
                className="w-full accent-amber-400 cursor-pointer"
              />
            </div>

            <div>
              <div className="flex justify-between mb-1">
                <span>Skręt śrubowy osi S (jak w Wrzecionie m=3)</span>
                <span className="font-mono text-rose-200">{formatujPl(skretHelisyS, 2)}</span>
              </div>
              <input
                type="range"
                min={-1.1}
                max={1.1}
                step={0.04}
                value={skretHelisyS}
                onChange={(e) => setSkretHelisyS(parseFloat(e.target.value))}
                className="w-full accent-rose-400 cursor-pointer"
              />
            </div>

            <div>
              <div className="flex justify-between mb-1">
                <span>Ręczna faza pory roku</span>
                <span className="font-mono text-purple-200">
                  {recznaFazaRokuDeg < 0 ? 'Bieg ciągły' : `${recznaFazaRokuDeg}°`}
                </span>
              </div>
              <input
                type="range"
                min={-1}
                max={360}
                step={1}
                value={recznaFazaRokuDeg}
                onChange={(e) => setRecznaFazaRokuDeg(parseInt(e.target.value, 10))}
                className="w-full accent-purple-400 cursor-pointer"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
