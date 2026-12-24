import {
  GLEASON_MAX_RADIUS_KM,
  decToGoldenDiskRadius,
  goldenDiskRadiusToDec,
} from './teksturaDyskuZiemi';

/**
 * Zunifikowana, bezparametrowa geometria Misy Apoloniusza, trójkąta 3–4–5,
 * centralnego Pulsara (Serca Ziemi) ściśniętego między dwiema bliskimi misami bizmutowymi,
 * pięciopiętrowego szeregu pełnokołowych torusów w czystym złotym podziale (phi)
 * oraz bezpoślizgowej przekładni 3 w 4 z wałem korbowym.
 *
 * Główne tożsamości algebraiczne:
 * 1. Strzałka zagłębienia czaszy sferycznej równa ułamkowi niewspółmierności Kena Wheelera:
 *      h / r0 = 1 / phi^3 = sqrt(5) - 2 (~0,23606798)
 *    daje kąt połówkowy krzywizny:
 *      tan(sigma_0 / 2) = sqrt(5) - 2  ==>  tan(sigma_0) = 1 / 2  (sigma_0 ~ 26,56505°)
 *    oraz pełny kąt rozwarcia czaszy równy dokładnemu trójkątowi egipskiemu 3–4–5:
 *      sin(2 * sigma_0) = 4 / 5,  cos(2 * sigma_0) = 3 / 5,  tan(2 * sigma_0) = 4 / 3  (2 * sigma_0 ~ 53,13010°).
 *
 * 2. Ciasne złożenie obu mis wokół centralnego Pulsara (0, 0, 0) bez osobnej opaski bizmutowej:
 *    - bizmut znajduje się w samych dennych skorupach obu rozdzielonych pół-mis,
 *    - wypukłe dna obu mis zaciskają centralny Pulsar dokładnie w złotym przewężeniu gardzieli:
 *        sDnoMisy = r0 / phi^4 (~0,437694 dla r0 = 3,0, czyli 2920 km od Pulsara),
 *    - z tożsamości 1 / phi^4 + 1 / phi^3 = 1 / phi^2 ranty obu mis wypadają ściśle na:
 *        sRant = r0 / phi^2 (~1,145898 dla r0 = 3,0),
 *    - przy nachyleniu osi klepsydry tan(gamma) = 1 / phi^2 (gamma ~ 20,90516°) oraz mimośrodzie
 *      korby e = (4/3)*r0 - sqrt(r0^2 + sRant^2) (~0,788618 dla r0 = 3,0) rant Górnej Misy (R = 3)
 *      toczy się wewnątrz płaskiego stojana Zodiaku (R = 4, Y = 0) z ZEROWYM poślizgiem w 3D!
 *
 * 3. Pięciopiętrowy szereg pełnokołowych torusów w czystym złotym podziale (xc_k / r_k = 1 / phi):
 *    Wszystkie pełne koła mają środki na wspólnej płaszczyźnie równikowej Pulsara (ly = 0),
 *    tworząc na osi poziomej dokładną drabinę potęg liczby phi:
 *      1/phi^4, 1/phi^3, 1/phi^2 (Rak), 1/phi (Koziorożec), 1 (Rant), phi, phi^2, phi^3.
 */

export const ZLOTE_PHI = (1 + Math.sqrt(5)) / 2; // 1,618033988749895
export const ZLOTE_PHI2 = ZLOTE_PHI + 1; // phi^2 = 2,618033988749895
export const ZLOTE_PHI3 = 2 * ZLOTE_PHI + 1; // phi^3 = 4,236067977499790
export const PIERW_PHI = Math.sqrt(ZLOTE_PHI); // sqrt(phi) = 1,272019649514069
export const ODW_PHI = ZLOTE_PHI - 1; // 1 / phi   = 0,618033988749895
export const ODW_PHI2 = 2 - ZLOTE_PHI; // 1 / phi^2 = 0,381966011250105
export const ODW_PHI3 = Math.sqrt(5) - 2; // 1 / phi^3 = 0,236067977499790 (= h / r0)
export const ODW_PHI4 = 5 - 3 * ZLOTE_PHI; // 1 / phi^4 = 0,145898033750315
export const PIERW5 = Math.sqrt(5); // 2,236067977499790 (= Rc / r0)
export const PIERW2 = Math.sqrt(2); // 1,414213562373095

