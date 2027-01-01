/*
 * Gerçek yükseklik verisinden oyunun arazisini ve ufuktaki dağları üretir.
 *   npx rolldown tools/yukseklik-uret.ts --platform node --format esm --external sharp --file node_modules/.gecici-cikti.mjs
 *   node node_modules/.gecici-cikti.mjs <dem-12-X-Y.png karolarının klasörü> [dag]
 * Çıktı: src/veri/yukseklik.json, docs/YUKSEKLIKLER.md; 'dag' yazılırsa public/manzara/daglar.bin ve daglar.webp de.
 * Kaynak: AWS Terrain Tiles (Mapzen "terrarium", yakınlık 12, yaklaşık 30 m aralık; Cizre'de NASA SRTM verisi).
 * Yolların ya da kıyının yeri değişince yeniden çalıştırılır, ardından testler.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import sharp from 'sharp';
import { MeshoptSimplifier } from 'three/examples/jsm/libs/meshopt_simplifier.module.js';
import { Hat, icinde, type N2 } from '../src/dunya/geo2';
import { ACIK_ALANLAR, KALE_ALANI, KAVSAKLAR, kiyiUzakligi, KOPRU, MEYDAN, SAG_KIYI, SEYIR, SIMGELER, SOL_KIYI, YOLLAR, type Yol } from '../src/dunya/harita';
import { DATUM, DUSEY_OLCEK, gercekRakim } from '../src/dunya/yukseklik';

const KLASOR = process.argv[2], Z = 12, X0 = 2524, X1 = 2531, Y0 = 1585, Y1 = 1593, W = (X1 - X0 + 1) * 256, H = (Y1 - Y0 + 1) * 256;
const dem = new Float32Array(W * H);
await Promise.all(Array.from({ length: (X1 - X0 + 1) * (Y1 - Y0 + 1) }, async (_, n) => {
  const kx = n % (X1 - X0 + 1), ky = Math.floor(n / (X1 - X0 + 1));
  const { data, info } = await sharp(readFileSync(`${KLASOR}/dem-12-${X0 + kx}-${Y0 + ky}.png`)).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  for (let j = 0; j < 256; j++) for (let i = 0; i < 256; i++) { const k = (j * 256 + i) * info.channels; dem[(ky * 256 + j) * W + kx * 256 + i] = data[k] * 256 + data[k + 1] + data[k + 2] / 256 - 32768; }
}));

// Oyun koordinatı -> enlem, boylam (tools/harita-uret.mjs içindeki çevirmenin tersi)
const KX = 111320 * Math.cos((37.325 * Math.PI) / 180), KZ = 110574;
/** Gerçek rakım (metre), oyun koordinatında. */
function rakim(x: number, z: number): number {
  const lat = 37.325 - ((z + 125) / 0.6 - 235) / KZ, lon = 42.19 + ((x + 3) / 0.6 - 20) / KX;
  const u = Math.min(W - 1.001, Math.max(0, ((lon + 180) / 360) * 2 ** Z * 256 - 0.5 - X0 * 256)), v = Math.min(H - 1.001, Math.max(0, (1 - Math.asinh(Math.tan((lat * Math.PI) / 180)) / Math.PI) * 2 ** (Z - 1) * 256 - 0.5 - Y0 * 256));
  const i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, k = j * W + i;
  return (dem[k] * (1 - a) + dem[k + 1] * a) * (1 - b) + (dem[k + W] * (1 - a) + dem[k + W + 1] * a) * b;
}
const CEKIRDEK: [number, number, number][] = [];
for (let i = -4; i <= 4; i++) for (let j = -4; j <= 4; j++) { const q = (i * i + j * j) / 4; if (q <= 4.2) CEKIRDEK.push([i / 2, j / 2, Math.exp(-q / 2)]); }
/** Çevresiyle ortalaması alınmış oyun yüksekliği; uydu ölçümündeki çatı ve ağaç pürüzünü giderir. */
function duzgun(x: number, z: number, s: number): number {
  let t = 0, a = 0;
  for (const [i, j, g] of CEKIRDEK) { t += g * rakim(x + i * s, z + j * s); a += g; }
  return (t / a - DATUM) * DUSEY_OLCEK;
}
const sol = new Hat(SOL_KIYI), sag = new Hat(SAG_KIYI);
/** Kıyıya gerçek uzaklık; oyundaki kiyiUzakligi 40 metreden ötesini ayırt etmez. */
function kiyiyaYol(x: number, z: number): { d: number; sol: boolean } {
  const k = kiyiUzakligi(x, z);
  return x < 60 || k.d < 38 ? k : { d: Math.min(sol.enYakin(x, z).d, sag.enYakin(x, z).d), sol: k.sol };
}
const adim = (a: number, b: number, x: number): number => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// — Yakın ızgara
const A = 10, GX = -580, GZ = -920, NX = 161, NZ = 164, N = NX * NZ;
const uzakG = { A: 80, X: -2400, Z: -2800, NX: 66, NZ: 67 };
const X = (k: number): number => GX + (k % NX) * A, Zk = (k: number): number => GZ + Math.floor(k / NX) * A;
let F = new Float32Array(N);
/** Değişmeyecek köşeler: nehir, köprü başları ve düz kurulmuş yapıların altı. */
const sabit = new Uint8Array(N), kiyi = new Float32Array(N), dogu = new Uint8Array(N);
const kopruBasi: N2[] = [[303.5, -118.1], [467.1, -227.7]];
for (let k = 0; k < N; k++) {
  const x = X(k), z = Zk(k), { d, sol } = kiyiyaYol(x, z);
  kiyi[k] = d; dogu[k] = sol ? 0 : 1;
  const ham = duzgun(x, z, sol ? 20 : 8);
  // Eksi yükseklik (nehir düzlüğü) kıyı düzeyine yumuşakça oturur.
  let y = ham > 1.5 ? ham : 1.5 * Math.exp((ham - 1.5) / 1.5);
  y *= adim(13, 55, d);
  for (const [a, b] of kopruBasi) y *= adim(12, 48, Math.hypot(x - a, z - b));
  if (d < 13 + A * 0.75 || kopruBasi.some(([a, b]) => Math.hypot(x - a, z - b) < 15) || KOPRU.hat.yakin(x, z, 9)) { y = 0; sabit[k] = 1; }
  F[k] = y;
}
const oku = (x: number, z: number): number => {
  const a = Math.min(NX - 1.001, Math.max(0, (x - GX) / A)), b = Math.min(NZ - 1.001, Math.max(0, (z - GZ) / A)), i = Math.floor(a), j = Math.floor(b), u = a - i, v = b - j, k = j * NX + i;
  return u > v ? F[k] + u * (F[k + 1] - F[k]) + v * (F[k + NX + 1] - F[k + 1]) : F[k] + v * (F[k + NX] - F[k]) + u * (F[k + NX + 1] - F[k + NX]);
};
const kenar = (k: number): boolean => k % NX === 0 || k % NX === NX - 1 || k < NX || k >= N - NX;
/** Sabit olmayan köşeleri komşularına yaklaştırır. */
const yumusat = (tur: number, oran: number, kosul: (k: number) => number = () => 1): void => {
  for (let t = 0; t < tur; t++) { const Y = F.slice(); for (let k = 0; k < N; k++) if (!sabit[k] && !kenar(k)) F[k] += oran * kosul(k) * ((Y[k - 1] + Y[k + 1] + Y[k - NX] + Y[k + NX]) / 4 - Y[k]); }
};

