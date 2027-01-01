import veri from '../veri/trafik.json';
import { Hat, uzak2, type N2 } from '../dunya/geo2';
import { KAVSAKLAR, YOLLAR, yolBul, yolY, type Yol, type YolAdi } from '../dunya/harita';

/**
 * Trafik şeritleri: iki kavşak arasındaki yönlü yollar ve kavşak içindeki dönüşler.
 * Haritadaki yollardan üretilir; yayalara ayrılmış çarşıya, dar mahalle sokaklarına, parklara, tarlalara ve kaleye araç girmez.
 */
export interface Serit {
  id: number;
  tur: 'yol' | 'donus';
  yol: YolAdi | null;
  boy: number;
  /** Her metrede bir nokta: x, z, yükseklik ve ilerleme yönü. */
  x: Float32Array; z: Float32Array; y: Float32Array; yx: Float32Array; yz: Float32Array;
  /** Her noktada izin verilen en yüksek hız (m/sn). */
  hiz: Float32Array;
  sonraki: number[];
  kavsak: number;
  /** Dönüşlerde geçiş hakkı: 2 ana yol boyunca düz, 1 ana yoldan yan yola, 0 yan yoldan ana yola. */
  oncelik: 0 | 1 | 2;
  /** Aynı kavşakta yolu kesişen dönüşler. */
  cakisan: Set<number>;
}
export interface Yer { x: number; z: number; yx: number; yz: number; /** Yol yüksekliği ve gidiş yönündeki eğim */ y: number; egim: number }
export const bosYer = (): Yer => ({ x: 0, z: 0, yx: 0, yz: 0, y: 0, egim: 0 });

/** Trafiğe açık yollar ve hız sınırları (m/sn). */
const HIZLAR = veri.yollar as Partial<Record<YolAdi, number>>;
const TASIT = YOLLAR.filter((y) => HIZLAR[y.ad]);

/** İki yolun değdiği yer: her birinin kaçıncı metresinde olduğu. */
interface Degme { x: number; z: number; yol: [Yol, number][] }
/** Bir ya da birkaç değme yerinden oluşan kavşak; yol başına en küçük ve en büyük metre. */
interface Kavsak { x: number; z: number; gecis: Map<Yol, [number, number]>; no: number }
/** Kavşaktan çıkan yol kolu. */
interface Kol { yol: Yol; kavsak: Kavsak; /** Metrenin arttığı yöne mi gidiyor? */ ileri: boolean; /** Durma çizgisi */ s: number; gelen: number; giden: number }
interface Parca { yol: Yol; a: Kol; b: Kol }

const kapali = (y: Yol): boolean => uzak2(y.hat.n[0], y.hat.n[y.hat.n.length - 1]) < 1;
const sar = (y: Yol, s: number): number => (kapali(y) ? ((s % y.hat.boy) + y.hat.boy) % y.hat.boy : Math.min(y.hat.boy, Math.max(0, s)));

/** Trafik araçlarının dönebildiği en dar yay (metre). */
const EN_DAR = 3.9;

