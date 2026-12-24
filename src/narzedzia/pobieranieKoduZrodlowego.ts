export interface SourceBundlePartItem {
  partNumber: number;
  totalParts: number;
  fileName: string;
  byteLength: number;
  fileCount: number;
  content: string;
}

export interface SourcePartsManifest {
  totalFiles: number;
  parts: SourceBundlePartItem[];
}

export function triggerTextBlobDownload(
  fileName: string,
  content: string,
  mimeType: string
): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  window.setTimeout(() => {
    if (a.parentNode) {
      a.parentNode.removeChild(a);
    }
    URL.revokeObjectURL(url);
  }, 60000);
}

export async function fetchSourcePartsManifest(
  mode: 'dr' | 'full'
): Promise<SourcePartsManifest | null> {
  const fallbackStatic =
    mode === 'dr' ? '/kod-deep-research-paczki.json' : '/pelny-kod-paczki.json';
  const ts = Date.now();
  const urls = [`/api/source-code-parts?mode=${mode}&t=${ts}`, `${fallbackStatic}?t=${ts}`];

  for (const u of urls) {
    try {
      const resp = await fetch(u, { cache: 'no-store' });
      if (!resp.ok) continue;
      const json = await resp.json();
      if (json && Array.isArray(json.parts) && json.parts.length > 0) {
        return json as SourcePartsManifest;
      }
    } catch {
      // Próbuj kolejny adres
    }
  }
  return null;
}

export async function downloadChunkedSourceParts(
  mode: 'dr' | 'full',
  onProgress?: (msg: string) => void,
  singlePartNumber?: number
): Promise<{ ok: boolean; count: number }> {
  onProgress?.(mode === 'dr' ? 'DR...' : 'Kod...');
  const manifest = await fetchSourcePartsManifest(mode);
  if (!manifest || manifest.parts.length === 0) {
    return { ok: false, count: 0 };
  }

  const targetParts =
    singlePartNumber !== undefined
      ? manifest.parts.filter((p) => p.partNumber === singlePartNumber)
      : manifest.parts;

  for (let i = 0; i < targetParts.length; i++) {
    const p = targetParts[i];
    onProgress?.(`${p.partNumber}/${p.totalParts}`);
    triggerTextBlobDownload(p.fileName, p.content, 'text/plain;charset=utf-8');
    if (i < targetParts.length - 1) {
      await new Promise((resolve) => window.setTimeout(resolve, 420));
    }
  }

  return { ok: targetParts.length > 0, count: targetParts.length };
}

export const MAX_DR_CHARS_PER_FILE = 840_000;