// Düz kurulan yerler: simge yapılar, kale, meydan, stadyum, otopark. Altları tek yüksekliktedir.
const duzler: { ad: string; alan: readonly N2[]; y?: number }[] = [
  ...SIMGELER.map((s) => ({ ad: s.ad as string, alan: s.alan, y: s.ad === 'tarihiKopru' ? 0 : undefined })),
  { ad: 'kale', alan: KALE_ALANI }, ...ACIK_ALANLAR.filter((a) => !a.park).map((a) => ({ ad: a.ad as string, alan: a.alan })),
  { ad: 'meydan', alan: Array.from({ length: 24 }, (_, i): N2 => [MEYDAN.x + Math.cos((i * Math.PI) / 12) * (MEYDAN.r + 1), MEYDAN.z + Math.sin((i * Math.PI) / 12) * (MEYDAN.r + 1)]) },
  { ad: 'seyir', alan: Array.from({ length: 16 }, (_, i): N2 => [SEYIR.x + Math.cos((i * Math.PI) / 8) * 10, SEYIR.z + Math.sin((i * Math.PI) / 8) * 10]) },
];
/** Köşenin dokunduğu karelerden biri çokgene giriyor mu? */
const degiyor = (x: number, z: number, p: readonly N2[]): boolean => {
  for (let i = -4; i <= 4; i++) for (let j = -4; j <= 4; j++) if (icinde(x + (i * A) / 4.1, z + (j * A) / 4.1, p)) return true;
  return false;
};
for (const d of duzler) {
  const kose: number[] = [];
  for (let k = 0; k < N; k++) if (Math.hypot(X(k) - d.alan[0][0], Zk(k) - d.alan[0][1]) < 320 && degiyor(X(k), Zk(k), d.alan)) kose.push(k);
  const ic = kose.filter((k) => !sabit[k]), y = d.y ?? ic.reduce((t, k) => t + F[k], 0) / Math.max(1, ic.length);
  for (const k of ic) { F[k] = y; sabit[k] = 1; }
  d.y = y;
}
yumusat(3, 0.6, (k) => (dogu[k] ? 0.25 : 1));

