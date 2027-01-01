/*
 * dist klasörünün içindekileri sunucuya yüklenecek zip parçalarına böler: yukleme/tas-ve-toz-1.zip, -2.zip …
 * Her parça 9 MB'yi geçmez, çünkü bazı hosting panelleri 10 MB'den büyük dosya almaz. Bütün parçalar aynı klasöre açılır.
 * Çalıştırma: npm run paket
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { deflateRawSync } from 'node:zlib';

const KAYNAK = resolve('dist'), CIKTI = resolve('yukleme'), EN_COK = 9e6, dosyalar = [], parcalar = [];
const gez = (k) => { for (const ad of readdirSync(join(KAYNAK, k))) { const y = k ? `${k}/${ad}` : ad; if (statSync(join(KAYNAK, y)).isDirectory()) gez(y); else dosyalar.push([y, deflateRawSync(readFileSync(join(KAYNAK, y))).length + 400]); } };
gez('');
for (const [y, boy] of dosyalar.sort((a, b) => b[1] - a[1])) {
  let p = parcalar.find((q) => q.boy + boy < EN_COK);
  if (!p) parcalar.push((p = { boy: 0, liste: [] }));
  p.boy += boy; p.liste.push(y);
}
mkdirSync(CIKTI, { recursive: true });
for (const ad of readdirSync(CIKTI)) if (/^tas-ve-toz-\d+\.zip$/.test(ad)) rmSync(join(CIKTI, ad));
const gecici = mkdtempSync(join(tmpdir(), 'paket-'));
parcalar.forEach((p, i) => {
  const zip = join(CIKTI, `tas-ve-toz-${i + 1}.zip`), liste = join(gecici, 'liste.txt');
  writeFileSync(liste, p.liste.join('\n') + '\n');
  // Windows'un kendi tar'ı; yolları eğik çizgiyle yazar, Linux sunucuda klasörler doğru açılır.
  execFileSync('C:/Windows/System32/tar.exe', ['-a', '-c', '-f', zip, '-C', KAYNAK, '-T', liste]);
  console.log(`tas-ve-toz-${i + 1}.zip`, p.liste.length, 'dosya', (statSync(zip).size / 1e6).toFixed(1), 'MB');
});
rmSync(gecici, { recursive: true });
