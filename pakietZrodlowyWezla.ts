import fs from 'fs';
import path from 'path';

export interface SourceFileEntry {
  path: string;
  content: string;
}

export interface SourceBundleData {
  generatedAt: string;
  fileCount: number;
  files: SourceFileEntry[];
}

export interface SourceBundlePart {
  partNumber: number;
  totalParts: number;
  fileName: string;
  byteLength: number;
  charLength: number;
  fileCount: number;
  includedPaths: string[];
  content: string;
}

export interface SourceBundlePartsManifest {
  mode: 'full' | 'dr';
  generatedAt: string;
  maxBytesPerPart: number;
  totalFiles: number;
  totalBytes: number;
  parts: SourceBundlePart[];
}

/**
 * Bezpieczny limit 850 000 bajtów UTF-8 (~830 KiB / 850 kB) na pojedynczy plik .txt:
 * zawsze poniżej 900 KB i z dużym zapasem poniżej limitu indeksowania w Google Deep Research.
 */
export const MAX_SOURCE_PART_UTF8_BYTES = 850_000;

const LEGACY_SKIPPED_SRC_DIRS = new Set([
  'astronomy',
  'components',
  'core',
  'modules',
  'scene',
  'types',
  'utils',
]);

const LEGACY_MODULE_TARGET_MAP: Record<string, string> = {
  'base-only': 'tylko-baza',
  'extra-charts': 'kosmogramy',
  'globe-3d': 'globus-3d',
  analysis: 'analiza',
  'solar-ray-labs': 'promienie-sloneczne',
  'toroidal-studio': 'studio-torusow',
  maglab: 'pola-magnetyczne',
  'nasa-eclipse': 'model-nasa',
};

export function normalizeExportTargetId(raw: string): string {
  const trimmed = String(raw || '').trim();
  return LEGACY_MODULE_TARGET_MAP[trimmed] ?? trimmed;
}

/**
 * Pliki pomijane w trybie Deep Research (DR):
 * - duże statyczne katalogi zaćmień i gwiazd z src/dane/,
 * - konfiguracje budowania, style oraz czyste panele okienek i długie słowniki.
 * Zostaje cała logika obliczeniowa, astronomia, efemerydy, scena 3D, torusy, wrzeciono i optyka.
 */
const DR_EXCLUDED_PREFIXES = ['src/dane/', 'archive/'];

const DR_EXCLUDED_EXACT_PATHS = new Set<string>([
  'index.html',
  'package.json',
  'server.ts',
  'pakietZrodlowyWezla.ts',
  'tsconfig.json',
  'vite.config.ts',
  'src/style.css',
  'src/glowny.tsx',
  'src/moduly/analiza/typyProjektuCzlowieka.ts',
  'src/moduly/analiza/WidokOdczytowSztucznejInteligencji.tsx',
  'src/moduly/analiza/SiatkaAspektow.tsx',
  'src/moduly/analiza/ZywiolyIJakosci.tsx',
  'src/moduly/analiza/WidokProjektuCzlowieka.tsx',
  'src/moduly/analiza/ListaPozycjiPlanet.tsx',
  'src/moduly/analiza/obliczeniaProjektuCzlowieka.ts',
  'src/moduly/kosmogramy/PanelLaczeniaPunktow.tsx',
  'src/moduly/model-nasa/OknoDokumentacjiNasa.tsx',
  'src/moduly/pola-magnetyczne/OknoDziennikaMagnetyka.tsx',
  'src/moduly/promienie-sloneczne/WidokDoswiadczenCienia.tsx',
  'src/komponenty/ZnakAstrologiczny.tsx',
  'src/komponenty/WidokLogikiPrzyczynowej.tsx',
  'src/komponenty/SzufladaBadawczaNieba.tsx',
  'src/komponenty/SterowanieCzasemIMiejscem.tsx',
  'src/komponenty/CyfrowyZegarSloneczny.tsx',
  'src/komponenty/ZakladkaZacmienKosmogramu.tsx',
  'src/komponenty/MobilnyDolnyLewyDok.tsx',
  'src/komponenty/OknoZarzadzaniaModulami.tsx',
  'src/komponenty/SekcjaDziennikaProjektu.tsx',
  'src/komponenty/GornyPasekNawigacji.tsx',
  'src/komponenty/SekcjaLogikiWrzecionaTrojdzielnego.tsx',
  'src/scena3d/dysk3d/PaneleNakladekDysku3D.tsx',
  'src/scena3d/dysk3d/pomocnikiTrzyD.ts',
  'src/narzedzia/preferencjeAutostartu.ts',
  'src/narzedzia/wlasnaGeometriaKola.ts',
  'src/narzedzia/tekstyDokumentacji.ts',
  'src/narzedzia/synchronizacjaPrzestrzeni.ts',
  'src/narzedzia/slownikModelu.ts',
]);

