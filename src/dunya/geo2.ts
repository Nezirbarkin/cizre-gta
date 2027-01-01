/** Harita düzlemindeki (x, z) nokta ve çizgilerle ilgili küçük hesaplar. */
export type N2 = readonly [number, number];

export const uzak2 = (a: N2, b: N2): number => Math.hypot(a[0] - b[0], a[1] - b[1]);

/** Noktanın doğru parçasına uzaklığının karesi. Harita kurulurken milyonlarca kez çağrılır. */
function parcaUzakligi2(x: number, z: number, ax: number, az: number, bx: number, bz: number): number {
  const dx = bx - ax, dz = bz - az, l = dx * dx + dz * dz, t = l ? Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l)) : 0, u = x - ax - dx * t, v = z - az - dz * t;
  return u * u + v * v;
}

export function parcaUzakligi(x: number, z: number, a: N2, b: N2): number {
  return Math.sqrt(parcaUzakligi2(x, z, a[0], a[1], b[0], b[1]));
}

export function cizgiUzakligi(x: number, z: number, c: readonly N2[]): number {
  let en = Infinity;
  for (let i = 0; i + 1 < c.length; i++) en = Math.min(en, parcaUzakligi(x, z, c[i], c[i + 1]));
  return en;
}

/** Uzun sınırların kenarları z'ye göre sekizer metrelik satırlara ayrılır; nokta yalnızca kendi satırındaki kenarlara bakar. */
const SATIR = 8;
interface Satirlar { bas: number; satir: Float64Array[] }
const satirlar = new WeakMap<readonly N2[], Satirlar>();
function satirlaraAyir(p: readonly N2[]): Satirlar {
  let z0 = Infinity, z1 = -Infinity;
  for (const [, z] of p) { z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
  const bas = Math.floor(z0 / SATIR), l: number[][] = Array.from({ length: Math.floor(z1 / SATIR) - bas + 1 }, () => []);
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    const [ax, az] = p[i], [bx, bz] = p[j];
    if (az !== bz) for (let s = Math.floor(Math.min(az, bz) / SATIR); s <= Math.floor(Math.max(az, bz) / SATIR); s++) l[s - bas].push(ax, az, bx, bz);
  }
  const s = { bas, satir: l.map((q) => new Float64Array(q)) };
  satirlar.set(p, s);
  return s;
}

export function icinde(x: number, z: number, p: readonly N2[]): boolean {
  let ic = false;
  if (p.length > 16) {
    const s = satirlar.get(p) ?? satirlaraAyir(p), l = s.satir[Math.floor(z / SATIR) - s.bas];
    if (l) for (let i = 0; i < l.length; i += 4) { const az = l[i + 1], bz = l[i + 3]; if (az > z !== bz > z && x < ((l[i + 2] - l[i]) * (z - az)) / (bz - az) + l[i]) ic = !ic; }
    return ic;
  }
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    const [ax, az] = p[i], [bx, bz] = p[j];
    if (az > z !== bz > z && x < ((bx - ax) * (z - az)) / (bz - az) + ax) ic = !ic;
  }
  return ic;
}

/** Köşeleri yuvarlar (Chaikin); uç noktalar yerinde kalır. */
export function yuvarlat(c: readonly N2[], kez = 1): N2[] {
  let s = [...c];
  for (let k = 0; k < kez; k++) {
    const y: N2[] = [s[0]];
    for (let i = 0; i + 1 < s.length; i++) {
      const [a, b] = [s[i], s[i + 1]];
      if (i > 0) y.push([a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25]);
      if (i + 2 < s.length) y.push([a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75]);
    }
    y.push(s[s.length - 1]);
    s = y;
  }
  return s;
}

