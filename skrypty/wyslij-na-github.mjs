#!/usr/bin/env node
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DEFAULT_APP_ROOT = path.resolve(__dirname, '..');

export const DEFAULT_GITHUB_REPO_URL =
  process.env.GITHUB_REPO_URL || 'https://github.com/ninurtapl-hub/MODEL-ASTROLOGICZNY.git';
export const DEFAULT_GITHUB_BRANCH = process.env.GITHUB_BRANCH || 'main';

function znajdzPolecenieGit() {
  const kandydaci = [
    'git',
    'C:\\Program Files\\Git\\cmd\\git.exe',
    'C:\\Program Files (x86)\\Git\\cmd\\git.exe',
  ];
  for (const bin of kandydaci) {
    if (bin !== 'git' && !fs.existsSync(bin)) continue;
    const res = spawnSync(bin, ['--version'], {
      encoding: 'utf8',
      windowsHide: true,
    });
    if (!res.error && res.status === 0) {
      return bin;
    }
  }
  return null;
}

function zbudujDomyslnyOpisZapisu() {
  const teraz = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  const data = `${teraz.getFullYear()}-${pad(teraz.getMonth() + 1)}-${pad(teraz.getDate())}`;
  const czas = `${pad(teraz.getHours())}:${pad(teraz.getMinutes())}`;
  return `Aktualizacja aplikacji Model Ziemi (${data} ${czas})`;
}

function uruchomGit(gitBin, args, options = {}) {
  const { interactive = false, cwd = DEFAULT_APP_ROOT } = options;
  const env = {
    ...process.env,
    ...(interactive ? {} : { GIT_TERMINAL_PROMPT: '0' }),
  };
  const res = spawnSync(gitBin, args, {
    cwd,
    env,
    encoding: 'utf8',
    maxBuffer: 32 * 1024 * 1024,
    windowsHide: !interactive,
  });
  return {
    ok: !res.error && res.status === 0,
    status: res.status ?? 1,
    stdout: String(res.stdout || '').trim(),
    stderr: String(res.stderr || '').trim(),
    error: res.error ? String(res.error.message || res.error) : '',
  };
}

/**
 * Wysyła bieżący stan katalogu aplikacji na GitHub z zachowaniem pełnej historii gałęzi `main`.
 * Baza `.git` jest przechowywana na lokalnym dysku systemowym (%LOCALAPPDATA%), dzięki czemu
 * nie zaśmieca wirtualnego Dysku Google G: i nie powoduje blokad synchronizacji.
 */
