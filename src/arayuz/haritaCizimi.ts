import type { N2 } from '../dunya/geo2';
import { KALE } from '../dunya/kale';
import { ACIK_ALANLAR, BANEHANE, CUDI_PARK, DICLE_PARK, hamZeminY, KIR, KOPRU, KUZEY_SAHIL, MEYDAN, PARK, PATIKALAR, SAG_KIYI, SIMGELER, SOL_KIYI, TARLA, YOLLAR, yolZ, type YolYuzeyi } from '../dunya/harita';
import { EV_BOYU } from '../dunya/uzakEvler';
import { ISKELE } from '../dunya/yerlesim';
import { RENKLER, type RenkAdi } from '../cekirdek/renkler';

type G = CanvasRenderingContext2D;
/** Çizilen alan (metre). */
export const ALAN = { x0: -500, z0: -860, x1: 960, z1: 650 };
export interface Pencere { x0: number; z0: number; x1: number; z1: number }
const R = { zemin: '#39332d', bina: '#6b5f52', arka: '#4d443b', kenar: '#93866f', yol: '#efe3c6', carsi: '#dca75f', toprak: '#b4946a', parke: '#dccfb2', tarla: '#54492f', kir: '#4b4733', saha: '#5d7f52', meydan: '#8d8069', egri: '#7d7455', park: '#4d6a48', patika: '#c6ba92', su: '#357783', kopru: '#c4553a', iskele: '#a47a4c' };
const YOL_RENGI: Record<YolYuzeyi, string> = { asfalt: R.yol, parke: R.parke, carsi: R.carsi, toprak: R.toprak };

const cizgi = (g: G, n: readonly N2[]) => { g.beginPath(); n.forEach(([x, z], i) => (i ? g.lineTo(x, z) : g.moveTo(x, z))); };

/** Çizginin sığdığı dikdörtgen; pencerenin dışında kalanlar hiç çizilmez. */
const kutular = new WeakMap<readonly N2[], Pencere>();
const kutu = (n: readonly N2[]): Pencere => {
  let k = kutular.get(n);
  if (!k) { k = { x0: Infinity, z0: Infinity, x1: -Infinity, z1: -Infinity }; for (const [x, z] of n) { k.x0 = Math.min(k.x0, x); k.z0 = Math.min(k.z0, z); k.x1 = Math.max(k.x1, x); k.z1 = Math.max(k.z1, z); } kutular.set(n, k); }
  return k;
};

/** Dağ yolunun çevresindeki tepelerin eş yükselti eğrileri; bir kez hesaplanır. */
let egriler: Float32Array | undefined;
function egrileriBul(): Float32Array {
  const A = 14, X0 = 240, Z0 = -812, nx = 52, nz = 28, y = new Float32Array((nx + 1) * (nz + 1)), l: number[] = [];
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const x = X0 + i * A, z = Z0 + j * A; y[j * (nx + 1) + i] = z < yolZ(x) - 6 ? hamZeminY(x, z) : 0; }
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) for (const h of [5, 13, 21, 29, 37]) {
    const k = [[0, 0], [1, 0], [1, 1], [0, 1]] as const, d = k.map(([a, b]) => y[(j + b) * (nx + 1) + i + a]), u: number[] = [];
    for (let q = 0; q < 4; q++) { const r = (q + 1) % 4; if (d[q] > h !== d[r] > h) { const t = (h - d[q]) / (d[r] - d[q]); u.push(X0 + (i + k[q][0] + (k[r][0] - k[q][0]) * t) * A, Z0 + (j + k[q][1] + (k[r][1] - k[q][1]) * t) * A); } }
    if (u.length === 4) l.push(...u);
  }
  return new Float32Array(l);
}