const KUME = 6;
/** Üzerinde metreyle ilerlenebilen çizgi. */
export class Hat {
  readonly boy: number;
  private birikim: number[] = [0];
  private sinir = [Infinity, Infinity, -Infinity, -Infinity];
  /** Altışar parçalık kümelerin sınır kutuları; uzaktakiler hesaplanmadan elenir. */
  private kume: number[] = [];
  constructor(readonly n: readonly N2[]) {
    for (let i = 1; i < n.length; i++) this.birikim.push(this.birikim[i - 1] + uzak2(n[i - 1], n[i]));
    this.boy = this.birikim[n.length - 1];
    const s = this.sinir;
    for (const [x, z] of n) { s[0] = Math.min(s[0], x); s[1] = Math.min(s[1], z); s[2] = Math.max(s[2], x); s[3] = Math.max(s[3], z); }
    for (let i = 0; i + 1 < n.length; i += KUME) { const k = [Infinity, Infinity, -Infinity, -Infinity]; for (let j = i; j <= Math.min(i + KUME, n.length - 1); j++) { const [x, z] = n[j]; k[0] = Math.min(k[0], x); k[1] = Math.min(k[1], z); k[2] = Math.max(k[2], x); k[3] = Math.max(k[3], z); } this.kume.push(...k); }
  }

  /** Noktaya en yakın yer: çizgi boyunca uzaklık (s) ve aradaki mesafe (d). */
  enYakin(x: number, z: number): { s: number; d: number } {
    const k = this.kume, son = this.n.length - 1;
    let en = 0, d = Infinity;
    for (let g = 0, i = 0; i < son; g += 4, i += KUME) {
      // Kümenin kutusu bulunandan uzaksa içine bakılmaz.
      const kx = Math.max(0, k[g] - x, x - k[g + 2]), kz = Math.max(0, k[g + 1] - z, z - k[g + 3]);
      if (kx * kx + kz * kz > d) continue;
      for (let j = i; j < Math.min(i + KUME, son); j++) { const a = this.n[j], b = this.n[j + 1], u = parcaUzakligi2(x, z, a[0], a[1], b[0], b[1]); if (u < d) { d = u; en = j; } }
    }
    const [ax, az] = this.n[en], bx = this.n[en + 1][0] - ax, bz = this.n[en + 1][1] - az, l = Math.sqrt(bx * bx + bz * bz) || 1;
    return { s: this.birikim[en] + Math.min(1, Math.max(0, ((x - ax) * bx + (z - az) * bz) / (l * l))) * l, d: Math.sqrt(d) };
  }

  /** Nokta çizgiye 'pay' metreden yakın mı? Uzaktakileri hesaplamadan eler. */
  yakin(x: number, z: number, pay: number): boolean {
    const s = this.sinir;
    if (x < s[0] - pay || z < s[1] - pay || x > s[2] + pay || z > s[3] + pay) return false;
    const k = this.kume, son = this.n.length - 1;
    for (let g = 0, i = 0; i < son; g += 4, i += KUME) {
      if (x < k[g] - pay || z < k[g + 1] - pay || x > k[g + 2] + pay || z > k[g + 3] + pay) continue;
      for (let j = i; j < Math.min(i + KUME, son); j++) if (parcaUzakligi(x, z, this.n[j], this.n[j + 1]) < pay) return true;
    }
    return false;
  }

  /** Kutu çizgiye 'pay' metreden yakın mı? */
  kutuYakin(k: Kutu2, pay: number): boolean {
    const yc = Math.hypot(k.hx, k.hz) + pay, n = this.n, m = this.kume, son = n.length - 1;
    for (let g = 0, i = 0; i < son; g += 4, i += KUME) {
      if (k.x < m[g] - yc || k.z < m[g + 1] - yc || k.x > m[g + 2] + yc || k.z > m[g + 3] + yc) continue;
      for (let j = i; j < Math.min(i + KUME, son); j++) { const a = n[j], b = n[j + 1]; if (parcaUzakligi2(k.x, k.z, a[0], a[1], b[0], b[1]) < yc * yc && kutuCizgiUzakligi(k, [a, b]) < pay) return true; }
    }
    return false;
  }