function isExcludedFromDr(relPath: string): boolean {
  if (DR_EXCLUDED_EXACT_PATHS.has(relPath)) return true;
  return DR_EXCLUDED_PREFIXES.some((prefix) => relPath.startsWith(prefix));
}

/**
 * Priorytet kolejności plików: najważniejsze moduły obliczeniowe, astronomiczne,
 * optyczne i 3D trafiają do pierwszych części pakietu, a katalogi statyczne na sam koniec.
 */
function getFilePriorityScore(relPath: string): number {
  if (relPath === 'src/typy/astrologia.ts') return 10;
  if (relPath === 'src/narzedzia/rachubaKosmogramu.ts') return 11;
  if (relPath === 'src/scena3d/dysk3d/wspolneDysku3D.ts') return 12;
  if (relPath === 'src/scena3d/dysk3d/budujZodiakIDomy.ts') return 13;
  if (relPath === 'src/scena3d/dysk3d/budujPlanetyIOrbity.ts') return 14;
  if (relPath === 'src/scena3d/dysk3d/budujOptykeSwiatlaDysku.ts') return 15;
  if (relPath === 'src/scena3d/dysk3d/budujTorusyRogowe.ts') return 16;
  if (relPath.startsWith('src/scena3d/dysk3d/')) return 17;
  if (relPath === 'src/narzedzia/odwzorowanieTrojdzielneKerra.ts') return 20;
  if (relPath === 'src/narzedzia/geometriaWrzecionaTrojdzielnego.ts') return 21;
  if (relPath === 'src/narzedzia/sledzeniePromieniToroidalnych.ts') return 22;
  if (relPath === 'src/narzedzia/wysokosciLeja.ts') return 23;
  if (relPath === 'src/narzedzia/optykaHoryzontuDysku.ts') return 24;
  if (relPath === 'src/narzedzia/optykaZacmienDysku.ts') return 25;
  if (relPath === 'src/narzedzia/dokladnyCienZacmieniaNaDysku.ts') return 26;
  if (relPath === 'src/moduly/studio-torusow/modelTorusowStrefowych.ts') return 27;
  if (relPath === 'src/narzedzia/silnikFalPoddyskowych.ts') return 28;
  if (relPath.startsWith('src/moduly/studio-torusow/')) return 32;
  if (relPath === 'src/astronomia/efemerydy.ts') return 35;
  if (relPath === 'src/astronomia/silnikZacmienSlonca.ts') return 36;
  if (relPath === 'src/astronomia/silnikZacmienKsiezyca.ts') return 37;
  if (relPath === 'src/astronomia/cyklKsiezycowyMeeusa.ts') return 38;
  if (relPath.startsWith('src/scena3d/')) return 40;
  if (relPath.startsWith('src/narzedzia/') && !isExcludedFromDr(relPath)) return 45;
  if (relPath.startsWith('src/moduly/promienie-sloneczne/')) return 50;
  if (relPath.startsWith('src/moduly/pola-magnetyczne/')) return 52;
  if (relPath.startsWith('src/moduly/model-nasa/')) return 54;
  if (relPath.startsWith('src/moduly/')) return 56;
  if (relPath === 'src/AplikacjaKosmogramu.tsx') return 57;
  if (relPath === 'src/Aplikacja.tsx') return 58;
  if (relPath.startsWith('src/komponenty/')) return 70;
  if (relPath.startsWith('src/narzedzia/')) return 80;
  if (relPath.startsWith('src/dane/')) return 95;
  return 90;
}

