/**
 * Katalog 18 klasycznych jasnych gwiazd stałych (na północ od Zwrotnika Koziorożca),
 * współdzielony pomiędzy modułem Promieni Słonecznych 3D (kalejdoskop gwiazd) a modułem Astrolabium.
 * Wydzielenie do src/dane/ zrywa ukrytą zależność od geometrii astrolabium.
 */

export interface AstrolabeStar {
  id: string;
  name: string;
  latinLabel: string;
  constellationPl: string;
  raDeg: number;
  decDeg: number;
  mag: number;
}

export const ASTROLABE_STARS: AstrolabeStar[] = [
  { id: 'star_algol', name: 'Algol', latinLabel: 'ALGOL', constellationPl: 'Perseusz', raDeg: 47.04, decDeg: 40.96, mag: 2.1 },
  { id: 'star_aldebaran', name: 'Aldebaran', latinLabel: 'ALDEBARAN', constellationPl: 'Byk', raDeg: 68.98, decDeg: 16.51, mag: 0.85 },
  { id: 'star_rigel', name: 'Rigel', latinLabel: 'RIGIL', constellationPl: 'Orion', raDeg: 78.63, decDeg: -8.20, mag: 0.13 },
  { id: 'star_capella', name: 'Kapella', latinLabel: 'KAPELLA', constellationPl: 'Woźnica', raDeg: 79.17, decDeg: 46.00, mag: 0.08 },
  { id: 'star_betelgeuse', name: 'Betelgeza', latinLabel: 'BETELGEZA', constellationPl: 'Orion', raDeg: 88.79, decDeg: 7.41, mag: 0.50 },
  { id: 'star_sirius', name: 'Syriusz', latinLabel: 'SYRIUSZ', constellationPl: 'Wielki Pies', raDeg: 101.29, decDeg: -16.72, mag: -1.46 },
  { id: 'star_procyon', name: 'Procjon', latinLabel: 'PROCJON', constellationPl: 'Mały Pies', raDeg: 114.83, decDeg: 5.22, mag: 0.34 },
  { id: 'star_pollux', name: 'Polluks', latinLabel: 'POLLUKS', constellationPl: 'Bliźnięta', raDeg: 116.33, decDeg: 28.03, mag: 1.14 },
  { id: 'star_alphard', name: 'Alfard', latinLabel: 'ALFARD', constellationPl: 'Hydra', raDeg: 141.90, decDeg: -8.66, mag: 1.98 },
  { id: 'star_regulus', name: 'Regulus', latinLabel: 'SERCE LWA', constellationPl: 'Lew', raDeg: 152.09, decDeg: 11.97, mag: 1.35 },
  { id: 'star_spica', name: 'Kłos', latinLabel: 'KŁOS', constellationPl: 'Panna', raDeg: 201.30, decDeg: -11.16, mag: 0.97 },
  { id: 'star_arcturus', name: 'Arktur', latinLabel: 'ARKTUR', constellationPl: 'Wolarz', raDeg: 213.92, decDeg: 19.18, mag: -0.05 },
  { id: 'star_alphecca', name: 'Alfekka', latinLabel: 'KORONA', constellationPl: 'Korona Północna', raDeg: 233.67, decDeg: 26.71, mag: 2.23 },
  { id: 'star_antares', name: 'Antares', latinLabel: 'SERCE SKORP.', constellationPl: 'Skorpion', raDeg: 247.35, decDeg: -26.43, mag: 1.06 },
  { id: 'star_rasalhague', name: 'Rasalhague', latinLabel: 'WĘŻOWNIK', constellationPl: 'Wężownik', raDeg: 263.73, decDeg: 12.56, mag: 2.08 },
  { id: 'star_vega', name: 'Wega', latinLabel: 'WEGA', constellationPl: 'Lutnia', raDeg: 279.23, decDeg: 38.78, mag: 0.03 },
  { id: 'star_altair', name: 'Altair', latinLabel: 'ALTAIR', constellationPl: 'Orzeł', raDeg: 297.70, decDeg: 8.87, mag: 0.77 },
  { id: 'star_deneb_algiedi', name: 'Deneb Algiedi', latinLabel: 'OGON KOZIOR.', constellationPl: 'Koziorożec', raDeg: 326.76, decDeg: -16.13, mag: 2.85 },
];