export const POLKAT_MISY_APOLONIUSZA_RAD = Math.atan(0.5); // 26,56505118°
export const PELNY_KAT_MISY_345_RAD = 2 * POLKAT_MISY_APOLONIUSZA_RAD; // 53,13010235° (sin=4/5, cos=3/5, tan=4/3)
export const NACHYLENIE_STOZKA_SLONCA_345 = 4 / 3;
export const POTENCJAL_DWUSFERYCZNY_ETA0 = 0.5 * Math.log(5); // 0,8047189562 (stały potencjał powierzchni misy)

export type TrybSiatkiPromieniowejDysku = 'zlota-pade' | 'liniowa-gleasona';

export type TrybGeometriiPrzekladni3w4 =
  | 'kleszcze-zlote' // Ciasne misy wokół Pulsara (sDno = r0/phi^4, sRant = r0/phi^2) + korba 3 w 4 (0 poślizgu 3D)
  | 'szescian-czworoscian' // Sześcian Russella (sRant = r0 = 3,00) + kąt czworościanu 25,53° (0 poślizgu sferycznego 3D)
  | 'kula-egipska-5'; // Kula Egipska L = 5 (sRant = 4,00, kąt 16,26°, trójka 7–24–25, 0 poślizgu sferycznego 3D)

export interface ParametryKinematyki3w4 {
  tryb: TrybGeometriiPrzekladni3w4;
  katBujaniaRad: number;
  katBujaniaDeg: number;
  sinBujania: number;
  cosBujania: number;
  sRant: number;
  mimosrodKorby3D: number; // przesunięcie środka klepsydry (Pulsara) na wale korbowym w płaszczyźnie Y = 0
  promienSferyToczenia: number; // L = sqrt(sRant^2 + r0^2)
  wysokoscStojana3D: number; // poziom Y obręczy stojana Zodiaku R = 4 (0 dla płaskiej korby 'kleszcze-zlote')
  czyZerowyPoslizg3D: boolean;
}

export interface ZlotyTorusSzereguPhi {
  id: 'rdzen-pulsara' | 'zielony-misy' | 'czerwony-werteksu' | 'turkusowy-srodkowy' | 'fioletowy-zewnetrzny';
  pietro: -2 | -1 | 0 | 1 | 2;
  nazwa: string;
  kolorPelny: string;
  kolorWrzeciona: string;
  kolorSlaby: string;
  xc: number; // odległość środka przekroju kołowego od osi na płaszczyźnie ly = 0
  r: number; // promień pełnego koła przekroju (r = phi * xc)
  wciecieWrzeciona: number; // r - xc = xc / phi (promień wewnętrznego wrzeciona na ly = 0)
  zasiegZewnetrzny: number; // r + xc = phi^2 * xc (zewnętrzny zasięg płaszcza na ly = 0)
  szpicOsiowy: number; // sqrt(r^2 - xc^2) = xc * sqrt(phi) (przecięcie pełnego koła z osią główną)
}

export interface WymiarySkaliApoloniusza {
  r0: number;
  kmNaJednostke: number;
  promienStojana3w4: number; // (4/3) * r0
  mimosrod2D: number; // (1/3) * r0

  glebokoscMisyH: number; // (1 / phi^3) * r0
  promienKrzywiznyMisyRc: number; // sqrt(5) * r0
  srodekKrzywiznyOdRantuYc: number; // 2 * r0
  yRownikaOdRantu: number; // (2 - sqrt(19)/2) * r0 (ujemne)

  // Położenia osiowe w klepsydrze względem centralnego Pulsara / Krzyża Hiperboli (0, 0, 0):
  sPulsarCentralny: number; // 0,0000 (pojedynczy Pulsar ściśnięty symetrycznie między dwiema misami)
  sRant: number;
  sDnoMisy: number; // sRant - glebokoscMisyH (= r0 / phi^4 w trybie 'kleszcze-zlote')
  sRownikMisy: number; // sRant + yRownikaOdRantu
  sSzpicGlownyPhi: number; // szpic Czerwonego Torusa Werteksu (r0 / sqrt(phi))
  sSzpicZewnetrznyPhi: number; // wysoki szpic Fioletowego Torusa Zewnętrznego (r0 * phi * sqrt(phi))

