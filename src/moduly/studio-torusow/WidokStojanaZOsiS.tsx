import React, { useEffect, useRef, useState } from 'react';
import * as Astronomy from 'astronomy-engine';
import { ensureDe440KernelLoaded, subscribeDe440Kernel } from '../../astronomia/jadroDe440';
import {
  buildSpecTimeAndEarthFrame,
  computeSpecSixLocalAxes,
  reduceBodyAstrometricAtFrame,
} from '../../astronomia/silnikEfemeryd';
import {
  NACHYLENIE_STOZKA_SLONCA_345,
  ODW_PHI,
  ODW_PHI2,
  ODW_PHI3,
  ODW_PHI4,
  ParametryKinematyki3w4,
  TrybGeometriiPrzekladni3w4,
  WymiarySkaliApoloniusza,
  ZLOTE_PHI,
  ZLOTE_PHI2,
  ZLOTE_PHI3,
  obliczKinematykePrzekladni3w4,
  obliczWymiarySkaliApoloniusza,
  skokFazySynodycznejU,
  wzniesienieMisyApoloniuszaOdRantu,
  zbudujSzeregZlotychTorusowPhi,
} from '../../narzedzia/geometriaApoloniusza';
import { decToGoldenDiskRadius } from '../../narzedzia/teksturaDyskuZiemi';

type KadrKamery = 'centrum' | 'pelne-kola' | 'szpic' | 'dolna-misa';
type TrybNapeduNieba = 'sruba-345' | 'efemerydy-de440';

export interface WidokStojanaZOsiSProps {
  currentDate?: Date;
}

interface Punkt3D {
  x: number;
  y: number;
  z: number;
}

// ============================================================================
// ZUNIFIKOWANA GEOMETRIA MISY APOLONIUSZA, CENTRALNEGO PULSARA (SERCA ZIEMI),
// CIASNYCH MIS BIZMUTOWYCH NA KORBIE 3 W 4, PIĘCIU ZŁOTYCH TORUSÓW PHI
// ORAZ EFEMERYDALNYCH PUNKTÓW FORTUNY (+) I DUCHA (−):
// 1. Pojedynczy Pulsar (Serce Ziemi) spoczywa symetrycznie w samym centrum
//    klepsydry (0, 0, 0) na Krzyżu Hiperboli — bez żadnej osobnej opaski
//    z bizmutu, ponieważ diamagnetyczny bizmut znajduje się w dennych
//    skorupach obu rozdzielonych pół-mis.
// 2. W domyślnym układzie ciasnych mis ('kleszcze-zlote') wypukłe dna obu mis
//    zaciskają Pulsara w złotym przewężeniu sDno = R / phi^4 (0,4377 j. = 2920 km),
//    a ich ranty leżą na sRant = R / phi^2 (1,1459 j.). Wał korbowy e = 0,7886 j.
//    toczy rant Górnej Misy (R = 3) wewnątrz płaskiego stojana Zodiaku (R = 4, Y = 0)
//    z ZEROWYM poślizgiem w przestrzeni 3D.
// 3. Pięć pełnokołowych torusów wrzecionowych tworzy na osi poziomej Pulsara
//    czysty szereg złotego podziału (xc_k / r_k = 1 / phi):
//    Rdzeń Pulsara, Zielony Torus Misy, Czerwony Torus Werteksu,
//    Turkusowy Torus Środkowy oraz Fioletowy Torus Zewnętrzny.
// 4. Fortuna (+) i Duch (−) poruszają się ściśle według ciągłej reguły
//    synodycznej ASC +- (Księżyc - Słońce) oraz pionowego skoku ładowania
//    fazy synodycznej (0 w Nowiu i Pełni na osi ASC–DSC, maksimum +-0,75 j.
//    przy trygonach 120° i 240°).
// ============================================================================

const R_MISA = 3.0;
const R_STOJAN = 4.0;
const TAN_18 = Math.tan((18.0 * Math.PI) / 180.0);
const TAN_36 = Math.tan((36.0 * Math.PI) / 180.0);
const ZWOJE_SLONCA_NA_CYKL = 4;

// Domyślna stacja odniesienia dla ramy czasu gwiazdowego i osi Ascendentu (Warszawa)
const STACJA_LAT_DEG = 52.2297;
const STACJA_LON_DEG = 21.0122;

interface RamaBujania {
  e1: Punkt3D;
  uOs: Punkt3D;
  e2: Punkt3D;
}

function zbudujRameBujania(alfa: number, kin: ParametryKinematyki3w4): RamaBujania {
  const ca = Math.cos(alfa);
  const sa = Math.sin(alfa);
  const sb = kin.sinBujania;
  const cb = kin.cosBujania;
  return {
    uOs: { x: sb * ca, y: cb, z: -sb * sa },
    e2: { x: sa, y: 0, z: ca },
    e1: { x: cb * ca, y: -sb, z: -cb * sa },
  };
}

function obliczSrodekKorby3D(alfa: number, kin: ParametryKinematyki3w4): Punkt3D {
  if (kin.mimosrodKorby3D === 0) return { x: 0, y: 0, z: 0 };
  return {
    x: kin.mimosrodKorby3D * Math.cos(alfa),
    y: 0,
    z: -kin.mimosrodKorby3D * Math.sin(alfa),
  };
}

function doSwiataZBujania(
  lx: number,
  ly: number,
  lz: number,
  rama: RamaBujania,
  srodekKorby: Punkt3D
): Punkt3D {
  return {
    x: srodekKorby.x + lx * rama.e1.x + ly * rama.uOs.x + lz * rama.e2.x,
    y: srodekKorby.y + lx * rama.e1.y + ly * rama.uOs.y + lz * rama.e2.y,
    z: srodekKorby.z + lx * rama.e1.z + ly * rama.uOs.z + lz * rama.e2.z,
  };
}

/**
 * Odwzorowuje punkt lokalny na wklęsłej Misie Apoloniusza do przestrzeni świata 3D.
 * yOdRantu jest ujemne wewnątrz czaszy (-h w Oku Północy, 0 na rancie Antarktydy),
 * więc wypukłe dna obu mis z domieszką bizmutu zaciskają centralnego Pulsara (0, 0, 0).
 */
function punktNaMisceApoloniuszaDoSwiata(
  rLok: number,
  yOdRantu: number,
  azLok: number,
  znakMisy: 1 | -1,
  rotMisyLok: number,
  sRant: number,
  rama: RamaBujania,
  srodekKorby: Punkt3D
): Punkt3D {
  const a = azLok + rotMisyLok;
  const lx = rLok * Math.cos(a);
  const lz = -rLok * Math.sin(a);
  const ly = znakMisy * (sRant + yOdRantu);
  return doSwiataZBujania(lx, ly, lz, rama, srodekKorby);
}

function norm360(deg: number): number {
  return ((deg % 360) + 360) % 360;
}

/**
 * Analityczna śruba stożkowa Słońca poruszająca się ściśle po Stożku 3–4–5 (tan = 4/3)
 * pomiędzy Złotym Zwrotnikiem Koziorożca (r0 / phi) a Złotym Zwrotnikiem Raka (r0 / phi^2).
 */
function pozycjaSloncaSruba345(
  znakY: 1 | -1,
  parametrU: number,
  wym: WymiarySkaliApoloniusza
): Punkt3D {
  const falaLato = 0.5 * (1.0 - Math.cos(parametrU)); // 0 = Zima (Koziorożec), 1 = Lato (Rak)
  const rho =
    wym.rZwrotnikaKoziorozcaZloty +
    falaLato * (wym.rZwrotnikaRakaZloty - wym.rZwrotnikaKoziorozcaZloty);
  const sPoziom = wym.sSzpicStozkaSlonca - NACHYLENIE_STOZKA_SLONCA_345 * rho;
  const katObiegu =
    znakY > 0
      ? ZWOJE_SLONCA_NA_CYKL * parametrU
      : ZWOJE_SLONCA_NA_CYKL * parametrU + Math.PI;
  return {
    x: rho * Math.cos(katObiegu),
    y: znakY * sPoziom,
    z: -rho * Math.sin(katObiegu),
  };
}

function pozycjaMerkuregoSruba345(
  znakY: 1 | -1,
  parametrU: number,
  wym: WymiarySkaliApoloniusza
): Punkt3D {
  const sl = pozycjaSloncaSruba345(znakY, parametrU, wym);
  const k = ZWOJE_SLONCA_NA_CYKL * 3 * parametrU;
  const rPetli = 0.34 * wym.glebokoscMisyH;
  return {
    x: sl.x + rPetli * Math.cos(k),
    y: sl.y + 0.1 * wym.glebokoscMisyH * Math.sin(k),
    z: sl.z - rPetli * Math.sin(k),
  };
}

function pozycjaWenusSruba345(
  znakY: 1 | -1,
  parametrU: number,
  wym: WymiarySkaliApoloniusza
): Punkt3D {
  const sl = pozycjaSloncaSruba345(znakY, parametrU, wym);
  const k = -5 * parametrU;
  const rPetli = 0.52 * wym.glebokoscMisyH;
  return {
    x: sl.x + rPetli * Math.cos(k),
    y: sl.y - 0.14 * wym.glebokoscMisyH * Math.sin(k),
    z: sl.z - rPetli * Math.sin(k),
  };
}

function pozycjaKsiezycaSruba345(
  znakY: 1 | -1,
  parametrU: number,
  wym: WymiarySkaliApoloniusza
): Punkt3D {
  const katMies = ZWOJE_SLONCA_NA_CYKL * 3.25 * parametrU + 0.9;
  const falaDekl = 0.5 * (1.0 - Math.cos(katMies));
  const rMin = decToGoldenDiskRadius(26.5, wym.r0);
  const rMax = decToGoldenDiskRadius(-26.5, wym.r0);
  const rho = rMax + falaDekl * (rMin - rMax);
  const sPoziom = wym.sRant + ODW_PHI * (wym.r0 - NACHYLENIE_STOZKA_SLONCA_345 * rho);
  const az = znakY > 0 ? katMies : katMies + Math.PI;
  return {
    x: rho * Math.cos(az),
    y: znakY * sPoziom,
    z: -rho * Math.sin(az),
  };
}

interface WspolrzedneRownikowe {
  raDeg: number;
  decDeg: number;
}

function rownikoweNaDlugoscEkliptycznaRad(
  eq: WspolrzedneRownikowe,
  epsRad: number
): number {
  const ra = (eq.raDeg * Math.PI) / 180;
  const dec = (eq.decDeg * Math.PI) / 180;
  const x = Math.cos(dec) * Math.cos(ra);
  const y = Math.cos(dec) * Math.sin(ra);
  const z = Math.sin(dec);
  return Math.atan2(y * Math.cos(epsRad) + z * Math.sin(epsRad), x);
}

function dlugoscEkliptycznaNaRownikowe(
  lamRad: number,
  epsRad: number
): WspolrzedneRownikowe {
  const sinL = Math.sin(lamRad);
  const cosL = Math.cos(lamRad);
  const raRad = Math.atan2(sinL * Math.cos(epsRad), cosL);
  const decRad = Math.asin(Math.max(-1, Math.min(1, sinL * Math.sin(epsRad))));
  return {
    raDeg: norm360((raRad * 180) / Math.PI),
    decDeg: (decRad * 180) / Math.PI,
  };
}

/**
 * Pobiera ścisłą rektascensję i deklinację prawdziwego równika daty z jądra DE440
 * (z natychmiastowym zapasem analitycznym w trakcie ładowania pliku binarnego).
 */
function odczytajRownikoweCiala(
  naifId: 10 | 301 | 199 | 299,
  cialoZapasowe: Astronomy.Body,
  data: Date,
  ramaCzasu: ReturnType<typeof buildSpecTimeAndEarthFrame>,
  macierzEqdZapasowa: Astronomy.RotationMatrix | null
): WspolrzedneRownikowe {
  const zDe440 = reduceBodyAstrometricAtFrame(naifId, ramaCzasu, STACJA_LAT_DEG, false);
  if (zDe440) {
    return { raDeg: zDe440.raDeg, decDeg: zDe440.decDeg };
  }
  const rot = macierzEqdZapasowa ?? Astronomy.Rotation_EQJ_EQD(data);
  const wek = Astronomy.RotateVector(rot, Astronomy.GeoVector(cialoZapasowe, data, true));
  const d = Math.max(1e-9, Math.hypot(wek.x, wek.y, wek.z));
  const raDeg = norm360((Math.atan2(wek.y, wek.x) * 180) / Math.PI);
  const decDeg = (Math.asin(Math.max(-1, Math.min(1, wek.z / d))) * 180) / Math.PI;
  return { raDeg, decDeg };
}