function orneklere(n: N2[], enHiz: number): Pick<Serit, 'boy' | 'x' | 'z' | 'y' | 'yx' | 'yz' | 'hiz'> {
  // Eşit aralıklı noktalara böl
  const uz = [0];
  for (let i = 1; i < n.length; i++) uz.push(uz[i - 1] + Math.hypot(n[i][0] - n[i - 1][0], n[i][1] - n[i - 1][1]));
  const boy = uz[uz.length - 1], adet = Math.max(2, Math.round(boy) + 1), d = boy / (adet - 1), dizi = () => new Float32Array(adet);
  const s = { boy, x: dizi(), z: dizi(), y: dizi(), yx: dizi(), yz: dizi(), hiz: dizi() };
  for (let i = 0, k = 0; i < adet; i++) {
    const u = i * d;
    while (k < n.length - 2 && uz[k + 1] < u) k++;
    const t = Math.min(1, (u - uz[k]) / (uz[k + 1] - uz[k] || 1));
    s.x[i] = n[k][0] + (n[k + 1][0] - n[k][0]) * t;
    s.z[i] = n[k][1] + (n[k + 1][1] - n[k][1]) * t;
  }
  // Aracın dönemeyeceği kadar keskin köşeler yumuşatılır; uçlar yerinde kalır.
  for (let kez = 0; kez < 60; kez++) {
    const keskin: number[] = [];
    for (let i = 2; i < adet - 2; i++) { const ux = s.x[i] - s.x[i - 1], uz = s.z[i] - s.z[i - 1], vx = s.x[i + 1] - s.x[i], vz = s.z[i + 1] - s.z[i]; if (Math.abs(Math.atan2(ux * vz - uz * vx, ux * vx + uz * vz)) > d / EN_DAR) keskin.push(i); }
    if (!keskin.length) break;
    for (const i of keskin) for (let j = Math.max(1, i - 2); j <= Math.min(adet - 2, i + 2); j++) for (const u of [s.x, s.z]) u[j] = (u[j - 1] + 2 * u[j] + u[j + 1]) / 4;
  }
  for (let i = 0; i < adet; i++) s.y[i] = yolY(s.x[i], s.z[i]);
  for (let i = 0; i < adet; i++) {
    const a = Math.max(0, i - 1), b = Math.min(adet - 1, i + 1), dx = s.x[b] - s.x[a], dz = s.z[b] - s.z[a], l = Math.hypot(dx, dz) || 1;
    s.yx[i] = dx / l; s.yz[i] = dz / l;
  }
  for (let i = 0; i < adet; i++) {
    const a = Math.max(0, i - 3), b = Math.min(adet - 1, i + 3), aci = Math.abs(Math.atan2(s.yx[a] * s.yz[b] - s.yz[a] * s.yx[b], s.yx[a] * s.yx[b] + s.yz[a] * s.yz[b]));
    s.hiz[i] = Math.min(enHiz, Math.max(2.6, Math.sqrt(veri.yanIvme / Math.max(aci / ((b - a) * d), 1e-4))));
  }
  return s;
}

/** Yolların uçlarının başka yola değdiği ve yolların kesiştiği yerler. */
function degmeler(): Degme[] {
  const l: Degme[] = [];
  TASIT.forEach((a, i) => TASIT.forEach((b, j) => {
    if (i === j) return;
    // a'nın uçları b'ye değiyor mu?
    if (!kapali(a)) for (const s of [0, a.hat.boy]) { const p = a.hat.nokta(s); if (b.hat.yakin(p.x, p.z, b.yari + 4)) l.push({ x: p.x, z: p.z, yol: [[a, s], [b, b.hat.enYakin(p.x, p.z).s]] }); }
    if (i > j) return;
    // Ortadan kesişme
    let sa = 0;
    for (let q = 0; q + 1 < a.hat.n.length; q++) {
      const [ax, az] = a.hat.n[q], [bx, bz] = a.hat.n[q + 1], la = Math.hypot(bx - ax, bz - az);
      if (b.hat.yakin((ax + bx) / 2, (az + bz) / 2, la / 2 + 0.1)) for (let w = 0, sb = 0; w + 1 < b.hat.n.length; w++) {
        const [cx, cz] = b.hat.n[w], [dx, dz] = b.hat.n[w + 1], lb = Math.hypot(dx - cx, dz - cz), D = (bx - ax) * (dz - cz) - (bz - az) * (dx - cx);
        if (Math.abs(D) > 1e-6) {
          const t = ((cx - ax) * (dz - cz) - (cz - az) * (dx - cx)) / D, u = ((cx - ax) * (bz - az) - (cz - az) * (bx - ax)) / D;
          if (t >= 0 && t < 1 && u >= 0 && u < 1) l.push({ x: ax + (bx - ax) * t, z: az + (bz - az) * t, yol: [[a, sa + la * t], [b, sb + lb * u]] });
        }
        sb += lb;
      }
      sa += la;
    }
  }));
  return l;
}