  // Pełne równe koła Torusa ASC na wklęsłej misie:
  rcKolaCieciwowegoAsc: number; // 0,5 * r0
  ycKolaCieciwowegoAscOdRantu: number; // -0,5 * h
  rKolaCieciwowegoAsc: number; // 0,5 * sqrt(10 - 4 * sqrt(5)) * r0

  // Stożek Słoneczny 3–4–5 (nachylenie 4/3):
  sSzpicStozkaSlonca: number; // sRant + r0
  rPodstawyStozkaSloncaNaRancie: number; // 0,75 * r0
  sRownonocSlonca: number; // sRant + (1/3) * r0
  rZwrotnikaRakaZloty: number; // r0 / phi^2
  rZwrotnikaKoziorozcaZloty: number; // r0 / phi
  sLatoSloncaZloty: number;
  sZimaSloncaZloty: number;
}

export interface OsieKlepsydryPodDyskiem {
  yDnoGornejMisy: number;
  odstepGardzieli: number; // r0 / phi^4 (~1,240133 jedn. dla r0 = 8,5, czyli 2 920,15 km)
  yPulsarCentralny: number; // yDnoGornejMisy - odstepGardzieli (symetrycznie między obiema misami)
  yDnoDolnejMisy: number; // yDnoGornejMisy - 2 * odstepGardzieli (wypukły wierzchołek dolnej misy)
  promienCzapyBizmutu: number; // r0 / phi^4 (~1,240133 jedn., denna czapa bizmutowa obu mis)
  promienPrzeplotuRozety: number; // 0,5 * (1 / phi^2) * r0 (~1,623355 jedn., 3 822,53 km)
  zasiegRozetyWezlowej: number; // (0,5 - 1 / phi^4) * r0 (~3,009867 jedn., 7 087,35 km)
}

export interface WynikHydrostatykiMisyApoloniusza {
  szerokoscDeg: number;
  promienJedn: number;
  promienKm: number;
  yOdRantuJedn: number;
  glebokoscStrukturalnaKm: number;
  katNachyleniaZboczaDeg: number;
  potencjalDwusferycznyEta: number;
  resztaSilyStycznej: number;
  wzniosObrotuTarczyKm: number;
  wybrzuszenieOdsrodkoweTerenoweKm: number;
  wybrzuszenieClairautaWgs84Km: number;
}

/**
 * Odwzorowuje szerokość geograficzną lub deklinację (-90°..+90°) na promień poziomy misy (0..r0).
 */
export function promienNaMisceZSzerokosci(
  szerokoscLubDeklinacjaDeg: number,
  r0 = 8.5,
  tryb: TrybSiatkiPromieniowejDysku = 'zlota-pade'
): number {
  const ograniczona = Math.max(-90, Math.min(90, szerokoscLubDeklinacjaDeg));
  if (tryb === 'zlota-pade') {
    return decToGoldenDiskRadius(ograniczona, r0);
  }
  return ((90 - ograniczona) / 180) * r0;
}

/**
 * Odwzorowuje promień poziomy misy (0..r0) z powrotem na szerokość geograficzną (+90°..-90°).
 */
export function szerokoscZPromieniaNaMisce(
  promienPoziomy: number,
  r0 = 8.5,
  tryb: TrybSiatkiPromieniowejDysku = 'zlota-pade'
): number {
  const r = Math.max(0, Math.min(r0, Math.abs(promienPoziomy)));
  if (tryb === 'zlota-pade') {
    return goldenDiskRadiusToDec(r, r0);
  }
  return 90 - 180 * (r / r0);
}

/**
 * Wyznacza pionowe i promieniowe położenia centralnego Pulsara (Serca Ziemi)
 * umieszczonego symetrycznie między dnem Górnej Misy a dnem bliskiej Dolnej Misy z czapami bizmutowymi.
 */