interface StanFortunyIDuchaLok {
  ascLok: Punkt3D;
  dscLok: Punkt3D;
  fortunaLok: Punkt3D;
  duchLok: Punkt3D;
  skokPionowyY: number;
  fazaSynodDeg: number;
}

function obliczFortuneIDuchaGeometrycznie(
  azAscLok: number,
  slLokG: Punkt3D,
  ksLokG: Punkt3D,
  wym: WymiarySkaliApoloniusza
): StanFortunyIDuchaLok {
  const azSl = Math.atan2(-slLokG.z, slLokG.x);
  const azKs = Math.atan2(-ksLokG.z, ksLokG.x);
  const psiRad = azKs - azSl;
  const fazaSynodDeg = norm360((psiRad * 180) / Math.PI);
  const azFortuna = azAscLok + psiRad;
  const azDuch = azAscLok - psiRad;

  const uSkok = skokFazySynodycznejU(psiRad);
  const skokPionowyY = 0.25 * wym.r0 * uSkok;

  const rhoAsc = decToGoldenDiskRadius(23.4393 * Math.sin(azAscLok), wym.r0);
  const rhoDsc = decToGoldenDiskRadius(-23.4393 * Math.sin(azAscLok), wym.r0);
  const rhoFortuna = decToGoldenDiskRadius(23.4393 * Math.sin(azFortuna), wym.r0);
  const rhoDuch = decToGoldenDiskRadius(23.4393 * Math.sin(azDuch), wym.r0);

  return {
    ascLok: { x: rhoAsc * Math.cos(azAscLok), y: 0, z: -rhoAsc * Math.sin(azAscLok) },
    dscLok: { x: -rhoDsc * Math.cos(azAscLok), y: 0, z: rhoDsc * Math.sin(azAscLok) },
    fortunaLok: {
      x: rhoFortuna * Math.cos(azFortuna),
      y: skokPionowyY,
      z: -rhoFortuna * Math.sin(azFortuna),
    },
    duchLok: {
      x: rhoDuch * Math.cos(azDuch),
      y: -skokPionowyY,
      z: -rhoDuch * Math.sin(azDuch),
    },
    skokPionowyY,
    fazaSynodDeg,
  };
}

interface StanNiebaEfemeryd {
  slonceGora: Punkt3D;
  slonceDol: Punkt3D;
  ksiezycGora: Punkt3D;
  merkuryGora: Punkt3D;
  wenusGora: Punkt3D;
  fortunaIDuch: StanFortunyIDuchaLok;
  sciezkaSlonca: Punkt3D[];
  sciezkaKsiezyca: Punkt3D[];
  etykietaDaty: string;
}

/**
 * Odwzorowuje rzeczywiste współrzędne równikowe (raDeg, decDeg) na Stożek Słoneczny 3–4–5,
 * złoty podstożek Księżyca oraz wyznacza ścisłe położenia Ascendentu, Fortuny (+) i Ducha (−)
 * z ciągłej reguły Paulusa z Aleksandrii (ASC +- faza synodyczna).
 */
function obliczStanNiebaZEfemeryd(
  dataChwili: Date,
  wym: WymiarySkaliApoloniusza,
  poprzedniCacheSciezek: {
    kluczDnia: number;
    trybSRant: number;
    sciezkaSlonca: Punkt3D[];
    sciezkaKsiezyca: Punkt3D[];
  } | null
): {
  stan: StanNiebaEfemeryd;
  nowyCache: {
    kluczDnia: number;
    trybSRant: number;
    sciezkaSlonca: Punkt3D[];
    sciezkaKsiezyca: Punkt3D[];
  };
} {
  const ramaCzasu = buildSpecTimeAndEarthFrame(dataChwili, STACJA_LAT_DEG, STACJA_LON_DEG, 0.0);
  const rotZapas = Astronomy.Rotation_EQJ_EQD(dataChwili);

  const naStozekSloneczny = (eq: WspolrzedneRownikowe, znakY: 1 | -1): Punkt3D => {
    const rho = decToGoldenDiskRadius(eq.decDeg, wym.r0);
    const s = Math.max(
      wym.sDnoMisy + 0.12 * wym.glebokoscMisyH,
      wym.sSzpicStozkaSlonca - NACHYLENIE_STOZKA_SLONCA_345 * rho
    );
    const az = (eq.raDeg * Math.PI) / 180 + (znakY < 0 ? Math.PI : 0);
    return {
      x: rho * Math.cos(az),
      y: znakY * s,
      z: -rho * Math.sin(az),
    };
  };

  const naPodstozekKsiezyca = (eq: WspolrzedneRownikowe): Punkt3D => {
    const rho = decToGoldenDiskRadius(eq.decDeg, wym.r0);
    const s = wym.sRant + ODW_PHI * (wym.r0 - NACHYLENIE_STOZKA_SLONCA_345 * rho);
    const az = (eq.raDeg * Math.PI) / 180;
    return {
      x: rho * Math.cos(az),
      y: s,
      z: -rho * Math.sin(az),
    };
  };

  const eqSlonce = odczytajRownikoweCiala(10, Astronomy.Body.Sun, dataChwili, ramaCzasu, rotZapas);
  const eqKsiezyc = odczytajRownikoweCiala(301, Astronomy.Body.Moon, dataChwili, ramaCzasu, rotZapas);
  const eqMerkury = odczytajRownikoweCiala(199, Astronomy.Body.Mercury, dataChwili, ramaCzasu, rotZapas);
  const eqWenus = odczytajRownikoweCiala(299, Astronomy.Body.Venus, dataChwili, ramaCzasu, rotZapas);

  // Rzeczywiste osie lokalne (ASC / DSC) oraz ciągłe punkty hermetyczne Fortuny (+) i Ducha (−):
  const osieLokalne = computeSpecSixLocalAxes(
    ramaCzasu.ramcDeg,
    STACJA_LAT_DEG,
    ramaCzasu.epsTrueRad
  );
  const lamSlonce = rownikoweNaDlugoscEkliptycznaRad(eqSlonce, ramaCzasu.epsTrueRad);
  const lamKsiezyc = rownikoweNaDlugoscEkliptycznaRad(eqKsiezyc, ramaCzasu.epsTrueRad);
  const psiSynodRad = lamKsiezyc - lamSlonce;
  const fazaSynodDeg = norm360((psiSynodRad * 180) / Math.PI);

  const lamAsc = (osieLokalne.ascLonDeg * Math.PI) / 180;
  const lamDsc = (osieLokalne.dscLonDeg * Math.PI) / 180;
  const lamFortuna = lamAsc + psiSynodRad;
  const lamDuch = lamAsc - psiSynodRad;

  const eqAsc = dlugoscEkliptycznaNaRownikowe(lamAsc, ramaCzasu.epsTrueRad);
  const eqDsc = dlugoscEkliptycznaNaRownikowe(lamDsc, ramaCzasu.epsTrueRad);
  const eqFortuna = dlugoscEkliptycznaNaRownikowe(lamFortuna, ramaCzasu.epsTrueRad);
  const eqDuch = dlugoscEkliptycznaNaRownikowe(lamDuch, ramaCzasu.epsTrueRad);

  const rhoAsc = decToGoldenDiskRadius(eqAsc.decDeg, wym.r0);
  const rhoDsc = decToGoldenDiskRadius(eqDsc.decDeg, wym.r0);
  const rhoFortuna = decToGoldenDiskRadius(eqFortuna.decDeg, wym.r0);
  const rhoDuch = decToGoldenDiskRadius(eqDuch.decDeg, wym.r0);

  const azAsc = (eqAsc.raDeg * Math.PI) / 180;
  const azDsc = (eqDsc.raDeg * Math.PI) / 180;
  const azFortuna = (eqFortuna.raDeg * Math.PI) / 180;
  const azDuch = (eqDuch.raDeg * Math.PI) / 180;

  const skokPionowyY = 0.25 * wym.r0 * skokFazySynodycznejU(psiSynodRad);

  const fortunaIDuch: StanFortunyIDuchaLok = {
    ascLok: { x: rhoAsc * Math.cos(azAsc), y: 0, z: -rhoAsc * Math.sin(azAsc) },
    dscLok: { x: rhoDsc * Math.cos(azDsc), y: 0, z: -rhoDsc * Math.sin(azDsc) },
    fortunaLok: {
      x: rhoFortuna * Math.cos(azFortuna),
      y: skokPionowyY,
      z: -rhoFortuna * Math.sin(azFortuna),
    },
    duchLok: {
      x: rhoDuch * Math.cos(azDuch),
      y: -skokPionowyY,
      z: -rhoDuch * Math.sin(azDuch),
    },
    skokPionowyY,
    fazaSynodDeg,
  };

  const kluczDnia = Math.floor(dataChwili.getTime() / (6 * 3600 * 1000));
  let sciezkaSlonca: Punkt3D[];
  let sciezkaKsiezyca: Punkt3D[];

  if (
    poprzedniCacheSciezek &&
    poprzedniCacheSciezek.kluczDnia === kluczDnia &&
    Math.abs(poprzedniCacheSciezek.trybSRant - wym.sRant) < 1e-6
  ) {
    sciezkaSlonca = poprzedniCacheSciezek.sciezkaSlonca;
    sciezkaKsiezyca = poprzedniCacheSciezek.sciezkaKsiezyca;
  } else {
    sciezkaSlonca = [];
    const msZero = dataChwili.getTime();
    for (let i = 0; i <= 72; i++) {
      const dPr = new Date(msZero + (i / 72 - 0.5) * 365.2422 * 86400000);
      const fr = buildSpecTimeAndEarthFrame(dPr, STACJA_LAT_DEG, STACJA_LON_DEG, 0.0);
      const eq = odczytajRownikoweCiala(10, Astronomy.Body.Sun, dPr, fr, null);
      sciezkaSlonca.push(naStozekSloneczny(eq, 1));
    }
    sciezkaKsiezyca = [];
    for (let i = 0; i <= 64; i++) {
      const dPr = new Date(msZero + (i / 64 - 0.5) * 27.32166 * 86400000);
      const fr = buildSpecTimeAndEarthFrame(dPr, STACJA_LAT_DEG, STACJA_LON_DEG, 0.0);
      const eq = odczytajRownikoweCiala(301, Astronomy.Body.Moon, dPr, fr, null);
      sciezkaKsiezyca.push(naPodstozekKsiezyca(eq));
    }
  }

  const rok = dataChwili.getUTCFullYear();
  const mies = String(dataChwili.getUTCMonth() + 1).padStart(2, '0');
  const dzien = String(dataChwili.getUTCDate()).padStart(2, '0');
  const godz = String(dataChwili.getUTCHours()).padStart(2, '0');
  const min = String(dataChwili.getUTCMinutes()).padStart(2, '0');

  return {
    stan: {
      slonceGora: naStozekSloneczny(eqSlonce, 1),
      slonceDol: naStozekSloneczny(eqSlonce, -1),
      ksiezycGora: naPodstozekKsiezyca(eqKsiezyc),
      merkuryGora: naStozekSloneczny(eqMerkury, 1),
      wenusGora: naStozekSloneczny(eqWenus, 1),
      fortunaIDuch,
      sciezkaSlonca,
      sciezkaKsiezyca,
      etykietaDaty: `${rok}-${mies}-${dzien} ${godz}:${min} UTC`,
    },
    nowyCache: {
      kluczDnia,
      trybSRant: wym.sRant,
      sciezkaSlonca,
      sciezkaKsiezyca,
    },
  };
}

