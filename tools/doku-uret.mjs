// Oyuna özgü dokuları (kilit taşı, briket, asfalt, çarşı taşı, çimen, su, yaprak, kilim) hesapla üretir. Dış kaynak kullanmaz.
// Yalnızca birkaçını üretmek için: node tools/doku-uret.mjs asfalt carsi
import sharp from 'sharp';
import { mkdirSync } from 'node:fs';
const D = 'public/dokular';
mkdirSync(D, { recursive: true });
const N = 1024;
const istenen = process.argv.slice(2), iste = (ad) => !istenen.length || istenen.includes(ad);
const rastgele = (a, b = 0, c = 0) => {
  const s = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453;
  return s - Math.floor(s);
};
/** Kenarları birleşen (döşenebilir) yumuşak gürültü. */
function gurultu(u, v, p, t) {
  const x = u * p, y = v * p, i = Math.floor(x), j = Math.floor(y);
  const s = (f) => f * f * (3 - 2 * f), fx = s(x - i), fy = s(y - j);
  const g = (a, b) => rastgele((a + p) % p, (b + p) % p, t);
  return (g(i, j) * (1 - fx) + g(i + 1, j) * fx) * (1 - fy) + (g(i, j + 1) * (1 - fx) + g(i + 1, j + 1) * fx) * fy;
}
const cok = (u, v, p, t) => gurultu(u, v, p, t) * 0.55 + gurultu(u, v, p * 3, t + 1) * 0.3 + gurultu(u, v, p * 9, t + 2) * 0.15;
const yum = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

async function uret(ad, hesapla, normalGucu, dosyalar = ['renk', 'normal', 'puruz']) {
  if (!iste(ad)) return;
  const renk = Buffer.alloc(N * N * 3), puruz = Buffer.alloc(N * N), h = new Float32Array(N * N), nor = Buffer.alloc(N * N * 3);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const o = hesapla((x + 0.5) / N, (y + 0.5) / N), i = y * N + x;
    for (let k = 0; k < 3; k++) renk[i * 3 + k] = Math.max(0, Math.min(255, o.renk[k]));
    h[i] = o.h; puruz[i] = o.p * 255;
  }
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const g = (a, b) => h[((b + N) % N) * N + ((a + N) % N)];
    const dx = (g(x - 1, y) - g(x + 1, y)) * normalGucu, dy = (g(x, y + 1) - g(x, y - 1)) * normalGucu;
    const l = Math.hypot(dx, dy, 1), i = (y * N + x) * 3;
    nor[i] = (dx / l) * 127 + 128; nor[i + 1] = (dy / l) * 127 + 128; nor[i + 2] = (1 / l) * 127 + 128;
  }
  const h3 = { raw: { width: N, height: N, channels: 3 } };
  await Promise.all([
    dosyalar.includes('renk') && sharp(renk, h3).webp({ quality: 82 }).toFile(`${D}/${ad}_renk.webp`),
    dosyalar.includes('normal') && sharp(nor, h3).webp({ quality: 88 }).toFile(`${D}/${ad}_normal.webp`),
    dosyalar.includes('puruz') && sharp(puruz, { raw: { width: N, height: N, channels: 1 } }).webp({ quality: 80 }).toFile(`${D}/${ad}_puruz.webp`),
  ]);
}

// Kilit taşı: balık sırtı dizilim, 1,6 m'de bir tekrar eder.
await uret('parke', (u, v) => {
  const x = u * 16, y = v * 16, i = Math.floor(x), j = Math.floor(y), t = (((i - j) % 4) + 4) % 4;
  let bx = i, by = j, w = 2, b = 1;
  if (t === 1) bx = i - 1;
  if (t === 3) { w = 1; b = 2; }
  if (t === 2) { by = j - 1; w = 1; b = 2; }
  const kenar = Math.min(x - bx, bx + w - x, y - by, by + b - y);
  const tas = yum(0.025, 0.11, kenar + (cok(u, v, 32, 9) - 0.5) * 0.05);
  const id = rastgele((bx + 16) % 16, (by + 16) % 16, 3);
  const leke = cok(u, v, 5, 20), ince = cok(u, v, 64, 30);
  const p = 118 + id * 34 + (leke - 0.5) * 42 + (ince - 0.5) * 46;
  const derz = 92 + ince * 34;
  const c = derz * (1 - tas) + p * tas;
  return { renk: [c * 1.05, c * 0.985, c * 0.89], h: tas * (0.8 + id * 0.2) + ince * 0.16, p: 0.95 - tas * 0.1 - leke * 0.08 };
}, 5);