export function obliczOsieKlepsydryPodDyskiem(
  yDnoGornejMisy: number,
  r0 = 8.5
): OsieKlepsydryPodDyskiem {
  const odstepGardzieli = ODW_PHI4 * r0;
  return {
    yDnoGornejMisy,
    odstepGardzieli,
    yPulsarCentralny: yDnoGornejMisy - odstepGardzieli,
    yDnoDolnejMisy: yDnoGornejMisy - 2 * odstepGardzieli,
    promienCzapyBizmutu: odstepGardzieli,
    promienPrzeplotuRozety: 0.5 * ODW_PHI2 * r0,
    zasiegRozetyWezlowej: (0.5 - ODW_PHI4) * r0,
  };
}

/**
 * Wzniesienie powierzchni wklęsłej Misy Apoloniusza względem płaszczyzny rantu:
 * - na rancie (r = r0) wynosi 0,
 * - na Równiku (r = 0,5 * r0) wynosi (2 - sqrt(19)/2) * r0 (~ -0,179449 * r0),
 * - w Oku Północy (r = 0) wynosi -r0 / phi^3 (~ -0,236068 * r0).
 */
export function wzniesienieMisyApoloniuszaOdRantu(promienPoziomy: number, r0 = 3.0): number {
  const r = Math.max(0, Math.min(r0, Math.abs(promienPoziomy)));
  const rKw = r * r;
  const r0Kw = r0 * r0;
  return -(r0Kw - rKw) / (2 * r0 + Math.sqrt(5 * r0Kw - rKw));
}

/**
 * Tangens nachylenia zbocza Misy Apoloniusza: dY/dr = r / sqrt(5 * r0^2 - r^2).
 * W Oku Północy wynosi 0, na rancie dokładnie 1/2 (26,56505°).
 */
export function nachylenieZboczaMisyApoloniuszaTan(promienPoziomy: number, r0 = 3.0): number {
  const r = Math.max(0, Math.min(r0, Math.abs(promienPoziomy)));
  return r / Math.sqrt(5 * r0 * r0 - r * r);
}

/**
 * Weryfikuje równowagę hydrostatyczną oceanów na wklęsłej Misie Apoloniusza:
 * - potencjał dwubiegunowy w układzie dwusferycznym zachowuje stałą wartość 0,5 * ln(5) na całej czaszy,
 * - składowa styczna siły spływu wzdłuż zbocza misy zeruje się w każdym punkcie od Oka Północy do Korony Antarktydy,
 * - wylicza równolegle poprawkę obrotu gwiazdowego w rysunkowej metryce tarczy (+108,61 km)
 *   oraz wybrzuszenie równikowe w fizycznej metryce falowej terenu (+11,06 km sam obrót, +21,39 km z członem Clairauta).
 */
