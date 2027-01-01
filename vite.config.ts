import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { defineConfig } from 'vite';

/** public klasöründeki her dosyanın içerik özeti; src/cekirdek/dosya.ts adreslerin sonuna ekler. */
const ozetler: Record<string, string> = {};
const gez = (k: string): void => {
  for (const ad of readdirSync(join('public', k))) {
    const y = k ? `${k}/${ad}` : ad;
    if (statSync(join('public', y)).isDirectory()) gez(y);
    else if (k) ozetler[y] = createHash('md5').update(readFileSync(join('public', y))).digest('hex').slice(0, 8);
  }
};
gez('');

export default defineConfig({
  base: './',
  define: { __DOSYA_OZETI__: JSON.stringify(ozetler) },
  server: { port: 5180, strictPort: true, host: '127.0.0.1' },
  preview: { port: 5181, strictPort: true, host: '127.0.0.1' },
  build: { target: 'es2022', chunkSizeWarningLimit: 6000 },
});
