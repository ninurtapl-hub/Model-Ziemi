import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'node:url';
import {defineConfig, type Plugin} from 'vite';
import {
  buildChunkedSourceManifest,
  collectProjectSourceBundle,
  formatSourceBundleAsHtmlDoc,
  formatSourceBundleAsPlainTxt,
} from './pakietZrodlowyWezla.ts';

const KATALOG_GLOWNY =
  import.meta.dirname ?? path.dirname(fileURLToPath(import.meta.url));

function emitFullSourceBundlePlugin(rootDir: string): Plugin {
  return {
    name: 'emit-full-source-bundle',
    apply: 'build',
    closeBundle() {
      if (process.env.SKIP_SOURCE_BUNDLE_EMIT === '1') return;
      const bundle = collectProjectSourceBundle(rootDir);
      if (bundle.files.length === 0) return;

      const distDir = path.resolve(rootDir, 'dist');
      fs.mkdirSync(distDir, {recursive: true});

      const txt = formatSourceBundleAsPlainTxt(bundle);
      fs.writeFileSync(path.join(distDir, 'pelny-kod-aplikacji.txt'), txt, 'utf8');
      fs.writeFileSync(
        path.join(distDir, 'pelny-kod-aplikacji.json'),
        JSON.stringify(bundle, null, 2),
        'utf8'
      );
      fs.writeFileSync(
        path.join(distDir, 'pelny-kod-aplikacji.html'),
        formatSourceBundleAsHtmlDoc(bundle),
        'utf8'
      );

      // Paczki podzielone <= 900 KB (pełny kod oraz paczka pod Deep Research z indeksem RAG)
      const fullManifest = buildChunkedSourceManifest(bundle, 'full');
      fs.writeFileSync(
        path.join(distDir, 'pelny-kod-paczki.json'),
        JSON.stringify(fullManifest),
        'utf8'
      );
      for (const part of fullManifest.parts) {
        fs.writeFileSync(path.join(distDir, part.fileName), part.content, 'utf8');
      }

      const drManifest = buildChunkedSourceManifest(bundle, 'dr');
      fs.writeFileSync(
        path.join(distDir, 'kod-deep-research-paczki.json'),
        JSON.stringify(drManifest),
        'utf8'
      );
      for (const part of drManifest.parts) {
        fs.writeFileSync(path.join(distDir, part.fileName), part.content, 'utf8');
      }
    },
  };
}

export default defineConfig(() => {
  return {
    base: './',
    plugins: [react(), tailwindcss(), emitFullSourceBundlePlugin(KATALOG_GLOWNY)],
    resolve: {
      alias: {
        '@': path.resolve(KATALOG_GLOWNY, '.'),
      },
    },
    build: {
      rolldownOptions: {
        output: {
          codeSplitting: {
            groups: [
              { name: 'vendor-three', test: /[\\/]node_modules[\\/]three[\\/]/, priority: 30 },
              { name: 'vendor-react', test: /[\\/]node_modules[\\/](react|react-dom|scheduler)[\\/]/, priority: 25 },
              { name: 'vendor-astro-geo', test: /[\\/]node_modules[\\/](astronomy-engine|world-atlas|topojson-client)[\\/]/, priority: 20 },
              { name: 'vendor-ui', test: /[\\/]node_modules[\\/]/, priority: 10 },
            ],
          },
        },
      },
    },
    server: {
      allowedHosts: true as const,
      // Odświeżanie na żywo można wyłączyć zmienną środowiskową DISABLE_HMR.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Wyłączenie obserwatora plików przy DISABLE_HMR=true oszczędza procesor podczas edycji.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
    preview: {
      allowedHosts: true as const,
    },
  };
});