export async function pushWorkspaceToGitHub(options = {}) {
  const rootDir = path.resolve(options.rootDir || DEFAULT_APP_ROOT);
  const repoUrl = String(options.repoUrl || DEFAULT_GITHUB_REPO_URL).trim();
  const branch = String(options.branch || DEFAULT_GITHUB_BRANCH).trim() || 'main';
  const interactive = Boolean(options.interactive);
  const log = typeof options.onProgress === 'function' ? options.onProgress : () => {};

  const gitBin = znajdzPolecenieGit();
  if (!gitBin) {
    throw new Error(
      'Nie znaleziono programu Git w systemie. Zainstaluj Git dla Windows (git-scm.com) i spróbuj ponownie.'
    );
  }

  const localBase = process.env.LOCALAPPDATA || os.tmpdir();
  const cacheRoot = path.join(localBase, 'ModelAstrologicznyGit');
  const gitDir = path.join(cacheRoot, '.git');

  const commonFlags = [
    '-c',
    'safe.directory=*',
    '-c',
    'core.longpaths=true',
    '-c',
    'core.quotepath=false',
  ];
  const gitOnly = (extra) => [...commonFlags, `--git-dir=${gitDir}`, ...extra];
  const gitWork = (extra) => [
    ...commonFlags,
    `--git-dir=${gitDir}`,
    `--work-tree=${rootDir}`,
    ...extra,
  ];

  // 1. Inicjalizacja lokalnej bazy .git poza Dyskiem Google
  if (!fs.existsSync(path.join(gitDir, 'HEAD'))) {
    log('Przygotowywanie lokalnej bazy Gita na dysku systemowym...');
    fs.mkdirSync(cacheRoot, { recursive: true });
    const initRes = uruchomGit(gitBin, [...commonFlags, 'init', cacheRoot], {
      cwd: cacheRoot,
      interactive,
    });
    if (!initRes.ok) {
      throw new Error(initRes.stderr || initRes.error || 'Nie udało się utworzyć lokalnej bazy Gita.');
    }
  }

  uruchomGit(gitBin, gitOnly(['config', 'core.bare', 'false']), { cwd: cacheRoot });
  uruchomGit(gitBin, gitOnly(['config', 'core.autocrlf', 'false']), { cwd: cacheRoot });

  // 2. Podpięcie zdalnego repozytorium GitHub
  const existingRemote = uruchomGit(gitBin, gitOnly(['remote', 'get-url', 'origin']), {
    cwd: cacheRoot,
  });
  if (!existingRemote.ok) {
    const addRes = uruchomGit(gitBin, gitOnly(['remote', 'add', 'origin', repoUrl]), {
      cwd: cacheRoot,
    });
    if (!addRes.ok) {
      throw new Error(addRes.stderr || 'Nie udało się ustawić adresu repozytorium GitHub.');
    }
  } else if (existingRemote.stdout !== repoUrl) {
    uruchomGit(gitBin, gitOnly(['remote', 'set-url', 'origin', repoUrl]), { cwd: cacheRoot });
  }

  // 3. Dane autora (jeśli brak globalnej konfiguracji Gita)
  const authorName = uruchomGit(gitBin, gitOnly(['config', 'user.name']), { cwd: cacheRoot });
  if (!authorName.ok || !authorName.stdout) {
    uruchomGit(gitBin, gitOnly(['config', 'user.name', 'ninurtapl-hub']), { cwd: cacheRoot });
  }
  const authorEmail = uruchomGit(gitBin, gitOnly(['config', 'user.email']), { cwd: cacheRoot });
  if (!authorEmail.ok || !authorEmail.stdout) {
    uruchomGit(
      gitBin,
      gitOnly(['config', 'user.email', 'ninurtapl-hub@users.noreply.github.com']),
      { cwd: cacheRoot }
    );
  }

  // 4. Pobranie aktualnej historii gałęzi main bez dotykania plików na dysku G:
  log(`Pobieranie historii gałęzi ${branch} z GitHuba...`);
  const fetchRes = uruchomGit(gitBin, gitOnly(['fetch', 'origin', branch]), {
    cwd: cacheRoot,
    interactive,
  });

  if (fetchRes.ok) {
    uruchomGit(gitBin, gitOnly(['update-ref', `refs/heads/${branch}`, 'FETCH_HEAD']), {
      cwd: cacheRoot,
    });
    uruchomGit(gitBin, gitOnly(['symbolic-ref', 'HEAD', `refs/heads/${branch}`]), {
      cwd: cacheRoot,
    });
    const resetRes = uruchomGit(gitBin, gitWork(['reset', '--mixed', 'FETCH_HEAD']), {
      cwd: rootDir,
    });
    if (!resetRes.ok) {
      throw new Error(
        resetRes.stderr || 'Nie udało się zsynchronizować indeksu z historią gałęzi na GitHubie.'
      );
    }
  } else {
    const combinedErr = `${fetchRes.stderr} ${fetchRes.stdout}`.toLowerCase();
    const isMissingRemoteBranch =
      combinedErr.includes("couldn't find remote ref") ||
      combinedErr.includes('could not find remote ref');
    if (isMissingRemoteBranch) {
      uruchomGit(gitBin, gitOnly(['symbolic-ref', 'HEAD', `refs/heads/${branch}`]), {
        cwd: cacheRoot,
      });
    } else {
      throw new Error(
        fetchRes.stderr ||
          fetchRes.error ||
          'Nie udało się połączyć z GitHubem. Sprawdź połączenie z internetem i logowanie do GitHuba.'
      );
    }
  }

  // 5. Zindeksowanie aktualnego stanu plików (z poszanowaniem .gitignore oraz twardym wykluczeniem node_modules i dist)
  log('Skanowanie zmian w plikach aplikacji...');
  const addRes = uruchomGit(gitBin, gitWork(['add', '-A']), { cwd: rootDir });
  if (!addRes.ok) {
    throw new Error(addRes.stderr || addRes.error || 'Nie udało się przygotować plików do wysyłki.');
  }

  // Dodatkowa blokada ciężkich folderów
  uruchomGit(gitBin, gitWork(['reset', '-q', 'HEAD', '--', 'node_modules', 'dist']), {
    cwd: rootDir,
  });

  const statusRes = uruchomGit(gitBin, gitWork(['status', '--porcelain']), { cwd: rootDir });
  if (!statusRes.ok) {
    throw new Error(statusRes.stderr || 'Nie udało się odczytać listy zmienionych plików.');
  }

  const changedLines = statusRes.stdout
    ? statusRes.stdout.split(/\r?\n/).filter((line) => line.trim().length > 0)
    : [];

  if (changedLines.length === 0) {
    return {
      ok: true,
      upToDate: true,
      changedCount: 0,
      branch,
      repoUrl,
      message: 'Brak nowych zmian — repozytorium na GitHubie jest już aktualne.',
    };
  }

  const rawMsg = typeof options.message === 'string' ? options.message.trim() : '';
  const commitMessage = rawMsg || zbudujDomyslnyOpisZapisu();

  log(`Zapisywanie ${changedLines.length} zmian i wysyłanie na GitHub...`);
  const commitRes = uruchomGit(gitBin, gitWork(['commit', '-m', commitMessage]), {
    cwd: rootDir,
  });
  if (!commitRes.ok) {
    throw new Error(
      commitRes.stderr || commitRes.stdout || 'Nie udało się utworzyć zapisu (commitu) Gita.'
    );
  }

  const hashRes = uruchomGit(gitBin, gitOnly(['rev-parse', '--short', 'HEAD']), {
    cwd: cacheRoot,
  });
  const commitHash = hashRes.ok ? hashRes.stdout : '';

  const pushRes = uruchomGit(gitBin, gitOnly(['push', 'origin', `HEAD:${branch}`]), {
    cwd: cacheRoot,
    interactive,
  });
  if (!pushRes.ok) {
    throw new Error(
      pushRes.stderr ||
        pushRes.stdout ||
        'Nie udało się wysłać zmian na GitHub. Jeśli to pierwsza wysyłka na tym komputerze, uruchom Wyslij_Na_GitHub.bat, aby zalogować się do GitHuba.'
    );
  }

  return {
    ok: true,
    upToDate: false,
    commitHash,
    commitMessage,
    changedCount: changedLines.length,
    branch,
    repoUrl,
    message: `Wysłano na GitHub (${branch}): ${commitHash || 'gotowe'} · ${changedLines.length} zmienionych plików.`,
  };
}

// Uruchomienie bezpośrednie z konsoli / pliku .bat
const isDirectRun =
  process.argv[1] && path.resolve(process.argv[1]) === path.resolve(__filename);

if (isDirectRun) {
  const userMsg = process.argv.slice(2).join(' ').trim();
  pushWorkspaceToGitHub({
    rootDir: DEFAULT_APP_ROOT,
    message: userMsg,
    interactive: true,
    onProgress: (step) => console.log(`  → ${step}`),
  })
    .then((result) => {
      console.log('');
      console.log(`✅ ${result.message}`);
      if (result.commitMessage) {
        console.log(`   Opis: ${result.commitMessage}`);
      }
      console.log(`   Repozytorium: ${result.repoUrl}`);
      process.exit(0);
    })
    .catch((err) => {
      console.error('');
      console.error(`❌ Błąd wysyłki na GitHub: ${err instanceof Error ? err.message : String(err)}`);
      process.exit(1);
    });
}