export function obliczHydrostatykeMisyApoloniusza(
  szerokoscDeg: number,
  r0 = 8.5,
  tryb: TrybSiatkiPromieniowejDysku = 'zlota-pade'
): WynikHydrostatykiMisyApoloniusza {
  const promienJedn = promienNaMisceZSzerokosci(szerokoscDeg, r0, tryb);
  const yOdRantuJedn = wzniesienieMisyApoloniuszaOdRantu(promienJedn, r0);
  const yKlepsydry = yOdRantuJedn + r0;
  const ogniskoC = 2 * r0;

  const kwOdleglosciDolnej = promienJedn * promienJedn + (yKlepsydry + ogniskoC) * (yKlepsydry + ogniskoC);
  const kwOdleglosciGornej = promienJedn * promienJedn + (yKlepsydry - ogniskoC) * (yKlepsydry - ogniskoC);
  const potencjalDwusferycznyEta = 0.5 * Math.log(kwOdleglosciDolnej / kwOdleglosciGornej);

  const pochodnaPoPromieniu = promienJedn * (1 / kwOdleglosciDolnej - 1 / kwOdleglosciGornej);
  const pochodnaPoWysokosci =
    (yKlepsydry + ogniskoC) / kwOdleglosciDolnej - (yKlepsydry - ogniskoC) / kwOdleglosciGornej;
  const nachylenieTan = nachylenieZboczaMisyApoloniuszaTan(promienJedn, r0);
  const odwDlugosciStycznej = 1 / Math.hypot(1, nachylenieTan);
  const resztaSilyStycznej =
    pochodnaPoPromieniu * odwDlugosciStycznej + pochodnaPoWysokosci * nachylenieTan * odwDlugosciStycznej;

  const predkoscKatowaGwiazdowa = (2 * Math.PI) / 86164.0905;
  const promienKm = (promienJedn / r0) * GLEASON_MAX_RADIUS_KM;
  const promienTarczyMetry = promienKm * 1000;
  const wzniosObrotuTarczyKm =
    (0.5 * predkoscKatowaGwiazdowa * predkoscKatowaGwiazdowa * promienTarczyMetry * promienTarczyMetry) /
    9.80665 /
    1000;

  const cosSzerokosci = Math.cos((szerokoscDeg * Math.PI) / 180);
  const wybrzuszenieOdsrodkoweTerenoweKm =
    (0.5 * predkoscKatowaGwiazdowa * predkoscKatowaGwiazdowa * Math.pow(6378137 * cosSzerokosci, 2)) /
    9.780325 /
    1000;
  const wybrzuszenieClairautaWgs84Km = 21.3846858 * cosSzerokosci * cosSzerokosci;

  return {
    szerokoscDeg,
    promienJedn,
    promienKm,
    yOdRantuJedn,
    glebokoscStrukturalnaKm: (yOdRantuJedn / r0) * GLEASON_MAX_RADIUS_KM,
    katNachyleniaZboczaDeg: (Math.atan(nachylenieTan) * 180) / Math.PI,
    potencjalDwusferycznyEta,
    resztaSilyStycznej,
    wzniosObrotuTarczyKm,
    wybrzuszenieOdsrodkoweTerenoweKm,
    wybrzuszenieClairautaWgs84Km,
  };
}

/**
 * Znormalizowany pionowy skok ładowania fazy synodycznej dla Fortuny (+) i Ducha (-):
 * - wynosi 0 w Nowiu (0°) oraz w Pełni (180°), gdy Fortuna i Duch schodzą się na osi ASC–DSC,
 * - osiąga +1 przy trygonie przybywającym (120°) oraz -1 przy trygonie ubywającym (240°).
 */
export function skokFazySynodycznejU(psiSynodRad: number): number {
  return ((4 * Math.sqrt(3)) / 9) * Math.sin(psiSynodRad) * (1 - Math.cos(psiSynodRad));
}

/**
 * Buduje 5 pełnokołowych torusów wrzecionowych w czystym szeregu złotego podziału (phi),
 * których przekroje kołowe leżą na wspólnej osi poziomej centralnego Pulsara (ly = 0).
 */