/** Dizideki binaların taban izleri: x, z, yerel x yönü (2), yarı boylar (2). */
function kutulariCiz(g: G, d: Float32Array, adim: number, renk: string, p: Pencere): void {
  g.fillStyle = renk;
  g.beginPath();
  for (let i = 0; i < d.length; i += adim) {
    const x = d[i], z = d[i + 1];
    if (x < p.x0 - 20 || x > p.x1 + 20 || z < p.z0 - 20 || z > p.z1 + 20) continue;
    const ax = d[i + 2] * d[i + 4], az = d[i + 3] * d[i + 4], bx = -d[i + 3] * d[i + 5], bz = d[i + 2] * d[i + 5];
    g.moveTo(x - ax - bx, z - az - bz); g.lineTo(x + ax - bx, z + az - bz); g.lineTo(x + ax + bx, z + az + bz); g.lineTo(x - ax + bx, z - az + bz);
    g.closePath();
  }
  g.fill();
}

/** Haritayı metre ölçüsünde çizer; g önceden kaydırılmış ve ölçeklenmiş olmalıdır. izler: binaların taban izleri; uzakEvler: arkada kalan evler; p: görünen yer. */
export function haritaCiz(g: G, izler: Float32Array, uzakEvler: Float32Array, p: Pencere): void {
  const gorunur = (n: readonly N2[], pay = 0) => { const k = kutu(n); return k.x1 + pay > p.x0 && k.x0 - pay < p.x1 && k.z1 + pay > p.z0 && k.z0 - pay < p.z1; };
  const doldur = (n: readonly N2[], renk: string) => { if (!gorunur(n)) return; g.fillStyle = renk; cizgi(g, n); g.fill(); };
  g.lineJoin = g.lineCap = 'round';
  g.fillStyle = R.zemin;
  g.fillRect(p.x0 - 2, p.z0 - 2, p.x1 - p.x0 + 4, p.z1 - p.z0 + 4);
  doldur(TARLA, R.tarla);
  doldur(KIR, R.kir);
  if (p.x1 > 240 && p.z0 < -420) {
    const e = (egriler ??= egrileriBul());
    g.beginPath();
    for (let i = 0; i < e.length; i += 4) { g.moveTo(e[i], e[i + 1]); g.lineTo(e[i + 2], e[i + 3]); }
    g.strokeStyle = R.egri; g.lineWidth = 1; g.stroke();
  }
  doldur(NEHIR, R.su);
  for (const n of [PARK, BANEHANE, KUZEY_SAHIL, DICLE_PARK, CUDI_PARK]) doldur(n, R.park);
  for (const a of ACIK_ALANLAR) doldur(a.alan, a.park ? R.park : a.ad === 'otopark' ? R.meydan : R.saha);
  for (const s of SIMGELER) doldur(s.alan, R.meydan);
  g.strokeStyle = R.patika;
  for (const y of PATIKALAR) if (gorunur(y.hat.n, y.en)) { g.lineWidth = y.en; cizgi(g, y.hat.n); g.stroke(); }
  kutulariCiz(g, uzakEvler, EV_BOYU, R.arka, p);
  kutulariCiz(g, izler, 6, R.bina, p);
  const yollar = [...YOLLAR].reverse().filter((y) => gorunur(y.hat.n, y.yari + 3));
  for (const [renk, ek] of [[R.kenar, 1], [null, 0]] as const) for (const y of yollar) { g.strokeStyle = renk ?? YOL_RENGI[y.yuzey]; g.lineWidth = (y.yari + ek * Math.max(1.2, y.kaldirim)) * 2; cizgi(g, y.hat.n); g.stroke(); }
  // Bulvarın ortasındaki yeşil refüj
  for (const y of yollar) if (y.refuj) { g.strokeStyle = R.park; g.lineWidth = y.refuj * 2; cizgi(g, y.hat.n); g.stroke(); }
  g.fillStyle = R.carsi; g.beginPath(); g.arc(MEYDAN.x, MEYDAN.z, MEYDAN.r, 0, 7); g.fill();
  // Birca Belek'in surları
  g.strokeStyle = R.kenar;
  if (p.x1 > 90 && p.x0 < 230 && p.z0 < -230) for (const s of KALE) if (s.tur === 'sur') { g.lineWidth = s.stil === 'alcak' ? 1.2 : 2.2; cizgi(g, [s.a, s.b]); g.stroke(); }
  g.lineCap = 'butt';
  g.strokeStyle = R.kopru; g.lineWidth = KOPRU.yari * 2; cizgi(g, KOPRU.hat.n); g.stroke();
  g.strokeStyle = R.iskele; g.lineWidth = 2.6; cizgi(g, [[ISKELE.x, ISKELE.z], [ISKELE.x + Math.sin(ISKELE.yon) * ISKELE.boy, ISKELE.z + Math.cos(ISKELE.yon) * ISKELE.boy]]); g.stroke();
}
const NEHIR: readonly N2[] = [...SOL_KIYI, ...[...SAG_KIYI].reverse()];

