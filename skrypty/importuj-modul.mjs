#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseZipBuffer } from './narzedziaZip.mjs';
import { VALID_OPTIONAL_MODULES, normalizeExportTarget } from './eksportuj-modul.mjs';
import { checkModuleBoundaries } from './sprawdz-granice-modulow.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

function stripCommonTopFolder(entries) {
  if (entries.length === 0) return entries;
  const firstSlash = entries.map((e) => {
    const idx = e.name.indexOf('/');
    return idx > 0 ? e.name.slice(0, idx) : null;
  });
  const firstRoot = firstSlash[0];
  if (!firstRoot || !firstSlash.every((r) => r === firstRoot)) {
    return entries;
  }
  const hasKnownSubdir = entries.some((e) => {
    const stripped = e.name.slice(firstRoot.length + 1);
    return stripped.startsWith('src/') || stripped === 'MODULE_EXPORT_MANIFEST.json';
  });
  if (!hasKnownSubdir) return entries;
  return entries
    .map((e) => ({ name: e.name.slice(firstRoot.length + 1), data: e.data }))
    .filter((e) => e.name.length > 0);
}

/**
 * Bezpiecznie wgrywa wyeksportowany moduł opcjonalny (albo aktualizację samej Głównej Bazy)
 * z powrotem do pełnej aplikacji i weryfikuje szczelność granic modułów.
 */
export function importModuleFromZipBuffer(rootDir, zipBuffer) {
  const rawEntries = parseZipBuffer(zipBuffer);
  const entries = stripCommonTopFolder(rawEntries);

  let manifest = null;
  const manifestEntry = entries.find((e) => e.name === 'MODULE_EXPORT_MANIFEST.json');
  if (manifestEntry) {
    try {
      manifest = JSON.parse(manifestEntry.data.toString('utf8'));
    } catch {
      manifest = null;
    }
  }

  const foundModules = new Set();
  for (const e of entries) {
    const m = e.name.match(/^src\/moduly\/([^/]+)\//);
    if (m && VALID_OPTIONAL_MODULES.includes(m[1])) {
      foundModules.add(m[1]);
    }
  }

  const normalizedManifestTarget = manifest?.target
    ? normalizeExportTarget(manifest.target)
    : null;

  let scopeLabel = '';
  let filesToWrite = [];

  if (normalizedManifestTarget && VALID_OPTIONAL_MODULES.includes(normalizedManifestTarget)) {
    const targetMod = normalizedManifestTarget;
    const prefix = `src/moduly/${targetMod}/`;
    filesToWrite = entries.filter((e) => e.name.startsWith(prefix));
    scopeLabel = `moduł ${targetMod}`;
  } else if (foundModules.size === 1) {
    const [targetMod] = Array.from(foundModules);
    const prefix = `src/moduly/${targetMod}/`;
    filesToWrite = entries.filter((e) => e.name.startsWith(prefix));
    scopeLabel = `moduł ${targetMod}`;
  } else if (normalizedManifestTarget === 'tylko-baza' && foundModules.size === 0) {
    filesToWrite = entries.filter(
      (e) =>
        e.name.startsWith('src/') &&
        !e.name.startsWith('src/moduly/') &&
        !e.name.startsWith('src/dane/')
    );
    scopeLabel = 'Główna Baza (bez naruszania modułów i tablic katalogowych)';
  } else if (foundModules.size > 1) {
    const allowedPrefixes = Array.from(foundModules).map((m) => `src/moduly/${m}/`);
    filesToWrite = entries.filter((e) => allowedPrefixes.some((p) => e.name.startsWith(p)));
    scopeLabel = `moduły: ${Array.from(foundModules).join(', ')}`;
  } else {
    throw new Error(
      'Archiwum ZIP nie zawiera rozpoznanego modułu (src/moduly/<nazwa>/) ani manifestu Głównej Bazy.'
    );
  }

  if (filesToWrite.length === 0) {
    throw new Error('W wybranym archiwum ZIP nie znaleziono żadnych plików źródłowych do wgrania.');
  }

  for (const item of filesToWrite) {
    const targetAbs = path.resolve(rootDir, item.name);
    if (!targetAbs.startsWith(path.resolve(rootDir, 'src') + path.sep)) {
      throw new Error(`Odrzucono zapis poza katalogiem src/: ${item.name}`);
    }
    fs.mkdirSync(path.dirname(targetAbs), { recursive: true });
    fs.writeFileSync(targetAbs, item.data);
  }

  const boundaryErrors = checkModuleBoundaries(rootDir);
  if (boundaryErrors.length > 0) {
    return {
      ok: false,
      scope: scopeLabel,
      filesUpdated: filesToWrite.length,
      error: `Wgrano ${filesToWrite.length} plików (${scopeLabel}), ale wykryto naruszenie granic modułów: ${boundaryErrors[0]}`,
    };
  }

  return {
    ok: true,
    scope: scopeLabel,
    filesUpdated: filesToWrite.length,
    message: `Wgrano bezpiecznie ${filesToWrite.length} plików (${scopeLabel}) i zweryfikowano granice modułów.`,
  };
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  const zipArg = process.argv[2];
  if (!zipArg) {
    console.error('Użycie: node skrypty/importuj-modul.mjs <sciezka-do-paczki.zip>');
    process.exit(1);
  }
  try {
    const buf = fs.readFileSync(path.resolve(process.cwd(), zipArg));
    const res = importModuleFromZipBuffer(ROOT_DIR, buf);
    if (!res.ok) {
      console.error('❌', res.error);
      process.exit(1);
    }
    console.log('✅', res.message);
  } catch (err) {
    console.error('❌ Błąd importu paczki:', err instanceof Error ? err.message : err);
    process.exit(1);
  }
}