export function collectProjectSourceBundle(rootDir: string): SourceBundleData {
  const collected: SourceFileEntry[] = [];
  const allowedExts = new Set(['.ts', '.tsx', '.css', '.html', '.json', '.md']);

  const addFileIfValid = (absPath: string, relPath: string) => {
    try {
      const stat = fs.statSync(absPath);
      if (!stat.isFile() || stat.size === 0) return;
      const ext = path.extname(relPath).toLowerCase();
      if (!allowedExts.has(ext)) return;
      const content = fs.readFileSync(absPath, 'utf8');
      if (!content.trim()) return;
      collected.push({ path: relPath.replace(/\\/g, '/'), content });
    } catch {
      // Pomijamy niedostępny plik
    }
  };

  const walkDir = (dirAbs: string, dirRel: string) => {
    let entries: fs.Dirent[] = [];
    try {
      entries = fs.readdirSync(dirAbs, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries) {
      if (
        entry.name === 'node_modules' ||
        entry.name === 'dist' ||
        entry.name === '.git' ||
        entry.name === 'tmp_vid' ||
        entry.name === 'archive' ||
        entry.name === 'scripts'
      ) {
        continue;
      }
      if (dirRel === 'src' && entry.isDirectory() && LEGACY_SKIPPED_SRC_DIRS.has(entry.name)) {
        continue;
      }
      const nextAbs = path.join(dirAbs, entry.name);
      const nextRel = dirRel ? `${dirRel}/${entry.name}` : entry.name;
      if (entry.isDirectory()) {
        walkDir(nextAbs, nextRel);
      } else if (entry.isFile()) {
        addFileIfValid(nextAbs, nextRel);
      }
    }
  };

  const rootFiles = [
    'index.html',
    'package.json',
    'server.ts',
    'pakietZrodlowyWezla.ts',
    'tsconfig.json',
    'vite.config.ts',
  ];
  for (const rf of rootFiles) {
    addFileIfValid(path.join(rootDir, rf), rf);
  }
  walkDir(path.join(rootDir, 'src'), 'src');
  collected.sort((a, b) => a.path.localeCompare(b.path));

  return {
    generatedAt: new Date().toISOString(),
    fileCount: collected.length,
    files: collected,
  };
}

function extractExportedSymbols(content: string, maxSymbols = 24): string[] {
  const re = /export\s+(?:async\s+)?(?:function|const|let|interface|type|class|enum)\s+([A-Za-z0-9_]+)/g;
  const found: string[] = [];
  const seen = new Set<string>();
  let m: RegExpExecArray | null;
  while ((m = re.exec(content)) !== null) {
    const sym = m[1];
    if (!seen.has(sym)) {
      seen.add(sym);
      found.push(sym);
      if (found.length >= maxSymbols) break;
    }
  }
  return found;
}

/**
 * Formatuje pojedynczy plik z kotwicami co `anchorEveryLines` linii,
 * aby wyszukiwanie po nazwie pliku lub symbolu zwracało kompletny kontekst kodu.
 */
function formatFileWithRagAnchors(file: SourceFileEntry, anchorEveryLines = 65): string {
  const lines = file.content.split(/\r?\n/);
  const totalLines = lines.length;
  const ext = path.extname(file.path).toLowerCase();
  const supportsSlashComment = ext === '.ts' || ext === '.tsx' || ext === '.js' || ext === '.css';
  const symbols = extractExportedSymbols(file.content, 30);
  const symbolHeader =
    symbols.length > 0 ? `\n// [SYMBOLE | ${file.path}]: ${symbols.join(', ')}` : '';

  const out: string[] = [
    `=== PLIK: ${file.path} (LINIE 1-${totalLines}) ===${supportsSlashComment ? symbolHeader : ''}`,
  ];

  for (let i = 0; i < totalLines; i++) {
    if (supportsSlashComment && i > 0 && i % anchorEveryLines === 0) {
      const endLine = Math.min(totalLines, i + anchorEveryLines);
      out.push(`// === [KOTWICA | PLIK: ${file.path} | LINIE ${i + 1}-${endLine} z ${totalLines}] ===`);
    }
    out.push(lines[i]);
  }
  out.push(`=== KONIEC PLIKU: ${file.path} ===`);
  return out.join('\n');
}

export function buildChunkedSourceManifest(
  bundle: SourceBundleData,
  mode: 'full' | 'dr',
  maxBytesPerPart = MAX_SOURCE_PART_UTF8_BYTES
): SourceBundlePartsManifest {
  const sourceFiles =
    mode === 'dr'
      ? bundle.files.filter((f) => !isExcludedFromDr(f.path))
      : [...bundle.files];

  sourceFiles.sort((a, b) => {
    const pa = getFilePriorityScore(a.path);
    const pb = getFilePriorityScore(b.path);
    if (pa !== pb) return pa - pb;
    return a.path.localeCompare(b.path);
  });

  const headerReserveBytes = 44_000;
  const maxBodyBytes = Math.max(200_000, maxBytesPerPart - headerReserveBytes);

  interface PreparedUnit {
    path: string;
    formatted: string;
    bytes: number;
    symbols: string[];
  }

  const units: PreparedUnit[] = [];
  for (const f of sourceFiles) {
    const formatted = formatFileWithRagAnchors(f, 65);
    const bytes = Buffer.byteLength(formatted, 'utf8');
    const symbols = extractExportedSymbols(f.content, 18);

    if (bytes <= maxBodyBytes) {
      units.push({ path: f.path, formatted, bytes, symbols });
    } else {
      const lines = formatted.split('\n');
      let chunkLines: string[] = [];
      let chunkBytes = 0;
      let segIdx = 1;
      for (const line of lines) {
        const lb = Buffer.byteLength(line, 'utf8') + 1;
        if (chunkLines.length > 0 && chunkBytes + lb > maxBodyBytes - 2048) {
          const segPath = `${f.path} [segment ${segIdx}]`;
          const segText = `=== SEGMENT ${segIdx} PLIKU ${f.path} ===\n` + chunkLines.join('\n');
          units.push({
            path: segPath,
            formatted: segText,
            bytes: Buffer.byteLength(segText, 'utf8'),
            symbols,
          });
          segIdx++;
          chunkLines = [];
          chunkBytes = 0;
        }
        chunkLines.push(line);
        chunkBytes += lb;
      }
      if (chunkLines.length > 0) {
        const segPath = segIdx > 1 ? `${f.path} [segment ${segIdx}]` : f.path;
        const segText =
          (segIdx > 1 ? `=== SEGMENT ${segIdx} PLIKU ${f.path} ===\n` : '') + chunkLines.join('\n');
        units.push({
          path: segPath,
          formatted: segText,
          bytes: Buffer.byteLength(segText, 'utf8'),
          symbols,
        });
      }
    }
  }

  const rawBuckets: PreparedUnit[][] = [];
  let currentBucket: PreparedUnit[] = [];
  let currentBytes = 0;

  for (const u of units) {
    const sepBytes = currentBucket.length > 0 ? 2 : 0;
    if (currentBucket.length > 0 && currentBytes + sepBytes + u.bytes > maxBodyBytes) {
      rawBuckets.push(currentBucket);
      currentBucket = [u];
      currentBytes = u.bytes;
    } else {
      currentBucket.push(u);
      currentBytes += sepBytes + u.bytes;
    }
  }
  if (currentBucket.length > 0) {
    rawBuckets.push(currentBucket);
  }

  const totalParts = Math.max(1, rawBuckets.length);

  const globalMapLines: string[] = [];
  rawBuckets.forEach((bucket, bIdx) => {
    const pNum = bIdx + 1;
    for (const u of bucket) {
      const symSuffix = u.symbols.length > 0 ? ` | eksporty: ${u.symbols.slice(0, 10).join(', ')}` : '';
      globalMapLines.push(`  [CZĘŚĆ ${pNum}/${totalParts}] ${u.path} (${Math.round(u.bytes / 1024)} KB)${symSuffix}`);
    }
  });
  const globalMapText = globalMapLines.join('\n');

  const parts: SourceBundlePart[] = rawBuckets.map((bucket, idx) => {
    const partNumber = idx + 1;
    const prefix = mode === 'dr' ? 'kod-deep-research' : 'pelny-kod-aplikacji';
    const fileName =
      totalParts === 1
        ? `${prefix}.txt`
        : `${prefix}-czesc-${partNumber}-z-${totalParts}.txt`;

    const modeTitle =
      mode === 'dr'
        ? 'PAKIET BADAWCZY — OBLICZENIA, ASTRONOMIA, OPTYKA, TORUSY I SCENA 3D'
        : 'PEŁNY KOD ŹRÓDŁOWY APLIKACJI — PAKIET PODZIELONY <= 900 KB';

    const localToc = bucket
      .map((u) => {
        const syms = u.symbols.length > 0 ? ` -> ${u.symbols.join(', ')}` : '';
        return `  * ${u.path} (${u.bytes} B)${syms}`;
      })
      .join('\n');

    const headerLines = [
      `=== ${modeTitle} ===`,
      `Plik części: ${fileName} (CZĘŚĆ ${partNumber} z ${totalParts})`,
      `Wygenerowano: ${bundle.generatedAt}`,
      `Plików w tej części: ${bucket.length} | Wszystkich plików w zestawie: ${sourceFiles.length}`,
      ``,
      `--- SPIS PLIKÓW ZAWARTYCH W TEJ CZĘŚCI (CZĘŚĆ ${partNumber}/${totalParts}) ---`,
      localToc,
      ``,
      `--- MAPA CAŁEGO ZESTAWU (WSZYSTKIE CZĘŚCI 1..${totalParts}) ---`,
      globalMapText,
      `=== KONIEC NAGŁÓWKA — PONIŻEJ PEŁNA TREŚĆ PLIKÓW CZĘŚCI ${partNumber}/${totalParts} ===`,
      ``,
    ];

    const bodyText = bucket.map((u) => u.formatted).join('\n\n');
    let fullContent = headerLines.join('\n') + bodyText;

    if (Buffer.byteLength(fullContent, 'utf8') > maxBytesPerPart) {
      const compactHeader = [
        `=== ${modeTitle} (CZĘŚĆ ${partNumber} z ${totalParts}) ===`,
        `Plik: ${fileName} | Wygenerowano: ${bundle.generatedAt}`,
        `--- SPIS PLIKÓW W TEJ CZĘŚCI ---`,
        localToc,
        `=== TREŚĆ PLIKÓW CZĘŚCI ${partNumber}/${totalParts} ===`,
        ``,
      ].join('\n');
      fullContent = compactHeader + bodyText;
    }

    const byteLength = Buffer.byteLength(fullContent, 'utf8');
    return {
      partNumber,
      totalParts,
      fileName,
      byteLength,
      charLength: fullContent.length,
      fileCount: bucket.length,
      includedPaths: bucket.map((u) => u.path),
      content: fullContent,
    };
  });

  const totalBytes = parts.reduce((acc, p) => acc + p.byteLength, 0);
  return {
    mode,
    generatedAt: bundle.generatedAt,
    maxBytesPerPart,
    totalFiles: sourceFiles.length,
    totalBytes,
    parts,
  };
}

export function formatSourceBundleAsPlainTxt(bundle: SourceBundleData): string {
  return bundle.files.map((f) => `=== PLIK: ${f.path} ===\n${f.content}`).join('\n\n');
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function formatSourceBundleAsHtmlDoc(bundle: SourceBundleData): string {
  const tocItems = bundle.files
    .map(
      (f, idx) =>
        `<li><a href="#file-${idx}">${escapeHtml(f.path)}</a> <span class="bytes">(${f.content.length} zn.)</span></li>`
    )
    .join('\n        ');
  const fileSections = bundle.files
    .map(
      (f, idx) => `
    <section class="file-card" id="file-${idx}">
      <div class="file-head">
        <h2>=== PLIK: ${escapeHtml(f.path)} ===</h2>
        <a class="top-link" href="#top">↑ Spis plików</a>
      </div>
      <pre><code>${escapeHtml(f.content)}</code></pre>
    </section>`
    )
    .join('\n');

  return `<!doctype html>
<html lang="pl">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Pełny Kod Źródłowy Aplikacji — Model Ziemi</title>
  <style>
    :root { color-scheme: dark; }
    body { margin: 0; padding: 24px 16px 56px; background: #05070a; color: #e2e8f0; font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; line-height: 1.5; }
    .wrap { max-width: 1200px; margin: 0 auto; display: flex; flex-direction: column; gap: 20px; }
    header, .toc { background: #0b111e; border: 1px solid #1e293b; border-radius: 12px; padding: 16px 20px; }
    h1 { margin: 0 0 6px; font-size: 1.25rem; color: #38bdf8; }
    .meta { margin: 0; font-size: 0.84rem; color: #94a3b8; }
    .toc h2 { margin: 0 0 10px; font-size: 1rem; color: #fbbf24; }
    .toc ol { margin: 0; padding-left: 22px; columns: 2 320px; column-gap: 28px; font-size: 0.84rem; }
    .toc li { margin-bottom: 4px; break-inside: avoid; }
    .toc a { color: #7dd3fc; text-decoration: none; font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; }
    .bytes { color: #64748b; font-size: 0.76rem; }
    .file-card { background: #0b111e; border: 1px solid #1e293b; border-radius: 12px; overflow: hidden; }
    .file-head { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 10px 16px; background: #0f172a; border-bottom: 1px solid #1e293b; }
    .file-head h2 { margin: 0; font-size: 0.92rem; color: #34d399; font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; }
    .top-link { font-size: 0.78rem; color: #94a3b8; text-decoration: none; }
    pre { margin: 0; padding: 14px 16px; overflow-x: auto; font-size: 0.8rem; line-height: 1.45; color: #e2e8f0; font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; white-space: pre; }
  </style>
</head>
<body>
  <div class="wrap" id="top">
    <header>
      <h1>Pełny Kod Źródłowy Aplikacji — Model Ziemi</h1>
      <p class="meta">Wygenerowano: ${escapeHtml(bundle.generatedAt)} • Liczba plików w pakiecie: ${bundle.fileCount}</p>
    </header>
    <nav class="toc">
      <h2>Spis plików źródłowych (${bundle.fileCount})</h2>
      <ol>
        ${tocItems}
      </ol>
    </nav>
    ${fileSections}
  </div>
</body>
</html>`;
}

/**
 * Składa lekki plik .txt z kotwicami dla pojedynczego modułu lub samej Głównej Bazy
 * (bez statycznych tablic katalogowych z src/dane/ i bez pozostałych pięciu działów).
 */
export function formatModuleSourceBundleAsTxt(
  rootDir: string,
  rawTarget: string
): { fileName: string; content: string; fileCount: number } {
  const target = normalizeExportTargetId(rawTarget);
  const bundle = collectProjectSourceBundle(rootDir);

  let selected: SourceFileEntry[];
  if (target === 'tylko-baza') {
    selected = bundle.files.filter(
      (f) =>
        f.path.startsWith('src/') &&
        !f.path.startsWith('src/moduly/') &&
        !f.path.startsWith('src/dane/') &&
        !DR_EXCLUDED_EXACT_PATHS.has(f.path)
    );
  } else {
    const modPrefix = `src/moduly/${target}/`;
    const coreContractFiles = new Set([
      'src/moduly/manifestModulow.ts',
      'src/moduly/ladowarkaModulow.tsx',
      'src/typy/astrologia.ts',
    ]);
    selected = bundle.files.filter(
      (f) => f.path.startsWith(modPrefix) || coreContractFiles.has(f.path)
    );
  }

  selected.sort((a, b) => {
    const pa = getFilePriorityScore(a.path);
    const pb = getFilePriorityScore(b.path);
    if (pa !== pb) return pa - pb;
    return a.path.localeCompare(b.path);
  });

  const toc = selected
    .map((f) => {
      const syms = extractExportedSymbols(f.content, 16);
      return `  * ${f.path} (${Buffer.byteLength(f.content, 'utf8')} B)${
        syms.length > 0 ? ` -> ${syms.join(', ')}` : ''
      }`;
    })
    .join('\n');

  const header = [
    `=== LEKKA PACZKA TEKSTOWA MODUŁU: ${target} ===`,
    `Wygenerowano: ${bundle.generatedAt}`,
    `Liczba plików: ${selected.length}`,
    `Wykluczono statyczne tablice z src/dane/ oraz pozostałe moduły opcjonalne.`,
    ``,
    `--- SPIS PLIKÓW ---`,
    toc,
    `=== POCZĄTEK KODU ===`,
    ``,
  ].join('\n');

  const body = selected.map((f) => formatFileWithRagAnchors(f, 65)).join('\n\n');
  return {
    fileName: `kod-modulu-${target}.txt`,
    content: header + body,
    fileCount: selected.length,
  };
}