// Briket duvar: 40x20 cm bloklar, 2 m'de bir tekrar eder.
await uret('briket', (u, v) => {
  const sira = Math.floor(v * 10), x = u * 5 + (sira % 2) * 0.5, sut = Math.floor(x);
  const kx = Math.min(x - sut, sut + 1 - x) * 0.4, ky = Math.min(v * 10 - sira, sira + 1 - v * 10) * 0.2;
  const ince = cok(u, v, 80, 4), leke = cok(u, v, 4, 6), id = rastgele(sut % 5, sira, 8);
  const blok = yum(0.004, 0.016, Math.min(kx, ky) + (ince - 0.5) * 0.006);
  const c = (150 + ince * 26) * (1 - blok) + (112 + id * 24 + (ince - 0.5) * 62 + (leke - 0.5) * 30) * blok;
  return { renk: [c * 1.02, c, c * 0.95], h: blok * 0.9 + ince * 0.4, p: 0.94 };
}, 4);

// Asfalt: ince çakıl, yamalar ve birkaç kılcal çatlak. 4 m'de bir tekrar eder.
await uret('asfalt', (u, v) => {
  const ince = gurultu(u, v, 256, 41), cakil = gurultu(u, v, 128, 42), leke = cok(u, v, 4, 43), yama = yum(0.56, 0.6, gurultu(u, v, 3, 47));
  const c1 = Math.abs(cok(u, v, 6, 44) - 0.5), catlak = 1 - yum(0.002, 0.009, c1) , varMi = yum(0.5, 0.62, gurultu(u, v, 4, 46));
  const k = catlak * varMi, c = 74 + (ince - 0.5) * 46 + (cakil > 0.78 ? 20 : 0) + (leke - 0.5) * 26 - yama * 9 - k * 34;
  return { renk: [c * 1.02, c, c * 0.97], h: ince * 0.5 + cakil * 0.35 - k * 0.9, p: 0.92 };
}, 2.2, ['renk', 'normal']);

// Çarşı taşı: 20 cm'lik kızıl-gri kareler, her 1,6 m'de sekiz köşeli açık renk yıldız (özgün desen).
await uret('carsi', (u, v) => {
  const X = (u - 0.5) * 1.6, Y = (v - 0.5) * 1.6, a = Math.abs(X), b = Math.abs(Y), kare1 = Math.max(a, b), kare2 = (a + b) / Math.SQRT2;
  const yildiz = Math.min(kare1, kare2) - 0.27, gobek = Math.max(kare1, kare2) - 0.15;
  const kx = u * 8, ky = v * 8, i = Math.floor(kx), j = Math.floor(ky), kenar = Math.min(kx - i, i + 1 - kx, ky - j, j + 1 - ky) * 0.2;
  const ince = cok(u, v, 64, 51), leke = cok(u, v, 5, 52), id = rastgele(i, j, 53), ic = yildiz < 0;
  const derz = Math.min(ic ? 1 : kenar, Math.abs(yildiz), ic ? Math.abs(gobek) : 1), tas = yum(0.002, 0.007, derz + (ince - 0.5) * 0.003);
  const t = ic ? (gobek < 0 ? [150, 62, 48] : [204, 196, 178]) : (i + j) % 2 ? [128, 74, 62] : [124, 116, 108];
  const p = 1 + (id - 0.5) * (ic ? 0 : 0.2) + (ince - 0.5) * 0.36 + (leke - 0.5) * 0.3;
  return { renk: t.map((x, n) => [88, 82, 74][n] * (1 - tas) + x * p * tas), h: tas * 0.9 + ince * 0.2, p: 0.85 };
}, 4, ['renk', 'normal']);