/** Yakın değme yerlerini kavşaklarda toplar. */
function kavsaklariKur(): { kavsaklar: Kavsak[]; parcalar: Parca[] } {
  const D = degmeler(), kume = D.map((_, i) => i);
  const kok = (i: number): number => (kume[i] === i ? i : (kume[i] = kok(kume[i])));
  D.forEach((a, i) => D.forEach((b, j) => { if (j > i && Math.hypot(a.x - b.x, a.z - b.z) < 13) kume[kok(j)] = kok(i); }));
  for (;;) {
    const m = new Map<number, Kavsak>();
    D.forEach((d, i) => {
      const k = m.get(kok(i)) ?? { x: 0, z: 0, gecis: new Map(), no: kok(i) };
      for (const [y, s0] of d.yol) {
        const g = k.gecis.get(y);
        let s = s0;
        // Kapalı yolda sayım baştan başladığı yerde kopmasın
        if (g && kapali(y)) { while (s - g[0] > y.hat.boy / 2) s -= y.hat.boy; while (g[0] - s > y.hat.boy / 2) s += y.hat.boy; }
        k.gecis.set(y, g ? [Math.min(g[0], s), Math.max(g[1], s)] : [s, s]);
      }
      m.set(kok(i), k);
    });
    const K = [...m.values()];
    for (const k of K) { const n = D.filter((_, i) => kok(i) === k.no); k.x = n.reduce((t, d) => t + d.x, 0) / n.length; k.z = n.reduce((t, d) => t + d.z, 0) / n.length; }
    const parcalar: Parca[] = [];
    let birles: [number, number] | null = null;
    for (const y of TASIT) {
      const l = K.filter((k) => k.gecis.has(y)).sort((a, b) => a.gecis.get(y)![0] - b.gecis.get(y)![0]), n = kapali(y) ? l.length : l.length - 1;
      for (let i = 0; i < n; i++) {
        const A = l[i], B = l[(i + 1) % l.length], ek = i + 1 === l.length ? y.hat.boy : 0, a = durma(y, A, true), b = durma(y, B, false);
        if (b + ek - a < 7) { birles ??= [A.no, B.no]; continue; }
        parcalar.push({ yol: y, a: { yol: y, kavsak: A, ileri: true, s: a, gelen: -1, giden: -1 }, b: { yol: y, kavsak: B, ileri: false, s: b + ek, gelen: -1, giden: -1 } });
      }
    }
    if (birles && birles[0] !== birles[1]) { kume[kok(birles[1])] = kok(birles[0]); continue; }
    // Çıkmaza giden yollara trafik girmez.
    for (let sil = true; sil; ) {
      sil = false;
      const kol = new Map<Kavsak, number>();
      for (const p of parcalar) for (const k of [p.a.kavsak, p.b.kavsak]) kol.set(k, (kol.get(k) ?? 0) + 1);
      for (let i = parcalar.length - 1; i >= 0; i--) if (kol.get(parcalar[i].a.kavsak) === 1 || kol.get(parcalar[i].b.kavsak) === 1) { parcalar.splice(i, 1); sil = true; }
    }
    return { kavsaklar: K.filter((k) => parcalar.some((p) => p.a.kavsak === k || p.b.kavsak === k)), parcalar };
  }
}

/** Kavşaktan çıkan kolun durma çizgisi: öbür yolların kenarından biraz geride. */
function durma(y: Yol, k: Kavsak, ileri: boolean): number {
  const [s0, s1] = k.gecis.get(y)!, duz = kapali(y) || (s0 > 3 && s1 < y.hat.boy - 3), yon = ileri ? 1 : -1, bas = ileri ? s1 : s0;
  for (let u = 0; ; u += 0.25) {
    const p = y.hat.nokta(sar(y, bas + yon * u));
    if (u > 34) return bas + yon * u;
    if ([...k.gecis.keys()].some((o) => o !== y && o.hat.yakin(p.x, p.z, o.yari + (duz ? 4.8 : 2.2)))) continue;
    if (KAVSAKLAR.some((c) => Math.hypot(c.x - p.x, c.z - p.z) < c.r + 2)) continue;
    return bas + yon * u;
  }
}

export class SeritAgi {
  readonly seritler: Serit[] = [];
  /** Kavşakların ortası. */
  readonly kavsaklar: { x: number; z: number }[] = [];
  /** Araçların belirebileceği yerler, 64 metrelik gözlerde: şerit ve metre. */
  private goz = new Map<number, [number, number][]>();