  /** s metredeki nokta ve ilerleme yönü. */
  nokta(s: number): { x: number; z: number; yx: number; yz: number } {
    const b = this.birikim;
    // s'den küçük olmayan ilk köşe, ikiye bölerek bulunur.
    let i = 1, son = b.length - 1;
    while (i < son) { const o = (i + son) >> 1; if (b[o] < s) i = o + 1; else son = o; }
    const l = b[i] - b[i - 1] || 1, t = (s - b[i - 1]) / l, a = this.n[i - 1], c = this.n[i];
    return { x: a[0] + (c[0] - a[0]) * t, z: a[1] + (c[1] - a[1]) * t, yx: (c[0] - a[0]) / l, yz: (c[1] - a[1]) / l };
  }

  /** Kırıklarda yönü yumuşatan kenar noktası; yan > 0 gidiş yönünün sağıdır. */
  yan(s: number, yan: number): N2 {
    const p = this.nokta(s), a = this.nokta(Math.max(0, s - 0.6)), b = this.nokta(Math.min(this.boy, s + 0.6));
    const yx = a.yx + b.yx, yz = a.yz + b.yz, l = Math.hypot(yx, yz) || 1;
    return [p.x - (yz / l) * yan, p.z + (yx / l) * yan];
  }
}

/** Yönlü dikdörtgen: merkez, yerel x yönü (cx, cz) ve yarı boylar. */
export interface Kutu2 { x: number; z: number; cx: number; cz: number; hx: number; hz: number }

export const kutuKoseleri = (k: Kutu2): N2[] =>
  ([[-1, -1], [1, -1], [1, 1], [-1, 1]] as const).map(([a, b]) => [k.x + k.cx * k.hx * a - k.cz * k.hz * b, k.z + k.cz * k.hx * a + k.cx * k.hz * b]);

export function kutularKesisir(a: Kutu2, b: Kutu2, pay = 0): boolean {
  const dx = b.x - a.x, dz = b.z - a.z;
  for (const [ex, ez] of [[a.cx, a.cz], [-a.cz, a.cx], [b.cx, b.cz], [-b.cz, b.cx]]) {
    const ra = a.hx * Math.abs(ex * a.cx + ez * a.cz) + a.hz * Math.abs(-ex * a.cz + ez * a.cx);
    const rb = b.hx * Math.abs(ex * b.cx + ez * b.cz) + b.hz * Math.abs(-ex * b.cz + ez * b.cx);
    if (Math.abs(dx * ex + dz * ez) >= ra + rb - pay) return false;
  }
  return true;
}

/** Bir çizginin kutuya en yakın uzaklığı; içinden geçiyorsa 0. */
export function kutuCizgiUzakligi(k: Kutu2, c: readonly N2[]): number {
  const kose = kutuKoseleri(k);
  let en = Infinity;
  for (let i = 0; i + 1 < c.length; i++) {
    const A = c[i], B = c[i + 1], adx = A[0] - k.x, adz = A[1] - k.z, bdx = B[0] - k.x, bdz = B[1] - k.z;
    const ax = adx * k.cx + adz * k.cz, az = -adx * k.cz + adz * k.cx, bx = bdx * k.cx + bdz * k.cz, bz = -bdx * k.cz + bdz * k.cx;
    // Parça kutuyu kesiyor mu? (Liang-Barsky)
    let t0 = 0, t1 = 1, keser = true;
    for (let e = 0; e < 2; e++) {
      const bas = e ? az : ax, d = (e ? bz : bx) - bas, h = e ? k.hz : k.hx;
      if (Math.abs(d) < 1e-9) { if (Math.abs(bas) > h) keser = false; continue; }
      const p = (-h - bas) / d, q = (h - bas) / d;
      t0 = Math.max(t0, Math.min(p, q));
      t1 = Math.min(t1, Math.max(p, q));
    }
    if (keser && t0 <= t1) return 0;
    let u = Math.max(0, Math.abs(ax) - k.hx), v = Math.max(0, Math.abs(az) - k.hz);
    en = Math.min(en, u * u + v * v);
    u = Math.max(0, Math.abs(bx) - k.hx); v = Math.max(0, Math.abs(bz) - k.hz);
    en = Math.min(en, u * u + v * v);
    for (const q of kose) en = Math.min(en, parcaUzakligi2(q[0], q[1], A[0], A[1], B[0], B[1]));
  }
  return Math.sqrt(en);
}