export const WidokStojanaZOsiS: React.FC<WidokStojanaZOsiSProps> = ({ currentDate }) => {
  const plotnoRef = useRef<HTMLCanvasElement | null>(null);

  const [wstrzymano, setWstrzymano] = useState<boolean>(false);
  const [aktywnyKadr, setAktywnyKadr] = useState<KadrKamery>('centrum');
  const [trybGeometrii, setTrybGeometrii] =
    useState<TrybGeometriiPrzekladni3w4>('kleszcze-zlote');
  const [trybNieba, setTrybNieba] = useState<TrybNapeduNieba>('efemerydy-de440');
  const [pokazPelneKolaPhi, setPokazPelneKolaPhi] = useState<boolean>(true);
  const [pokazKolaAsc, setPokazKolaAsc] = useState<boolean>(true);
  const [pokazKrzyzHiperboli, setPokazKrzyzHiperboli] = useState<boolean>(true);
  const [predkosc, setPredkosc] = useState<number>(0.85);
  const [, wymusOdswiezenieJadra] = useState<number>(0);

  const bazowaDataMs = currentDate ? currentDate.getTime() : Date.now();

  const stanRef = useRef({
    wstrzymano: false,
    trybGeometrii: 'kleszcze-zlote' as TrybGeometriiPrzekladni3w4,
    trybNieba: 'efemerydy-de440' as TrybNapeduNieba,
    pokazPelneKolaPhi: true,
    pokazKolaAsc: true,
    pokazKrzyzHiperboli: true,
    predkosc: 0.85,
    bazowaDataMs,
    przesuniecieDniEfemeryd: 0.0,
    alfa: 0.25,
    fazaSlonca: 0.0,
    yaw: 0.16,
    pitch: 0.14,
    roll: 0.0,
    docelowyRoll: 0.0,
    zoom3D: 0.88,
    docelowyZoom3D: 0.88,
    fokusY: 0.0,
    docelowyFokusY: 0.0,
    przeciaganie: false,
    poprzX: 0,
    poprzY: 0,
  });

  useEffect(() => {
    void ensureDe440KernelLoaded();
    return subscribeDe440Kernel(() => {
      wymusOdswiezenieJadra((n) => n + 1);
    });
  }, []);

  useEffect(() => {
    stanRef.current.bazowaDataMs = bazowaDataMs;
    stanRef.current.przesuniecieDniEfemeryd = 0.0;
  }, [bazowaDataMs]);

  useEffect(() => {
    stanRef.current.wstrzymano = wstrzymano;
    stanRef.current.trybGeometrii = trybGeometrii;
    stanRef.current.trybNieba = trybNieba;
    stanRef.current.pokazPelneKolaPhi = pokazPelneKolaPhi;
    stanRef.current.pokazKolaAsc = pokazKolaAsc;
    stanRef.current.pokazKrzyzHiperboli = pokazKrzyzHiperboli;
    stanRef.current.predkosc = predkosc;
  }, [
    wstrzymano,
    trybGeometrii,
    trybNieba,
    pokazPelneKolaPhi,
    pokazKolaAsc,
    pokazKrzyzHiperboli,
    predkosc,
  ]);

  const wybierzKadr = (kadr: KadrKamery) => {
    setAktywnyKadr(kadr);
    const s = stanRef.current;
    if (kadr === 'centrum') {
      s.yaw = 0.16;
      s.pitch = 0.14;
      s.docelowyRoll = 0;
      s.docelowyZoom3D = s.trybGeometrii === 'kleszcze-zlote' ? 0.88 : 0.72;
      s.docelowyFokusY = 0.0;
    } else if (kadr === 'pelne-kola') {
      s.yaw = 0.04;
      s.pitch = 0.07;
      s.docelowyRoll = 0;
      s.docelowyZoom3D = 0.25;
      s.docelowyFokusY = 0.0;
    } else if (kadr === 'szpic') {
      s.yaw = 0.22;
      s.pitch = 0.26;
      s.docelowyRoll = 0;
      s.docelowyZoom3D = 0.92;
      s.docelowyFokusY = s.trybGeometrii === 'kleszcze-zlote' ? 2.55 : 4.25;
    } else if (kadr === 'dolna-misa') {
      const czyJuzOdwrocony = Math.abs(s.docelowyRoll - Math.PI) < 0.3;
      s.docelowyRoll = czyJuzOdwrocony ? 0 : Math.PI;
      s.pitch = s.docelowyRoll > 1 ? -0.15 : 0.15;
      s.docelowyZoom3D = s.trybGeometrii === 'kleszcze-zlote' ? 0.88 : 0.72;
      s.docelowyFokusY = 0.0;
    }
  };

  useEffect(() => {
    let idRamki = 0;
    let poprzCzas = performance.now();

    const sladGwiazdy2D: Array<{ x: number; y: number }> = [];
    const sladGwiazdy3D: Array<Punkt3D> = [];
    const MAKS_SLADU = 360;
    let poprzTrybSladu: TrybGeometriiPrzekladni3w4 = stanRef.current.trybGeometrii;

    const szeregTorusowPhi = zbudujSzeregZlotychTorusowPhi(R_MISA);

    const znacznikiPoziomePhi: Array<{ x: number; napis: string; kol: string }> = [
      { x: -ZLOTE_PHI3 * R_MISA, napis: '−φ³', kol: '#818cf8' },
      { x: -ZLOTE_PHI2 * R_MISA, napis: '−φ²', kol: '#2dd4bf' },
      { x: -ZLOTE_PHI * R_MISA, napis: '−φ', kol: '#f87171' },
      { x: -1.0 * R_MISA, napis: '−1', kol: '#34d399' },
      { x: -ODW_PHI * R_MISA, napis: '−1/φ', kol: '#60a5fa' },
      { x: -ODW_PHI2 * R_MISA, napis: '−1/φ²', kol: '#f87171' },
      { x: -ODW_PHI3 * R_MISA, napis: '−1/φ³', kol: '#fde047' },
      { x: ODW_PHI3 * R_MISA, napis: '1/φ³', kol: '#fde047' },
      { x: ODW_PHI2 * R_MISA, napis: '1/φ² (Rak)', kol: '#f87171' },
      { x: ODW_PHI * R_MISA, napis: '1/φ (Koz)', kol: '#60a5fa' },
      { x: 1.0 * R_MISA, napis: '1 (Rant)', kol: '#34d399' },
      { x: ZLOTE_PHI * R_MISA, napis: 'φ', kol: '#f87171' },
      { x: ZLOTE_PHI2 * R_MISA, napis: 'φ²', kol: '#2dd4bf' },
      { x: ZLOTE_PHI3 * R_MISA, napis: 'φ³', kol: '#818cf8' },
    ];

    let cacheEfemeryd: {
      kluczDnia: number;
      trybSRant: number;
      sciezkaSlonca: Punkt3D[];
      sciezkaKsiezyca: Punkt3D[];
    } | null = null;

    const rzutuj3D = (x: number, y: number, z: number, cx: number, cy: number, skala: number) => {
      const s = stanRef.current;
      const yy = y - s.fokusY;
      const cyw = Math.cos(s.yaw);
      const syw = Math.sin(s.yaw);
      const x1 = x * cyw + z * syw;
      const z1 = -x * syw + z * cyw;

      const cp = Math.cos(s.pitch);
      const sp = Math.sin(s.pitch);
      const y2 = yy * cp - z1 * sp;
      const z2 = yy * sp + z1 * cp;

      const cr = Math.cos(s.roll);
      const sr = Math.sin(s.roll);
      const x3 = x1 * cr - y2 * sr;
      const y3 = x1 * sr + y2 * cr;

      const ogniskowa = 24.0;
      const dystans = ogniskowa + z2;
      if (dystans < 1.0) return null;
      const p = (ogniskowa / dystans) * skala * s.zoom3D;
      return { sx: cx + x3 * p, sy: cy - y3 * p, z: z2, p };
    };

    const rysujPastylke = (
      ctx: CanvasRenderingContext2D,
      x: number,
      y: number,
      napis: string,
      kolor: string,
      dpr: number
    ) => {
      ctx.font = `600 ${Math.round(11.0 * dpr)}px system-ui, -apple-system, sans-serif`;
      const w = ctx.measureText(napis).width + 10 * dpr;
      const h = 18 * dpr;
      ctx.fillStyle = 'rgba(3, 5, 10, 0.88)';
      ctx.beginPath();
      ctx.roundRect(x - w * 0.5, y - h * 0.5, w, h, 4 * dpr);
      ctx.fill();
      ctx.fillStyle = kolor;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(napis, x, y + 0.5 * dpr);
    };

    const petla = (teraz: number) => {
      idRamki = requestAnimationFrame(petla);
      const dt = Math.min(0.05, (teraz - poprzCzas) / 1000);
      poprzCzas = teraz;

      const s = stanRef.current;
      s.roll += (s.docelowyRoll - s.roll) * Math.min(1, dt * 7);
      s.zoom3D += (s.docelowyZoom3D - s.zoom3D) * Math.min(1, dt * 6);
      s.fokusY += (s.docelowyFokusY - s.fokusY) * Math.min(1, dt * 6);

      const kin = obliczKinematykePrzekladni3w4(s.trybGeometrii, R_MISA);
      const wym = obliczWymiarySkaliApoloniusza(R_MISA, kin.sRant);

      if (poprzTrybSladu !== s.trybGeometrii) {
        sladGwiazdy3D.length = 0;
        poprzTrybSladu = s.trybGeometrii;
      }

      if (!s.wstrzymano) {
        s.alfa += dt * 0.62 * s.predkosc;
        s.fazaSlonca += dt * 0.68 * s.predkosc;
        if (s.trybNieba === 'efemerydy-de440') {
          s.przesuniecieDniEfemeryd += dt * 3.2 * s.predkosc;
        }

        sladGwiazdy2D.push({
          x: Math.cos(s.alfa) + R_MISA * Math.cos(-s.alfa / 3.0),
          y: Math.sin(s.alfa) + R_MISA * Math.sin(-s.alfa / 3.0),
        });
        if (sladGwiazdy2D.length > MAKS_SLADU) sladGwiazdy2D.shift();

        const ramaSlad = zbudujRameBujania(s.alfa, kin);
        const korbaSlad = obliczSrodekKorby3D(s.alfa, kin);
        const rotGoraLokSlad = -(4 / 3) * s.alfa;
        sladGwiazdy3D.push(
          punktNaMisceApoloniuszaDoSwiata(
            R_MISA,
            0,
            0,
            1,
            rotGoraLokSlad,
            wym.sRant,
            ramaSlad,
            korbaSlad
          )
        );
        if (sladGwiazdy3D.length > MAKS_SLADU) sladGwiazdy3D.shift();
      }

      const plotno = plotnoRef.current;
      if (!plotno) return;
      const ctx = plotno.getContext('2d');
      if (!ctx) return;

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const rect = plotno.getBoundingClientRect();
      const W = Math.max(320, Math.floor((rect.width || 1100) * dpr));
      const H = Math.max(260, Math.floor((rect.height || 620) * dpr));
      if (plotno.width !== W || plotno.height !== H) {
        plotno.width = W;
        plotno.height = H;
      }
      ctx.clearRect(0, 0, W, H);

      const alfa = s.alfa;
      const fazaSlonca = s.fazaSlonca;
      const rama = zbudujRameBujania(alfa, kin);
      const srodekKorby = obliczSrodekKorby3D(alfa, kin);

      // Bezpoślizgowy obrót lokalny obu mis wewnątrz precesującej ramy (-4/3 * alfa => -1/3 * alfa w świecie):
      const rotGoraLok3D = -(4 / 3) * alfa;
      const rotDolLok3D = -(4 / 3) * alfa + Math.PI;

      // Rzeczywista prędkość poślizgu materialnego rantu Górnej Misy w punkcie styku ze stojanem Zodiaku:
      const predkoscPoslizguStyk3D = Math.abs(
        R_STOJAN - (kin.mimosrodKorby3D + R_MISA * kin.cosBujania + wym.sRant * kin.sinBujania)
      );

      // Punkty osiowe klepsydry (Pulsar spoczywa w samym środku symetrii klepsydry ly = 0):
      const osZodiakuSwiat: Punkt3D = { x: 0, y: 0, z: 0 };
      const aktPulsar = doSwiataZBujania(0, wym.sPulsarCentralny, 0, rama, srodekKorby);
      const aktDnoMisyGora = doSwiataZBujania(0, wym.sDnoMisy, 0, rama, srodekKorby);
      const aktDnoMisyDol = doSwiataZBujania(0, -wym.sDnoMisy, 0, rama, srodekKorby);
      const aktWerteksGora = doSwiataZBujania(0, wym.sSzpicGlownyPhi, 0, rama, srodekKorby);
      const aktWerteksDol = doSwiataZBujania(0, -wym.sSzpicGlownyPhi, 0, rama, srodekKorby);
      const aktSzpicZewGora = doSwiataZBujania(0, wym.sSzpicZewnetrznyPhi, 0, rama, srodekKorby);
      const aktSzpicZewDol = doSwiataZBujania(0, -wym.sSzpicZewnetrznyPhi, 0, rama, srodekKorby);

      // Punkt bezpoślizgowego styku Górnej Misy ze stojanem Zodiaku 3D (R = 4,0):
      const aktStykGora3D = doSwiataZBujania(R_MISA, wym.sRant, 0, rama, srodekKorby);
      const aktStykDol3D = doSwiataZBujania(-R_MISA, -wym.sRant, 0, rama, srodekKorby);

      // Pozycje ciał oraz efemerydalnych/synodycznych punktów Fortuny (+) i Ducha (−):
      let slLokG: Punkt3D;
      let slLokD: Punkt3D;
      let ksLokG: Punkt3D;
      let meLokG: Punkt3D;
      let weLokG: Punkt3D;
      let stanFortunyLok: StanFortunyIDuchaLok;
      let sciezkaSloncaLok: Punkt3D[] = [];
      let sciezkaKsiezycaLok: Punkt3D[] = [];
      let opisDatyEfemeryd: string | null = null;

      if (s.trybNieba === 'efemerydy-de440') {
        const dataSym = new Date(s.bazowaDataMs + s.przesuniecieDniEfemeryd * 86400000);
        const wynik = obliczStanNiebaZEfemeryd(dataSym, wym, cacheEfemeryd);
        cacheEfemeryd = wynik.nowyCache;
        slLokG = wynik.stan.slonceGora;
        slLokD = wynik.stan.slonceDol;
        ksLokG = wynik.stan.ksiezycGora;
        meLokG = wynik.stan.merkuryGora;
        weLokG = wynik.stan.wenusGora;
        stanFortunyLok = wynik.stan.fortunaIDuch;
        sciezkaSloncaLok = wynik.stan.sciezkaSlonca;
        sciezkaKsiezycaLok = wynik.stan.sciezkaKsiezyca;
        opisDatyEfemeryd = wynik.stan.etykietaDaty;
      } else {
        slLokG = pozycjaSloncaSruba345(1, fazaSlonca, wym);
        slLokD = pozycjaSloncaSruba345(-1, fazaSlonca, wym);
        ksLokG = pozycjaKsiezycaSruba345(1, fazaSlonca, wym);
        meLokG = pozycjaMerkuregoSruba345(1, fazaSlonca, wym);
        weLokG = pozycjaWenusSruba345(1, fazaSlonca, wym);
        stanFortunyLok = obliczFortuneIDuchaGeometrycznie(rotGoraLok3D, slLokG, ksLokG, wym);
      }

      const aktSlonceGora = doSwiataZBujania(slLokG.x, slLokG.y, slLokG.z, rama, srodekKorby);
      const aktSlonceDol = doSwiataZBujania(slLokD.x, slLokD.y, slLokD.z, rama, srodekKorby);
      const aktKsiezycGora = doSwiataZBujania(ksLokG.x, ksLokG.y, ksLokG.z, rama, srodekKorby);
      const aktMerkuryGora = doSwiataZBujania(meLokG.x, meLokG.y, meLokG.z, rama, srodekKorby);
      const aktWenusGora = doSwiataZBujania(weLokG.x, weLokG.y, weLokG.z, rama, srodekKorby);

      const aktAsc = doSwiataZBujania(
        stanFortunyLok.ascLok.x,
        stanFortunyLok.ascLok.y,
        stanFortunyLok.ascLok.z,
        rama,
        srodekKorby
      );
      const aktDsc = doSwiataZBujania(
        stanFortunyLok.dscLok.x,
        stanFortunyLok.dscLok.y,
        stanFortunyLok.dscLok.z,
        rama,
        srodekKorby
      );
      const aktFortuna = doSwiataZBujania(
        stanFortunyLok.fortunaLok.x,
        stanFortunyLok.fortunaLok.y,
        stanFortunyLok.fortunaLok.z,
        rama,
        srodekKorby
      );
      const aktDuch = doSwiataZBujania(
        stanFortunyLok.duchLok.x,
        stanFortunyLok.duchLok.y,
        stanFortunyLok.duchLok.z,
        rama,
        srodekKorby
      );
      const aktBiegunFazyPlus = doSwiataZBujania(
        0,
        stanFortunyLok.skokPionowyY,
        0,
        rama,
        srodekKorby
      );
      const aktBiegunFazyMinus = doSwiataZBujania(
        0,
        -stanFortunyLok.skokPionowyY,
        0,
        rama,
        srodekKorby
      );

      const pionowo = W < 640 * dpr;
      const lewyBox = pionowo
        ? { x: 0, y: 0, w: W, h: Math.floor(H * 0.46) }
        : { x: 0, y: 0, w: Math.floor(W * 0.41), h: H };
      const prawyBox = pionowo
        ? { x: 0, y: lewyBox.h, w: W, h: H - lewyBox.h }
        : { x: lewyBox.w, y: 0, w: W - lewyBox.w, h: H };

      ctx.strokeStyle = 'rgba(148, 163, 184, 0.18)';
      ctx.lineWidth = 1 * dpr;
      ctx.beginPath();
      if (pionowo) {
        ctx.moveTo(0, lewyBox.h);
        ctx.lineTo(W, lewyBox.h);
      } else {
        ctx.moveTo(lewyBox.w, 0);
        ctx.lineTo(lewyBox.w, H);
      }
      ctx.stroke();

      // =======================================================================
      // PANEL LEWY: RZUT BIEGUNOWY — KORBA 3 W 4, ZŁOTE KRĘGI PHI I FORTUNA/DUCH
      // =======================================================================
      {
        const cx = lewyBox.x + lewyBox.w * 0.5;
        const cy = lewyBox.y + lewyBox.h * 0.52;
        const jedn = Math.min(lewyBox.w, lewyBox.h - 38 * dpr) * 0.1;
        const R4 = R_STOJAN * jedn;
        const R3 = R_MISA * jedn;

        rysujPastylke(
          ctx,
          cx,
          lewyBox.y + 16 * dpr,
          '1. Z GÓRY: KORBA 3 W 4, ZŁOTE ZWROTNIKI I KOŁA PODBIEGUNOWE ORAZ FORTUNA (+) / DUCH (−)',
          '#7dd3fc',
          dpr
        );

        // Stojan Obręczy Zodiaku (R = 4)
        ctx.strokeStyle = 'rgba(251, 191, 36, 0.80)';
        ctx.lineWidth = 2.0 * dpr;
        ctx.beginPath();
        ctx.arc(cx, cy, R4, 0, Math.PI * 2);
        ctx.stroke();

        // Okrąg mimośrodu korby 2D (e = 1,0)
        ctx.setLineDash([2 * dpr, 3 * dpr]);
        ctx.strokeStyle = 'rgba(253, 224, 71, 0.35)';
        ctx.lineWidth = 1.0 * dpr;
        ctx.beginPath();
        ctx.arc(cx, cy, 1.0 * jedn, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);

        for (let k = 0; k < 12; k++) {
          const a = (k / 12) * Math.PI * 2;
          ctx.strokeStyle = k % 3 === 0 ? 'rgba(253, 224, 71, 0.85)' : 'rgba(148, 163, 184, 0.30)';
          ctx.lineWidth = (k % 3 === 0 ? 1.9 : 1.0) * dpr;
          ctx.beginPath();
          ctx.moveTo(cx + R4 * 0.94 * Math.cos(a), cy - R4 * 0.94 * Math.sin(a));
          ctx.lineTo(cx + R4 * 1.07 * Math.cos(a), cy - R4 * 1.07 * Math.sin(a));
          ctx.stroke();
        }

        ctx.font = `700 ${Math.round(11.0 * dpr)}px system-ui, sans-serif`;
        ctx.fillStyle = '#fde047';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        for (const znak of [
          { a: 0, t: 'BAR' },
          { a: Math.PI * 0.5, t: 'RAK' },
          { a: Math.PI, t: 'WAG' },
          { a: Math.PI * 1.5, t: 'KOZ' },
        ]) {
          ctx.fillText(znak.t, cx + R4 * 1.16 * Math.cos(znak.a), cy - R4 * 1.16 * Math.sin(znak.a));
        }

        // Pełna 4-ostrzowa asteroida toczenia 3 w 4
        ctx.strokeStyle = 'rgba(251, 113, 133, 0.44)';
        ctx.lineWidth = 1.5 * dpr;
        ctx.beginPath();
        for (let st = 0; st <= 180; st++) {
          const a = (st / 180) * Math.PI * 6;
          const gx = cx + (Math.cos(a) + R_MISA * Math.cos(-a / 3.0)) * jedn;
          const gy = cy - (Math.sin(a) + R_MISA * Math.sin(-a / 3.0)) * jedn;
          if (st === 0) ctx.moveTo(gx, gy);
          else ctx.lineTo(gx, gy);
        }
        ctx.closePath();
        ctx.stroke();

        if (sladGwiazdy2D.length > 2) {
          ctx.strokeStyle = 'rgba(251, 113, 133, 0.92)';
          ctx.lineWidth = 2.0 * dpr;
          ctx.beginPath();
          for (let i = 0; i < sladGwiazdy2D.length; i++) {
            const sx = cx + sladGwiazdy2D[i].x * jedn;
            const sy = cy - sladGwiazdy2D[i].y * jedn;
            if (i === 0) ctx.moveTo(sx, sy);
            else ctx.lineTo(sx, sy);
          }
          ctx.stroke();
        }

        // Górna Misa na korbie 3 w 4 ze wszystkimi 5 złotymi kręgami (Koło Pn. 1/phi^4, Rak 1/phi^2, Równik 1/2, Koziorożec 1/phi, Koło Pd. 1-1/phi^4):
        const rotGora2D = -alfa / 3.0;
        const bx = cx + Math.cos(alfa) * jedn;
        const by = cy - Math.sin(alfa) * jedn;

        // Ramię korby 2D od środka Zodiaku do środka misy / Pulsara
        ctx.strokeStyle = 'rgba(253, 224, 71, 0.85)';
        ctx.lineWidth = 2.0 * dpr;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(bx, by);
        ctx.stroke();

        // Rant Misy Apoloniusza (R = 3, 20 015 km)
        ctx.strokeStyle = 'rgba(52, 211, 153, 0.92)';
        ctx.lineWidth = 2.1 * dpr;
        ctx.beginPath();
        ctx.arc(bx, by, R3, 0, Math.PI * 2);
        ctx.stroke();

        // Koło Podbiegunowe Północne (1/phi^4 ~ 2920 km — granica dennej czapy bizmutowej nad Pulsarem)
        ctx.strokeStyle = 'rgba(216, 180, 254, 0.80)';
        ctx.lineWidth = 1.2 * dpr;
        ctx.beginPath();
        ctx.arc(bx, by, R3 * ODW_PHI4, 0, Math.PI * 2);
        ctx.stroke();

        // Zwrotnik Raka (1/phi^2 ~ 7645 km)
        ctx.setLineDash([3 * dpr, 3 * dpr]);
        ctx.strokeStyle = 'rgba(248, 113, 113, 0.72)';
        ctx.lineWidth = 1.05 * dpr;
        ctx.beginPath();
        ctx.arc(bx, by, R3 * ODW_PHI2, 0, Math.PI * 2);
        ctx.stroke();

        // Zwrotnik Koziorożca (1/phi ~ 12 370 km)
        ctx.strokeStyle = 'rgba(96, 165, 250, 0.72)';
        ctx.beginPath();
        ctx.arc(bx, by, R3 * ODW_PHI, 0, Math.PI * 2);
        ctx.stroke();

        // Koło Podbiegunowe Południowe (1 - 1/phi^4 ~ 17 095 km)
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.52)';
        ctx.beginPath();
        ctx.arc(bx, by, R3 * (1 - ODW_PHI4), 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);

        // Równik misy (1/2 * R = 10 008 km)
        ctx.strokeStyle = 'rgba(45, 212, 191, 0.88)';
        ctx.lineWidth = 1.35 * dpr;
        ctx.beginPath();
        ctx.arc(bx, by, R3 * 0.5, 0, Math.PI * 2);
        ctx.stroke();

        // Rzut poziomy równych kół cięciwowych Torusa ASC
        if (s.pokazKolaAsc) {
          const ileKol = 6;
          for (let ik = 0; ik < ileKol; ik++) {
            const katK = rotGora2D + (ik * Math.PI) / (ileKol * 0.5);
            const czyGl = ik === 0 || ik === ileKol / 2;
            const hcx = bx + R3 * 0.5 * Math.cos(katK);
            const hcy = by - R3 * 0.5 * Math.sin(katK);
            ctx.strokeStyle = czyGl ? 'rgba(244, 63, 94, 0.55)' : 'rgba(244, 63, 94, 0.16)';
            ctx.lineWidth = (czyGl ? 1.4 : 0.85) * dpr;
            ctx.beginPath();
            ctx.arc(hcx, hcy, R3 * 0.5, 0, Math.PI * 2);
            ctx.stroke();
          }
        }

        // Punkt materialny rantu kreślący 4-ostrzową asteroidę bez poślizgu
        const kropkaX = bx + R3 * Math.cos(rotGora2D);
        const kropkaY = by - R3 * Math.sin(rotGora2D);
        ctx.fillStyle = '#fb7185';
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.5 * dpr;
        ctx.beginPath();
        ctx.arc(kropkaX, kropkaY, 4.6 * dpr, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Oś ASC–DSC oraz wektory Fortuny (+) i Ducha (−) w rzucie 2D na misie:
        const asc2Dx = bx + stanFortunyLok.ascLok.x * jedn;
        const asc2Dy = by + stanFortunyLok.ascLok.z * jedn;
        const dsc2Dx = bx + stanFortunyLok.dscLok.x * jedn;
        const dsc2Dy = by + stanFortunyLok.dscLok.z * jedn;
        const for2Dx = bx + stanFortunyLok.fortunaLok.x * jedn;
        const for2Dy = by + stanFortunyLok.fortunaLok.z * jedn;
        const duc2Dx = bx + stanFortunyLok.duchLok.x * jedn;
        const duc2Dy = by + stanFortunyLok.duchLok.z * jedn;

        ctx.setLineDash([3 * dpr, 3 * dpr]);
        ctx.strokeStyle = 'rgba(248, 250, 252, 0.42)';
        ctx.lineWidth = 1.15 * dpr;
        ctx.beginPath();
        ctx.moveTo(dsc2Dx, dsc2Dy);
        ctx.lineTo(asc2Dx, asc2Dy);
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.strokeStyle = 'rgba(16, 185, 129, 0.85)';
        ctx.lineWidth = 1.65 * dpr;
        ctx.beginPath();
        ctx.moveTo(bx, by);
        ctx.lineTo(for2Dx, for2Dy);
        ctx.stroke();

        ctx.strokeStyle = 'rgba(232, 121, 249, 0.85)';
        ctx.beginPath();
        ctx.moveTo(bx, by);
        ctx.lineTo(duc2Dx, duc2Dy);
        ctx.stroke();

        // Ślad Słońca w rzucie na Górną Misę
        ctx.strokeStyle = 'rgba(251, 191, 36, 0.78)';
        ctx.lineWidth = 1.4 * dpr;
        ctx.beginPath();
        if (s.trybNieba === 'efemerydy-de440' && sciezkaSloncaLok.length > 1) {
          for (let i = 0; i < sciezkaSloncaLok.length; i++) {
            const pL = sciezkaSloncaLok[i];
            if (i === 0) ctx.moveTo(bx + pL.x * jedn, by + pL.z * jedn);
            else ctx.lineTo(bx + pL.x * jedn, by + pL.z * jedn);
          }
        } else {
          for (let st = 0; st <= 180; st++) {
            const u = (st / 180) * Math.PI * 2;
            const pLok = pozycjaSloncaSruba345(1, u, wym);
            if (st === 0) ctx.moveTo(bx + pLok.x * jedn, by + pLok.z * jedn);
            else ctx.lineTo(bx + pLok.x * jedn, by + pLok.z * jedn);
          }
          ctx.closePath();
        }
        ctx.stroke();

        // Oś Zodiaku (0, 0) + centralny Pulsar w środku misy + ASC, Fortuna, Duch, Słońce, Księżyc
        ctx.strokeStyle = '#fef08a';
        ctx.lineWidth = 1.7 * dpr;
        const rKrzyz = 4.5 * dpr;
        ctx.beginPath();
        ctx.moveTo(cx - rKrzyz, cy - rKrzyz);
        ctx.lineTo(cx + rKrzyz, cy + rKrzyz);
        ctx.moveTo(cx - rKrzyz, cy + rKrzyz);
        ctx.lineTo(cx + rKrzyz, cy - rKrzyz);
        ctx.stroke();

        for (const pkt of [
          { x: bx, y: by, r: 4.5, wyp: '#f43f5e' }, // Centralny Pulsar (Serce Ziemi)
          { x: asc2Dx, y: asc2Dy, r: 3.3, wyp: '#38bdf8' }, // ASC
          { x: for2Dx, y: for2Dy, r: 4.1, wyp: '#10b981' }, // Fortuna (+)
          { x: duc2Dx, y: duc2Dy, r: 4.1, wyp: '#e879f9' }, // Duch (-)
          { x: bx + slLokG.x * jedn, y: by + slLokG.z * jedn, r: 5.0, wyp: '#f59e0b' },
          { x: bx + ksLokG.x * jedn, y: by + ksLokG.z * jedn, r: 3.8, wyp: '#e2e8f0' },
          { x: bx + meLokG.x * jedn, y: by + meLokG.z * jedn, r: 2.8, wyp: '#c084fc' },
          { x: bx + weLokG.x * jedn, y: by + weLokG.z * jedn, r: 3.1, wyp: '#34d399' },
        ]) {
          ctx.fillStyle = pkt.wyp;
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 1.25 * dpr;
          ctx.beginPath();
          ctx.arc(pkt.x, pkt.y, pkt.r * dpr, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }

        const podpisLewy = opisDatyEfemeryd
          ? `${opisDatyEfemeryd} • Faza Δψ = ${stanFortunyLok.fazaSynodDeg.toFixed(0)}° • Skok Fortuny: ${stanFortunyLok.skokPionowyY >= 0 ? '+' : ''}${stanFortunyLok.skokPionowyY.toFixed(2)} j.`
          : `Koło Pn. 2920 km (1/φ⁴) • Rak 7645 km (1/φ²) • Równik 10 008 km • Koziorożec 12 370 km (1/φ)`;
        rysujPastylke(ctx, cx, lewyBox.y + lewyBox.h - 15 * dpr, podpisLewy, '#cbd5e1', dpr);
      }

      // =======================================================================
      // PANEL PRAWY: PRZESTRZEŃ 3D — PULSAR MIĘDZY CIASNYMI MISAMI BIZMUTOWYMI,
      // 5 ZŁOTYCH TORUSÓW W SZEREGU PHI, KORBA 3 W 4 ORAZ FORTUNA (+) I DUCH (−)
      // =======================================================================
      {
        const cx3 = prawyBox.x + prawyBox.w * 0.5;
        const cy3 = prawyBox.y + prawyBox.h * 0.52;
        const sc3 = Math.min(prawyBox.w, prawyBox.h) * 0.066;

        const tytul3D =
          aktywnyKadr === 'pelne-kola'
            ? '2. SZEREG 5 PEŁNOKOŁOWYCH TORUSÓW W ZŁOTYM PODZIALE (OŚ POZIOMA: 1/φ³, 1/φ², 1/φ, 1, φ, φ², φ³)'
            : aktywnyKadr === 'szpic'
              ? `2. SZPICE ZŁOTYCH TORUSÓW (±${wym.sSzpicGlownyPhi.toFixed(2)} / ±${wym.sSzpicZewnetrznyPhi.toFixed(2)}) I STOŻEK SŁOŃCA 3–4–5`
              : s.trybGeometrii === 'kleszcze-zlote'
                ? '2. PULSAR W CENTRUM MIĘDZY CIASNYMI MISAMI (DNO ±1/φ⁴ = 2920 KM) NA KORBIE 3 W 4 (0 POŚLIZGU)'
                : s.trybGeometrii === 'szescian-czworoscian'
                  ? '2. PORÓWNANIE: SZEŚCIAN RUSSELLA (45°) + CZWOROŚCIAN (70,53°, 0 POŚLIZGU)'
                  : '2. PORÓWNANIE: KULA EGIPSKA R=5 (TRÓJKA 3–4–5, KĄT 16,26°, 0 POŚLIZGU)';

        rysujPastylke(ctx, cx3, prawyBox.y + 16 * dpr, tytul3D, '#fde047', dpr);

        const linie3D: Array<{
          z: number;
          a: { sx: number; sy: number };
          b: { sx: number; sy: number };
          kol: string;
          lw: number;
          kreski: number[] | null;
        }> = [];
        const kropki3D: Array<{
          z: number;
          p: { sx: number; sy: number };
          r: number;
          wyp: string;
          obr: string | null;
          etyk: string | null;
          kolEtyk: string;
        }> = [];

        const dodajL = (pA: Punkt3D, pB: Punkt3D, kol: string, lw: number, kreski?: number[]) => {
          const a = rzutuj3D(pA.x, pA.y, pA.z, cx3, cy3, sc3);
          const b = rzutuj3D(pB.x, pB.y, pB.z, cx3, cy3, sc3);
          if (!a || !b) return;
          linie3D.push({ z: (a.z + b.z) * 0.5, a, b, kol, lw: lw * dpr, kreski: kreski || null });
        };

        const dodajK = (
          pt: Punkt3D,
          rSwiata: number,
          wyp: string,
          obr: string | null,
          etyk?: string | null,
          kolEtyk?: string
        ) => {
          const p = rzutuj3D(pt.x, pt.y, pt.z, cx3, cy3, sc3);
          if (!p) return;
          kropki3D.push({
            z: p.z,
            p,
            r: Math.max(2.4 * dpr, rSwiata * p.p),
            wyp,
            obr,
            etyk: etyk || null,
            kolEtyk: kolEtyk || '#f8fafc',
          });
        };

        // 1. STOJAN ZODIAKU 3D (R = 4,0), WAŁ KORBOWY DO CENTRALNEGO PULSARA I ASTEROIDA 3D
        {
          if (kin.wysokoscStojana3D === 0) {
            // Pojedynczy płaski stojan równikowy Zodiaku (Y = 0) dla trybu korbowego 'kleszcze-zlote'
            let poprzEq: Punkt3D | null = null;
            for (let i = 0; i <= 72; i++) {
              const a = (i / 72) * Math.PI * 2;
              const pt = { x: R_STOJAN * Math.cos(a), y: 0, z: -R_STOJAN * Math.sin(a) };
              if (poprzEq) dodajL(poprzEq, pt, 'rgba(251, 191, 36, 0.78)', 1.75);
              poprzEq = pt;
            }
          } else {
            for (const znakSt of [1, -1] as const) {
              const ySt = znakSt * kin.wysokoscStojana3D;
              let poprzSt: Punkt3D | null = null;
              for (let i = 0; i <= 72; i++) {
                const a = (i / 72) * Math.PI * 2;
                const pt = { x: R_STOJAN * Math.cos(a), y: ySt, z: -R_STOJAN * Math.sin(a) };
                if (poprzSt) {
                  dodajL(
                    poprzSt,
                    pt,
                    znakSt > 0 ? 'rgba(251, 191, 36, 0.72)' : 'rgba(251, 191, 36, 0.42)',
                    znakSt > 0 ? 1.65 : 1.15
                  );
                }
                poprzSt = pt;
              }
            }
          }

          // Okrąg wału korbowego (e = 0,7886) i ramię korby niosące centralnego Pulsara z obiema misami
          if (kin.mimosrodKorby3D > 0) {
            let poprzKor: Punkt3D | null = null;
            for (let i = 0; i <= 48; i++) {
              const a = (i / 48) * Math.PI * 2;
              const pt = {
                x: kin.mimosrodKorby3D * Math.cos(a),
                y: 0,
                z: -kin.mimosrodKorby3D * Math.sin(a),
              };
              if (poprzKor) {
                dodajL(poprzKor, pt, 'rgba(253, 224, 71, 0.42)', 1.05, [3 * dpr, 3 * dpr]);
              }
              poprzKor = pt;
            }
            dodajL(osZodiakuSwiat, aktPulsar, 'rgba(253, 224, 71, 0.92)', 2.25);
            dodajK(osZodiakuSwiat, 0.08, '#fde047', '#ffffff', 'Oś Zodiaku (korba)', '#fef08a');
            dodajL(aktPulsar, aktStykGora3D, 'rgba(253, 224, 71, 0.50)', 1.3, [4 * dpr, 3 * dpr]);
            dodajK(aktStykGora3D, 0.085, '#fde047', '#ffffff', 'Styk 3 w 4 (0 poślizgu)', '#fef08a');
          } else {
            dodajL(aktStykDol3D, aktStykGora3D, 'rgba(253, 224, 71, 0.50)', 1.3, [4 * dpr, 3 * dpr]);
            dodajK(aktStykGora3D, 0.085, '#fde047', '#ffffff', 'Styk 3 w 4 (0 poślizgu)', '#fef08a');
            dodajK(aktStykDol3D, 0.07, '#fde047', '#ffffff');
          }

          // Pełna 4-ostrzowa asteroida 3D wykreślana przez punkt materialny rantu Górnej Misy
          let poprzAst3D: Punkt3D | null = null;
          for (let i = 0; i <= 180; i++) {
            const a = (i / 180) * Math.PI * 6;
            const rB = zbudujRameBujania(a, kin);
            const kB = obliczSrodekKorby3D(a, kin);
            const pt = punktNaMisceApoloniuszaDoSwiata(
              R_MISA,
              0,
              0,
              1,
              -(4 / 3) * a,
              wym.sRant,
              rB,
              kB
            );
            if (poprzAst3D) dodajL(poprzAst3D, pt, 'rgba(251, 113, 133, 0.34)', 1.15);
            poprzAst3D = pt;
          }

          if (sladGwiazdy3D.length > 2) {
            for (let i = 1; i < sladGwiazdy3D.length; i++) {
              dodajL(sladGwiazdy3D[i - 1], sladGwiazdy3D[i], 'rgba(251, 113, 133, 0.88)', 1.85);
            }
          }
        }

        // 2. PŁASZCZYZNA RÓWNIKOWA SYMETRII PULSARA + EFEMERYDALNA FORTUNA (+), DUCH (−) I WAŁ FAZY
        {
          // Oś horyzontu ASC–DSC przechodząca przez środek układu
          dodajL(aktDsc, aktAsc, 'rgba(226, 232, 240, 0.48)', 1.25, [4 * dpr, 3 * dpr]);
          dodajK(aktAsc, 0.08, '#38bdf8', '#ffffff', 'ASC', '#bae6fd');

          // Pionowy wał ładowania fazy synodycznej (rozsuwa się do +-0,75 j. przy 120°/240°, znika w Nowiu i Pełni)
          if (Math.abs(stanFortunyLok.skokPionowyY) > 0.015) {
            dodajL(aktPulsar, aktBiegunFazyPlus, 'rgba(16, 185, 129, 0.96)', 2.8);
            dodajL(aktPulsar, aktBiegunFazyMinus, 'rgba(232, 121, 249, 0.96)', 2.8);
            dodajK(aktBiegunFazyPlus, 0.075, '#10b981', '#ffffff');
            dodajK(aktBiegunFazyMinus, 0.075, '#e879f9', '#ffffff');
          }

          // Ramiona pola fazowego prowadzące od biegunów wału fazowego do Fortuny (+) i Ducha (−)
          dodajL(aktBiegunFazyPlus, aktFortuna, 'rgba(16, 185, 129, 0.92)', 2.0);
          dodajL(aktBiegunFazyMinus, aktDuch, 'rgba(232, 121, 249, 0.92)', 2.0);
          // Rzuty pionowe na płaszczyznę równikową klepsydry (ly = 0) pokazujące wznios synodyczny
          const rzutFortuna0 = doSwiataZBujania(
            stanFortunyLok.fortunaLok.x,
            0,
            stanFortunyLok.fortunaLok.z,
            rama,
            srodekKorby
          );
          const rzutDuch0 = doSwiataZBujania(
            stanFortunyLok.duchLok.x,
            0,
            stanFortunyLok.duchLok.z,
            rama,
            srodekKorby
          );
          dodajL(rzutFortuna0, aktFortuna, 'rgba(16, 185, 129, 0.55)', 1.2, [2 * dpr, 2 * dpr]);
          dodajL(rzutDuch0, aktDuch, 'rgba(232, 121, 249, 0.55)', 1.2, [2 * dpr, 2 * dpr]);

          dodajK(
            aktFortuna,
            0.11,
            '#10b981',
            '#ffffff',
            `Fortuna (+ ${stanFortunyLok.skokPionowyY >= 0 ? '+' : ''}${stanFortunyLok.skokPionowyY.toFixed(2)})`,
            '#6ee7b7'
          );
          dodajK(
            aktDuch,
            0.11,
            '#e879f9',
            '#ffffff',
            `Duch (− ${-stanFortunyLok.skokPionowyY >= 0 ? '+' : ''}${(-stanFortunyLok.skokPionowyY).toFixed(2)})`,
            '#f0abfc'
          );
        }

        // 3. KRZYŻ PRZECIĘCIA HIPERBOLI W SAMYM PULSARZE (0, 0, 0) — STOŻKI 36° I 72°
        if (s.pokazKrzyzHiperboli) {
          const wysKrzyza = wym.sSzpicGlownyPhi * 1.15;
          for (let m = 0; m < 8; m++) {
            const az = (m / 8) * Math.PI * 2;
            const czyGl = m === 0 || m === 4;
            const r18 = wysKrzyza * TAN_18;
            const pDol18 = doSwiataZBujania(
              -r18 * Math.cos(az),
              -wysKrzyza,
              r18 * Math.sin(az),
              rama,
              srodekKorby
            );
            const pGor18 = doSwiataZBujania(
              r18 * Math.cos(az),
              wysKrzyza,
              -r18 * Math.sin(az),
              rama,
              srodekKorby
            );
            dodajL(
              pDol18,
              pGor18,
              czyGl ? 'rgba(253, 224, 71, 0.80)' : 'rgba(251, 191, 36, 0.20)',
              czyGl ? 1.65 : 0.85
            );

            if (czyGl) {
              const wysSz = wym.sRant * 1.35;
              const r36 = wysSz * TAN_36;
              const pDol36 = doSwiataZBujania(
                -r36 * Math.cos(az),
                -wysSz,
                r36 * Math.sin(az),
                rama,
                srodekKorby
              );
              const pGor36 = doSwiataZBujania(
                r36 * Math.cos(az),
                wysSz,
                -r36 * Math.sin(az),
                rama,
                srodekKorby
              );
              dodajL(pDol36, pGor36, 'rgba(251, 191, 36, 0.42)', 1.1, [4 * dpr, 4 * dpr]);
            }
          }
        }

        // 4. PIĘCIOPIĘTROWY SZEREG PEŁNOKOŁOWYCH TORUSÓW W CZYSTYM ZŁOTYM PODZIALE (PHI)
        //    + POZIOMA OŚ POTĘG LICZBY PHI PRZECHODZĄCA PRZEZ CENTRALNEGO PULSARA (ly = 0)
        {
          dodajL(aktSzpicZewDol, aktSzpicZewGora, 'rgba(94, 234, 212, 0.72)', 1.8);
          dodajL(aktWerteksDol, aktWerteksGora, 'rgba(94, 234, 212, 0.96)', 2.45);

          const azPrzekrojuGlownego = -alfa * 0.22;
          const cGl = Math.cos(azPrzekrojuGlownego);
          const sGl = Math.sin(azPrzekrojuGlownego);

          // Pozioma oś złotego podziału (ly = 0) z punktami -phi^3 .. +phi^3 jak na przekroju referencyjnym
          if (s.pokazPelneKolaPhi) {
            const zasiegOsiPhi =
              aktywnyKadr === 'pelne-kola' ? ZLOTE_PHI3 * R_MISA : ZLOTE_PHI2 * R_MISA;
            const lewyKoniecOsi = doSwiataZBujania(
              -zasiegOsiPhi * cGl,
              0,
              zasiegOsiPhi * sGl,
              rama,
              srodekKorby
            );
            const prawyKoniecOsi = doSwiataZBujania(
              zasiegOsiPhi * cGl,
              0,
              -zasiegOsiPhi * sGl,
              rama,
              srodekKorby
            );
            dodajL(
              lewyKoniecOsi,
              prawyKoniecOsi,
              'rgba(226, 232, 240, 0.44)',
              1.15,
              [3 * dpr, 4 * dpr]
            );

            for (const zn of znacznikiPoziomePhi) {
              if (Math.abs(zn.x) > zasiegOsiPhi + 0.05) continue;
              const ptZn = doSwiataZBujania(zn.x * cGl, 0, -zn.x * sGl, rama, srodekKorby);
              const pokazNapis =
                aktywnyKadr === 'pelne-kola' || (zn.x > 0 && zn.x <= ZLOTE_PHI * R_MISA + 0.05);
              dodajK(ptZn, 0.06, zn.kol, '#0f172a', pokazNapis ? zn.napis : null, zn.kol);
            }
          }

          // Renderowanie wszystkich 5 złotych torusów szeregu phi (każde koło ma środek na ly = 0 i r = phi * xc)
          const krokiKola = 76;
          for (const torus of szeregTorusowPhi) {
            const liczbaPoludnikow =
              torus.pietro === 2 ? 8 : torus.pietro === 1 ? 10 : 12;

            for (let m = 0; m < liczbaPoludnikow; m++) {
              const psi = azPrzekrojuGlownego + (m / liczbaPoludnikow) * Math.PI * 2;
              const cPsi = Math.cos(psi);
              const sPsi = Math.sin(psi);
              const czyPrzekrojGlowny = m === 0 || m === liczbaPoludnikow / 2;

              // Aby scena 3D była przejrzysta, dwa największe zewnętrzne piętra (phi i phi^2)
              // pokazują pełną klatkę 3D w kadrze 'pelne-kola', a w pozostałych kadrach swój główny przekrój phi
              if (!czyPrzekrojGlowny && torus.pietro >= 1 && aktywnyKadr !== 'pelne-kola') {
                continue;
              }

              let poprz: Punkt3D | null = null;
              let poprzWrzeciono = false;

              for (let iv = 0; iv <= krokiKola; iv++) {
                const v = (iv / krokiKola) * Math.PI * 2;
                const radOdOsi = torus.xc + torus.r * Math.cos(v);
                const wysNaOsi = torus.r * Math.sin(v);
                const czyWrzeciono = radOdOsi <= 0.02;

                const pt = doSwiataZBujania(
                  radOdOsi * cPsi,
                  wysNaOsi,
                  -radOdOsi * sPsi,
                  rama,
                  srodekKorby
                );

                if (poprz) {
                  if (czyWrzeciono || poprzWrzeciono) {
                    dodajL(
                      poprz,
                      pt,
                      czyPrzekrojGlowny ? torus.kolorWrzeciona : torus.kolorSlaby,
                      czyPrzekrojGlowny ? 2.05 : 0.9
                    );
                  } else if (s.pokazPelneKolaPhi) {
                    dodajL(
                      poprz,
                      pt,
                      czyPrzekrojGlowny ? torus.kolorPelny : torus.kolorSlaby,
                      czyPrzekrojGlowny ? 1.75 : 0.8
                    );
                  }
                }
                poprz = pt;
                poprzWrzeciono = czyWrzeciono;
              }
            }

            // Równikowy pierścień przewężenia wrzeciona (r - xc) oraz zewnętrznego zasięgu (r + xc) na ly = 0
            if (s.pokazPelneKolaPhi && (torus.pietro <= 1 || aktywnyKadr === 'pelne-kola')) {
              let poprzZew: Punkt3D | null = null;
              for (let ia = 0; ia <= 56; ia++) {
                const a = (ia / 56) * Math.PI * 2;
                const pt = doSwiataZBujania(
                  torus.zasiegZewnetrzny * Math.cos(a),
                  0,
                  -torus.zasiegZewnetrzny * Math.sin(a),
                  rama,
                  srodekKorby
                );
                if (poprzZew) dodajL(poprzZew, pt, torus.kolorSlaby, 0.95);
                poprzZew = pt;
              }
            }
          }
        }

        // 5. GÓRNA I DOLNA CIASNA MISA APOLONIUSZA Z BIZMUTEM W DENNYCH CZAPACH + ZŁOTE KRĘGI I KOŁA ASC
        for (const znakMisy of [1, -1] as const) {
          const rotMisyLok = znakMisy > 0 ? rotGoraLok3D : rotDolLok3D;
          const biegunMisy = znakMisy > 0 ? aktDnoMisyGora : aktDnoMisyDol;

          for (let m = 0; m < 12; m++) {
            const az = (m / 12) * Math.PI * 2;
            let poprz: Punkt3D | null = null;
            for (let ir = 0; ir <= 8; ir++) {
              const uR = ir / 8;
              const rLok = uR * R_MISA;
              const yOdRantu = wzniesienieMisyApoloniuszaOdRantu(rLok, R_MISA);
              const pt = punktNaMisceApoloniuszaDoSwiata(
                rLok,
                yOdRantu,
                az,
                znakMisy,
                rotMisyLok,
                wym.sRant,
                rama,
                srodekKorby
              );
              if (poprz) {
                // Wewnętrzna polarna czapa misy (u <= 1/phi^4) z perłowym odcieniem bizmutu
                const czyCzapaBizmutu = uR <= 0.25;
                dodajL(
                  poprz,
                  pt,
                  czyCzapaBizmutu
                    ? 'rgba(216, 180, 254, 0.65)'
                    : znakMisy > 0
                      ? 'rgba(16, 185, 129, 0.38)'
                      : 'rgba(56, 189, 248, 0.34)',
                  czyCzapaBizmutu ? 1.2 : 0.95
                );
              }
              poprz = pt;
            }
          }

          // Złote kręgi równoleżnikowe: Koło Pn. (czapa bizmutowa 1/phi^4), Rak (1/phi^2), Równik (1/2), Koziorożec (1/phi), Koło Pd. (1-1/phi^4), Rant (1)
          for (const krag of [
            { u: ODW_PHI4, kol: 'rgba(216, 180, 254, 0.88)', lw: 1.45 },
            { u: ODW_PHI2, kol: 'rgba(248, 113, 113, 0.85)', lw: 1.3 },
            { u: 0.5, kol: 'rgba(45, 212, 191, 0.96)', lw: 2.1 },
            { u: ODW_PHI, kol: 'rgba(96, 165, 250, 0.85)', lw: 1.3 },
            { u: 1 - ODW_PHI4, kol: 'rgba(148, 163, 184, 0.58)', lw: 1.0 },
            {
              u: 1.0,
              kol: znakMisy > 0 ? 'rgba(167, 243, 208, 0.95)' : 'rgba(186, 230, 253, 0.88)',
              lw: 2.05,
            },
          ]) {
            const rLok = krag.u * R_MISA;
            const yOdRantu = wzniesienieMisyApoloniuszaOdRantu(rLok, R_MISA);
            let poprz: Punkt3D | null = null;
            for (let ia = 0; ia <= 48; ia++) {
              const a = (ia / 48) * Math.PI * 2;
              const pt = punktNaMisceApoloniuszaDoSwiata(
                rLok,
                yOdRantu,
                a,
                znakMisy,
                rotMisyLok,
                wym.sRant,
                rama,
                srodekKorby
              );
              if (poprz) dodajL(poprz, pt, krag.kol, krag.lw);
              poprz = pt;
            }
          }

          // Pełne równe koła cięciwowe Torusa ASC łączące dno Oka Północy z rantem Antarktydy
          if (s.pokazKolaAsc) {
            const liczbaKolAsc = 10;
            const kolAscGl =
              znakMisy > 0 ? 'rgba(244, 63, 94, 0.88)' : 'rgba(56, 189, 248, 0.86)';
            const kolAscZw =
              znakMisy > 0 ? 'rgba(244, 63, 94, 0.28)' : 'rgba(56, 189, 248, 0.28)';

            for (let im = 0; im < liczbaKolAsc; im++) {
              const az = (im / liczbaKolAsc) * Math.PI * 2;
              const czyGlowne = im === 0 || im === liczbaKolAsc / 2;
              let poprzK: Punkt3D | null = null;
              for (let iv = 0; iv <= 36; iv++) {
                const v = (iv / 36) * Math.PI * 2;
                const rLok =
                  wym.rcKolaCieciwowegoAsc + wym.rKolaCieciwowegoAsc * Math.cos(v);
                const yOdRantu =
                  wym.ycKolaCieciwowegoAscOdRantu + wym.rKolaCieciwowegoAsc * Math.sin(v);
                const pt = punktNaMisceApoloniuszaDoSwiata(
                  rLok,
                  yOdRantu,
                  az,
                  znakMisy,
                  rotMisyLok,
                  wym.sRant,
                  rama,
                  srodekKorby
                );
                if (poprzK) {
                  dodajL(poprzK, pt, czyGlowne ? kolAscGl : kolAscZw, czyGlowne ? 1.85 : 0.9);
                }
                poprzK = pt;
              }
            }
          }

          dodajK(
            biegunMisy,
            0.085,
            '#d8b4fe',
            '#ffffff',
            znakMisy > 0
              ? `Dno Górnej Misy z bizmutem (+${wym.sDnoMisy.toFixed(2)})`
              : `Dno Dolnej Misy z bizmutem (−${wym.sDnoMisy.toFixed(2)})`,
            '#e9d5ff'
          );

          const pktZnacznikRantu = punktNaMisceApoloniuszaDoSwiata(
            R_MISA,
            0,
            0,
            znakMisy,
            rotMisyLok,
            wym.sRant,
            rama,
            srodekKorby
          );
          if (znakMisy > 0) {
            dodajK(pktZnacznikRantu, 0.095, '#fb7185', '#ffffff', 'Rant (znacznik 3 w 4)', '#fda4af');
          } else {
            dodajK(pktZnacznikRantu, 0.075, '#38bdf8', '#ffffff');
          }
        }

        // 6. CENTRALNY PULSAR (SERCE ZIEMI) W ŚRODKU KLEPSYDRY MIĘDZY OBIEMA MISAMI (BEZ OPASKI BIZMUTU)
        {
          const rRdzeniaPulsara = 0.26;
          for (let m = 0; m < 6; m++) {
            const az = (m / 6) * Math.PI * 2 + fazaSlonca * 1.1;
            let poprzP: Punkt3D | null = null;
            for (let iv = 0; iv <= 28; iv++) {
              const v = (iv / 28) * Math.PI * 2;
              const rP = rRdzeniaPulsara * (1 + Math.cos(v));
              const yP = rRdzeniaPulsara * Math.sin(v);
              const pt = doSwiataZBujania(
                rP * Math.cos(az),
                yP,
                -rP * Math.sin(az),
                rama,
                srodekKorby
              );
              if (poprzP) dodajL(poprzP, pt, 'rgba(244, 63, 94, 0.72)', 1.25);
              poprzP = pt;
            }
          }

          dodajK(
            aktPulsar,
            0.175,
            '#f43f5e',
            '#fef08a',
            'Pulsar / Serce Ziemi (0,00 • między misami)',
            '#ffe4e6'
          );
        }

        // 7. STOŻEK SŁONECZNY 3–4–5 (NACHYLENIE 4/3) + SŁOŃCE, KSIĘŻYC, MERKURY I WENUS
        {
          for (const obrecz of [
            {
              r: wym.rZwrotnikaRakaZloty,
              s: wym.sLatoSloncaZloty,
              kol: 'rgba(248, 113, 113, 0.45)',
            },
            {
              r: 0.5 * R_MISA,
              s: wym.sRownonocSlonca,
              kol: 'rgba(253, 224, 71, 0.52)',
            },
            {
              r: wym.rZwrotnikaKoziorozcaZloty,
              s: wym.sZimaSloncaZloty,
              kol: 'rgba(96, 165, 250, 0.45)',
            },
          ]) {
            let poprzOb: Punkt3D | null = null;
            for (let i = 0; i <= 48; i++) {
              const a = (i / 48) * Math.PI * 2;
              const pt = doSwiataZBujania(
                obrecz.r * Math.cos(a),
                obrecz.s,
                -obrecz.r * Math.sin(a),
                rama,
                srodekKorby
              );
              if (poprzOb) dodajL(poprzOb, pt, obrecz.kol, 1.05, [3 * dpr, 3 * dpr]);
              poprzOb = pt;
            }
          }

          for (let m = 0; m < 4; m++) {
            const az = (m / 4) * Math.PI * 2;
            const pPodst = doSwiataZBujania(
              wym.rPodstawyStozkaSloncaNaRancie * Math.cos(az),
              wym.sRant,
              -wym.rPodstawyStozkaSloncaNaRancie * Math.sin(az),
              rama,
              srodekKorby
            );
            const pWierzch = doSwiataZBujania(0, wym.sSzpicStozkaSlonca, 0, rama, srodekKorby);
            dodajL(pPodst, pWierzch, 'rgba(251, 191, 36, 0.28)', 0.95, [2 * dpr, 4 * dpr]);
          }

          for (const cfg of [
            { znak: 1 as const, slonce: aktSlonceGora, etyk: 'Górne Słońce (Stożek 3–4–5)' },
            { znak: -1 as const, slonce: aktSlonceDol, etyk: 'Dolne Słońce (Stożek 3–4–5)' },
          ]) {
            if (s.trybNieba === 'efemerydy-de440' && sciezkaSloncaLok.length > 1) {
              let poprzSl: Punkt3D | null = null;
              for (let i = 0; i < sciezkaSloncaLok.length; i++) {
                const pL = sciezkaSloncaLok[i];
                const pt = doSwiataZBujania(
                  cfg.znak > 0 ? pL.x : -pL.x,
                  cfg.znak * pL.y,
                  cfg.znak > 0 ? pL.z : -pL.z,
                  rama,
                  srodekKorby
                );
                if (poprzSl) dodajL(poprzSl, pt, 'rgba(251, 191, 36, 0.86)', 1.65);
                poprzSl = pt;
              }
              if (cfg.znak > 0 && sciezkaKsiezycaLok.length > 1) {
                let poprzKs: Punkt3D | null = null;
                for (let i = 0; i < sciezkaKsiezycaLok.length; i++) {
                  const kL = sciezkaKsiezycaLok[i];
                  const pt = doSwiataZBujania(kL.x, kL.y, kL.z, rama, srodekKorby);
                  if (poprzKs) dodajL(poprzKs, pt, 'rgba(226, 232, 240, 0.65)', 1.2);
                  poprzKs = pt;
                }
              }
            } else {
              let poprzSl: Punkt3D | null = null;
              for (let i = 0; i <= 180; i++) {
                const u = (i / 180) * Math.PI * 2;
                const pLok = pozycjaSloncaSruba345(cfg.znak, u, wym);
                const pt = doSwiataZBujania(pLok.x, pLok.y, pLok.z, rama, srodekKorby);
                if (poprzSl) dodajL(poprzSl, pt, 'rgba(251, 191, 36, 0.88)', 1.7);
                poprzSl = pt;
              }

              if (cfg.znak > 0) {
                let poprzMe: Punkt3D | null = null;
                let poprzWe: Punkt3D | null = null;
                let poprzKs: Punkt3D | null = null;
                for (let i = 0; i <= 220; i++) {
                  const u = (i / 220) * Math.PI * 2;
                  const mL = pozycjaMerkuregoSruba345(1, u, wym);
                  const wL = pozycjaWenusSruba345(1, u, wym);
                  const kL = pozycjaKsiezycaSruba345(1, u, wym);
                  const pM = doSwiataZBujania(mL.x, mL.y, mL.z, rama, srodekKorby);
                  const pW = doSwiataZBujania(wL.x, wL.y, wL.z, rama, srodekKorby);
                  const pK = doSwiataZBujania(kL.x, kL.y, kL.z, rama, srodekKorby);
                  if (poprzMe) dodajL(poprzMe, pM, 'rgba(192, 132, 252, 0.60)', 1.1);
                  if (poprzWe) dodajL(poprzWe, pW, 'rgba(52, 211, 153, 0.54)', 1.1);
                  if (poprzKs) dodajL(poprzKs, pK, 'rgba(226, 232, 240, 0.36)', 0.95);
                  poprzMe = pM;
                  poprzWe = pW;
                  poprzKs = pK;
                }
              }
            }

            dodajK(cfg.slonce, 0.17, '#f59e0b', '#fef08a', cfg.etyk, '#fde047');
          }

          dodajK(aktKsiezycGora, 0.115, '#e2e8f0', '#ffffff', 'Księżyc (podstożek φ⁻¹)', '#f1f5f9');
          dodajK(aktMerkuryGora, 0.085, '#c084fc', '#ffffff', 'Merkury', '#e9d5ff');
          dodajK(aktWenusGora, 0.095, '#34d399', '#ffffff', 'Wenus', '#6ee7b7');
          dodajK(
            aktWerteksGora,
            0.11,
            '#f87171',
            '#ffffff',
            `Szpic Werteksu (+${wym.sSzpicGlownyPhi.toFixed(2)})`,
            '#fecaca'
          );
          dodajK(
            aktWerteksDol,
            0.11,
            '#f87171',
            '#ffffff',
            `Antywerteks (−${wym.sSzpicGlownyPhi.toFixed(2)})`,
            '#fecaca'
          );
          if (aktywnyKadr === 'pelne-kola' || aktywnyKadr === 'szpic') {
            dodajK(
              aktSzpicZewGora,
              0.105,
              '#818cf8',
              '#ffffff',
              `Szpic φ² (+${wym.sSzpicZewnetrznyPhi.toFixed(2)})`,
              '#c7d2fe'
            );
            dodajK(
              aktSzpicZewDol,
              0.105,
              '#818cf8',
              '#ffffff',
              `Szpic φ² (−${wym.sSzpicZewnetrznyPhi.toFixed(2)})`,
              '#c7d2fe'
            );
          }
        }

        type ElementKolejki =
          | { rodzaj: 'l'; z: number; l: (typeof linie3D)[number] }
          | { rodzaj: 'k'; z: number; k: (typeof kropki3D)[number] };

        const wszystko: ElementKolejki[] = [
          ...linie3D.map((l) => ({ rodzaj: 'l' as const, z: l.z, l })),
          ...kropki3D.map((k) => ({ rodzaj: 'k' as const, z: k.z, k })),
        ];
        wszystko.sort((a, b) => b.z - a.z);

        for (const el of wszystko) {
          if (el.rodzaj === 'l') {
            const l = el.l;
            ctx.beginPath();
            if (l.kreski) ctx.setLineDash(l.kreski);
            else ctx.setLineDash([]);
            ctx.moveTo(l.a.sx, l.a.sy);
            ctx.lineTo(l.b.sx, l.b.sy);
            ctx.strokeStyle = l.kol;
            ctx.lineWidth = l.lw;
            ctx.stroke();
            ctx.setLineDash([]);
          } else {
            const k = el.k;
            ctx.beginPath();
            ctx.arc(k.p.sx, k.p.sy, k.r, 0, Math.PI * 2);
            ctx.fillStyle = k.wyp;
            ctx.fill();
            if (k.obr) {
              ctx.strokeStyle = k.obr;
              ctx.lineWidth = 1.4 * dpr;
              ctx.stroke();
            }
            if (k.etyk) {
              ctx.font = `600 ${Math.round(10.6 * dpr)}px system-ui, sans-serif`;
              ctx.fillStyle = k.kolEtyk;
              ctx.textAlign = 'left';
              ctx.textBaseline = 'middle';
              ctx.fillText(k.etyk, k.p.sx + k.r + 4 * dpr, k.p.sy);
            }
          }
        }

        const kmDna = Math.round(wym.sDnoMisy * wym.kmNaJednostke);
        const metrykaDol3D = `Kąt osi: ${kin.katBujaniaDeg.toFixed(2)}° • Dno misy od Pulsara: ±${wym.sDnoMisy.toFixed(3)} (${kmDna} km) • Korba e = ${kin.mimosrodKorby3D.toFixed(3)} • Poślizg 3D rantu: ${predkoscPoslizguStyk3D.toFixed(4)} j.`;
        rysujPastylke(
          ctx,
          cx3,
          prawyBox.y + prawyBox.h - 15 * dpr,
          metrykaDol3D,
          kin.czyZerowyPoslizg3D ? '#6ee7b7' : '#cbd5e1',
          dpr
        );
      }
    };

    idRamki = requestAnimationFrame(petla);
    return () => cancelAnimationFrame(idRamki);
  }, [aktywnyKadr]);

  return (
    <div
      data-testid="widok-stojana-z-osi-s"
      className="flex-1 min-h-0 flex flex-col bg-[#03050a] text-slate-200 select-none overflow-hidden"
    >
      <div className="px-3 py-1.5 border-b border-slate-800/90 bg-slate-950/90 flex flex-wrap items-center justify-between gap-2 text-xs shrink-0">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setWstrzymano((v) => !v)}
            className="px-2.5 py-1 rounded-lg bg-teal-500/25 border border-teal-400/80 text-teal-100 font-bold cursor-pointer"
          >
            {wstrzymano ? 'Start' : 'Pauza'}
          </button>
          {(
            [
              { id: 'centrum', opis: 'Pulsar i Ciasne Misy' },
              { id: 'pelne-kola', opis: 'Szereg 5 Torusów φ' },
              { id: 'szpic', opis: 'Szpice i Słońce' },
              { id: 'dolna-misa', opis: 'Dolna Misa' },
            ] as Array<{ id: KadrKamery; opis: string }>
          ).map((przycisk) => (
            <button
              key={przycisk.id}
              type="button"
              onClick={() => wybierzKadr(przycisk.id)}
              className={`px-2.5 py-1 rounded-lg border font-semibold cursor-pointer transition-colors ${
                aktywnyKadr === przycisk.id
                  ? 'bg-sky-500/25 border-sky-400/80 text-sky-200'
                  : 'bg-slate-900 border-slate-800 text-slate-300 hover:text-white'
              }`}
            >
              {przycisk.opis}
            </button>
          ))}

          <div className="h-4 w-px bg-slate-800 mx-0.5 hidden sm:block" />

          <div className="flex items-center gap-1">
            {(
              [
                {
                  id: 'kleszcze-zlote',
                  opis: 'Ciasne Misy φ + Korba 3 w 4',
                  opisKrotki: 'Ciasne Misy φ',
                },
                {
                  id: 'szescian-czworoscian',
                  opis: 'Sześcian Russella (porównanie)',
                  opisKrotki: 'Sześcian 45°',
                },
                {
                  id: 'kula-egipska-5',
                  opis: 'Kula R=5 (3–4–5)',
                  opisKrotki: 'Kula R=5',
                },
              ] as Array<{
                id: TrybGeometriiPrzekladni3w4;
                opis: string;
                opisKrotki: string;
              }>
            ).map((w) => (
              <button
                key={w.id}
                type="button"
                onClick={() => setTrybGeometrii(w.id)}
                className={`px-2 py-1 rounded-lg border font-semibold cursor-pointer transition-colors ${
                  trybGeometrii === w.id
                    ? 'bg-emerald-500/25 border-emerald-400/80 text-emerald-200'
                    : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-white'
                }`}
              >
                <span className="hidden xl:inline">{w.opis}</span>
                <span className="xl:hidden">{w.opisKrotki}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setTrybNieba('efemerydy-de440')}
              className={`px-2 py-1 rounded-lg border font-semibold cursor-pointer transition-colors ${
                trybNieba === 'efemerydy-de440'
                  ? 'bg-amber-500/25 border-amber-400/80 text-amber-200'
                  : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-white'
              }`}
            >
              Efemerydy DE440
            </button>
            <button
              type="button"
              onClick={() => setTrybNieba('sruba-345')}
              className={`px-2 py-1 rounded-lg border font-semibold cursor-pointer transition-colors ${
                trybNieba === 'sruba-345'
                  ? 'bg-amber-500/25 border-amber-400/80 text-amber-200'
                  : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-white'
              }`}
            >
              Śruba 3–4–5
            </button>
            {trybNieba === 'efemerydy-de440' && (
              <button
                type="button"
                onClick={() => {
                  stanRef.current.przesuniecieDniEfemeryd = 0.0;
                }}
                className="px-2 py-1 rounded-lg bg-slate-900 border border-slate-700 text-slate-300 hover:text-white cursor-pointer"
                title="Przywróć bieżącą datę aplikacji"
              >
                Reset daty
              </button>
            )}
          </div>

          <label className="flex items-center gap-1.5 text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={pokazPelneKolaPhi}
              onChange={(e) => setPokazPelneKolaPhi(e.target.checked)}
              className="accent-sky-400"
            />
            <span>Złote koła φ</span>
          </label>
          <label className="flex items-center gap-1.5 text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={pokazKolaAsc}
              onChange={(e) => setPokazKolaAsc(e.target.checked)}
              className="accent-rose-400"
            />
            <span>Równe koła ASC</span>
          </label>
          <label className="flex items-center gap-1.5 text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={pokazKrzyzHiperboli}
              onChange={(e) => setPokazKrzyzHiperboli(e.target.checked)}
              className="accent-amber-400"
            />
            <span>Krzyż hiperboli</span>
          </label>
          <label className="flex items-center gap-1.5 text-slate-400">
            <span>Bieg</span>
            <input
              type="range"
              min={0.2}
              max={2.2}
              step={0.1}
              value={predkosc}
              onChange={(e) => setPredkosc(parseFloat(e.target.value))}
              className="w-20 accent-teal-400 cursor-pointer"
            />
          </label>
        </div>
      </div>

      <div className="flex-1 min-h-0 relative">
        <canvas
          ref={plotnoRef}
          onPointerDown={(e) => {
            const s = stanRef.current;
            s.przeciaganie = true;
            s.poprzX = e.clientX;
            s.poprzY = e.clientY;
            e.currentTarget.setPointerCapture(e.pointerId);
          }}
          onPointerMove={(e) => {
            const s = stanRef.current;
            if (!s.przeciaganie) return;
            const znak = Math.cos(s.roll) >= 0 ? 1 : -1;
            s.yaw += (e.clientX - s.poprzX) * 0.007 * znak;
            s.pitch = Math.max(-1.48, Math.min(1.48, s.pitch + (e.clientY - s.poprzY) * 0.007 * znak));
            s.poprzX = e.clientX;
            s.poprzY = e.clientY;
          }}
          onPointerUp={() => {
            stanRef.current.przeciaganie = false;
          }}
          onWheel={(e) => {
            const s = stanRef.current;
            s.docelowyZoom3D = Math.max(0.15, Math.min(2.3, s.docelowyZoom3D - e.deltaY * 0.0009));
          }}
          className="w-full h-full block cursor-grab active:cursor-grabbing touch-none"
        />
      </div>
    </div>
  );
};
