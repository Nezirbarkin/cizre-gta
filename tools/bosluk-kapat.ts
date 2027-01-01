/*
 * Ev sıralarının arasında kalan, yayanın arka bahçelere sızabildiği boşlukları bulur ve en kısa duvarlarla kapatır.
 * Çıktı: src/veri/ekDuvarlar.json ([x1, z1, x2, z2] listesi). Yerleşim değişince yeniden çalıştırılır:
 *   npx rolldown tools/bosluk-kapat.ts --platform node --format esm --file node_modules/.gecici-cikti.mjs
 *   node node_modules/.gecici-cikti.mjs
 * Yöntem: yarım metrelik ızgarada sokaklardan (kaynak) derin arka bahçelere (hedef) en küçük kesit.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { cizgiUzakligi, icinde, type N2 } from '../src/dunya/geo2';
import { acikAlanda, kiyiUzakligi, parkta, simgede, SINIR_HATLARI, TARLA, YOLLAR, zeminY } from '../src/dunya/harita';
import { HaritaKurucu } from '../src/dunya/parcaKur';

const DOSYA = 'src/veri/ekDuvarlar.json', A = 0.5, X0 = -500, Z0 = -830, NX = 2920, NZ = 2980;
const k = new HaritaKurucu(0.5), dolu = new Uint8Array(NX * NZ), lotta = new Uint8Array(NX * NZ);
const isle = (x: number, z: number, c: number, s: number, hx: number, hz: number, izgara = dolu) => {
  const r = Math.hypot(hx, hz) + A;
  for (let j = Math.max(0, Math.floor((z - r - Z0) / A)); j <= Math.min(NZ - 1, (z + r - Z0) / A); j++) for (let i = Math.max(0, Math.floor((x - r - X0) / A)); i <= Math.min(NX - 1, (x + r - X0) / A); i++) {
    const dx = X0 + (i + 0.5) * A - x, dz = Z0 + (j + 0.5) * A - z;
    if (Math.abs(dx * c - dz * s) < hx + 0.24 && Math.abs(dx * s + dz * c) < hz + 0.24) izgara[j * NX + i] = 1;
  }
};
for (const p of k.parcalar) {
  const e = k.kur(p.id, false).engeller;
  for (let i = 0; i < e.length; i += 10) {
    const [x, y, z, qx, qy, qz, qw, hx, hy, hz] = e.subarray(i, i + 10);
    if (Math.abs(qx) + Math.abs(qz) > 0.05 || y + hy < zeminY(x, z) + 2.35 || y - hy > zeminY(x, z) + 1.5) continue;
    const a = 2 * Math.atan2(qy, qw);
    isle(x, z, Math.cos(a), Math.sin(a), hx, hz);
  }
}
for (const h of SINIR_HATLARI) for (let i = 0; i + 1 < h.length; i++) { const dx = h[i + 1][0] - h[i][0], dz = h[i + 1][1] - h[i][1], a = Math.atan2(dx, dz); isle((h[i][0] + h[i + 1][0]) / 2, (h[i][1] + h[i + 1][1]) / 2, Math.cos(a), Math.sin(a), 0.5, Math.hypot(dx, dz) / 2 + 0.5); }

const no = (x: number, z: number) => Math.floor((z - Z0) / A) * NX + Math.floor((x - X0) / A), yer = (n: number): N2 => [X0 + ((n % NX) + 0.5) * A, Z0 + (((n / NX) | 0) + 0.5) * A];
const DERIN = 7, YAN = [-1, 1, -NX, NX], gezildi = new Uint8Array(NX * NZ), kuyruk = [no(-0.4, 45)];
gezildi[kuyruk[0]] = 1;
for (let q = 0; q < kuyruk.length; q++) for (const d of YAN) { const m = kuyruk[q] + d; if (m >= 0 && m < NX * NZ && !gezildi[m] && !dolu[m]) { gezildi[m] = 1; kuyruk.push(m); } }

/** Oyuncunun bulunması beklenen yer: yol, kaldırım, park, meydan, simge yapı, tarla ve Dicle'nin iki kıyısı. */
const serbest = (x: number, z: number, ek = 0): boolean => (x > 95 && (!kiyiUzakligi(x, z).sol || kiyiUzakligi(x, z).d < 12 + ek)) || parkta(x, z) || !!acikAlanda(x, z) || !!simgede(x, z) || icinde(x, z, TARLA)
  || (z < -55 && z > -64 && x > -21 && x < 17) || YOLLAR.some((y) => y.hat.yakin(x, z, y.yari + y.kaldirim + (y.kaldirim ? 0.3 : 1.2) + ek)) || (ek > 0 && [[ek, 0], [-ek, 0], [0, ek], [0, -ek]].some(([a, b]) => parkta(x + a, z + b) || !!acikAlanda(x + a, z + b) || !!simgede(x + a, z + b) || icinde(x + a, z + b, TARLA)));
for (const l of k.yerlesim.lotlar) isle(l.x, l.z, l.cx, -l.cz, l.hx, l.hz, lotta);
/** Yolların, parkların ve lotların 14 metre çevresi; gerisi hesaba girmez. */
const yakinda = (x: number, z: number) => serbest(x, z, DERIN + 2);

