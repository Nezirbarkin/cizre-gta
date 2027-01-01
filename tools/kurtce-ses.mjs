// Kürtçe sözleri ses dosyasına çevirir: src/metin/ku.json → public/konusma/ku/*.mp3
// Kullanım: node tools/kurtce-ses.mjs <araç klasörü> [anahtar parçası]
// Araç klasöründe "ortam" (piper-tts kurulu Python) ve "model" (model.onnx, model.onnx.json) bulunur.
// Model: https://huggingface.co/atenax/kurmanci-tts-piper (MIT). Mp3'e çevirmeyi Windows'un kendi kodlayıcısı yapar.
// Yalnızca sözü ya da sesi değişen dosyalar yeniden üretilir.
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

/** no: modeldeki ses; perde: incelik; sure: 1'den büyükse ağır konuşur. Sesler, modelin sayfasında en iyi çıkanlardandır. */
const SES = {
  halil: { no: 23, perde: 0.97, sure: 1.1 }, nazif: { no: 54, perde: 0.91, sure: 1.05 }, seydo: { no: 25, perde: 1.02, sure: 1.02 }, musa: { no: 25, perde: 0.92, sure: 0.95 },
  zelal: { no: 69, perde: 1.03, sure: 0.97 }, berivan: { no: 53, perde: 1.02, sure: 1.08 }, hacer: { no: 53, perde: 0.9, sure: 1.08 },
  cabbar: { no: 23, perde: 0.86, sure: 1.02 }, silan: { no: 69, perde: 0.95, sure: 1 },
  e: { no: 54, perde: 1, sure: 1 }, k: { no: 69, perde: 1, sure: 1 },
};
const arac = resolve(process.argv[2] ?? ''), parca = process.argv[3] ?? '', hedef = resolve('public/konusma/ku'), listeYolu = join(hedef, 'liste.json');
if (!existsSync(join(arac, 'model/model.onnx'))) { console.error('Araç klasörü bulunamadı.'); process.exit(1); }
/** src/ses/konusma.ts içindeki okunacak() ile aynı; ad söylenmez, çünkü oyuncu kendi adını yazar. */
const okunacak = (s) => s.replace(/\{ad\}/g, '').replace(/[“”]/g, '').replace(/…/g, ', ').replace(/\s+([,.!?;:])/g, '$1').replace(/^[\s,]+/, '').replace(/\s{2,}/g, ' ').trim();
const ku = JSON.parse(readFileSync('src/metin/ku.json', 'utf8')), eski = existsSync(listeYolu) ? JSON.parse(readFileSync(listeYolu, 'utf8')) : {}, liste = {}, isler = [];
for (const [anahtar, soz] of Object.entries(ku)) {
  const kisiler = anahtar.startsWith('sokak.') ? ['e', 'k'] : [/\.([a-z]+)\d*$/.exec(anahtar)[1]];
  for (const k of kisiler) {
    const ad = anahtar.replaceAll('.', '-') + (k.length === 1 ? `-${k}` : ''), ses = SES[k], metin = okunacak(soz), iz = Object.values(ses).join(' ');
    if (!ses) throw new Error(`Sesi seçilmemiş kişi: ${k}`);
    const e = eski[ad];
    liste[ad] = { metin, ses: iz, sn: e?.sn ?? 0 };
    if (ad.includes(parca) && (parca || e?.metin !== metin || e?.ses !== iz || !existsSync(join(hedef, `${ad}.mp3`)))) isler.push({ ad, metin, ...ses });
  }
}
console.log(`${Object.keys(liste).length} söz, ${isler.length} tanesi üretilecek`);
if (!isler.length) process.exit();
mkdirSync(hedef, { recursive: true });
const gecici = mkdtempSync(join(tmpdir(), 'kurtce-')), kos = (exe, a) => new Promise((tamam, hata) => { let y = ''; const p = spawn(exe, a, { env: { ...process.env, PYTHONIOENCODING: 'utf-8' } }); p.stdout.on('data', (d) => (y += d)); p.stderr.on('data', (d) => process.stderr.write(d)); p.on('close', (k) => (k ? hata(new Error(`${exe} ${k}`)) : tamam(y))); });
// İki işlem yan yana çalışır.
await Promise.all([0, 1].map(async (i) => {
  const l = isler.filter((_, n) => n % 2 === i); if (!l.length) return;
  writeFileSync(join(gecici, `is${i}.json`), JSON.stringify(l));
  const y = await kos(join(arac, 'ortam/Scripts/python.exe'), ['-I', '-X', 'utf8', '-W', 'ignore', resolve('tools/kurtce-ses.py'), join(arac, 'model'), join(gecici, `is${i}.json`), gecici]);
  for (const s of y.split('\n').filter((x) => x.startsWith('{'))) { const o = JSON.parse(s); liste[o.ad].sn = o.sn; if (o.not) console.log(o.ad, o.not); }
}));
console.log(await kos('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', resolve('tools/wav-mp3.ps1'), gecici]));
let top = 0;
for (const { ad } of isler) { const m = join(gecici, `${ad}.mp3`); if (!existsSync(m)) throw new Error(`Çevrilemedi: ${ad}`); writeFileSync(join(hedef, `${ad}.mp3`), readFileSync(m)); top += statSync(m).size; }
writeFileSync(listeYolu, `${JSON.stringify(liste, null, 1)}\n`);
console.log(`${isler.length} dosya, ${(top / 1e6).toFixed(2)} MB; geçici klasör ${gecici}`);