/** Uzun kıyı çizgilerini z satırlarına bölüp hızlı sorgulatır. */
export class SatirliCizgi {
  /** Satırdaki parçaların uçları: ax, az, bx, bz */
  private satir = new Map<number, number[]>();
  constructor(c: readonly N2[], private boy = 40) {
    for (let i = 0; i + 1 < c.length; i++) for (let k = Math.floor(Math.min(c[i][1], c[i + 1][1]) / boy); k <= Math.floor(Math.max(c[i][1], c[i + 1][1]) / boy); k++) {
      const l = this.satir.get(k) ?? [];
      l.push(...c[i], ...c[i + 1]);
      this.satir.set(k, l);
    }
  }

  /** Satır boyundan uzaktaki çizgiler için sabit bir üst değer döner. */
  uzaklik(x: number, z: number): number {
    const k = Math.floor(z / this.boy);
    let en = this.boy * this.boy;
    for (let i = k - 1; i <= k + 1; i++) { const l = this.satir.get(i); if (l) for (let j = 0; j < l.length; j += 4) en = Math.min(en, parcaUzakligi2(x, z, l[j], l[j + 1], l[j + 2], l[j + 3])); }
    return Math.sqrt(en);
  }

  /** Noktadan sağa (+x) giden ışının çizgiyi kesme sayısı tek mi? */
  sagdaTek(x: number, z: number): boolean {
    let ic = false;
    const l = this.satir.get(Math.floor(z / this.boy));
    if (l) for (let i = 0; i < l.length; i += 4) { const ax = l[i], az = l[i + 1], bz = l[i + 3]; if (az > z !== bz > z && x < ((l[i + 2] - ax) * (z - az)) / (bz - az) + ax) ic = !ic; }
    return ic;
  }
}

/** Kutuları 32 metrelik gözlere ayırır; "yakınımda hangi kutular var" sorusu bütün listeyi dolaşmaz. */
export class KutuIzgarasi<T extends Kutu2> {
  private goz = new Map<number, T[]>();
  constructor(l: readonly T[] = []) { for (const k of l) this.ekle(k); }
  ekle(k: T): void {
    const r = Math.hypot(k.hx, k.hz) + 1;
    for (let i = Math.floor((k.x - r) / 32); i <= Math.floor((k.x + r) / 32); i++) for (let j = Math.floor((k.z - r) / 32); j <= Math.floor((k.z + r) / 32); j++) { const a = i * 4096 + j, l = this.goz.get(a); if (l) l.push(k); else this.goz.set(a, [k]); }
  }
  /** r yarıçapındaki daireye değebilecek kutulardan biri koşulu sağlıyor mu? */
  biri(x: number, z: number, r: number, kosul: (k: T) => boolean): boolean {
    for (let i = Math.floor((x - r) / 32); i <= Math.floor((x + r) / 32); i++) for (let j = Math.floor((z - r) / 32); j <= Math.floor((z + r) / 32); j++) if (this.goz.get(i * 4096 + j)?.some(kosul)) return true;
    return false;
  }
  /** Noktanın gözündeki kutular; kutulara en çok bir metre uzaktaki noktalar için eksiksizdir. */
  yakin(x: number, z: number): readonly T[] { return this.goz.get(Math.floor(x / 32) * 4096 + Math.floor(z / 32)) ?? []; }
}
