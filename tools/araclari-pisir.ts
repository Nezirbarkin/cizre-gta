/*
 * Trafikte, yarışta ve güvenlikte görülen araçların sadeleştirilmiş modellerini üretip public/modeller/araclar.bin dosyasına yazar.
 * Araç modelleri (src/arac/kaporta.ts, ikiTekerVeTraktor.ts, tekerModeli.ts) değişince yeniden çalıştırılır:
 *   npx rolldown tools/araclari-pisir.ts --platform node --format esm --file node_modules/.gecici-cikti.mjs
 *   node node_modules/.gecici-cikti.mjs
 */
import { writeFileSync } from 'node:fs';
import { ARACLAR, type AracAdi } from '../src/arac/arac';
import { pisir, topluUret, type TopluModeller } from '../src/arac/topluVeri';
import { sadelestiriciHazir } from '../src/grafik/sadelestir';

await sadelestiriciHazir;
const m = {} as TopluModeller;
for (const ad of Object.keys(ARACLAR) as AracAdi[]) {
  m[ad] = topluUret(ad);
  console.log(ad.padEnd(11), 'yakın', m[ad].yakin.index!.count / 3, 'uzak', m[ad].uzak.index!.count / 3, 'üçgen');
}
const b = pisir(m);
writeFileSync('public/modeller/araclar.bin', b);
console.log((b.length / 1024).toFixed(0), 'KB');