  constructor() {
    const { kavsaklar, parcalar } = kavsaklariKur(), kollar = new Map<Kavsak, Kol[]>(kavsaklar.map((k) => [k, []]));
    const ekle = (tur: Serit['tur'], yol: YolAdi | null, n: N2[], hiz: number, kavsakNo: number, oncelik: Serit['oncelik'] = 2): number => {
      this.seritler.push({ id: this.seritler.length, tur, yol, ...orneklere(n, hiz), sonraki: [], kavsak: kavsakNo, oncelik, cakisan: new Set() });
      return this.seritler.length - 1;
    };
    // Her yol parçasında iki yönlü şerit; sağdan gidilir. Bulvarda sağ şerit kullanılır.
    for (const p of parcalar) {
      const y = p.yol, kay = y.refuj ? y.yari * 0.76 : y.yari * veri.ayrim, h: Hat = y.hat, n = Math.max(2, Math.ceil((p.b.s - p.a.s) / 2));
      const cizgi = (s0: number, s1: number): N2[] => Array.from({ length: n + 1 }, (_, i) => h.yan(sar(y, s0 + ((s1 - s0) * i) / n), s1 > s0 ? kay : -kay));
      const ileri = ekle('yol', y.ad, cizgi(p.a.s, p.b.s), HIZLAR[y.ad]!, -1), geri = ekle('yol', y.ad, cizgi(p.b.s, p.a.s), HIZLAR[y.ad]!, -1);
      p.a.giden = ileri; p.b.gelen = ileri; p.b.giden = geri; p.a.gelen = geri;
      kollar.get(p.a.kavsak)!.push(p.a);
      kollar.get(p.b.kavsak)!.push(p.b);
    }
    // Kavşak içi: her koldan, geldiği yola dönmeden her çıkışa
    kavsaklar.forEach((k, no) => {
      const K = kollar.get(k)!, ana = this.anaKollar(K), donusler: number[] = [];
      this.kavsaklar.push({ x: k.x, z: k.z });
      for (const g of K) {
        const A = this.seritler[g.gelen], n = A.x.length - 1;
        let cikis = K.filter((c) => c !== g && A.yx[n] * this.seritler[c.giden].yx[0] + A.yz[n] * this.seritler[c.giden].yz[0] > -0.8);
        if (!cikis.length) cikis = K.filter((c) => c !== g);
        for (const c of cikis) {
          const B = this.seritler[c.giden], duz = ana.has(g) && ana.has(c), don = A.yx[n] * B.yx[0] + A.yz[n] * B.yz[0] > 0.8;
          const d = ekle('donus', null, this.donus(k, g, c), don ? Math.min(HIZLAR[g.yol.ad]!, HIZLAR[c.yol.ad]!) * 0.85 : veri.donusHizi, no, duz ? 2 : ana.has(g) ? 1 : 0);
          this.seritler[d].sonraki.push(c.giden);
          A.sonraki.push(d);
          donusler.push(d);
        }
      }
      for (const a of donusler) for (const b of donusler) if (a !== b && this.kesisir(a, b)) this.seritler[a].cakisan.add(b);
    });
    for (const s of this.seritler) if (s.tur === 'yol') {
      const kirsal = yolBul(s.yol!).kirsal;
      for (let u = 3; u < s.boy - 13; u += kirsal ? 30 : 10) { const i = Math.round((u / s.boy) * (s.x.length - 1)), k = Math.floor(s.x[i] / 64) * 4096 + Math.floor(s.z[i] / 64), l = this.goz.get(k); if (l) l.push([s.id, u]); else this.goz.set(k, [[s.id, u]]); }
    }
  }

