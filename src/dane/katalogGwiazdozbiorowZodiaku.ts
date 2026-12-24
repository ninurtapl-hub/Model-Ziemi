export interface ZodiacCatalogStar {
  id: string;
  raDeg: number; // Rektascensja J2000 [stopnie]
  decDeg: number; // Deklinacja J2000 [stopnie]
  mag: number; // Jasność wizualna (V)
  labelPl?: string;
  color?: string;
}

export interface ZodiacConstellationDef {
  id: string;
  namePl: string;
  symbol: string;
  labelLonJ2000: number;
  labelLatJ2000: number;
  stars: ZodiacCatalogStar[];
  edges: Array<[string, string]>;
}

const DEG2RAD = Math.PI / 180;
const RAD2DEG = 180 / Math.PI;
// Dokładne nachylenie ekliptyki epoki J2000.0 (IAU 2006)
export const OBLIQUITY_J2000_DEG = 23.4392911;
const EPS_J2000_RAD = OBLIQUITY_J2000_DEG * DEG2RAD;
const COS_EPS_J2000 = Math.cos(EPS_J2000_RAD);
const SIN_EPS_J2000 = Math.sin(EPS_J2000_RAD);

/**
 * Ścisłe przeliczenie współrzędnych równikowych J2000 (RA, Dec) na ekliptyczne J2000 (λ, β) [stopnie].
 */
export function j2000EqToEclipticDeg(
  raDeg: number,
  decDeg: number
): { lonDeg: number; latDeg: number } {
  const ra = raDeg * DEG2RAD;
  const dec = decDeg * DEG2RAD;
  const sinDec = Math.sin(dec);
  const cosDec = Math.cos(dec);
  const sinRa = Math.sin(ra);
  const cosRa = Math.cos(ra);

  const sinLat = Math.max(-1, Math.min(1, sinDec * COS_EPS_J2000 - cosDec * SIN_EPS_J2000 * sinRa));
  const latDeg = Math.asin(sinLat) * RAD2DEG;

  const y = sinRa * COS_EPS_J2000 + Math.tan(dec) * SIN_EPS_J2000;
  let lonDeg = Math.atan2(y, cosRa) * RAD2DEG;
  lonDeg = ((lonDeg % 360) + 360) % 360;

  return { lonDeg, latDeg };
}

/**
 * Ogólna precesja w długości ekliptycznej od J2000.0 do podanej daty (IAU 2006) [stopnie].
 * Pozwala dokładnie zsynchronizować pas gwiazdozbiorów J2000 z równonocą daty (tropikalną obręczą Zodiaku).
 */
export function computePrecessionDeltaLonDeg(date: Date): number {
  const jd = date.getTime() / 86400000 + 2440587.5;
  const T = (jd - 2451545.0) / 36525.0;
  return (5028.796195 * T + 1.1054348 * T * T) / 3600.0;
}

/**
 * Katalog 12 gwiazdozbiorów Zodiaku z rzeczywistymi współrzędnymi Hipparcos / Yale Bright Star (J2000.0)
 * oraz klasycznymi liniami konstelacji (wzorzec Stellarium / IAU).
 */