// Yolların boyuna yükseklikleri: pürüzü alınır, eğimi sınırlanır; yol ve kaldırım enine düzdür.
const ENCOK: Partial<Record<Yol['ad'], number>> = { dagYolu: 0.11, tepeYolu: 0.13, sehirDisi: 0.075, tarlaYolu: 0.09 };
const egimSinirla = (p: Float32Array, ds: number, g: number): void => {
  const alt = p.slice(), ust = p.slice(), n = p.length, e = g * ds;
  for (let i = 1; i < n; i++) { alt[i] = Math.min(alt[i], alt[i - 1] + e); ust[i] = Math.max(ust[i], ust[i - 1] - e); }
  for (let i = n - 2; i >= 0; i--) { alt[i] = Math.min(alt[i], alt[i + 1] + e); ust[i] = Math.max(ust[i], ust[i + 1] - e); }
  for (let i = 0; i < n; i++) p[i] = (alt[i] + ust[i]) / 2;
};
for (let gecis = 0; gecis < 3; gecis++) {
  const top = new Float32Array(N), agir = new Float32Array(N), enCok = new Float32Array(N);
  for (const y of YOLLAR) {
    const n = Math.max(2, Math.round(y.hat.boy / 4)), ds = y.hat.boy / n, p = Float32Array.from({ length: n + 1 }, (_, i) => { const q = y.hat.nokta(i * ds); return oku(q.x, q.z); });
    for (let t = 0; t < 6; t++) { const q = p.slice(); for (let i = 1; i < n; i++) p[i] = (q[i - 1] + 2 * q[i] + q[i + 1]) / 4; }
    egimSinirla(p, ds, ENCOK[y.ad] ?? (y.yuzey === 'asfalt' ? 0.06 : 0.075));
    const ic = y.yari + y.kaldirim + (y.kirsal ? 7 : 5), dis = ic + (y.kirsal ? 20 : 14);
    for (let k = 0; k < N; k++) {
      if (!y.hat.yakin(X(k), Zk(k), dis)) continue;
      const q = y.hat.enYakin(X(k), Zk(k)), w = 1 - adim(ic, dis, q.d), s = q.s / ds, i = Math.min(n - 1, Math.floor(s)), g = w * w * (y.kirsal ? 1 : 1 + y.yari);
      top[k] += g * (p[i] + (p[i + 1] - p[i]) * (s - i)); agir[k] += g; enCok[k] = Math.max(enCok[k], w);
    }
  }
  for (let k = 0; k < N; k++) if (!sabit[k] && agir[k] > 0) F[k] += enCok[k] * (top[k] / agir[k] - F[k]);
}
// Sabit yerlerin çevresinde basamak kalmasın: eğim, yerine göre sınırlanır.
const yol = new Uint8Array(N);
for (const y of YOLLAR) for (let k = 0; k < N; k++) if (y.hat.yakin(X(k), Zk(k), y.yari + y.kaldirim + 9)) yol[k] = 1;
const sinirG = (k: number): number => (yol[k] ? 0.085 : dogu[k] ? 0.42 : 0.1);
for (let t = 0; t < 120; t++) {
  let degisen = 0;
  for (const [bas, son, art] of [[0, N, 1], [N - 1, -1, -1]] as const) for (let k = bas; k !== son; k += art) {
    if (sabit[k] || kenar(k)) continue;
    for (const [dk, u] of [[1, 1], [-1, 1], [NX, 1], [-NX, 1], [NX + 1, 1.414], [-NX - 1, 1.414], [NX - 1, 1.414], [1 - NX, 1.414]] as const) {
      const g = Math.max(sinirG(k), sinirG(k + dk)) * A * u, f = F[k] - F[k + dk];
      if (f > g + 1e-4) { F[k] = F[k + dk] + g; degisen++; }
    }
  }
  if (!degisen) break;
}
yumusat(2, 0.5, (k) => (dogu[k] && !yol[k] ? 0.2 : 0.8));
// Oynanan alanın dışında uzak ızgaraya geçilir.
const uzakY = (x: number, z: number): number => { const h = duzgun(x, z, 30), y = h > 1.5 ? h : 1.5 * Math.exp((h - 1.5) / 1.5); return y * adim(13, 90, kiyiyaYol(x, z).d); };
const U = Float32Array.from({ length: uzakG.NX * uzakG.NZ }, (_, k) => uzakY(uzakG.X + (k % uzakG.NX) * uzakG.A, uzakG.Z + Math.floor(k / uzakG.NX) * uzakG.A));
const uzakOku = (x: number, z: number): number => { const a = (x - uzakG.X) / uzakG.A, b = (z - uzakG.Z) / uzakG.A, i = Math.floor(a), j = Math.floor(b), u = a - i, v = b - j, k = j * uzakG.NX + i; return u > v ? U[k] + u * (U[k + 1] - U[k]) + v * (U[k + uzakG.NX + 1] - U[k + 1]) : U[k] + v * (U[k + uzakG.NX] - U[k]) + u * (U[k + uzakG.NX + 1] - U[k + uzakG.NX]); };
for (let k = 0; k < N; k++) { const i = k % NX, j = Math.floor(k / NX), e = Math.min(i, NX - 1 - i, j, NZ - 1 - j); if (e < 6) { const t = adim(0, 6, e); F[k] = F[k] * t + uzakOku(X(k), Zk(k)) * (1 - t); } }

