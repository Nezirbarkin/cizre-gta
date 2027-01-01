/*
 * Sitedeki oyunu dist klasörüyle karşılaştırır; yalnızca değişen dosyaları yukleme/guncelleme-1.zip, -2.zip … olarak paketler.
 * Bütün paketi yeniden yüklemekten hızlıdır; yavaş internette yükleme yarıda kopmaz. Hepsi gta klasörüne sırayla açılır, index.html en son parçadadır.
 * Çalıştırma: npm run paket, sonra node tools/guncelleme-paketi.mjs
 */
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { deflateRawSync } from 'node:zlib';

const SITE = 'https://cizreapp.com/gta/', EN_COK = 2.3e6, dosyalar = [], farkli = [], ulasilmadi = [];
const gez = (k) => { for (const ad of readdirSync(join('dist', k))) { const y = k ? `${k}/${ad}` : ad; if (statSync(join('dist', y)).isDirectory()) gez(y); else if (ad !== '.htaccess') dosyalar.push([y, 0]); } };
gez('');
const ozet = (b) => createHash('md5').update(b).digest('hex'), toplam = dosyalar.length;
const isle = async () => {
  while (dosyalar.length) {
    const [y, n] = dosyalar.pop();
    try {
      const r = await fetch(`${SITE}${y}?d=${Date.now()}`, { signal: AbortSignal.timeout(30000) });
      if (r.status >= 500) throw new Error(String(r.status));
      if (!r.ok || ozet(Buffer.from(await r.arrayBuffer())) !== ozet(readFileSync(join('dist', y)))) farkli.push(y);
    } catch { if (n < 3) dosyalar.unshift([y, n + 1]); else ulasilmadi.push(y); }
  }
};
await Promise.all(Array.from({ length: 6 }, isle));
console.log(`${toplam} dosyadan ${farkli.length} tanesi farklı ya da sitede yok, ${ulasilmadi.length} tanesine ulaşılamadı (pakete eklendi).`);
for (const ad of readdirSync('yukleme')) if (/^guncelleme-\d+\.zip$/.test(ad)) rmSync(join('yukleme', ad));
const parcalar = [], sirali = [...farkli, ...ulasilmadi].filter((y) => y !== 'index.html').map((y) => [y, deflateRawSync(readFileSync(join('dist', y))).length + 400]).sort((a, b) => b[1] - a[1]);
for (const [y, boy] of sirali) { let p = parcalar.find((q) => q.boy + boy < EN_COK); if (!p) parcalar.push((p = { boy: 0, liste: [] })); p.boy += boy; p.liste.push(y); }
if (farkli.includes('index.html') || ulasilmadi.includes('index.html')) { if (!parcalar.length) parcalar.push({ boy: 0, liste: [] }); parcalar.at(-1).liste.push('index.html'); }
const liste = join(tmpdir(), `guncelleme-${process.pid}.txt`);
parcalar.forEach((p, i) => {
  const zip = `yukleme/guncelleme-${i + 1}.zip`;
  writeFileSync(liste, p.liste.join('\n') + '\n');
  execFileSync('C:/Windows/System32/tar.exe', ['-a', '-c', '-f', zip, '-C', 'dist', '-T', liste]);
  console.log(zip, p.liste.length, 'dosya', (statSync(zip).size / 1e6).toFixed(1), 'MB');
});
rmSync(liste, { force: true });
if (!parcalar.length) console.log('Site güncel, yüklenecek dosya yok.');
