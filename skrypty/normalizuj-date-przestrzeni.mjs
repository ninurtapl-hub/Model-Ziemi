import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// Docelowa data startowa aplikacji: 01.01.2000 12:00 czasu polskiego (CET = UTC+1)
export const DEFAULT_GITHUB_DATE_ISO = '2000-01-01T11:00:00.000Z';
export const DEFAULT_GITHUB_DATE_MS = Date.parse(DEFAULT_GITHUB_DATE_ISO);

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const workspaceStatePath = path.resolve(__dirname, '..', '.workspace-state.json');

export function normalizeWorkspaceStateDate(filePath = workspaceStatePath) {
  if (!fs.existsSync(filePath)) return false;

  const raw = fs.readFileSync(filePath, 'utf-8');
  const parsed = JSON.parse(raw);
  if (!parsed || typeof parsed !== 'object' || !parsed.storage || typeof parsed.storage !== 'object') {
    return false;
  }

  let changed = false;

  if (typeof parsed.storage.kosmogram_live_session_v1 === 'string') {
    try {
      const liveSession = JSON.parse(parsed.storage.kosmogram_live_session_v1);
      if (liveSession && typeof liveSession === 'object') {
        if (liveSession.dateIso !== DEFAULT_GITHUB_DATE_ISO) {
          liveSession.dateIso = DEFAULT_GITHUB_DATE_ISO;
          changed = true;
        }
        if (liveSession.isSimulating !== false) {
          liveSession.isSimulating = false;
          changed = true;
        }
        parsed.storage.kosmogram_live_session_v1 = JSON.stringify(liveSession);
      }
    } catch {
      // Pomijamy uszkodzony wpis sesji
    }
  }

  if (typeof parsed.storage.kosmogram_multi_chart_slots_v1 === 'string') {
    try {
      const slots = JSON.parse(parsed.storage.kosmogram_multi_chart_slots_v1);
      if (slots && typeof slots === 'object') {
        for (const slotKey of Object.keys(slots)) {
          const slot = slots[slotKey];
          if (slot && typeof slot === 'object' && slot.dateMs !== DEFAULT_GITHUB_DATE_MS) {
            slot.dateMs = DEFAULT_GITHUB_DATE_MS;
            changed = true;
          }
        }
        parsed.storage.kosmogram_multi_chart_slots_v1 = JSON.stringify(slots);
      }
    } catch {
      // Pomijamy uszkodzony wpis slotów
    }
  }

  if (changed) {
    fs.writeFileSync(filePath, `${JSON.stringify(parsed, null, 2)}\n`, 'utf-8');
  }
  return changed;
}

const isCliEntry = process.argv[1] && path.resolve(process.argv[1]) === __filename;
if (isCliEntry) {
  const changed = normalizeWorkspaceStateDate();
  if (changed) {
    console.log(`Znormalizowano datę startową w .workspace-state.json na ${DEFAULT_GITHUB_DATE_ISO} (01.01.2000 12:00 PL).`);
  }
}