const paketle = (d: Float32Array, birim: number): string => { const s = Int16Array.from(d, (v) => Math.round(v / birim)); return Buffer.from(s.buffer).toString('base64'); };
writeFileSync('src/veri/yukseklik.json', JSON.stringify({
  kaynak: 'AWS Terrain Tiles (Mapzen), NASA SRTM / USGS; 0,6 ölçek, yumuşatıldı, yol ve kıyılara uyduruldu',
  yakin: { x0: GX, z0: GZ, adim: A, nx: NX, nz: NZ, birim: 0.0025, veri: paketle(F, 0.0025) },
  uzak: { x0: uzakG.X, z0: uzakG.Z, adim: uzakG.A, nx: uzakG.NX, nz: uzakG.NZ, birim: 0.01, veri: paketle(U, 0.01) },
}) + '\n');

// — Ölçüm raporu
const AD: Partial<Record<Yol['ad'], string>> = { cevreCadde: 'Çevre caddesi (çarşı ve merkez turu)', kemerSokak: 'Kemerli sokak', araCadde: 'Ara cadde', bahceSokak: 'Bahçe sokağı', buyukCarsi: 'Büyük çarşı', ortuluCarsi: 'Örtülü çarşı', eskiMahalle: 'Eski mahalle sokağı', toprakYol: 'Tarla yolu (eski mahalle)', bulvar: 'Bulvar', kuzeyCadde: 'Kuzey caddesi', kuzeyYolu: 'Köprüye giden kuzey yolu', sehirDisi: 'Köprü ve şehir dışı yolu', dagYolu: 'Dağ yolu', yeniCadde: 'Yeni mahalle caddesi', hayyamSokak: 'Hayyam Sokağı', surYolu: 'Sur yolu', medreseYolu: 'Medrese yolu', uluCamiYolu: 'Ulu Cami yolu', guneyYolu: 'Güney yolu', sanayiCadde: 'Sanayi caddesi', sanayiSokak: 'Sanayi sokağı', kapiSokak: 'Kapı sokağı', banehaneYolu: 'Banehane yolu', tarlaYolu: 'Tarla yolu (doğu)', tepeYolu: 'Tepe yolu', sahilSokak: 'Sahil sokağı', dereCadde: 'Dere Caddesi', imamHatipCadde: 'İmam Hatip Caddesi', parkCadde: 'Park Caddesi', denizliSokak: 'Denizli Sokağı', nehirCadde: 'Nehir Caddesi', bulvarParkSokak: 'Bulvar parkı sokağı', beyazitSokak: 'Beyazıt Sokağı', surSokak: 'Sur Sokağı', kanalSokak: 'Kanal Sokağı' };
const sayi = (v: number, n = 1): string => v.toFixed(n).replace('.', ',');
const satir: string[] = [];
let fark = 0, enFark = 0, adet = 0, enEgim = 0;
for (const y of YOLLAR) {
  const n = Math.round(y.hat.boy / 5), o: number[] = [], g: number[] = []; let e = 0;
  for (let i = 0; i <= n; i++) { const p = y.hat.nokta((i * y.hat.boy) / n); o.push(oku(p.x, p.z)); g.push(duzgun(p.x, p.z, y.kirsal ? 10 : 20) / DUSEY_OLCEK + DATUM); if (i) e = Math.max(e, Math.abs(o[i] - o[i - 1]) / (y.hat.boy / n)); const f = Math.abs(gercekRakim(o[i]) - g[i]); fark += f; enFark = Math.max(enFark, f); adet++; }
  enEgim = Math.max(enEgim, e);
  satir.push(`| ${AD[y.ad] ?? y.ad} | ${sayi(y.hat.boy / 0.6, 0)} | ${sayi(Math.min(...g))} | ${sayi(Math.max(...g))} | ${sayi(gercekRakim(Math.min(...o)))} – ${sayi(gercekRakim(Math.max(...o)))} | %${sayi(e * 100)} |`);
}
writeFileSync('docs/YUKSEKLIKLER.md', `# Cadde yükseklikleri

\`tools/yukseklik-uret.ts\` yazdı; elle değiştirme. Rakımlar denizden metredir.

- Kaynak: AWS Terrain Tiles (Mapzen), Cizre'de NASA SRTM uydu ölçümü. Nokta aralığı yaklaşık 30 m.
- SRTM çatıları ve ağaçları da ölçer; bu yüzden cadde boyunca çevresiyle ortalaması alındı. Bu, yerinde yapılmış bir ölçüm değildir: tek bir noktada birkaç metre yanılabilir, caddelerin birbirine göre yüksekliği ve yokuşların yönü doğrudur.
- Oyun 0,6 ölçektedir. Yükseklikler de 0,6 ile küçültüldü, eğimler gerçekteki gibi kaldı.
- Dicle'nin kıyısı, köprü başları, kale ve simge yapıların avluları düz kuruldu; yol eğimleri araç sürülebilsin diye sınırlandı. Ölçülen ile oyundaki yol yüksekliği arasındaki fark ortalama ${sayi(fark / adet)} m, en çok ${sayi(enFark)} m (gerçek ölçekte); en büyük farklar kıyıda ve köprü başlarında.

| Yol | Boy (m) | En alçak | En yüksek | Oyundaki karşılığı | En dik yer |
|---|---|---|---|---|---|
${satir.join('\n')}
`);
for (const s of satir) console.log(s);
console.log('ortalama fark', (fark / adet).toFixed(2), 'm, en cok', enFark.toFixed(1), 'm; en dik', (enEgim * 100).toFixed(1), '%');
for (const d of duzler) console.log(d.ad, d.y!.toFixed(2));
for (const k of KAVSAKLAR) console.log('kavsak', k.x, k.z, oku(k.x, k.z).toFixed(2));
let enDik = 0, yer = 0; for (let k = 0; k < N; k++) if (!kenar(k) && !dogu[k]) { const g = Math.max(Math.abs(F[k] - F[k + 1]), Math.abs(F[k] - F[k + NX])) / A; if (g > enDik) { enDik = g; yer = k; } }
console.log('bati yakasinda en dik zemin', (enDik * 100).toFixed(1), '%', X(yer), Zk(yer));