// Düğümler: gezilen, serbest olmayan hücreler. 7 metreden derindekiler hedeftir.
const sira = new Map<number, number>(), hucre: number[] = [], derin: boolean[] = [];
const kaynakMi = new Map<number, boolean>(), kaynak = (n: number) => { let v = kaynakMi.get(n); if (v === undefined) kaynakMi.set(n, (v = serbest(...yer(n)))); return v; };
for (const n of kuyruk) { if (kaynak(n)) continue; const [x, z] = yer(n); if (!yakinda(x, z)) continue; sira.set(n, hucre.length); hucre.push(n); derin.push(!lotta[n] && !serbest(x, z, DERIN)); }
const V = hucre.length * 2 + 2, S = V - 2, T = V - 1, bas = new Int32Array(V).fill(-1), son: number[] = [], sonraki: number[] = [], kap: number[] = [];
const kenar = (a: number, b: number, c: number) => { son.push(b); kap.push(c); sonraki.push(bas[a]); bas[a] = son.length - 1; son.push(a); kap.push(0); sonraki.push(bas[b]); bas[b] = son.length - 1; };
hucre.forEach((n, i) => {
  kenar(i * 2, i * 2 + 1, derin[i] || lotta[n] ? 1e6 : 1); // avlunun içi kesilmez
  if (derin[i]) kenar(i * 2 + 1, T, 1e6);
  for (const d of YAN) { const m = n + d; if (!gezildi[m]) continue; const j = sira.get(m); if (j !== undefined) kenar(i * 2 + 1, j * 2, 1e6); else if (kaynak(m)) { kenar(S, i * 2, 1e6); if (derin[i]) console.log('sınırda derin hücre', ...yer(n)); } }
});
let akis = 0;
const duzey = new Int32Array(V), isaret = new Int32Array(V);
for (;;) {
  duzey.fill(-1); duzey[S] = 0;
  const q = [S];
  for (let i = 0; i < q.length; i++) for (let e = bas[q[i]]; e >= 0; e = sonraki[e]) if (kap[e] > 0 && duzey[son[e]] < 0) { duzey[son[e]] = duzey[q[i]] + 1; q.push(son[e]); }
  if (duzey[T] < 0) break;
  isaret.set(bas);
  for (;;) {
    // Özyinelemesiz derinlik araması
    const yol: number[] = []; let u = S;
    while (u !== T) {
      let e = isaret[u];
      while (e >= 0 && !(kap[e] > 0 && duzey[son[e]] === duzey[u] + 1)) e = sonraki[e];
      isaret[u] = e;
      if (e >= 0) { yol.push(e); u = son[e]; } else { if (!yol.length) break; duzey[u] = -2; u = son[yol.pop()! ^ 1]; }
    }
    if (u !== T) break;
    for (const e of yol) { kap[e]--; kap[e ^ 1]++; }
    akis++;
  }
}
const kesit = hucre.filter((_, i) => duzey[i * 2] >= 0 && duzey[i * 2 + 1] < 0), kalan = new Set(kesit), duvarlar: number[][] = [];
/** Noktaları düz parçalara böler. */
const sadelestir = (l: N2[]): N2[] => { if (l.length < 3) return l; let en = 0, k2 = 0; for (let i = 1; i < l.length - 1; i++) { const d = cizgiUzakligi(l[i][0], l[i][1], [l[0], l[l.length - 1]]); if (d > en) { en = d; k2 = i; } } return en < 0.75 ? [l[0], l[l.length - 1]] : [...sadelestir(l.slice(0, k2 + 1)).slice(0, -1), ...sadelestir(l.slice(k2))]; };
for (const n of kesit) {
  if (!kalan.delete(n)) continue;
  const grup = [n];
  for (let i = 0; i < grup.length; i++) for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) { const m = grup[i] + a + b * NX; if (kalan.delete(m)) grup.push(m); }
  // Uçtan uca sıraya dizilir: en uzak iki hücreden birinden başlanıp en yakına gidilir.
  const p = grup.map(yer), uzak = (o: N2) => p.reduce((a, b) => (Math.hypot(b[0] - o[0], b[1] - o[1]) > Math.hypot(a[0] - o[0], a[1] - o[1]) ? b : a)), dizi = [uzak(p[0])], bekleyen = new Set(p.filter((o) => o !== dizi[0]));
  while (bekleyen.size) { const o = dizi[dizi.length - 1]; let en: N2 | null = null, d = 1.9; for (const b of bekleyen) { const u = Math.hypot(b[0] - o[0], b[1] - o[1]); if (u < d) { d = u; en = b; } } if (!en) break; bekleyen.delete(en); dizi.push(en); }
  const s = sadelestir(dizi);
  if (s.length < 2) s.push([s[0][0] + 0.01, s[0][1]]);
  for (let i = 0; i + 1 < s.length; i++) { const dx = s[i + 1][0] - s[i][0], dz = s[i + 1][1] - s[i][1], l = Math.hypot(dx, dz) || 1, ek = 0.55; duvarlar.push([s[i][0] - (dx / l) * ek, s[i][1] - (dz / l) * ek, s[i + 1][0] + (dx / l) * ek, s[i + 1][1] + (dz / l) * ek].map((v) => Math.round(v * 100) / 100)); }
}
const eski: number[][] = JSON.parse(readFileSync(DOSYA, 'utf8'));
console.log('hücre', hucre.length, 'akış', akis, 'yeni duvar', duvarlar.length, 'önceki', eski.length, 'boy', duvarlar.map((d) => Math.hypot(d[2] - d[0], d[3] - d[1]).toFixed(1)).join(' '));
writeFileSync(DOSYA, `[\n${[...eski, ...duvarlar].map((d) => `  ${JSON.stringify(d)}`).join(',\n')}\n]\n`);