// Kızıl tuğla: 20 cm'lik ince tuğlalar, açık renk derz. 1,6 m'de bir tekrar eder.
await uret('tugla', (u, v) => {
  const sira = Math.floor(v * 24), x = u * 8 + (sira % 2) * 0.5, sut = Math.floor(x), kx = Math.min(x - sut, sut + 1 - x) * 0.2, ky = Math.min(v * 24 - sira, sira + 1 - v * 24) * 0.0667;
  const ince = cok(u, v, 90, 91), leke = cok(u, v, 4, 92), id = rastgele(sut % 8, sira, 93), id2 = rastgele(sut % 8, sira, 94);
  const t = yum(0.0035, 0.0085, Math.min(kx, ky) + (ince - 0.5) * 0.005), p = 0.86 + id * 0.3 + (ince - 0.5) * 0.44 + (leke - 0.5) * 0.24;
  const renk = id2 > 0.9 ? [122, 70, 52] : id2 > 0.78 ? [186, 118, 84] : [166, 88, 62];
  return { renk: renk.map((c, n) => (166 + ince * 30) * [1, 0.93, 0.82][n] * (1 - t) + c * p * t), h: t * (0.8 + id * 0.2) + ince * 0.3, p: 0.92 };
}, 3.4, ['renk', 'normal']);

// Çini: beyaz üstüne mavi-turkuaz, 24 cm'lik karolarda sekiz kollu yıldız (özgün desen). 1,2 m'de bir tekrar eder.
await uret('cini', (u, v) => {
  const X = u * 5, Y = v * 5, i = Math.floor(X), j = Math.floor(Y), x = X - i - 0.5, y = Y - j - 0.5, r = Math.hypot(x, y), a = Math.atan2(y, x), derz = 0.5 - Math.max(Math.abs(x), Math.abs(y));
  const yildiz = 0.27 + 0.07 * Math.cos(a * 8), kose = Math.hypot(Math.abs(x) - 0.5, Math.abs(y) - 0.5), yaprak = 0.13 * Math.abs(Math.cos(a * 2)) + 0.03;
  let c = [232, 238, 236];
  if (Math.abs(r - 0.4) < 0.012) c = [70, 128, 176];
  if (r < yildiz) c = [58, 126, 182];
  if (r < yildiz - 0.035) c = [226, 236, 236];
  if (r < yaprak) c = [38, 78, 150];
  if (r < 0.035) c = [196, 74, 56];
  if (kose < 0.2) c = [84, 172, 178];
  if (kose < 0.12) c = [234, 240, 236];
  if (kose < 0.07) c = [40, 88, 158];
  const p = 0.92 + rastgele(i, j, 95) * 0.1 + (cok(u, v, 12, 96) - 0.5) * 0.1, t = yum(0.008, 0.02, derz);
  return { renk: c.map((q) => q * p * t + 196 * (1 - t)), h: t, p: 0.4 };
}, 1, ['renk']);

// Çimen: kısa biçilmiş, yer yer kurumuş çim. 5 m'de bir tekrar eder.
await uret('cimen', (u, v) => {
  const bukum = cok(u, v, 8, 61) * 0.05, sap = gurultu(u + bukum, v, 200, 62) * 0.6 + gurultu(u, v + bukum, 170, 63) * 0.4, kuru = yum(0.45, 0.72, cok(u, v, 5, 64)), leke = cok(u, v, 14, 65);
  const g = 0.55 + sap * 0.75 + (leke - 0.5) * 0.3, y = [80, 102, 42], k = [142, 128, 70];
  return { renk: y.map((x, n) => (x * (1 - kuru * 0.6) + k[n] * kuru * 0.6) * g), h: sap, p: 1 };
}, 3, ['renk']);