export const ZODIAC_CONSTELLATIONS_J2000: ZodiacConstellationDef[] = [
  {
    id: 'ari',
    namePl: 'Baran',
    symbol: '♈',
    labelLonJ2000: 41.5,
    labelLatJ2000: 12.6,
    stars: [
      { id: 'alf', raDeg: 31.793, decDeg: 23.462, mag: 2.0, labelPl: 'Hamal', color: '#fde68a' },
      { id: 'bet', raDeg: 28.66, decDeg: 20.808, mag: 2.64, color: '#e0f2fe' },
      { id: 'gam', raDeg: 28.383, decDeg: 19.295, mag: 3.88, color: '#e0f2fe' },
      { id: 'c41', raDeg: 42.496, decDeg: 27.26, mag: 3.61, color: '#bae6fd' },
      { id: 'eps', raDeg: 44.812, decDeg: 21.345, mag: 4.63, color: '#e2e8f0' },
      { id: 'del', raDeg: 47.907, decDeg: 19.727, mag: 4.35, color: '#fde68a' },
      { id: 'zet', raDeg: 48.742, decDeg: 21.044, mag: 4.89, color: '#e2e8f0' },
    ],
    edges: [
      ['gam', 'bet'],
      ['bet', 'alf'],
      ['alf', 'c41'],
      ['alf', 'eps'],
      ['eps', 'del'],
      ['del', 'zet'],
    ],
  },
  {
    id: 'tau',
    namePl: 'Byk',
    symbol: '♉',
    labelLonJ2000: 68.5,
    labelLatJ2000: 7.4,
    stars: [
      { id: 'alf', raDeg: 68.98, decDeg: 16.509, mag: 0.85, labelPl: 'Aldebaran', color: '#fdba74' },
      { id: 'bet', raDeg: 81.573, decDeg: 28.607, mag: 1.65, labelPl: 'Elnath', color: '#bae6fd' },
      { id: 'eta', raDeg: 56.871, decDeg: 24.105, mag: 2.87, labelPl: 'Plejady', color: '#93c5fd' },
      { id: 'zet', raDeg: 84.411, decDeg: 21.143, mag: 3.0, color: '#bae6fd' },
      { id: 'eps', raDeg: 67.154, decDeg: 19.18, mag: 3.53, color: '#fde68a' },
      { id: 'gam', raDeg: 64.948, decDeg: 15.628, mag: 3.65, color: '#fde68a' },
      { id: 'del', raDeg: 65.734, decDeg: 17.543, mag: 3.76, color: '#fde68a' },
      { id: 'the', raDeg: 67.166, decDeg: 15.871, mag: 3.4, color: '#e0f2fe' },
      { id: 'lam', raDeg: 60.17, decDeg: 12.49, mag: 3.47, color: '#bae6fd' },
      { id: 'ksi', raDeg: 51.792, decDeg: 9.733, mag: 3.73, color: '#bae6fd' },
      { id: 'omi', raDeg: 51.203, decDeg: 9.029, mag: 3.61, color: '#fde68a' },
      { id: 'nu', raDeg: 60.789, decDeg: 5.989, mag: 3.91, color: '#e0f2fe' },
    ],
    edges: [
      ['bet', 'eps'],
      ['eps', 'del'],
      ['del', 'gam'],
      ['gam', 'the'],
      ['the', 'alf'],
      ['alf', 'zet'],
      ['eps', 'eta'],
      ['gam', 'lam'],
      ['lam', 'ksi'],
      ['ksi', 'omi'],
      ['lam', 'nu'],
    ],
  },
  {
    id: 'gem',
    namePl: 'Bliźnięta',
    symbol: '♊',
    labelLonJ2000: 105.0,
    labelLatJ2000: 12.6,
    stars: [
      { id: 'bet', raDeg: 116.329, decDeg: 28.026, mag: 1.14, labelPl: 'Polluks', color: '#fde68a' },
      { id: 'alf', raDeg: 113.65, decDeg: 31.888, mag: 1.58, labelPl: 'Kastor', color: '#e0f2fe' },
      { id: 'gam', raDeg: 99.428, decDeg: 16.399, mag: 1.93, color: '#e0f2fe' },
      { id: 'mu', raDeg: 95.74, decDeg: 22.514, mag: 2.87, color: '#fdba74' },
      { id: 'eps', raDeg: 100.983, decDeg: 25.131, mag: 3.06, color: '#fde68a' },
      { id: 'eta', raDeg: 93.719, decDeg: 22.507, mag: 3.31, color: '#fdba74' },
      { id: 'ksi', raDeg: 101.322, decDeg: 12.896, mag: 3.35, color: '#f8fafc' },
      { id: 'del', raDeg: 110.031, decDeg: 21.982, mag: 3.53, color: '#f8fafc' },
      { id: 'kap', raDeg: 116.112, decDeg: 24.398, mag: 3.57, color: '#fde68a' },
      { id: 'zet', raDeg: 106.027, decDeg: 20.57, mag: 3.79, color: '#fef08a' },
      { id: 'tau', raDeg: 107.785, decDeg: 30.245, mag: 4.41, color: '#fde68a' },
      { id: 'iot', raDeg: 111.432, decDeg: 27.798, mag: 3.79, color: '#fde68a' },
      { id: 'ups', raDeg: 113.981, decDeg: 26.896, mag: 4.06, color: '#fdba74' },
    ],
    edges: [
      ['alf', 'tau'],
      ['tau', 'eps'],
      ['eps', 'mu'],
      ['mu', 'eta'],
      ['tau', 'iot'],
      ['iot', 'ups'],
      ['bet', 'ups'],
      ['ups', 'kap'],
      ['ups', 'del'],
      ['del', 'zet'],
      ['zet', 'gam'],
      ['del', 'ksi'],
    ],
  },
  {
    id: 'cnc',
    namePl: 'Rak',
    symbol: '♋',
    labelLonJ2000: 128.5,
    labelLatJ2000: 11.4,
    stars: [
      { id: 'bet', raDeg: 124.129, decDeg: 9.186, mag: 3.53, color: '#fdba74' },
      { id: 'del', raDeg: 131.171, decDeg: 18.154, mag: 3.94, color: '#fde68a' },
      { id: 'gam', raDeg: 130.821, decDeg: 21.469, mag: 4.66, color: '#e0f2fe' },
      { id: 'iot', raDeg: 131.674, decDeg: 28.76, mag: 4.03, color: '#fde68a' },
      { id: 'alf', raDeg: 134.622, decDeg: 11.858, mag: 4.26, color: '#e0f2fe' },
      { id: 'zet', raDeg: 123.053, decDeg: 17.648, mag: 4.67, color: '#fef08a' },
    ],
    edges: [
      ['iot', 'gam'],
      ['gam', 'del'],
      ['del', 'alf'],
      ['del', 'bet'],
      ['gam', 'zet'],
    ],
  },
  {
    id: 'leo',
    namePl: 'Lew',
    symbol: '♌',
    labelLonJ2000: 158.0,
    labelLatJ2000: 13.8,
    stars: [
      { id: 'alf', raDeg: 152.093, decDeg: 11.967, mag: 1.36, labelPl: 'Regulus', color: '#bae6fd' },
      { id: 'bet', raDeg: 177.265, decDeg: 14.572, mag: 2.14, labelPl: 'Denebola', color: '#e0f2fe' },
      { id: 'gam', raDeg: 154.993, decDeg: 19.842, mag: 2.01, color: '#fde68a' },
      { id: 'del', raDeg: 168.527, decDeg: 20.524, mag: 2.56, color: '#e0f2fe' },
      { id: 'the', raDeg: 168.56, decDeg: 15.43, mag: 3.33, color: '#e0f2fe' },
      { id: 'zet', raDeg: 154.173, decDeg: 23.417, mag: 3.44, color: '#f8fafc' },
      { id: 'eta', raDeg: 151.833, decDeg: 16.763, mag: 3.52, color: '#e0f2fe' },
      { id: 'mu', raDeg: 148.191, decDeg: 26.007, mag: 3.88, color: '#fde68a' },
      { id: 'eps', raDeg: 146.463, decDeg: 23.774, mag: 2.97, color: '#fde68a' },
      { id: 'lam', raDeg: 142.93, decDeg: 22.968, mag: 4.32, color: '#fdba74' },
      { id: 'iot', raDeg: 170.981, decDeg: 10.53, mag: 4.0, color: '#fef08a' },
    ],
    edges: [
      ['alf', 'eta'],
      ['eta', 'gam'],
      ['gam', 'zet'],
      ['zet', 'mu'],
      ['mu', 'eps'],
      ['eps', 'lam'],
      ['gam', 'del'],
      ['del', 'bet'],
      ['bet', 'the'],
      ['the', 'alf'],
      ['del', 'the'],
      ['the', 'iot'],
    ],
  },
  {
    id: 'vir',
    namePl: 'Panna',
    symbol: '♍',
    labelLonJ2000: 198.5,
    labelLatJ2000: 12.2,
    stars: [
      { id: 'alf', raDeg: 201.298, decDeg: -11.161, mag: 0.98, labelPl: 'Spika', color: '#93c5fd' },
      { id: 'gam', raDeg: 190.415, decDeg: -1.449, mag: 2.74, color: '#f8fafc' },
      { id: 'eps', raDeg: 195.544, decDeg: 10.959, mag: 2.85, color: '#fde68a' },
      { id: 'zet', raDeg: 203.673, decDeg: -0.596, mag: 3.38, color: '#e0f2fe' },
      { id: 'del', raDeg: 193.901, decDeg: 3.397, mag: 3.38, color: '#fdba74' },
      { id: 'bet', raDeg: 177.674, decDeg: 1.765, mag: 3.59, color: '#fef08a' },
      { id: 'eta', raDeg: 184.976, decDeg: -0.667, mag: 3.89, color: '#e0f2fe' },
      { id: 'iot', raDeg: 214.004, decDeg: -6.001, mag: 4.08, color: '#fef08a' },
      { id: 'kap', raDeg: 213.224, decDeg: -10.274, mag: 4.18, color: '#fde68a' },
      { id: 'mu', raDeg: 220.765, decDeg: -5.658, mag: 3.87, color: '#fef08a' },
      { id: 'v109', raDeg: 221.562, decDeg: 1.893, mag: 3.73, color: '#e0f2fe' },
      { id: 'tau', raDeg: 210.412, decDeg: 1.545, mag: 4.23, color: '#e0f2fe' },
      { id: 'the', raDeg: 197.488, decDeg: -5.539, mag: 4.38, color: '#e0f2fe' },
    ],
    edges: [
      ['bet', 'eta'],
      ['eta', 'gam'],
      ['gam', 'del'],
      ['del', 'eps'],
      ['gam', 'the'],
      ['the', 'alf'],
      ['alf', 'kap'],
      ['kap', 'iot'],
      ['iot', 'mu'],
      ['del', 'zet'],
      ['zet', 'alf'],
      ['zet', 'tau'],
      ['tau', 'v109'],
    ],
  },
  {
    id: 'lib',
    namePl: 'Waga',
    symbol: '♎',
    labelLonJ2000: 230.0,
    labelLatJ2000: 11.2,
    stars: [
      { id: 'bet', raDeg: 229.252, decDeg: -9.383, mag: 2.61, color: '#bae6fd' },
      { id: 'alf', raDeg: 222.72, decDeg: -16.042, mag: 2.75, color: '#e0f2fe' },
      { id: 'sig', raDeg: 226.018, decDeg: -25.282, mag: 3.25, color: '#fdba74' },
      { id: 'gam', raDeg: 233.882, decDeg: -14.79, mag: 3.91, color: '#fde68a' },
      { id: 'ups', raDeg: 234.256, decDeg: -28.135, mag: 3.6, color: '#fdba74' },
      { id: 'tau', raDeg: 234.664, decDeg: -29.778, mag: 3.66, color: '#bae6fd' },
    ],
    edges: [
      ['alf', 'bet'],
      ['bet', 'gam'],
      ['gam', 'alf'],
      ['alf', 'sig'],
      ['gam', 'ups'],
      ['ups', 'tau'],
    ],
  },
  {
    id: 'sco',
    namePl: 'Skorpion',
    symbol: '♏',
    labelLonJ2000: 251.5,
    labelLatJ2000: 5.0,
    stars: [
      { id: 'alf', raDeg: 247.352, decDeg: -26.432, mag: 1.06, labelPl: 'Antares', color: '#fb923c' },
      { id: 'lam', raDeg: 263.402, decDeg: -37.104, mag: 1.62, labelPl: 'Shaula', color: '#bae6fd' },
      { id: 'the', raDeg: 264.33, decDeg: -42.998, mag: 1.86, color: '#fef08a' },
      { id: 'del', raDeg: 240.083, decDeg: -22.622, mag: 2.29, color: '#bae6fd' },
      { id: 'eps', raDeg: 252.541, decDeg: -34.293, mag: 2.29, color: '#fdba74' },
      { id: 'bet', raDeg: 241.359, decDeg: -19.805, mag: 2.56, color: '#bae6fd' },
      { id: 'pi', raDeg: 239.713, decDeg: -26.114, mag: 2.89, color: '#bae6fd' },
      { id: 'sig', raDeg: 245.297, decDeg: -25.593, mag: 2.9, color: '#bae6fd' },
      { id: 'tau', raDeg: 248.971, decDeg: -28.216, mag: 2.82, color: '#bae6fd' },
      { id: 'mu1', raDeg: 252.968, decDeg: -38.047, mag: 3.0, color: '#bae6fd' },
      { id: 'zet', raDeg: 253.646, decDeg: -42.362, mag: 3.62, color: '#fdba74' },
      { id: 'eta', raDeg: 258.038, decDeg: -43.239, mag: 3.32, color: '#f8fafc' },
      { id: 'iot', raDeg: 266.896, decDeg: -40.127, mag: 3.02, color: '#fef08a' },
      { id: 'kap', raDeg: 265.622, decDeg: -39.03, mag: 2.39, color: '#bae6fd' },
      { id: 'ups', raDeg: 262.691, decDeg: -37.296, mag: 2.7, color: '#bae6fd' },
    ],
    edges: [
      ['bet', 'del'],
      ['del', 'pi'],
      ['del', 'sig'],
      ['sig', 'alf'],
      ['alf', 'tau'],
      ['tau', 'eps'],
      ['eps', 'mu1'],
      ['mu1', 'zet'],
      ['zet', 'eta'],
      ['eta', 'the'],
      ['the', 'iot'],
      ['iot', 'kap'],
      ['kap', 'lam'],
      ['lam', 'ups'],
    ],
  },
  {
    id: 'sgr',
    namePl: 'Strzelec',
    symbol: '♐',
    labelLonJ2000: 280.0,
    labelLatJ2000: 6.2,
    stars: [
      { id: 'eps', raDeg: 276.043, decDeg: -34.385, mag: 1.79, color: '#bae6fd' },
      { id: 'sig', raDeg: 283.816, decDeg: -26.297, mag: 2.05, labelPl: 'Nunki', color: '#bae6fd' },
      { id: 'zet', raDeg: 285.653, decDeg: -29.88, mag: 2.6, color: '#e0f2fe' },
      { id: 'del', raDeg: 275.249, decDeg: -29.828, mag: 2.72, color: '#fdba74' },
      { id: 'lam', raDeg: 276.993, decDeg: -25.422, mag: 2.82, color: '#fde68a' },
      { id: 'pi', raDeg: 287.441, decDeg: -21.024, mag: 2.88, color: '#f8fafc' },
      { id: 'gam', raDeg: 271.452, decDeg: -30.424, mag: 2.98, color: '#fde68a' },
      { id: 'eta', raDeg: 274.407, decDeg: -36.762, mag: 3.1, color: '#fdba74' },
      { id: 'phi', raDeg: 281.414, decDeg: -26.991, mag: 3.17, color: '#bae6fd' },
      { id: 'tau', raDeg: 286.735, decDeg: -27.67, mag: 3.32, color: '#fde68a' },
      { id: 'omi', raDeg: 286.171, decDeg: -21.741, mag: 3.76, color: '#fde68a' },
      { id: 'mu', raDeg: 273.441, decDeg: -21.059, mag: 3.84, color: '#bae6fd' },
    ],
    edges: [
      ['gam', 'del'],
      ['del', 'eps'],
      ['eps', 'gam'],
      ['eps', 'zet'],
      ['zet', 'tau'],
      ['tau', 'sig'],
      ['sig', 'phi'],
      ['phi', 'del'],
      ['del', 'lam'],
      ['lam', 'phi'],
      ['lam', 'mu'],
      ['sig', 'omi'],
      ['omi', 'pi'],
      ['eps', 'eta'],
    ],
  },
  {
    id: 'cap',
    namePl: 'Koziorożec',
    symbol: '♑',
    labelLonJ2000: 313.0,
    labelLatJ2000: 10.2,
    stars: [
      { id: 'del', raDeg: 326.76, decDeg: -16.127, mag: 2.85, color: '#e0f2fe' },
      { id: 'bet', raDeg: 305.253, decDeg: -14.781, mag: 3.05, color: '#fde68a' },
      { id: 'gam', raDeg: 325.023, decDeg: -16.662, mag: 3.69, color: '#f8fafc' },
      { id: 'alf', raDeg: 304.514, decDeg: -12.545, mag: 3.58, color: '#fde68a' },
      { id: 'zet', raDeg: 321.667, decDeg: -22.411, mag: 3.77, color: '#fde68a' },
      { id: 'the', raDeg: 316.487, decDeg: -17.233, mag: 4.08, color: '#e0f2fe' },
      { id: 'ome', raDeg: 312.955, decDeg: -26.919, mag: 4.12, color: '#fdba74' },
      { id: 'psi', raDeg: 311.524, decDeg: -25.271, mag: 4.13, color: '#f8fafc' },
      { id: 'iot', raDeg: 320.562, decDeg: -16.835, mag: 4.28, color: '#fde68a' },
    ],
    edges: [
      ['alf', 'bet'],
      ['bet', 'the'],
      ['the', 'iot'],
      ['iot', 'gam'],
      ['gam', 'del'],
      ['bet', 'psi'],
      ['psi', 'ome'],
      ['ome', 'zet'],
      ['zet', 'del'],
    ],
  },
  {
    id: 'aqr',
    namePl: 'Wodnik',
    symbol: '♒',
    labelLonJ2000: 335.5,
    labelLatJ2000: 12.6,
    stars: [
      { id: 'bet', raDeg: 322.89, decDeg: -5.571, mag: 2.9, color: '#fef08a' },
      { id: 'alf', raDeg: 331.446, decDeg: -0.32, mag: 2.95, color: '#fde68a' },
      { id: 'del', raDeg: 343.663, decDeg: -15.821, mag: 3.27, color: '#e0f2fe' },
      { id: 'eps', raDeg: 311.919, decDeg: -9.496, mag: 3.78, color: '#e0f2fe' },
      { id: 'gam', raDeg: 335.414, decDeg: -1.387, mag: 3.86, color: '#e0f2fe' },
      { id: 'zet', raDeg: 337.208, decDeg: -0.02, mag: 3.65, color: '#f8fafc' },
      { id: 'eta', raDeg: 338.839, decDeg: -0.119, mag: 4.04, color: '#bae6fd' },
      { id: 'pi', raDeg: 336.319, decDeg: 1.377, mag: 4.8, color: '#bae6fd' },
      { id: 'lam', raDeg: 343.154, decDeg: -7.58, mag: 3.73, color: '#fdba74' },
      { id: 'phi', raDeg: 348.583, decDeg: -6.049, mag: 4.22, color: '#fdba74' },
      { id: 'tau', raDeg: 342.398, decDeg: -13.593, mag: 4.05, color: '#fdba74' },
      { id: 'the', raDeg: 334.208, decDeg: -7.783, mag: 4.17, color: '#fde68a' },
      { id: 'iot', raDeg: 331.609, decDeg: -13.869, mag: 4.29, color: '#bae6fd' },
      { id: 'c88', raDeg: 347.362, decDeg: -21.172, mag: 3.68, color: '#fde68a' },
    ],
    edges: [
      ['eps', 'bet'],
      ['bet', 'alf'],
      ['alf', 'gam'],
      ['gam', 'pi'],
      ['pi', 'zet'],
      ['zet', 'eta'],
      ['zet', 'gam'],
      ['bet', 'iot'],
      ['alf', 'the'],
      ['the', 'lam'],
      ['lam', 'phi'],
      ['lam', 'tau'],
      ['tau', 'del'],
      ['del', 'c88'],
    ],
  },
  {
    id: 'psc',
    namePl: 'Ryby',
    symbol: '♓',
    labelLonJ2000: 10.5,
    labelLatJ2000: 11.4,
    stars: [
      { id: 'alf', raDeg: 30.512, decDeg: 2.764, mag: 3.82, labelPl: 'Alrescha', color: '#e0f2fe' },
      { id: 'eta', raDeg: 22.871, decDeg: 15.346, mag: 3.62, color: '#fde68a' },
      { id: 'gam', raDeg: 349.291, decDeg: 3.282, mag: 3.7, color: '#fde68a' },
      { id: 'ome', raDeg: 359.828, decDeg: 6.863, mag: 4.03, color: '#f8fafc' },
      { id: 'iot', raDeg: 354.988, decDeg: 5.626, mag: 4.13, color: '#fef08a' },
      { id: 'the', raDeg: 351.992, decDeg: 6.379, mag: 4.27, color: '#fde68a' },
      { id: 'lam', raDeg: 355.512, decDeg: 1.78, mag: 4.49, color: '#e0f2fe' },
      { id: 'kap', raDeg: 351.733, decDeg: 1.256, mag: 4.95, color: '#e0f2fe' },
      { id: 'del', raDeg: 12.174, decDeg: 7.585, mag: 4.44, color: '#fdba74' },
      { id: 'eps', raDeg: 15.736, decDeg: 7.89, mag: 4.27, color: '#fde68a' },
      { id: 'zet', raDeg: 18.437, decDeg: 7.575, mag: 5.21, color: '#e0f2fe' },
      { id: 'nu', raDeg: 25.358, decDeg: 5.488, mag: 4.45, color: '#fdba74' },
      { id: 'ksi', raDeg: 28.389, decDeg: 3.188, mag: 4.61, color: '#fde68a' },
      { id: 'omi', raDeg: 26.348, decDeg: 9.158, mag: 4.26, color: '#fde68a' },
      { id: 'rho', raDeg: 21.559, decDeg: 19.175, mag: 5.35, color: '#f8fafc' },
      { id: 'phi', raDeg: 18.437, decDeg: 24.584, mag: 4.64, color: '#fde68a' },
      { id: 'ups', raDeg: 19.866, decDeg: 27.264, mag: 4.74, color: '#e0f2fe' },
    ],
    edges: [
      ['gam', 'kap'],
      ['kap', 'lam'],
      ['lam', 'iot'],
      ['iot', 'the'],
      ['the', 'gam'],
      ['iot', 'ome'],
      ['ome', 'del'],
      ['del', 'eps'],
      ['eps', 'zet'],
      ['zet', 'nu'],
      ['nu', 'ksi'],
      ['ksi', 'alf'],
      ['alf', 'omi'],
      ['omi', 'eta'],
      ['eta', 'rho'],
      ['rho', 'phi'],
      ['phi', 'ups'],
    ],
  },
];