/** Haritada kemer simgesiyle gösterilen tarihî yapılar. */
export const YAPILAR: readonly { x: number; z: number }[] = SIMGELER;

export type Simge = RenkAdi;
export const SIMGE_RENGI: Readonly<Record<Simge, string>> = RENKLER;

/** Ekran ölçüsünde simge. aci: oyuncu ve aracın yönü (ekranda, saat yönünde). */
export function simgeCiz(g: G, s: Simge, x: number, y: number, r: number, aci = 0): void {
  g.save();
  g.translate(x, y);
  g.fillStyle = SIMGE_RENGI[s];
  g.strokeStyle = '#1b1917';
  g.lineWidth = Math.max(1.5, r * 0.2);
  g.lineJoin = 'round';
  g.beginPath();
  if (s === 'oyuncu') { g.rotate(aci); g.moveTo(0, -r * 1.15); g.lineTo(r * 0.85, r * 0.9); g.lineTo(0, r * 0.45); g.lineTo(-r * 0.85, r * 0.9); g.closePath(); }
  else if (s === 'arac') { g.rotate(aci); g.roundRect(-r * 0.55, -r, r * 1.1, r * 2, r * 0.35); }
  else if (s === 'isaret') { g.arc(0, -r * 0.9, r * 0.75, Math.PI * 0.86, Math.PI * 2.14); g.lineTo(0, r * 0.7); g.closePath(); }
  else if (s === 'cesme') { g.moveTo(0, -r); g.bezierCurveTo(r * 1.1, r * 0.2, r * 0.7, r, 0, r); g.bezierCurveTo(-r * 0.7, r, -r * 1.1, r * 0.2, 0, -r); }
  else if (s === 'kapi') g.arc(0, 0, r * 0.7, 0, 7);
  else if (s === 'is') g.roundRect(-r * 0.95, -r * 0.6, r * 1.9, r * 1.45, r * 0.25);
  else if (s === 'giyim') { g.moveTo(-r * 0.35, -r * 0.85); g.quadraticCurveTo(0, -r * 0.45, r * 0.35, -r * 0.85); g.lineTo(r * 1.1, -r * 0.4); g.lineTo(r * 0.8, r * 0.15); g.lineTo(r * 0.55, 0); g.lineTo(r * 0.55, r * 0.95); g.lineTo(-r * 0.55, r * 0.95); g.lineTo(-r * 0.55, 0); g.lineTo(-r * 0.8, r * 0.15); g.lineTo(-r * 1.1, -r * 0.4); }
  else if (s === 'silah') { g.moveTo(-r * 1.1, -r * 0.7); g.lineTo(r * 1.1, -r * 0.7); g.lineTo(r * 1.1, -r * 0.1); g.lineTo(r * 0.1, -r * 0.1); g.lineTo(-r * 0.05, r * 0.3); g.lineTo(-r * 0.4, r * 0.3); g.lineTo(-r * 0.6, r); g.lineTo(-r * 1.15, r); g.lineTo(-r * 0.9, -r * 0.1); g.lineTo(-r * 1.1, -r * 0.1); }
  else if (s === 'alet') { g.moveTo(0, -r * 0.95); g.lineTo(r * 0.7, 0); g.lineTo(0, r * 0.95); g.lineTo(-r * 0.7, 0); }
  else if (s === 'yapi') { g.moveTo(-r * 0.85, r * 0.85); g.lineTo(-r * 0.85, -r * 0.05); g.quadraticCurveTo(-r * 0.7, -r * 0.75, 0, -r * 1.15); g.quadraticCurveTo(r * 0.7, -r * 0.75, r * 0.85, -r * 0.05); g.lineTo(r * 0.85, r * 0.85); g.closePath(); }
  else for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2, q = r * (i % 2 ? 0.8 : 1.12); g.lineTo(Math.cos(a) * q, Math.sin(a) * q); }
  g.closePath();
  g.stroke();
  g.fill();
  g.fillStyle = '#1b1917';
  if (s === 'arac') g.fillRect(-r * 0.36, -r * 0.5, r * 0.72, r * 0.42);
  if (s === 'isaret') { g.beginPath(); g.arc(0, -r * 0.9, r * 0.28, 0, 7); g.fill(); }
  if (s === 'yapi') { g.beginPath(); g.moveTo(-r * 0.32, r * 0.85); g.lineTo(-r * 0.32, r * 0.1); g.quadraticCurveTo(-r * 0.25, -r * 0.3, 0, -r * 0.5); g.quadraticCurveTo(r * 0.25, -r * 0.3, r * 0.32, r * 0.1); g.lineTo(r * 0.32, r * 0.85); g.fill(); }
  if (s === 'garaj') {
    // İngiliz anahtarı
    g.rotate(Math.PI / 4);
    g.fillRect(-r * 0.15, -r * 0.35, r * 0.3, r * 1.05);
    g.beginPath(); g.arc(0, -r * 0.42, r * 0.38, 0, 7); g.fill();
    g.fillStyle = SIMGE_RENGI.garaj;
    g.fillRect(-r * 0.13, -r * 0.95, r * 0.26, r * 0.52);
  }
  if (s === 'is') { g.fillRect(-r * 0.95, r * 0.02, r * 1.9, r * 0.14); g.fillRect(-r * 0.16, -r * 0.08, r * 0.32, r * 0.36); g.beginPath(); g.roundRect(-r * 0.4, -r * 0.95, r * 0.8, r * 0.4, r * 0.12); g.lineWidth = r * 0.17; g.stroke(); }
  if (s === 'gorev') { g.font = `800 ${r * 1.5}px "Segoe UI", system-ui, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('!', 0, r * 0.06); }
  if (s === 'yaris') for (let i = 0; i < 9; i++) if (i % 2 === 0) g.fillRect(((i % 3) - 1.5) * r * 0.42, (Math.floor(i / 3) - 1.5) * r * 0.42, r * 0.42, r * 0.42);
  g.restore();
}

/** Haritada gösterilecek her şey; oyun her karede yeniler, iki harita da bunu çizer. */
export interface HaritaDurumu {
  oyuncu: { x: number; z: number; yon: number };
  aracta: boolean;
  /** Küçük haritada yukarı bakan yön (kameranın baktığı yön). */
  bakis: number;
  hiz: number;
  arac: { x: number; z: number; yon: number };
  hedef: { x: number; z: number; tur: 'gorev' | 'isaret' } | null;
  rota: readonly N2[];
  simgeler: { x: number; z: number; tur: Simge }[];
  rakipler: { x: number; z: number; renk: string }[];
  /** Aranırken: son görülen yer ve çevresindeki arama çemberi. */
  arama: { x: number; z: number; r: number; arama: boolean } | null;
}

/** Arama çemberi. Ölçü birimi metre olan tuvale çizilir; px: bir pikselin metre karşılığı. */
export function aramaCiz(g: G, a: NonNullable<HaritaDurumu['arama']>, px: number): void {
  g.beginPath();
  g.arc(a.x, a.z, a.r, 0, 7);
  g.fillStyle = a.arama ? '#f08a3c30' : '#d84a2c30';
  g.fill();
  g.strokeStyle = a.arama ? '#f08a3c' : '#e0593f';
  g.lineWidth = 2 * px;
  g.stroke();
}