export function zbudujSzeregZlotychTorusowPhi(r0 = 3.0): ZlotyTorusSzereguPhi[] {
  const definicje: Array<{
    id: ZlotyTorusSzereguPhi['id'];
    pietro: ZlotyTorusSzereguPhi['pietro'];
    nazwa: string;
    mnoznikXc: number;
    kolorPelny: string;
    kolorWrzeciona: string;
    kolorSlaby: string;
  }> = [
    {
      id: 'rdzen-pulsara',
      pietro: -2,
      nazwa: 'Torus Rdzenia Pulsara (r = R/φ²)',
      mnoznikXc: ODW_PHI3,
      kolorPelny: 'rgba(250, 204, 21, 0.72)',
      kolorWrzeciona: 'rgba(253, 224, 71, 0.95)',
      kolorSlaby: 'rgba(250, 204, 21, 0.20)',
    },
    {
      id: 'zielony-misy',
      pietro: -1,
      nazwa: 'Zielony Torus Misy (r = R/φ, zasięg = R)',
      mnoznikXc: ODW_PHI2,
      kolorPelny: 'rgba(16, 185, 129, 0.74)',
      kolorWrzeciona: 'rgba(52, 211, 153, 0.94)',
      kolorSlaby: 'rgba(16, 185, 129, 0.20)',
    },
    {
      id: 'czerwony-werteksu',
      pietro: 0,
      nazwa: 'Czerwony Torus Werteksu (r = R, środek 1/φ)',
      mnoznikXc: ODW_PHI,
      kolorPelny: 'rgba(248, 113, 113, 0.80)',
      kolorWrzeciona: 'rgba(251, 113, 133, 0.96)',
      kolorSlaby: 'rgba(248, 113, 113, 0.22)',
    },
    {
      id: 'turkusowy-srodkowy',
      pietro: 1,
      nazwa: 'Turkusowy Torus Środkowy (r = φ·R, środek R)',
      mnoznikXc: 1.0,
      kolorPelny: 'rgba(45, 212, 191, 0.72)',
      kolorWrzeciona: 'rgba(94, 234, 212, 0.92)',
      kolorSlaby: 'rgba(45, 212, 191, 0.18)',
    },
    {
      id: 'fioletowy-zewnetrzny',
      pietro: 2,
      nazwa: 'Fioletowy Torus Zewnętrzny (r = φ²·R, środek φ·R)',
      mnoznikXc: ZLOTE_PHI,
      kolorPelny: 'rgba(129, 140, 248, 0.68)',
      kolorWrzeciona: 'rgba(165, 180, 252, 0.88)',
      kolorSlaby: 'rgba(129, 140, 248, 0.16)',
    },
  ];

  return definicje.map((d) => {
    const xc = d.mnoznikXc * r0;
    const r = ZLOTE_PHI * xc;
    return {
      id: d.id,
      pietro: d.pietro,
      nazwa: d.nazwa,
      kolorPelny: d.kolorPelny,
      kolorWrzeciona: d.kolorWrzeciona,
      kolorSlaby: d.kolorSlaby,
      xc,
      r,
      wciecieWrzeciona: r - xc,
      zasiegZewnetrzny: r + xc,
      szpicOsiowy: xc * PIERW_PHI,
    };
  });
}

/**
 * Wyznacza parametry kinematyczne przekładni 3 w 4 dla wybranego wariantu geometrycznego.
 */
export function obliczKinematykePrzekladni3w4(
  tryb: TrybGeometriiPrzekladni3w4,
  r0 = 3.0
): ParametryKinematyki3w4 {
  const rStojan = (4 / 3) * r0;

  if (tryb === 'kleszcze-zlote') {
    // Ciasne misy bizmutowe zaciskające centralnego Pulsara (0,0,0) w gardzieli sDno = r0 / phi^4:
    // sRant = sDno + h = r0 / phi^2, nachylenie tan(gamma) = 1 / phi^2 (~20,905°),
    // punkt styku rantu Górnej Misy leży ściśle na płaszczyźnie Y = 0, a wał korbowy e daje 0 poślizgu 3D!
    const sRant = ODW_PHI2 * r0;
    const promienSfery = Math.hypot(r0, sRant);
    const sinB = sRant / promienSfery;
    const cosB = r0 / promienSfery;
    const gamma = Math.atan2(sRant, r0);
    const mimosrodKorby = rStojan - promienSfery;
    return {
      tryb,
      katBujaniaRad: gamma,
      katBujaniaDeg: (gamma * 180) / Math.PI,
      sinBujania: sinB,
      cosBujania: cosB,
      sRant,
      mimosrodKorby3D: mimosrodKorby,
      promienSferyToczenia: promienSfery,
      wysokoscStojana3D: 0,
      czyZerowyPoslizg3D: true,
    };
  }

  if (tryb === 'szescian-czworoscian') {
    // Naroże Sześcianu Russella (sRant = r0, 45°), sfera L = sqrt(2)*r0,
    // stojan (4/3)*r0 na kącie czworościanu cos(alpha_4) = 1/3 -> 0 poślizgu sferycznego 3D bez korby.
    const sRant = r0;
    const promienSfery = PIERW2 * r0;
    const wysStojana = (PIERW2 / 3) * r0;
    const gamma = Math.acos(1 / 3) - Math.PI * 0.25; // 25,52877937°
    return {
      tryb,
      katBujaniaRad: gamma,
      katBujaniaDeg: (gamma * 180) / Math.PI,
      sinBujania: (4 - PIERW2) / 6,
      cosBujania: (4 + PIERW2) / 6,
      sRant,
      mimosrodKorby3D: 0,
      promienSferyToczenia: promienSfery,
      wysokoscStojana3D: wysStojana,
      czyZerowyPoslizg3D: true,
    };
  }

  // 'kula-egipska-5': Kula Egipska L = (5/3)*r0 (= 5 dla r0 = 3), sRant = (4/3)*r0 (= 4),
  // stojan na y = r0 (= 3), gamma = arcsin(4/5) - arcsin(3/5) ~ 16,260205° (trójka 7–24–25)
  const sRant = (4 / 3) * r0;
  const promienSfery = (5 / 3) * r0;
  const wysStojana = r0;
  const gamma = Math.asin(4 / 5) - Math.asin(3 / 5);
  return {
    tryb,
    katBujaniaRad: gamma,
    katBujaniaDeg: (gamma * 180) / Math.PI,
    sinBujania: 7 / 25,
    cosBujania: 24 / 25,
    sRant,
    mimosrodKorby3D: 0,
    promienSferyToczenia: promienSfery,
    wysokoscStojana3D: wysStojana,
    czyZerowyPoslizg3D: true,
  };
}

