#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

const ALLOWED_MODULE_IDS = new Set([
  'kosmogramy',
  'globus-3d',
  'analiza',
  'promienie-sloneczne',
  'studio-torusow',
  'pola-magnetyczne',
  'model-nasa',
]);

const ALLOWED_MODULE_META_FILES = new Set([
  'src/moduly/manifestModulow.ts',
  'src/moduly/ladowarkaModulow.tsx',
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

function walkTsFiles(dir, srcRoot, acc = []) {
  if (!fs.existsSync(dir)) return acc;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (dir === srcRoot && entry.isDirectory() && LEGACY_SKIPPED_SRC_DIRS.has(entry.name)) {
      continue;
    }
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walkTsFiles(full, srcRoot, acc);
    } else if (/\.(ts|tsx)$/.test(entry.name)) {
      const stat = fs.statSync(full);
      if (stat.size > 0) {
        acc.push(full);
      }
    }
  }
  return acc;
}

function resolveImportPath(rootDir, fromFile, spec) {
  if (!spec.startsWith('.')) return null;
  const resolved = path.resolve(path.dirname(fromFile), spec);
  return path.relative(rootDir, resolved).replace(/\\/g, '/');
}

function getOwningModule(relPath) {
  const m = relPath.match(/^src\/moduly\/([^/]+)\//);
  if (!m) return null;
  return ALLOWED_MODULE_IDS.has(m[1]) ? m[1] : null;
}

export function checkModuleBoundaries(rootDir = ROOT_DIR) {
  const srcDir = path.join(rootDir, 'src');
  const modulesDir = path.join(srcDir, 'moduly');
  const errors = [];

  // 1. Każdy zainstalowany katalog modułu opcjonalnego musi zawierać wejscie.tsx
  if (fs.existsSync(modulesDir)) {
    for (const entry of fs.readdirSync(modulesDir, { withFileTypes: true })) {
      if (!entry.isDirectory()) continue;
      if (!ALLOWED_MODULE_IDS.has(entry.name)) {
        errors.push(`Nieznany katalog modułu w src/moduly/${entry.name}`);
        continue;
      }
      const entryPath = path.join(modulesDir, entry.name, 'wejscie.tsx');
      if (!fs.existsSync(entryPath)) {
        errors.push(`Brak wymaganego punktu wejścia: src/moduly/${entry.name}/wejscie.tsx`);
      }
    }
  }

  // 2. Sprawdzenie wszystkich importów i eksportów w src/
  const files = walkTsFiles(srcDir, srcDir);
  const importRegex = /(?:import|export)\s+(?:[^'"]*?\s+from\s+)?['"]([^'"]+)['"]|import\(\s*['"]([^'"]+)['"]\s*\)/g;

  for (const absFile of files) {
    const relFile = path.relative(rootDir, absFile).replace(/\\/g, '/');
    const sourceOwner = getOwningModule(relFile);
    const content = fs.readFileSync(absFile, 'utf8');

    let match;
    while ((match = importRegex.exec(content)) !== null) {
      const spec = match[1] || match[2];
      if (!spec || !spec.startsWith('.')) continue;

      const resolvedRel = resolveImportPath(rootDir, absFile, spec);
      if (!resolvedRel) continue;

      const targetOwner = getOwningModule(resolvedRel);
      if (!targetOwner) continue;

      if (!sourceOwner) {
        if (!ALLOWED_MODULE_META_FILES.has(relFile)) {
          errors.push(
            `Naruszona granica (Baza -> Moduł): ${relFile} pobiera "${spec}" (wewnątrz src/moduly/${targetOwner}/). Użyj ModuleHost z ladowarkaModulow.tsx.`
          );
        }
      } else if (sourceOwner !== targetOwner) {
        errors.push(
          `Naruszona granica (Moduł -> Inny Moduł): ${relFile} (moduł ${sourceOwner}) pobiera "${spec}" (moduł ${targetOwner}). Wydziel wspólny kod do src/dane/ lub src/narzedzia/.`
        );
      }
    }
  }

  return errors;
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  const errors = checkModuleBoundaries(ROOT_DIR);
  if (errors.length > 0) {
    console.error('❌ Wykryto naruszenia granic modułów:');
    for (const err of errors) {
      console.error(`  - ${err}`);
    }
    process.exit(1);
  }
  console.log('✅ Granice modułów są w 100% szczelne (0 nielegalnych importów).');
}
