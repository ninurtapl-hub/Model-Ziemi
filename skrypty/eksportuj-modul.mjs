#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createZipBuffer } from './narzedziaZip.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

export const VALID_OPTIONAL_MODULES = [
  'kosmogramy',
  'globus-3d',
  'analiza',
  'promienie-sloneczne',
  'studio-torusow',
  'pola-magnetyczne',
  'model-nasa',
];

const LEGACY_TARGET_ALIASES = {
  'base-only': 'tylko-baza',
  'extra-charts': 'kosmogramy',
  'globe-3d': 'globus-3d',
  analysis: 'analiza',
  'solar-ray-labs': 'promienie-sloneczne',
  'toroidal-studio': 'studio-torusow',
  maglab: 'pola-magnetyczne',
  'nasa-eclipse': 'model-nasa',
};

export const VALID_EXPORT_TARGETS = ['tylko-baza', ...VALID_OPTIONAL_MODULES];

export function normalizeExportTarget(rawTarget) {
  const trimmed = String(rawTarget || 'tylko-baza').trim();
  return LEGACY_TARGET_ALIASES[trimmed] ?? trimmed;
}

const ROOT_FILES_TO_INCLUDE = [
  '.gitignore',
  'AGENTS.md',
  'MODULE_INDEX.md',
  'README.md',
  'index.html',
  'package.json',
  'package-lock.json',
  'server.ts',
  'pakietZrodlowyWezla.ts',
  'tsconfig.json',
  'vite.config.ts',
];

const IGNORED_NAMES = new Set([
  'node_modules',
  'dist',
  '.git',
  'archive',
  'scripts',
  'tmp_vid',
  '.DS_Store',
]);

const LEGACY_SKIPPED_SRC_DIRS = new Set([
  'astronomy',
  'components',
  'core',
  'modules',
  'scene',
  'types',
  'utils',
]);

function walkDirectoryEntries(rootDir, relDir, filterFn, acc) {
  const absDir = path.join(rootDir, relDir);
  if (!fs.existsSync(absDir)) return;
  for (const dirent of fs.readdirSync(absDir, { withFileTypes: true })) {
    if (IGNORED_NAMES.has(dirent.name)) continue;
    if (relDir === 'src' && dirent.isDirectory() && LEGACY_SKIPPED_SRC_DIRS.has(dirent.name)) {
      continue;
    }
    const childRel = relDir ? `${relDir}/${dirent.name}` : dirent.name;
    if (!filterFn(childRel, dirent.isDirectory())) continue;
    if (dirent.isDirectory()) {
      walkDirectoryEntries(rootDir, childRel, filterFn, acc);
    } else if (dirent.isFile()) {
      const absFile = path.join(rootDir, childRel);
      const stat = fs.statSync(absFile);
      if (stat.size === 0) continue;
      acc.push({
        name: childRel.replace(/\\/g, '/'),
        data: fs.readFileSync(absFile),
      });
    }
  }
}

/**
 * Buduje samodzielną, gotową do uruchomienia lekką paczkę ZIP
 * zawierającą Główną Bazę oraz maksymalnie jeden wybrany moduł opcjonalny (albo samo jądro tylko-baza).
 */
export function buildModuleExportZipBuffer(rootDir, rawTarget) {
  const target = normalizeExportTarget(rawTarget);
  if (!VALID_EXPORT_TARGETS.includes(target)) {
    throw new Error(
      `Nieprawidłowy cel eksportu "${rawTarget}". Dozwolone: ${VALID_EXPORT_TARGETS.join(', ')}`
    );
  }

  const keepOptional = target === 'tylko-baza' ? new Set() : new Set([target]);
  if (target !== 'tylko-baza') {
    const modDir = path.join(rootDir, 'src', 'moduly', target);
    if (!fs.existsSync(modDir)) {
      throw new Error(`Katalog modułu src/moduly/${target} nie istnieje w tym projekcie.`);
    }
  }

  const entries = [];

  for (const relFile of ROOT_FILES_TO_INCLUDE) {
    const abs = path.join(rootDir, relFile);
    if (fs.existsSync(abs) && fs.statSync(abs).isFile() && fs.statSync(abs).size > 0) {
      entries.push({ name: relFile, data: fs.readFileSync(abs) });
    }
  }

  for (const dirRel of ['public', 'skrypty', '.agents/skills']) {
    walkDirectoryEntries(rootDir, dirRel, () => true, entries);
  }

  walkDirectoryEntries(
    rootDir,
    'src',
    (childRel) => {
      const m = childRel.match(/^src\/moduly\/([^/]+)(?:\/|$)/);
      if (m && VALID_OPTIONAL_MODULES.includes(m[1])) {
        return keepOptional.has(m[1]);
      }
      return true;
    },
    entries
  );

  const enabledModules = {};
  for (const modId of VALID_OPTIONAL_MODULES) {
    enabledModules[modId] = keepOptional.has(modId);
  }
  entries.push({
    name: '.autostart-prefs.json',
    data: Buffer.from(
      JSON.stringify(
        {
          startupTab: 'podzielony',
          mobileStartupTab: 'dysk-3d',
          enabledModules,
        },
        null,
        2
      ),
      'utf8'
    ),
  });

  entries.push({
    name: 'MODULE_EXPORT_MANIFEST.json',
    data: Buffer.from(
      JSON.stringify(
        {
          schemaVersion: 2,
          target,
          includedOptionalModules: Array.from(keepOptional),
          exportedAt: new Date().toISOString(),
        },
        null,
        2
      ),
      'utf8'
    ),
  });

  entries.sort((a, b) => a.name.localeCompare(b.name));
  const buffer = createZipBuffer(entries);
  return {
    buffer,
    fileName: `model-ziemi-${target}.zip`,
    fileCount: entries.length,
    byteLength: buffer.byteLength,
  };
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  const target = process.argv[2] || 'tylko-baza';
  const outArg = process.argv[3];
  try {
    const result = buildModuleExportZipBuffer(ROOT_DIR, target);
    const outPath = outArg
      ? path.resolve(process.cwd(), outArg)
      : path.join(ROOT_DIR, result.fileName);
    fs.mkdirSync(path.dirname(outPath), { recursive: true });
    fs.writeFileSync(outPath, result.buffer);
    console.log(
      `✅ Wyeksportowano paczkę "${target}": ${outPath} (${result.fileCount} plików, ${(
        result.byteLength / 1024
      ).toFixed(1)} KB)`
    );
  } catch (err) {
    console.error('❌ Błąd eksportu paczki:', err instanceof Error ? err.message : err);
    process.exit(1);
  }
}