/**
 * Wylicza kompletny, spójny zestaw wymiarów Misy Apoloniusza, centralnego Pulsara,
 * złotych szpiców szeregu phi oraz Stożka Słonecznego 3–4–5.
 */
export function obliczWymiarySkaliApoloniusza(
  r0 = 3.0,
  sRantWlasny?: number
): WymiarySkaliApoloniusza {
  const sRant = sRantWlasny ?? ODW_PHI2 * r0;
  const h = ODW_PHI3 * r0;
  const rc = PIERW5 * r0;
  const ycOdRantu = 2 * r0;
  const yRownikaOdRantu = (2 - 0.5 * Math.sqrt(19)) * r0;

  const sDnoMisy = sRant - h;
  const sRownikMisy = sRant + yRownikaOdRantu;

  // Szpice osiowe głównego Czerwonego Torusa Werteksu (r = r0, xc = r0/phi) oraz Fioletowego Torusa (r = phi^2*r0):
  const sSzpicGlownyPhi = r0 * ODW_PHI * PIERW_PHI;
  const sSzpicZewnetrznyPhi = r0 * ZLOTE_PHI * PIERW_PHI;

  // Pełne równe koła cięciwowe Torusa ASC na misie:
  const rcAsc = 0.5 * r0;
  const ycAscOdRantu = -0.5 * h;
  const rKolaCieciwowegoAsc = Math.hypot(rcAsc, ycAscOdRantu);

  // Stożek Słoneczny 3–4–5:
  const sSzpicStozkaSlonca = sRant + r0;
  const rRak = ODW_PHI2 * r0;
  const rKoz = ODW_PHI * r0;

  return {
    r0,
    kmNaJednostke: GLEASON_MAX_RADIUS_KM / r0,
    promienStojana3w4: (4 / 3) * r0,
    mimosrod2D: (1 / 3) * r0,

    glebokoscMisyH: h,
    promienKrzywiznyMisyRc: rc,
    srodekKrzywiznyOdRantuYc: ycOdRantu,
    yRownikaOdRantu,

    sPulsarCentralny: 0,
    sRant,
    sDnoMisy,
    sRownikMisy,
    sSzpicGlownyPhi,
    sSzpicZewnetrznyPhi,

    rcKolaCieciwowegoAsc: rcAsc,
    ycKolaCieciwowegoAscOdRantu: ycAscOdRantu,
    rKolaCieciwowegoAsc,

    sSzpicStozkaSlonca,
    rPodstawyStozkaSloncaNaRancie: 0.75 * r0,
    sRownonocSlonca: sRant + (1 / 3) * r0,
    rZwrotnikaRakaZloty: rRak,
    rZwrotnikaKoziorozcaZloty: rKoz,
    sLatoSloncaZloty: sSzpicStozkaSlonca - NACHYLENIE_STOZKA_SLONCA_345 * rRak,
    sZimaSloncaZloty: sSzpicStozkaSlonca - NACHYLENIE_STOZKA_SLONCA_345 * rKoz,
  };
}