export async function downloadModuleTxtUnderLimit(
  target: string,
  onProgress?: (msg: string) => void
): Promise<{ ok: boolean; count: number; error?: string }> {
  onProgress?.('Pobieranie...');
  try {
    const resp = await fetch(`/api/modules/txt?target=${encodeURIComponent(target)}&t=${Date.now()}`, {
      cache: 'no-store',
    });
    if (!resp.ok) {
      const errTxt = await resp.text().catch(() => '');
      return { ok: false, count: 0, error: errTxt || `Błąd (${resp.status})` };
    }
    const rawText = await resp.text();
    if (!rawText.trim()) {
      return { ok: false, count: 0, error: 'Pusta paczka tekstowa' };
    }

    if (rawText.length <= MAX_DR_CHARS_PER_FILE) {
      triggerTextBlobDownload(`kod-modulu-${target}.txt`, rawText, 'text/plain;charset=utf-8');
      return { ok: true, count: 1 };
    }

    // Podział na pełnych granicach plików (=== PLIK: ... ===), aby każda część miała < 850 000 znaków
    const marker = '\n=== PLIK: ';
    const firstIdx = rawText.indexOf(marker);
    const bodyStart = firstIdx >= 0 ? firstIdx + 1 : 0;
    const rawSegments = rawText.slice(bodyStart).split('\n=== PLIK: ');
    const fileBlocks = rawSegments
      .map((seg, idx) => (idx === 0 ? seg : `=== PLIK: ${seg}`))
      .filter((s) => s.trim().length > 0);

    const headerReserveChars = 18_000;
    const maxBodyChars = Math.max(200_000, MAX_DR_CHARS_PER_FILE - headerReserveChars);

    const buckets: Array<{ blocks: string[]; paths: string[] }> = [];
    let currentBlocks: string[] = [];
    let currentPaths: string[] = [];
    let currentLen = 0;

    const extractPath = (block: string): string => {
      const m = block.match(/^=== PLIK:\s*([^\s(]+)/);
      return m ? m[1] : 'fragment';
    };

    for (const block of fileBlocks) {
      const sepLen = currentBlocks.length > 0 ? 2 : 0;
      if (currentBlocks.length > 0 && currentLen + sepLen + block.length > maxBodyChars) {
        buckets.push({ blocks: currentBlocks, paths: currentPaths });
        currentBlocks = [block];
        currentPaths = [extractPath(block)];
        currentLen = block.length;
      } else {
        currentBlocks.push(block);
        currentPaths.push(extractPath(block));
        currentLen += sepLen + block.length;
      }
    }
    if (currentBlocks.length > 0) {
      buckets.push({ blocks: currentBlocks, paths: currentPaths });
    }

    const totalParts = buckets.length;
    const globalMap = buckets
      .flatMap((b, i) => b.paths.map((p) => `  [CZĘŚĆ ${i + 1}/${totalParts}] ${p}`))
      .join('\n');

    for (let i = 0; i < totalParts; i++) {
      const partNum = i + 1;
      const b = buckets[i];
      const fileName = `kod-modulu-${target}-czesc-${partNum}-z-${totalParts}.txt`;
      const header = [
        `=== PACZKA TEKSTOWA MODUŁU: ${target} (CZĘŚĆ ${partNum} z ${totalParts} — LIMIT <= 840 000 ZNAKÓW) ===`,
        `Plik: ${fileName}`,
        `Plików w tej części: ${b.paths.length}`,
        ``,
        `--- SPIS PLIKÓW W TEJ CZĘŚCI ---`,
        b.paths.map((p) => `  * ${p}`).join('\n'),
        ``,
        `--- MAPA WSZYSTKICH CZĘŚCI (1..${totalParts}) ---`,
        globalMap,
        `=== POCZĄTEK KODU CZĘŚCI ${partNum}/${totalParts} ===`,
        ``,
      ].join('\n');

      const fullPart = header + b.blocks.join('\n\n');
      onProgress?.(`${partNum}/${totalParts}`);
      triggerTextBlobDownload(fileName, fullPart, 'text/plain;charset=utf-8');
      if (i < totalParts - 1) {
        await new Promise((resolve) => window.setTimeout(resolve, 420));
      }
    }

    return { ok: true, count: totalParts };
  } catch (err) {
    return {
      ok: false,
      count: 0,
      error: err instanceof Error ? err.message : 'Błąd pobierania',
    };
  }
}

export async function downloadFullSourceCode(
  format: 'txt' | 'json' | 'html'
): Promise<boolean> {
  const fileName =
    format === 'txt'
      ? 'pelny-kod-aplikacji.txt'
      : format === 'html'
        ? 'pelny-kod-aplikacji.html'
        : 'pelny-kod-aplikacji.json';
  const mimeType =
    format === 'txt'
      ? 'text/plain;charset=utf-8'
      : format === 'html'
        ? 'text/html;charset=utf-8'
        : 'application/json;charset=utf-8';

  const isValidBundleContent = (text: string): boolean => {
    if (!text || text.length < 10000) return false;
    const head = text.slice(0, 600).trimStart();
    if (format === 'txt') {
      return head.startsWith('=== FILE:') && text.includes('src/');
    }
    if (format === 'json') {
      return head.startsWith('{') && head.includes('"generatedAt"') && text.includes('"files"');
    }
    return head.includes('Pełny Kod Źródłowy Aplikacji') && text.includes('=== FILE:');
  };

  let payloadText = '';
  const ts = Date.now();
  const candidateUrls = [
    `/api/source-code?format=${format}&t=${ts}`,
    `/${fileName}?t=${ts}`,
  ];

  for (const candidateUrl of candidateUrls) {
    try {
      const resp = await fetch(candidateUrl, { cache: 'no-store' });
      if (!resp.ok) continue;
      const text = await resp.text();
      if (isValidBundleContent(text)) {
        payloadText = text;
        break;
      }
    } catch {
      // Spróbuj kolejny adres
    }
  }

  if (!payloadText) return false;
  triggerTextBlobDownload(fileName, payloadText, mimeType);
  return true;
}