// Su yüzeyindeki küçük dalgalar
await uret('su', (u, v) => ({ renk: [0, 0, 0], h: gurultu(u, v, 7, 71) * 0.5 + gurultu(u, v, 15, 72) * 0.3 + gurultu(u, v, 34, 73) * 0.13 + gurultu(u, v, 70, 74) * 0.05, p: 1 }), 14, ['normal']);

// Uzun ot öbeği (saydam arka plan)
let otlar = '';
for (let i = 0; i < 64; i++) {
  const x = 26 + rastgele(i, 81) * 204, b = 90 + rastgele(i, 82) * 150, e = (rastgele(i, 83) - 0.5) * 110, k2 = 4 + rastgele(i, 84) * 5;
  otlar += `<path d="M${x - k2} 256 Q${x + e * 0.2 - k2 * 0.6} ${256 - b * 0.6} ${x + e} ${256 - b} Q${x + e * 0.25 + k2 * 0.6} ${256 - b * 0.55} ${x + k2} 256Z" fill="${['#7f9a48', '#68863a', '#97a557', '#b0a862', '#587531'][Math.floor(rastgele(i, 85) * 5)]}"/>`;
}
if (iste('ot')) await sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256">${otlar}</svg>`)).webp({ quality: 85, alphaQuality: 90 }).toFile(`${D}/ot.webp`);

// Asma yaprakları (saydam arka plan)
const yaprak = (x, y, r, a, c) => `<g transform="translate(${x} ${y}) rotate(${a}) scale(${r})">
<path d="M0 1 C-.25 .75 -.7 .95 -.8 .5 C-1.05 .35 -.95 0 -.75 -.1 C-.95 -.5 -.5 -.75 -.35 -.55 C-.25 -.9 -.1 -1 0 -1.1 C.1 -1 .25 -.9 .35 -.55 C.5 -.75 .95 -.5 .75 -.1 C.95 0 1.05 .35 .8 .5 C.7 .95 .25 .75 0 1Z" fill="${c}"/>
<path d="M0 .95 L0 -.8 M0 .5 L-.6 .1 M0 .5 L.6 .1 M0 .15 L-.4 -.4 M0 .15 L.4 -.4" stroke="#c3cf8a" stroke-opacity=".45" stroke-width=".045" fill="none"/></g>`;
let s = '';
const tonlar = ['#4f6b2a', '#5f7c33', '#6f8a3c', '#445f27', '#7c913f'];
for (let i = 0; i < 46; i++) {
  const a = rastgele(i, 1) * 6.28, r = Math.sqrt(rastgele(i, 2)) * 185;
  s += yaprak(256 + Math.cos(a) * r, 256 + Math.sin(a) * r, 34 + rastgele(i, 3) * 26, rastgele(i, 4) * 360, tonlar[Math.floor(rastgele(i, 5) * 5)]);
}
if (iste('yaprak')) await sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512">${s}</svg>`)).webp({ quality: 85, alphaQuality: 90 }).toFile(`${D}/yaprak.webp`);

// Kilim: özgün geometrik desen
let k = '<rect width="256" height="384" fill="#7d2320"/><rect x="12" y="12" width="232" height="360" fill="#1f2c47"/><rect x="26" y="26" width="204" height="332" fill="#8e2a24"/>';
for (let i = 0; i < 24; i++) k += `<path d="M${15 + (i % 12) * 19.5} ${i < 12 ? 14 : 370} l8 ${i < 12 ? 10 : -10} l8 ${i < 12 ? -10 : 10}z" fill="#d9b36a"/>`;
for (let r = 0; r < 3; r++) {
  const y = 85 + r * 107;
  [['#e2c892', 84, 50], ['#1f2c47', 68, 40], ['#c5642d', 50, 30], ['#e2c892', 30, 18], ['#7d2320', 16, 9]].forEach(([c, a, b]) => (k += `<path d="M128 ${y - b} L${128 + a} ${y} L128 ${y + b} L${128 - a} ${y}Z" fill="${c}"/>`));
}
if (iste('kilim')) await sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="256" height="384">${k}</svg>`)).webp({ quality: 85 }).toFile(`${D}/kilim.webp`);
console.log('tamam');