  /** Kavşağın ana yolu: içinden geçen en geniş yolun iki kolu; geçen yol yoksa birbirinin devamı olan iki kol. */
  private anaKollar(K: Kol[]): Set<Kol> {
    let en = 0, ana: Kol[] = [];
    for (const a of K) for (const b of K) {
      if (a === b) continue;
      const A = this.seritler[a.gelen], B = this.seritler[b.giden], n = A.x.length - 1, duz = A.yx[n] * B.yx[0] + A.yz[n] * B.yz[0], puan = a.yol === b.yol ? 20 + a.yol.yari : duz > 0.7 ? duz * (a.yol.yari + b.yol.yari) * 0.5 : 0;
      if (puan > en) { en = puan; ana = [a, b]; }
    }
    return new Set(ana);
  }

  /** Dönüşün çizgisi. Geniş kavşaklarda önce kendi yolunda ilerler, sonra öbür yola kıvrılır. */
  private donus(k: Kavsak, g: Kol, c: Kol): N2[] {
    const A = this.seritler[g.gelen], B = this.seritler[c.giden], n = A.x.length - 1;
    const egri = (ax: number, az: number, axy: number, azy: number, bx: number, bz: number, bxy: number, bzy: number): N2[] => {
      const u = Math.hypot(bx - ax, bz - az), l = u * (axy * bxy + azy * bzy > 0.8 ? 0.34 : 0.46), m = Math.max(12, Math.round(u));
      return Array.from({ length: m + 1 }, (_, i) => { const t = i / m, w = 1 - t, p = [w * w * w, 3 * w * w * t, 3 * w * t * t, t * t * t]; return [p[0] * ax + p[1] * (ax + axy * l) + p[2] * (bx - bxy * l) + p[3] * bx, p[0] * az + p[1] * (az + azy * l) + p[2] * (bz - bzy * l) + p[3] * bz] as N2; });
    };
    // Aynı yolda düz devam: yolun kendi çizgisi izlenir.
    const kay = (y: Yol) => (y.refuj ? y.yari * 0.76 : y.yari * veri.ayrim);
    const boyunca = (y: Yol, s0: number, s1: number): N2[] => { const m = Math.max(1, Math.ceil(Math.abs(s1 - s0) / 2)); return Array.from({ length: m + 1 }, (_, i) => y.hat.yan(sar(y, s0 + ((s1 - s0) * i) / m), s1 > s0 ? kay(y) : -kay(y))); };
    if (g.yol === c.yol && g.ileri !== c.ileri) {
      const boy = g.yol.hat.boy, son = kapali(g.yol) ? c.s + Math.round((g.s - c.s) / boy) * boy : c.s;
      return boyunca(g.yol, g.s, son);
    }
    const gir: N2[] = [], cik: N2[] = [];
    let [ax, az, axy, azy] = [A.x[n], A.z[n], A.yx[n], A.yz[n]], [bx, bz, bxy, bzy] = [B.x[0], B.z[0], B.yx[0], B.yz[0]];
    const kes = this.kesisme(k, g.yol, c.yol, g, c);
    if (kes) {
      // Köşeye 'pay' metre kalana kadar şeritte ilerlenir.
      const pay = 6.5 + Math.max(g.yol.yari, c.yol.yari) * 0.6, yg = g.ileri ? -1 : 1, yc = c.ileri ? 1 : -1;
      const sg = kes[0] - yg * pay, sc = kes[1] + yc * pay;
      if ((sg - g.s) * yg > 2) { gir.push(...boyunca(g.yol, g.s, sg)); const l = gir.length, [p, q] = [gir[l - 2], gir[l - 1]], u = uzak2(p, q) || 1; [ax, az, axy, azy] = [q[0], q[1], (q[0] - p[0]) / u, (q[1] - p[1]) / u]; }
      if ((c.s - sc) * yc > 2) { cik.push(...boyunca(c.yol, sc, c.s)); const [p, q] = cik, u = uzak2(p, q) || 1; [bx, bz, bxy, bzy] = [p[0], p[1], (q[0] - p[0]) / u, (q[1] - p[1]) / u]; }
    }
    return [...gir.slice(0, -1), ...egri(ax, az, axy, azy, bx, bz, bxy, bzy), ...cik.slice(1)];
  }

