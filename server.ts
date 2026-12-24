import express from 'express';
import { GoogleGenAI, ThinkingLevel } from '@google/genai';
import fs from 'fs';
import path from 'path';
import zlib from 'zlib';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import {
  buildChunkedSourceManifest,
  collectProjectSourceBundle,
  formatModuleSourceBundleAsTxt,
  formatSourceBundleAsHtmlDoc,
  formatSourceBundleAsPlainTxt,
  type SourceBundlePartsManifest,
} from './pakietZrodlowyWezla.ts';
import {
  VALID_EXPORT_TARGETS,
  buildModuleExportZipBuffer,
  normalizeExportTarget,
} from './skrypty/eksportuj-modul.mjs';
import { importModuleFromZipBuffer } from './skrypty/importuj-modul.mjs';
import { pushWorkspaceToGitHub } from './skrypty/wyslij-na-github.mjs';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error(
      'Brak klucza API Gemini na serwerze. Sprawdź konfigurację klucza w panelu Settings > Secrets.'
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function buildSystemInstruction(type: string): string {
  const commonRules = `Pisz wyłącznie po polsku, konkretnie, rzeczowo i przejrzyście. Używaj nagłówków (###) oraz wypunktowań (-). Nie twórz żadnych tabel i nie używaj angielskich wtrąceń. Opieraj się ściśle na dostarczonych wyliczeniach astronomicznych i liczbowych.`;

  if (type === 'domy') {
    return `Jesteś doświadczonym astrologiem specjalizującym się w analizie dwunastu domów horoskopowych oraz osi kosmogramu.
Przeprowadź szczegółowy odczyt wszystkich dwunastu domów na podstawie podanych wierzchołków domów oraz planet znajdujących się w poszczególnych sektorach:
1. Omów główne osie kosmogramu: oś horyzontu (Dom 1 – Ascendent oraz Dom 7 – Descendent) i oś południka (Dom 10 – Górowanie oraz Dom 4 – Dół Nieba).
2. Przejdź po kolei przez obsadzone planetami domy i wyjaśnij, jak planety w tych domach kształtują konkretne sfery życia.
3. Omów pozostałe domy na podstawie znaków zodiaku na ich wierzchołkach.
${commonRules}`;
  }

  if (type === 'aspekty' || type === 'aspects') {
    return `Jesteś doświadczonym astrologiem specjalizującym się w analizie aspektów planetarnych i układów kątowych.
Przeanalizuj szczegółowo relacje kątowe pomiędzy dziesięcioma głównymi planetami w dostarczonym kosmogramie:
1. Wskaż i omów najściślejsze aspekty (najmniejszy luz kątowy) – one działają najsilniej.
2. Omów aspekty dynamiczne (koniunkcje, opozycje, kwadratury) – gdzie powstaje największe napięcie, napęd i wyzwanie.
3. Omów aspekty harmonijne (trygony, sekstyle) – gdzie występuje naturalna współpraca sił i wsparcie.
4. Jeśli w danych widnieją większe układy (np. stellium, wielki trygon, półkrzyż), wyjaśnij ich łączne działanie.
${commonRules}`;
  }

  if (type === 'numerologia') {
    return `Jesteś doświadczonym numerologiem analitycznym. Przygotuj pełny odczyt numerologiczny z podanej daty urodzenia (oraz godziny):
1. Omów główną wibrację Drogi Życia wynikającą z pełnej daty urodzenia (korzystaj ściśle z podanych w danych sum cyfr i redukcji, nie przeliczaj ich inaczej).
2. Omów znaczenie samego dnia urodzenia, miesiąca oraz roku jako filarów charakteru i cykli życiowych.
3. Omów wibrację godziny i minuty oraz łączną wibrację daty i czasu.
4. Przedstaw konkretne predyspozycje, mocne strony, potencjalne pułapki oraz wskazówki praktyczne wynikające z tego układu liczb.
${commonRules}`;
  }

  if (type === 'humandesign') {
    return `Jesteś doświadczonym analitykiem systemu Human Design. Na podstawie dostarczonych danych przygotuj przejrzysty, praktyczny odczyt typu, profilu, strategii, autorytetu, centrów oraz aktywnych kanałów i bram.
${commonRules}`;
  }

  // Domyślnie: pełna interpretacja kosmogramu ('interpretacja' / 'natal')
  return `Jesteś doświadczonym astrologiem analitycznym. Przygotuj pełną, spójną interpretację całego kosmogramu na podstawie dostarczonych danych:
1. Wielka Trójka: szczegółowo połącz ze sobą położenie Słońca (znak i dom), Księżyca (znak i dom) oraz Ascendentu.
2. Rozkład żywiołów i jakości: wyjaśnij, czego w tym układzie jest najwięcej, a czego brakuje i jak to wpływa na temperament i sposób działania.
3. Planety osobiste (Merkury, Wenus, Mars) oraz społeczne (Jowisz, Saturn) w znakach i domach.
4. Planety pokoleniowe (Uran, Neptun, Pluton) oraz najważniejsze połączenia kątowe spinające cały kosmogram w jedną całość.
${commonRules}`;
}

function isInvalidApiKeyOrPermissionError(err: unknown): boolean {
  const status = Number(
    (err as { status?: unknown; code?: unknown; httpStatusCode?: unknown })?.status ??
      (err as { code?: unknown })?.code ??
      (err as { httpStatusCode?: unknown })?.httpStatusCode ??
      0
  );
  const raw = String((err as { message?: unknown })?.message || err || '');
  return (
    status === 401 ||
    status === 403 ||
    raw.includes('PERMISSION_DENIED') ||
    raw.includes('API_KEY_INVALID') ||
    /\b(401|403)\b/.test(raw)
  );
}

function isRateLimitOrOverloadError(err: unknown): boolean {
  const status = Number(
    (err as { status?: unknown; code?: unknown; httpStatusCode?: unknown })?.status ??
      (err as { code?: unknown })?.code ??
      (err as { httpStatusCode?: unknown })?.httpStatusCode ??
      0
  );
  const raw = String((err as { message?: unknown })?.message || err || '');
  return (
    status === 429 ||
    status === 503 ||
    raw.includes('RESOURCE_EXHAUSTED') ||
    raw.includes('UNAVAILABLE') ||
    /\b(429|503)\b/.test(raw)
  );
}

/**
 * Kwalifikuje błąd modelu podstawowego do przełączenia na model zapasowy
 * (obejmuje m.in. 404 NOT_FOUND, 400 INVALID_ARGUMENT, 429 RESOURCE_EXHAUSTED,
 * 500 INTERNAL, 502/503/504 UNAVAILABLE/DEADLINE_EXCEEDED), z wyłączeniem
 * jawnego błędu nieprawidłowego lub odrzuconego klucza API (401/403).
 */
function shouldFallbackToBackupModel(err: unknown): boolean {
  if (!err) return false;
  if (isInvalidApiKeyOrPermissionError(err)) return false;
  return true;
}

function formatGeminiError(err: any): { status: number; message: string } {
  const raw = String(err?.message || err || '');
  if (isInvalidApiKeyOrPermissionError(err)) {
    return {
      status: 403,
      message:
        'Nieprawidłowy lub nieaktywny klucz API Gemini. Sprawdź ustawienia klucza w panelu Settings > Secrets.',
    };
  }
  if (raw.includes('RESOURCE_EXHAUSTED') || raw.includes('429')) {
    return {
      status: 429,
      message:
        'Przekroczono limit zapytań do modelu Gemini. Odczekaj chwilę lub wybierz klucz z aktywnym rozliczeniem w panelu Settings > Secrets.',
    };
  }
  return {
    status: 500,
    message: raw || 'Wystąpił błąd podczas generowania odczytu przez model Gemini.',
  };
}

async function startServer() {
  const app = express();
  const PORT = process.env.PORT ? parseInt(process.env.PORT) : 3000;

  app.use(express.json({ limit: '1mb' }));

  app.use((req, res, next) => {
    res.on('finish', () => {
      console.log(`[HTTP] ${req.method} ${req.originalUrl} -> ${res.statusCode}`);
    });
    next();
  });

  const resolveActiveSourceRoot = (): string => {
    const candidateRoots = [process.cwd(), __dirname];
    return (
      candidateRoots.find((dir) => {
        try {
          return fs.statSync(path.join(dir, 'src')).isDirectory();
        } catch {
          return false;
        }
      }) ?? __dirname
    );
  };

  const sendLiveSourceCode = (format: 'txt' | 'json' | 'html', res: express.Response) => {
    try {
      const activeRoot = resolveActiveSourceRoot();
      const bundle = collectProjectSourceBundle(activeRoot);
      const hasSrcFiles = bundle.files.some((f) => f.path.startsWith('src/'));

      const fileName =
        format === 'json'
          ? 'pelny-kod-aplikacji.json'
          : format === 'html'
          ? 'pelny-kod-aplikacji.html'
          : 'pelny-kod-aplikacji.txt';
      const contentType =
        format === 'json'
          ? 'application/json; charset=utf-8'
          : format === 'html'
          ? 'text/html; charset=utf-8'
          : 'text/plain; charset=utf-8';

      let payloadText = '';
      if (hasSrcFiles) {
        payloadText =
          format === 'json'
            ? JSON.stringify(bundle, null, 2)
            : format === 'html'
            ? formatSourceBundleAsHtmlDoc(bundle)
            : formatSourceBundleAsPlainTxt(bundle);
      } else {
        const distCandidates = [
          path.resolve(process.cwd(), 'dist', fileName),
          path.resolve(__dirname, 'dist', fileName),
        ];
        const prebuiltPath = distCandidates.find((p) => {
          try {
            return fs.statSync(p).isFile();
          } catch {
            return false;
          }
        });
        if (prebuiltPath) {
          payloadText = fs.readFileSync(prebuiltPath, 'utf8');
        } else {
          payloadText =
            format === 'json'
              ? JSON.stringify(bundle, null, 2)
              : format === 'html'
              ? formatSourceBundleAsHtmlDoc(bundle)
              : formatSourceBundleAsPlainTxt(bundle);
        }
      }

      const bodyBuffer = Buffer.from(payloadText, 'utf8');
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
      res.setHeader('X-Source-Bundle', '1');
      res.setHeader('Content-Type', contentType);
      res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
      res.setHeader('Content-Length', String(bodyBuffer.byteLength));
      res.end(bodyBuffer);
    } catch (err: any) {
      res.status(500).json({ error: err?.message || 'Błąd składania kodu źródłowego' });
    }
  };

  const sendChunkedSourceManifestOrPart = (
    mode: 'full' | 'dr',
    partQuery: number | null,
    res: express.Response
  ) => {
    try {
      const activeRoot = resolveActiveSourceRoot();
      const bundle = collectProjectSourceBundle(activeRoot);
      const hasSrcFiles = bundle.files.some((f) => f.path.startsWith('src/'));

      let manifest: SourceBundlePartsManifest | null = null;
      if (hasSrcFiles) {
        manifest = buildChunkedSourceManifest(bundle, mode);
      } else {
        const manifestFileName =
          mode === 'dr' ? 'kod-deep-research-paczki.json' : 'pelny-kod-paczki.json';
        const distCandidates = [
          path.resolve(process.cwd(), 'dist', manifestFileName),
          path.resolve(__dirname, 'dist', manifestFileName),
        ];
        const prebuiltPath = distCandidates.find((p) => {
          try {
            return fs.statSync(p).isFile();
          } catch {
            return false;
          }
        });
        if (prebuiltPath) {
          manifest = JSON.parse(fs.readFileSync(prebuiltPath, 'utf8')) as SourceBundlePartsManifest;
        } else {
          manifest = buildChunkedSourceManifest(bundle, mode);
        }
      }

      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
      res.setHeader('X-Source-Bundle-Parts', String(manifest.parts.length));

      if (partQuery !== null && Number.isFinite(partQuery)) {
        const target = manifest.parts.find((p) => p.partNumber === partQuery);
        if (!target) {
          res.status(404).json({ error: `Brak części ${partQuery} w pakiecie ${mode}` });
          return;
        }
        const buf = Buffer.from(target.content, 'utf8');
        res.setHeader('Content-Type', 'text/plain; charset=utf-8');
        res.setHeader('Content-Disposition', `attachment; filename="${target.fileName}"`);
        res.setHeader('Content-Length', String(buf.byteLength));
        res.end(buf);
        return;
      }

      const jsonBuf = Buffer.from(JSON.stringify(manifest), 'utf8');
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.setHeader('Content-Length', String(jsonBuf.byteLength));
      res.end(jsonBuf);
    } catch (err: any) {
      res.status(500).json({ error: err?.message || 'Błąd składania paczek kodu <=900 KB' });
    }
  };

  app.get('/api/source-code-parts', (req, res) => {
    const rawMode = String(req.query.mode || 'full').toLowerCase();
    const mode: 'full' | 'dr' = rawMode === 'dr' ? 'dr' : 'full';
    const rawPart = req.query.part !== undefined ? parseInt(String(req.query.part), 10) : null;
    sendChunkedSourceManifestOrPart(mode, rawPart, res);
  });

  app.get('/pelny-kod-paczki.json', (_req, res) => {
    sendChunkedSourceManifestOrPart('full', null, res);
  });

  app.get('/kod-deep-research-paczki.json', (_req, res) => {
    sendChunkedSourceManifestOrPart('dr', null, res);
  });

  app.get('/api/source-code', (req, res) => {
    const rawFormat = String(req.query.format || 'txt').toLowerCase();
    const format: 'txt' | 'json' | 'html' =
      rawFormat === 'json' ? 'json' : rawFormat === 'html' ? 'html' : 'txt';
    sendLiveSourceCode(format, res);
  });

  app.get('/pelny-kod-aplikacji.txt', (_req, res) => {
    sendLiveSourceCode('txt', res);
  });

  app.get('/pelny-kod-aplikacji.json', (_req, res) => {
    sendLiveSourceCode('json', res);
  });

  app.get('/pelny-kod-aplikacji.html', (_req, res) => {
    sendLiveSourceCode('html', res);
  });

  app.get('/api/modules/export', (req, res) => {
    try {
      const target = normalizeExportTarget(String(req.query.target || 'tylko-baza'));
      if (!VALID_EXPORT_TARGETS.includes(target)) {
        res.status(400).send(`Nieprawidłowy moduł: ${target}`);
        return;
      }
      const activeRoot = resolveActiveSourceRoot();
      const result = buildModuleExportZipBuffer(activeRoot, target);
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
      res.setHeader('Content-Type', 'application/zip');
      res.setHeader('Content-Disposition', `attachment; filename="${result.fileName}"`);
      res.setHeader('Content-Length', String(result.byteLength));
      res.end(result.buffer);
    } catch (err: any) {
      res.status(500).send(err?.message || 'Błąd eksportu paczki ZIP modułu.');
    }
  });

  app.get('/api/modules/txt', (req, res) => {
    try {
      const target = normalizeExportTarget(String(req.query.target || 'tylko-baza'));
      if (!VALID_EXPORT_TARGETS.includes(target)) {
        res.status(400).send(`Nieprawidłowy moduł: ${target}`);
        return;
      }
      const activeRoot = resolveActiveSourceRoot();
      const result = formatModuleSourceBundleAsTxt(activeRoot, target);
      const buf = Buffer.from(result.content, 'utf8');
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
      res.setHeader('Content-Type', 'text/plain; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="${result.fileName}"`);
      res.setHeader('Content-Length', String(buf.byteLength));
      res.end(buf);
    } catch (err: any) {
      res.status(500).send(err?.message || 'Błąd generowania paczki tekstowej modułu.');
    }
  });

  app.post(
    '/api/modules/import',
    express.raw({
      type: ['application/zip', 'application/octet-stream'],
      limit: '80mb',
    }),
    (req, res) => {
      try {
        const body = req.body;
        if (!Buffer.isBuffer(body) || body.length < 22) {
          res.status(400).json({ ok: false, error: 'Przesłany plik nie jest poprawnym archiwum ZIP.' });
          return;
        }
        const activeRoot = resolveActiveSourceRoot();
        const result = importModuleFromZipBuffer(activeRoot, body);
        if (!result.ok) {
          res.status(422).json(result);
          return;
        }
        res.json(result);
      } catch (err: any) {
        res.status(400).json({
          ok: false,
          error: err?.message || 'Nie udało się rozpakować i wgrać modułu z pliku ZIP.',
        });
      }
    }
  );

  const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

  // Standard JSON AI analysis endpoint
  app.post('/api/gemini/analyze', async (req, res) => {
    try {
      const { type, context, question } = req.body;
      if (!context) {
        res.status(400).json({ error: 'Brak danych kosmogramu do analizy.' });
        return;
      }

      const ai = getGeminiClient();
      const systemInstruction = buildSystemInstruction(type || 'interpretacja');
      const promptContent = question
        ? `${context}\n\n[PYTANIE SZCZEGÓŁOWE]:\n${question}`
        : `${context}\n\nPrzygotuj wyczerpujący, uporządkowany odczyt zgodnie z wybranym zakresem.`;

      let response;
      try {
        response = await ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: promptContent,
          config: {
            systemInstruction,
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          },
        });
      } catch (primaryErr: any) {
        if (shouldFallbackToBackupModel(primaryErr)) {
          if (isRateLimitOrOverloadError(primaryErr)) {
            await sleep(1000);
          }
          response = await ai.models.generateContent({
            model: 'gemini-3.1-flash-lite',
            contents: promptContent,
            config: {
              systemInstruction,
            },
          });
        } else {
          throw primaryErr;
        }
      }

      const text = response.text || '';
      if (!text.trim()) {
        res.status(502).json({ error: 'Model zwrócił pustą odpowiedź. Spróbuj ponownie.' });
        return;
      }

      res.json({ text });
    } catch (err: any) {
      console.error('Błąd Gemini API (/api/gemini/analyze):', err);
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // Streaming SSE AI analysis endpoint for live progressive rendering
  app.post('/api/gemini/analyze-stream', async (req, res) => {
    const { type, context, question } = req.body || {};
    if (!context) {
      res.status(400).json({ error: 'Brak danych kosmogramu do analizy.' });
      return;
    }

    let ai: GoogleGenAI;
    try {
      ai = getGeminiClient();
    } catch (err: any) {
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message });
      return;
    }

    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    const systemInstruction = buildSystemInstruction(type || 'interpretacja');
    const promptContent = question
      ? `${context}\n\n[PYTANIE SZCZEGÓŁOWE]:\n${question}`
      : `${context}\n\nPrzygotuj wyczerpujący, uporządkowany odczyt zgodnie z wybranym zakresem.`;

    let hasYieldedChunk = false;

    const streamWithModel = async (modelName: 'gemini-4-hydrogen' | 'gemini-3.1-flash-lite') => {
      const stream = await ai.models.generateContentStream({
        model: modelName,
        contents: promptContent,
        config:
          modelName === 'gemini-4-hydrogen'
            ? {
                systemInstruction,
                thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
              }
            : {
                systemInstruction,
              },
      });

      for await (const chunk of stream) {
        const piece = chunk.text;
        if (piece) {
          hasYieldedChunk = true;
          res.write(`data: ${JSON.stringify({ chunk: piece })}\n\n`);
        }
      }
    };

    try {
      try {
        await streamWithModel('gemini-4-hydrogen');
      } catch (primaryErr: any) {
        if (!hasYieldedChunk && shouldFallbackToBackupModel(primaryErr)) {
          if (isRateLimitOrOverloadError(primaryErr)) {
            await sleep(1000);
          }
          await streamWithModel('gemini-3.1-flash-lite');
        } else {
          throw primaryErr;
        }
      }

      res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
      res.end();
    } catch (err: any) {
      console.error('Błąd strumienia Gemini API (/api/gemini/analyze-stream):', err);
      const formatted = formatGeminiError(err);
      res.write(`data: ${JSON.stringify({ error: formatted.message })}\n\n`);
      res.end();
    }
  });

  const autostartPrefsPath = path.resolve(__dirname, '.autostart-prefs.json');
  const workspaceStatePath = path.resolve(__dirname, '.workspace-state.json');

  interface WorkspaceStateRecord {
    storage: Record<string, string>;
    updatedAt: number;
    lastClientId: string;
  }

  const readSavedAutostartPrefsRaw = (): string | null => {
    try {
      if (fs.existsSync(autostartPrefsPath)) {
        const raw = fs.readFileSync(autostartPrefsPath, 'utf-8').trim();
        if (raw) {
          JSON.parse(raw);
          return raw;
        }
      }
    } catch {
      // Ignorujemy uszkodzony plik preferencji
    }
    return null;
  };

  const RETIRED_STORAGE_KEYS = new Set<string>([
    'kosmogram_causal_logic_rules_v12',
    'kosmogram_causal_deleted_rule_ids_v12',
    'kosmogram_causal_logic_rules_v13',
    'kosmogram_causal_deleted_rule_ids_v13',
    'kosmogram_causal_logic_rules_v14',
    'kosmogram_causal_deleted_rule_ids_v14',
    'flat_toroidal_four_toruses_v1',
    'kosmogram_phi_2d_circle_editor_v1',
    'kosmogram_phi_2d_circle_editor_v2',
    'kosmogram_phi_2d_circle_editor_v3',
    'kosmogram_phi_2d_circle_editor_v4',
    'kosmogram_phi_2d_circle_editor_v5',
    'kosmogram_phi_2d_circle_editor_v6',
    'kosmogram_phi_2d_circle_editor_v7',
    'kosmogram_phi_2d_circle_editor_v8',
  ]);

  const loadWorkspaceStateFromDisk = (): WorkspaceStateRecord => {
    const initialStorage: Record<string, string> = {};
    const legacyAutostart = readSavedAutostartPrefsRaw();
    if (legacyAutostart) {
      initialStorage['kosmogram_autostart_prefs_v1'] = legacyAutostart;
    }
    try {
      if (fs.existsSync(workspaceStatePath)) {
        const raw = fs.readFileSync(workspaceStatePath, 'utf-8').trim();
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed && typeof parsed === 'object' && parsed.storage && typeof parsed.storage === 'object') {
            for (const [k, v] of Object.entries(parsed.storage)) {
              if (!RETIRED_STORAGE_KEYS.has(k) && typeof v === 'string') {
                initialStorage[k] = v;
              }
            }
            return {
              storage: initialStorage,
              updatedAt: typeof parsed.updatedAt === 'number' ? parsed.updatedAt : Date.now(),
              lastClientId: typeof parsed.lastClientId === 'string' ? parsed.lastClientId : 'disk',
            };
          }
        }
      }
    } catch {
      // Ignorujemy uszkodzony plik stanu przestrzeni roboczej
    }
    return {
      storage: initialStorage,
      updatedAt: Date.now(),
      lastClientId: 'init',
    };
  };

  const workspaceState: WorkspaceStateRecord = loadWorkspaceStateFromDisk();
  const sseClients = new Set<express.Response>();

  let persistTimer: ReturnType<typeof setTimeout> | null = null;
  let persistInFlight = false;
  let persistPendingAgain = false;

  const writeWorkspaceStateAsync = async (): Promise<void> => {
    if (persistInFlight) {
      persistPendingAgain = true;
      return;
    }
    persistInFlight = true;
    try {
      do {
        persistPendingAgain = false;
        const snapshotJson = JSON.stringify(workspaceState);
        const tmpPath = `${workspaceStatePath}.tmp`;
        try {
          await fs.promises.writeFile(tmpPath, snapshotJson, 'utf-8');
          await fs.promises.rename(tmpPath, workspaceStatePath);
        } catch {
          await fs.promises.writeFile(workspaceStatePath, snapshotJson, 'utf-8');
        }
      } while (persistPendingAgain);
    } catch (err) {
      console.error('Błąd zapisu .workspace-state.json:', err);
    } finally {
      persistInFlight = false;
    }
  };

  const persistWorkspaceStateToDisk = () => {
    if (persistTimer) clearTimeout(persistTimer);
    persistTimer = setTimeout(() => {
      persistTimer = null;
      void writeWorkspaceStateAsync();
    }, 350);
  };

  const broadcastWorkspacePatch = (payload: {
    clientId: string;
    patch?: Record<string, string | null>;
    clear?: boolean;
    reloadBuild?: boolean;
    updatedAt: number;
  }) => {
    const msg = `data: ${JSON.stringify(payload)}\n\n`;
    sseClients.forEach((client) => {
      try {
        client.write(msg);
      } catch {
        sseClients.delete(client);
      }
    });
  };

  app.get('/api/workspace-state', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json(workspaceState);
  });

  app.post('/api/workspace-state', (req, res) => {
    try {
      const body = req.body;
      if (!body || typeof body !== 'object') {
        return res.status(400).json({ error: 'Invalid workspace state payload' });
      }
      const clientId = typeof body.clientId === 'string' ? body.clientId : 'unknown';
      const clear = Boolean(body.clear);
      const appliedPatch: Record<string, string | null> = {};

      if (clear) {
        workspaceState.storage = {};
      }

      if (body.patch && typeof body.patch === 'object') {
        for (const [k, v] of Object.entries(body.patch)) {
          if (RETIRED_STORAGE_KEYS.has(k)) {
            delete workspaceState.storage[k];
            continue;
          }
          if (v === null) {
            delete workspaceState.storage[k];
            appliedPatch[k] = null;
          } else if (typeof v === 'string') {
            workspaceState.storage[k] = v;
            appliedPatch[k] = v;
            if (k === 'kosmogram_autostart_prefs_v1') {
              try {
                fs.writeFileSync(autostartPrefsPath, v, 'utf-8');
              } catch {}
            }
          }
        }
      }

      workspaceState.updatedAt = Date.now();
      workspaceState.lastClientId = clientId;
      persistWorkspaceStateToDisk();
      broadcastWorkspacePatch({
        clientId,
        patch: appliedPatch,
        clear,
        updatedAt: workspaceState.updatedAt,
      });

      res.json({ ok: true, updatedAt: workspaceState.updatedAt });
    } catch (err) {
      console.error('Błąd aktualizacji /api/workspace-state:', err);
      res.status(500).json({ error: 'Failed to update workspace state' });
    }
  });

  app.get('/api/workspace-stream', (req, res) => {
    req.setTimeout(0);
    req.socket?.setNoDelay?.(true);
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders?.();
    res.write(': connected\n\n');
    sseClients.add(res);

    const heartbeat = setInterval(() => {
      try {
        res.write(': ping\n\n');
      } catch {
        clearInterval(heartbeat);
        sseClients.delete(res);
      }
    }, 20000);

    const cleanup = () => {
      clearInterval(heartbeat);
      sseClients.delete(res);
    };
    req.on('close', cleanup);
    res.on('close', cleanup);
  });

  app.get('/api/autostart-prefs', (_req, res) => {
    const raw =
      workspaceState.storage['kosmogram_autostart_prefs_v1'] ?? readSavedAutostartPrefsRaw();
    res.setHeader('Content-Type', 'application/json');
    res.send(raw || '{}');
  });

  app.post('/api/autostart-prefs', (req, res) => {
    try {
      const payload = req.body;
      if (!payload || typeof payload !== 'object') {
        return res.status(400).json({ error: 'Invalid preferences payload' });
      }
      const serialized = JSON.stringify(payload, null, 2);
      fs.writeFileSync(autostartPrefsPath, serialized, 'utf-8');
      workspaceState.storage['kosmogram_autostart_prefs_v1'] = serialized;
      workspaceState.updatedAt = Date.now();
      persistWorkspaceStateToDisk();
      res.json({ ok: true });
    } catch (err) {
      console.error('Błąd zapisu .autostart-prefs.json:', err);
      res.status(500).json({ error: 'Failed to save preferences' });
    }
  });

  app.post('/api/github/push', async (req, res) => {
    try {
      await writeWorkspaceStateAsync();
      const message =
        req.body && typeof req.body.message === 'string' ? req.body.message.trim() : '';
      const activeRoot = resolveActiveSourceRoot();
      const result = await pushWorkspaceToGitHub({
        rootDir: activeRoot,
        message,
        interactive: false,
      });
      res.json(result);
    } catch (err: any) {
      console.error('Błąd wysyłki na GitHub (/api/github/push):', err);
      res.status(500).json({
        ok: false,
        error: err?.message || 'Nie udało się wysłać zmian na GitHub.',
      });
    }
  });

  const useViteDev = process.env.USE_VITE_DEV === 'true';

  const getLatestSourceMtimeMs = (rootDir: string): number => {
    let latest = 0;
    const scanFile = (absPath: string) => {
      try {
        const stat = fs.statSync(absPath);
        if (stat.mtimeMs > latest) latest = stat.mtimeMs;
      } catch {
        // Pomijamy nieistniejący plik
      }
    };
    const scanDir = (dirAbs: string) => {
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
          entry.name === '.git'
        ) {
          continue;
        }
        const nextAbs = path.join(dirAbs, entry.name);
        if (entry.isDirectory()) {
          scanDir(nextAbs);
        } else if (entry.isFile()) {
          scanFile(nextAbs);
        }
      }
    };

    for (const rootFile of ['index.html', 'vite.config.ts', 'package.json']) {
      scanFile(path.join(rootDir, rootFile));
    }
    scanDir(path.join(rootDir, 'src'));
    scanDir(path.join(rootDir, 'public'));
    return latest;
  };

  const ensureFreshDistBuild = async (
    rootDir: string,
    indexHtmlPath: string
  ): Promise<void> => {
    const hasSrcDir = fs.existsSync(path.join(rootDir, 'src'));
    if (!hasSrcDir) return;

    let needsBuild = !fs.existsSync(indexHtmlPath);
    if (!needsBuild) {
      try {
        const distMtimeMs = fs.statSync(indexHtmlPath).mtimeMs;
        const latestSrcMtimeMs = getLatestSourceMtimeMs(rootDir);
        if (latestSrcMtimeMs > distMtimeMs + 50) {
          needsBuild = true;
        }
      } catch {
        needsBuild = true;
      }
    }

    if (needsBuild) {
      console.log('⚙️ Budowanie pakietu produkcyjnego dist/ przed startem serwera...');
      const { build } = await import('vite');
      try {
        await build({ root: rootDir, logLevel: 'info' });
      } catch (err) {
        console.error('❌ Błąd budowania pakietu produkcyjnego dist/:', err);
        throw err;
      }
    }
  };

  const escapeInlineJson = (json: string): string =>
    json
      .replace(/</g, '\\u003c')
      .replace(/\u2028/g, '\\u2028')
      .replace(/\u2029/g, '\\u2029');

  const injectWorkspaceBootScript = (html: string): string => {
    const safeStorageJson = escapeInlineJson(JSON.stringify(workspaceState.storage));
    const autostartRaw =
      workspaceState.storage['kosmogram_autostart_prefs_v1'] ?? readSavedAutostartPrefsRaw();
    let injected = `<script>window.__WORKSPACE_STORAGE__=${safeStorageJson};`;
    if (autostartRaw) {
      injected += `window.__AUTOSTART_PREFS__=${escapeInlineJson(autostartRaw)};`;
    }
    injected += `</script>`;
    return html.replace('<head>', () => `<head>\n    ${injected}`);
  };

  if (!useViteDev) {
    const distDir = path.resolve(__dirname, 'dist');
    const indexHtmlPath = path.resolve(distDir, 'index.html');
    const inlineHtmlBundle = process.env.INLINE_HTML_BUNDLE === 'true';
    await ensureFreshDistBuild(__dirname, indexHtmlPath);

    let cachedBaseTemplate: { mtimeMs: number; html: string } | null = null;
    let cachedProdResponse: { mtimeMs: number; updatedAt: number; html: string; gzipped: Buffer } | null = null;
    const gzipAssetCache = new Map<
      string,
      { mtimeMs: number; raw: Buffer; gzipped: Buffer; contentType: string }
    >();

    const getAssetMimeType = (filePath: string): string => {
      const ext = path.extname(filePath).toLowerCase();
      switch (ext) {
        case '.js':
        case '.mjs':
          return 'application/javascript; charset=utf-8';
        case '.css':
          return 'text/css; charset=utf-8';
        case '.json':
        case '.map':
          return 'application/json; charset=utf-8';
        case '.svg':
          return 'image/svg+xml';
        case '.wasm':
          return 'application/wasm';
        default:
          return 'application/octet-stream';
      }
    };

    const getBaseTemplate = (): { mtimeMs: number; html: string } => {
      const stat = fs.statSync(indexHtmlPath);
      if (cachedBaseTemplate && cachedBaseTemplate.mtimeMs === stat.mtimeMs) {
        return cachedBaseTemplate;
      }

      let html = fs.readFileSync(indexHtmlPath, 'utf-8');

      if (inlineHtmlBundle) {
        html = html.replace(
          /<link\s+rel="stylesheet"[^>]*href="(?:\.\/|\/)?(assets\/[^"]+\.css)"[^>]*>/gi,
          (fullMatch, relCssPath: string) => {
            const cssAbsPath = path.resolve(distDir, relCssPath);
            if (!fs.existsSync(cssAbsPath)) return fullMatch;
            const cssContent = fs.readFileSync(cssAbsPath, 'utf-8').replace(/<\/style/gi, '<\\/style');
            return `<style>${cssContent}</style>`;
          }
        );

        const inlineModuleScripts: string[] = [];
        html = html.replace(
          /<script\s+type="module"[^>]*src="(?:\.\/|\/)?(assets\/[^"]+\.js)"[^>]*><\/script>/gi,
          (fullMatch, relJsPath: string) => {
            const jsAbsPath = path.resolve(distDir, relJsPath);
            if (!fs.existsSync(jsAbsPath)) return fullMatch;
            const jsContent = fs.readFileSync(jsAbsPath, 'utf-8').replace(/<\/script/gi, '<\\/script');
            inlineModuleScripts.push(`<script type="module">${jsContent}</script>`);
            return '';
          }
        );

        if (inlineModuleScripts.length > 0) {
          const joinedScripts = inlineModuleScripts.join('\n    ');
          html = html.replace('</body>', () => `    ${joinedScripts}\n  </body>`);
        }
      }

      cachedBaseTemplate = { mtimeMs: stat.mtimeMs, html };
      return cachedBaseTemplate;
    };

    const sendIndexWithWorkspace = (req: express.Request, res: express.Response) => {
      try {
        const base = getBaseTemplate();
        if (
          !cachedProdResponse ||
          cachedProdResponse.mtimeMs !== base.mtimeMs ||
          cachedProdResponse.updatedAt !== workspaceState.updatedAt
        ) {
          const html = injectWorkspaceBootScript(base.html);
          const gzipped = zlib.gzipSync(Buffer.from(html, 'utf-8'), { level: 6 });
          cachedProdResponse = {
            mtimeMs: base.mtimeMs,
            updatedAt: workspaceState.updatedAt,
            html,
            gzipped,
          };
        }
        res.setHeader('Cache-Control', 'no-store');
        res.setHeader('Content-Type', 'text/html; charset=utf-8');
        const acceptEncoding = String(req.headers['accept-encoding'] || '');
        if (acceptEncoding.includes('gzip')) {
          res.setHeader('Content-Encoding', 'gzip');
          res.setHeader('Vary', 'Accept-Encoding');
          res.send(cachedProdResponse.gzipped);
        } else {
          res.send(cachedProdResponse.html);
        }
      } catch (err) {
        console.error('Błąd serwowania dist/index.html:', err);
        res.sendFile(indexHtmlPath);
      }
    };

    const assetsRoot = path.resolve(distDir, 'assets');
    app.get(/\/assets\/(.+)$/, (req, res) => {
      try {
        const relRaw = decodeURIComponent(req.params[0] || '');
        const fullPath = path.resolve(assetsRoot, relRaw);
        if (
          !fullPath.startsWith(assetsRoot + path.sep) ||
          !fs.existsSync(fullPath) ||
          !fs.statSync(fullPath).isFile()
        ) {
          res.status(404).end();
          return;
        }
        const ext = path.extname(fullPath).toLowerCase();
        const compressible =
          ext === '.js' || ext === '.mjs' || ext === '.css' || ext === '.json' || ext === '.svg';
        res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
        if (!compressible) {
          res.sendFile(fullPath);
          return;
        }
        const stat = fs.statSync(fullPath);
        let cached = gzipAssetCache.get(fullPath);
        if (!cached || cached.mtimeMs !== stat.mtimeMs) {
          const raw = fs.readFileSync(fullPath);
          const gzipped = zlib.gzipSync(raw, { level: 6 });
          cached = { mtimeMs: stat.mtimeMs, raw, gzipped, contentType: getAssetMimeType(fullPath) };
          gzipAssetCache.set(fullPath, cached);
        }
        res.setHeader('Content-Type', cached.contentType);
        const acceptEncoding = String(req.headers['accept-encoding'] || '');
        if (acceptEncoding.includes('gzip')) {
          res.setHeader('Content-Encoding', 'gzip');
          res.setHeader('Vary', 'Accept-Encoding');
          res.send(cached.gzipped);
        } else {
          res.send(cached.raw);
        }
      } catch (err) {
        console.error('Błąd serwowania zasobu /assets:', err);
        res.status(500).end();
      }
    });

    app.get(/\/dokumentacja-wzorce\/([^/?#]+)$/, (req, res, next) => {
      const safeFile = path.basename(decodeURIComponent(req.params[0] || ''));
      const fullPath = path.resolve(distDir, 'dokumentacja-wzorce', safeFile);
      if (safeFile && fs.existsSync(fullPath)) {
        res.setHeader('Cache-Control', 'public, max-age=86400');
        res.sendFile(fullPath);
        return;
      }
      next();
    });

    app.get('/', sendIndexWithWorkspace);
    app.use(
      express.static(distDir, {
        index: false,
        setHeaders: (res, filePath) => {
          if (/\.(bin|png|jpg|jpeg|webp|ico)$/i.test(filePath)) {
            res.setHeader('Cache-Control', 'public, max-age=86400');
          }
        },
      })
    );
    app.get('*', sendIndexWithWorkspace);

    app.listen(PORT, '0.0.0.0', () => {
      console.log(
        `🌌 Serwer Modelu Ziemi (${inlineHtmlBundle ? 'paczka jednolita' : 'paczka szybka + automat zmian'}) działa na http://localhost:${PORT}`
      );
    });

    // Automatyczny czujnik zmian w kodzie: przebudowuje dist/ w tle bez zamykania okna serwera i sam odświeża przeglądarkę
    if (fs.existsSync(path.join(__dirname, 'src'))) {
      const getLatestCodeMtimeMsAsync = async (rootDir: string): Promise<number> => {
        let latest = 0;
        const statFile = async (absPath: string) => {
          try {
            const st = await fs.promises.stat(absPath);
            if (st.mtimeMs > latest) latest = st.mtimeMs;
          } catch {
            // Pomijamy chwilowo niedostępny plik
          }
        };
        const walkDir = async (dirAbs: string) => {
          let entries: fs.Dirent[] = [];
          try {
            entries = await fs.promises.readdir(dirAbs, { withFileTypes: true });
          } catch {
            return;
          }
          for (const entry of entries) {
            if (
              entry.name === 'node_modules' ||
              entry.name === 'dist' ||
              entry.name === '.git'
            ) {
              continue;
            }
            const nextAbs = path.join(dirAbs, entry.name);
            if (entry.isDirectory()) {
              await walkDir(nextAbs);
            } else if (entry.isFile()) {
              await statFile(nextAbs);
            }
          }
        };

        for (const rootFile of ['index.html', 'vite.config.ts', 'package.json']) {
          await statFile(path.join(rootDir, rootFile));
        }
        await walkDir(path.join(rootDir, 'src'));
        return latest;
      };

      let lastBuiltCodeMtimeMs = await getLatestCodeMtimeMsAsync(__dirname);
      let lastFailedCodeMtimeMs = 0;
      let autoBuildRunning = false;
      let checkTimer: ReturnType<typeof setTimeout> | null = null;

      const scheduleAutoBuildCheck = (delayMs = 900) => {
        if (checkTimer) clearTimeout(checkTimer);
        checkTimer = setTimeout(() => {
          checkTimer = null;
          void runAutoBuildCheck();
        }, delayMs);
      };

      const runAutoBuildCheck = async () => {
        if (autoBuildRunning) return;
        const latestMtime = await getLatestCodeMtimeMsAsync(__dirname);
        if (latestMtime <= lastBuiltCodeMtimeMs + 50) return;
        if (lastFailedCodeMtimeMs > 0 && Math.abs(latestMtime - lastFailedCodeMtimeMs) <= 50) {
          return;
        }
        // Czekamy chwilę ciszy po zapisie, aby wieloplikowe poprawki zdążyły się zapisać w całości
        const ageMs = Date.now() - latestMtime;
        if (ageMs >= 0 && ageMs < 1500) {
          scheduleAutoBuildCheck(1500 - ageMs + 120);
          return;
        }

        autoBuildRunning = true;
        const targetMtime = latestMtime;
        const prevSkipFlag = process.env.SKIP_SOURCE_BUNDLE_EMIT;
        process.env.SKIP_SOURCE_BUNDLE_EMIT = '1';
        console.log('🔄 Wykryto zmiany w kodzie — trwa automatyczna przebudowa paczki dist/ w tle...');
        try {
          const { build } = await import('vite');
          await build({
            root: __dirname,
            logLevel: 'warn',
            build: {
              emptyOutDir: false,
              copyPublicDir: false,
            },
          });

          const postMtime = await getLatestCodeMtimeMsAsync(__dirname);
          lastBuiltCodeMtimeMs = Math.max(lastBuiltCodeMtimeMs, targetMtime);
          lastFailedCodeMtimeMs = 0;
          cachedBaseTemplate = null;
          cachedProdResponse = null;
          gzipAssetCache.clear();

          if (postMtime > targetMtime + 50) {
            // W trakcie budowania zapisano kolejny plik — dogrywamy go przed odświeżeniem przeglądarki
            autoBuildRunning = false;
            scheduleAutoBuildCheck(600);
            return;
          }

          lastBuiltCodeMtimeMs = Math.max(lastBuiltCodeMtimeMs, postMtime);
          console.log('✅ Przebudowano paczkę dist/ — automatyczne odświeżanie otwartej karty w przeglądarce.');
          broadcastWorkspacePatch({
            clientId: 'server-autobuild',
            reloadBuild: true,
            updatedAt: Date.now(),
          });
        } catch (err: any) {
          lastFailedCodeMtimeMs = targetMtime;
          console.warn(
            '⏳ Wstrzymano podmianę paczki (trwa edycja powiązanych plików):',
            err?.message || err
          );
        } finally {
          if (prevSkipFlag === undefined) {
            delete process.env.SKIP_SOURCE_BUNDLE_EMIT;
          } else {
            process.env.SKIP_SOURCE_BUNDLE_EMIT = prevSkipFlag;
          }
          autoBuildRunning = false;
        }
      };

      try {
        fs.watch(path.join(__dirname, 'src'), { recursive: true }, () => {
          scheduleAutoBuildCheck(950);
        });
      } catch {
        // Na dyskach wirtualnych bez powiadomień systemowych działa poniższe lekkie sprawdzanie co 3 sekundy
      }

      setInterval(() => {
        if (!autoBuildRunning && !checkTimer) {
          void runAutoBuildCheck();
        }
      }, 3000);
    }
  } else {
    const http = await import('node:http');
    const httpServer = http.createServer(app);
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        allowedHosts: true,
        hmr: process.env.DISABLE_HMR === 'true' ? false : { server: httpServer },
      },
      appType: 'custom',
    });

    app.use(vite.middlewares);

    app.get('*', async (req, res, next) => {
      try {
        const templatePath = path.resolve(__dirname, 'index.html');
        const rawTemplate = fs.readFileSync(templatePath, 'utf-8');
        const transformed = await vite.transformIndexHtml(req.originalUrl, rawTemplate);
        const html = injectWorkspaceBootScript(transformed);
        res.setHeader('Cache-Control', 'no-store');
        res.status(200).type('html').send(html);
      } catch (err) {
        next(err);
      }
    });

    httpServer.listen(PORT, '0.0.0.0', () => {
      console.log(`🌌 Kosmogram Server uruchomiony na http://0.0.0.0:${PORT}`);
    });
  }
}

startServer().catch((err) => {
  console.error('❌ Nie udało się uruchomić serwera:', err);
  process.exitCode = 1;
});