if (process.argv[3] === 'dag') await (async () => {
  // — Ufuktaki dağlar: şehrin ortasından bakılınca görünen gerçek arazi, 18 km (gerçekte 30 km) uzağa kadar
  await MeshoptSimplifier.ready;
  const MX = 150, MZ = -100, R0 = 260, R1 = 18300, NA = 1440, NR = 112, yr = (j: number): number => R0 * (R1 / R0) ** (j / (NR - 1)), EGRI = (r: number): number => ((r / 0.6) ** 2 / (2 * 6371000)) * 0.87 * 0.6;
  // Geniş açılı oyun kamerası uzaktaki dağları gözün gördüğünden basık gösterir; 5 km'den (gerçekte) ötesi bu yüzden en çok 1,35 kat dik çizilir.
  const DIKLIK = (r: number): number => 1 + 0.35 * adim(3000, 9000, r);
  const yuk = (x: number, z: number, s: number): number => { const h = duzgun(x, z, s), d = kiyiyaYol(x, z).d; return d < 90 && Math.abs(z) < 900 ? Math.max(0, h) * adim(13, 90, d) : h; };
  const P = new Float32Array(NA * NR * 3);
  for (let j = 0; j < NR; j++) { const r = yr(j), s = Math.max(9, r * 0.004); for (let i = 0; i < NA; i++) { const a = (i / NA) * Math.PI * 2, x = MX + Math.sin(a) * r, z = MZ - Math.cos(a) * r; P.set([x, yuk(x, z, s) * DIKLIK(r) - EGRI(r), z], (j * NA + i) * 3); } }
  // Oynanan alanın hiçbir yerinden görünmeyen yamaçlar atılır.
  const gorunur = new Uint8Array(NA * NR), bakis: [number, number][] = [[-480, -480], [-480, 60], [-460, 560], [0, -250], [0, 50], [60, 560], [150, -780], [420, -60], [560, -300], [560, 200], [700, -740], [890, -620], [880, -300], [330, -600]], U2 = 2400;
  for (const [bx, bz] of bakis) {
    const taban = oku(bx, bz);
    for (const goz of [taban + 1.5, taban + 30]) {
      const ufuk = new Float32Array(U2).fill(-9);
      // Yakından uzağa: her halkadaki köşe, kendisinden öncekilerin ufkunun üstündeyse görünür.
      const sira = Array.from({ length: NA * NR }, (_, k) => k).map((k) => [k, Math.hypot(P[k * 3] - bx, P[k * 3 + 2] - bz)] as const).filter((q) => q[1] > 200).sort((p, q) => p[1] - q[1]);
      for (const [k, d] of sira) {
        const dx = P[k * 3] - bx, dz = P[k * 3 + 2] - bz, t = (P[k * 3 + 1] - goz) / d, b = Math.floor(((Math.atan2(dz, dx) + Math.PI) / (Math.PI * 2)) * U2) % U2;
        if (t > ufuk[b] - 0.003) gorunur[k] = 1;
        const en = Math.max(1, Math.round((U2 / NA) * 0.5));
        for (let q = -en; q <= en; q++) { const c = (b + q + U2) % U2; if (t > ufuk[c]) ufuk[c] = t; }
      }
    }
  }
  const idx: number[] = [];
  for (let j = 0; j + 1 < NR; j++) for (let i = 0; i < NA; i++) { const a = j * NA + i, b = j * NA + ((i + 1) % NA), c = a + NA, d = b + NA; if (gorunur[a] | gorunur[b] | gorunur[c] | gorunur[d]) idx.push(a, b, d, a, d, c); }
  // Sadeleştirme, ekrandaki görünüşe göre: uzaktaki kaba, silüet ince kalsın diye açı uzayında yapılır.
  const S = new Float32Array(NA * NR * 3);
  for (let j = 0; j < NR; j++) for (let i = 0; i < NA; i++) { const k = (j * NA + i) * 3, r = yr(j), t = Math.log(r / R0) + 1, a = (i / NA) * Math.PI * 2; S[k] = Math.sin(a) * t; S[k + 1] = (P[k + 1] / r) * 9; S[k + 2] = -Math.cos(a) * t; }
  const [az, hata] = MeshoptSimplifier.simplify(new Uint32Array(idx), S, 3, 17000 * 3, 0.01, ['LockBorder']);
  const yeni = new Map<number, number>(), kon: number[] = [], sirali = new Uint16Array(az.length);
  az.forEach((k, n) => { let v = yeni.get(k); if (v === undefined) { yeni.set(k, (v = yeni.size)); kon.push(Math.round(P[k * 3]), Math.round(P[k * 3 + 1] * 20), Math.round(P[k * 3 + 2])); } sirali[n] = v; });
  console.log('dag: gorunen ucgen', idx.length / 3, 'sade', az.length / 3, 'kose', yeni.size, 'hata', hata);
  if (yeni.size > 65535) throw new Error('çok köşe');
  const bas = new Uint32Array([yeni.size, az.length]), kk = Int16Array.from(kon);
  const govde = Buffer.concat([Buffer.from(bas.buffer), Buffer.from(kk.buffer), Buffer.from(sirali.buffer)]);
  writeFileSync('public/manzara/daglar.bin', govde);
  // Doku: yatayda yön, düşeyde uzaklığın logaritması. R, G yamacın yönü; B sırtların aydınlığı, derelerin koyuluğu.
  const TW = 4096, TH = 512, px = Buffer.alloc(TW * TH * 3), T0 = 900;
  for (let j = 0; j < TH; j++) {
    const r = T0 * (R1 / T0) ** ((j + 0.5) / TH), e = Math.max(10, r * 0.0016);
    for (let i = 0; i < TW; i++) {
      const a = ((i + 0.5) / TW) * Math.PI * 2, x = MX + Math.sin(a) * r, z = MZ - Math.cos(a) * r, h = rakim(x, z), c = rakim(x - e, z), d = rakim(x + e, z), f = rakim(x, z - e), g = rakim(x, z + e), q = 3.2 * e, gen = (rakim(x - q, z) + rakim(x + q, z) + rakim(x, z - q) + rakim(x, z + q)) / 4;
      // Uzak yamaçlarda doku kaba kalır; eğim bir parça artırılır.
      const nx = ((c - d) * 0.6) / (2 * e) * 1.35, nz = ((f - g) * 0.6) / (2 * e) * 1.35, l = Math.hypot(nx, nz, 1), kab = Math.min(1, Math.max(-1, ((h - (c + d + f + g) / 4) / e) * 2.2 + ((h - gen) / q) * 3)), k = (j * TW + i) * 3;
      px[k] = Math.round(127.5 + (127.5 * nx) / l); px[k + 1] = Math.round(127.5 + (127.5 * nz) / l); px[k + 2] = Math.round(127.5 + 120 * kab);
    }
  }
  const webp = await sharp(px, { raw: { width: TW, height: TH, channels: 3 } }).webp({ quality: 82, effort: 5, smartSubsample: true }).toBuffer();
  writeFileSync('public/manzara/daglar.webp', webp);
  console.log('daglar.bin', (govde.length / 1024).toFixed(0), 'KB, daglar.webp', (webp.length / 1024).toFixed(0), 'KB');
})();