  /** İki yolun bu kavşakta birbirine en yakın olduğu metreler. */
  private kesisme(k: Kavsak, a: Yol, b: Yol, g: Kol, c: Kol): [number, number] | null {
    const [a0, a1] = k.gecis.get(a)!, s0 = Math.min(g.s, a0), s1 = Math.max(g.s, a1);
    let en = 5, yer: [number, number] | null = null;
    for (let s = s0; s <= s1; s += 0.5) { const p = a.hat.nokta(sar(a, s)); if (!b.hat.yakin(p.x, p.z, en)) continue; const q = b.hat.enYakin(p.x, p.z); if (q.d < en) { en = q.d; let t = q.s; if (kapali(b)) t += Math.round((c.s - t) / b.hat.boy) * b.hat.boy; yer = [s, t]; } }
    return yer;
  }

  /** İki dönüşün araçları birbirine çarpar mı? Aynı girişten ayrılanlar takip mesafesiyle korunur. */
  private kesisir(a: number, b: number): boolean {
    const A = this.seritler[a], B = this.seritler[b];
    if (Math.hypot(A.x[0] - B.x[0], A.z[0] - B.z[0]) < 0.5) return false;
    for (let i = 0; i < A.x.length; i++) for (let j = 0; j < B.x.length; j++) if ((A.x[i] - B.x[j]) ** 2 + (A.z[i] - B.z[j]) ** 2 < 5.3) return true;
    return false;
  }

  /** Noktanın çevresinde araçların belirebileceği yerler. */
  cevresi(x: number, z: number, enAz: number, enCok: number): [number, number][] {
    const l: [number, number][] = [];
    for (let i = Math.floor((x - enCok) / 64); i <= Math.floor((x + enCok) / 64); i++) for (let j = Math.floor((z - enCok) / 64); j <= Math.floor((z + enCok) / 64); j++) for (const a of this.goz.get(i * 4096 + j) ?? []) {
      const S = this.seritler[a[0]], n = Math.round((a[1] / S.boy) * (S.x.length - 1)), d = Math.hypot(S.x[n] - x, S.z[n] - z);
      if (d > enAz && d < enCok) l.push(a);
    }
    return l;
  }

  /** Şeridin s metresindeki yer ve yön. */
  yer(id: number, s: number, h: Yer = bosYer()): Yer {
    const S = this.seritler[id], n = S.x.length - 1, t = Math.min(n, Math.max(0, (s / S.boy) * n)), i = Math.min(n - 1, Math.floor(t)), f = t - i;
    h.x = S.x[i] + (S.x[i + 1] - S.x[i]) * f; h.z = S.z[i] + (S.z[i + 1] - S.z[i]) * f;
    h.yx = S.yx[i] + (S.yx[i + 1] - S.yx[i]) * f; h.yz = S.yz[i] + (S.yz[i + 1] - S.yz[i]) * f;
    h.y = S.y[i] + (S.y[i + 1] - S.y[i]) * f;
    const a = Math.max(0, i - 1), b = Math.min(n, i + 2);
    h.egim = ((S.y[b] - S.y[a]) * n) / ((b - a) * S.boy);
    return h;
  }

  enHiz(id: number, s: number): number {
    const S = this.seritler[id];
    return S.hiz[Math.min(S.hiz.length - 1, Math.max(0, Math.round((s / S.boy) * (S.hiz.length - 1))))];
  }

  /** Şeridin noktaya en yakın yeri; from: yalnızca bu uzaklığın çevresinde arar. */
  izdusum(id: number, x: number, z: number, civar?: number): { s: number; yan: number } {
    const S = this.seritler[id], n = S.x.length - 1, d = S.boy / n, i0 = civar === undefined ? 0 : Math.max(0, Math.floor((civar - 6) / d)), i1 = civar === undefined ? n : Math.min(n, Math.ceil((civar + 6) / d));
    let en = Infinity, k = i0;
    for (let i = i0; i <= i1; i++) { const u = (S.x[i] - x) ** 2 + (S.z[i] - z) ** 2; if (u < en) { en = u; k = i; } }
    const dx = x - S.x[k], dz = z - S.z[k];
    return { s: k * d + dx * S.yx[k] + dz * S.yz[k], yan: -dx * S.yz[k] + dz * S.yx[k] };
  }
}
