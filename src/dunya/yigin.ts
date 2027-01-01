import * as THREE from 'three';
import { LAMBA_TURLERI, type LambaTuru } from '../cevre/lambaTurleri';
import { ARAZI_ADIMI, kaldirma } from './yukseklik';

export type V3 = readonly [number, number, number];
export type MalzemeAdi = 'siva' | 'briket' | 'parke' | 'beton' | 'toprak' | 'bazalt' | 'kumtasi' | 'asfalt' | 'carsi' | 'metal' | 'ahsap' | 'cam' | 'kumas' | 'kilim' | 'yaprak' | 'ot' | 'plastik' | 'tabela' | 'cimen' | 'tugla' | 'cini' | 'moloz' | 'ferforje';

/** Bir doku karesinin gerçekte kaç metreyi kapladığı. */
export const DOKU_BOYU: Partial<Record<MalzemeAdi, number>> = { siva: 3, briket: 2, parke: 1.6, beton: 3, toprak: 4, bazalt: 2.4, kumtasi: 2, asfalt: 4, carsi: 1.6, cimen: 5, tugla: 1.6, cini: 1.2, moloz: 2 };

/** Dokuların ortalama rengi (doğrusal); uzaktaki dokusuz görünümde kullanılır. */
const ORTALAMA: Partial<Record<MalzemeAdi, V3>> = {
  siva: [0.72, 0.68, 0.62], briket: [0.2, 0.19, 0.175], parke: [0.21, 0.185, 0.15], beton: [0.42, 0.4, 0.37], toprak: [0.36, 0.25, 0.16], bazalt: [0.09, 0.088, 0.085],
  kumtasi: [0.5, 0.42, 0.31], asfalt: [0.075, 0.074, 0.072], carsi: [0.2, 0.13, 0.11], kilim: [0.22, 0.06, 0.05], yaprak: [0.13, 0.2, 0.05], ot: [0.16, 0.22, 0.06], cimen: [0.13, 0.17, 0.05], tugla: [0.33, 0.12, 0.07], cini: [0.4, 0.55, 0.62], moloz: [0.13, 0.12, 0.1], ferforje: [0.02, 0.022, 0.024],
};

/**
 * Parçanın hangi uzaklıklarda çizileceği.
 * ince: yalnızca dibindeyken; orta: yakın ve orta uzaklıkta; hep: uzaktaki sade görünümde de; uzak: yalnızca orada.
 */
export type Seviye = 'ince' | 'orta' | 'hep' | 'uzak';
export interface Secenek {
  renk?: THREE.ColorRepresentation;
  /** Gece kendi ışığını veren yüzey (bkz. cevre/ortak.ts PARLAK); 1 ya da boş: ışıksız. */
  parlak?: number;
  donus?: V3;
  /** Fizik engeli de oluşturulsun mu? */
  engel?: boolean;
  /** Dokuyu yüzeye bir kez yay (kilim, yaprak). */
  tekDoku?: boolean;
  seviye?: Seviye;
  /** Yüz yönleri bu noktadan dışarı baksın; ağaç tacı yumuşak gölgelenir. */
  merkez?: V3;
  /** Hiç görünmeyen kutu yüzleri: 0 +x, 1 -x, 2 üst, 3 alt, 4 +z, 5 -z. */
  atla?: readonly number[];
}

/** Çalışırken büyüyen köşe deposu. */
class Depo {
  kon = new Float32Array(3 * 1024);
  nor = new Int8Array(4 * 1024);
  uv = new Float32Array(2 * 1024);
  renk = new Uint16Array(4 * 1024);
  idx = new Uint32Array(1536);
  kose = 0;
  adet = 0;

  yerAc(kose: number, adet: number): void {
    const buyut = <T extends Float32Array | Int8Array | Uint16Array | Uint32Array>(d: T, n: number): T => {
      if (d.length >= n) return d;
      const y = new (d.constructor as new (n: number) => T)(Math.max(n, d.length * 2));
      y.set(d);
      return y;
    };
    const k = this.kose + kose;
    this.kon = buyut(this.kon, k * 3); this.nor = buyut(this.nor, k * 4); this.uv = buyut(this.uv, k * 2); this.renk = buyut(this.renk, k * 4);
    this.idx = buyut(this.idx, this.adet + adet);
  }
}

export interface Katman {
  mal: MalzemeAdi | 'uzak';
  kon: Float32Array; nor: Int8Array; uv: Float32Array | null; renk: Uint16Array; idx: Uint32Array;
  /** Orta uzaklıkta çizilecek dizin sayısı; kalanı yakın ayrıntıdır. */
  orta: number;
  /** Sınır kutusu: en küçük ve en büyük x, y, z. */
  kutu: [number, number, number, number, number, number];
}

const KUTU = (() => { const g = new THREE.BoxGeometry(1, 1, 1); return { kon: g.attributes.position.array as Float32Array, nor: g.attributes.normal.array as Float32Array, uv: g.attributes.uv.array as Float32Array }; })();
const BIRIM = new THREE.Vector3(1, 1, 1);
const orta = (a: number, b: number, c: number) => Math.max(Math.min(a, b), Math.min(Math.max(a, b), c));

/** Değerler arasında bir arazi çizgisi (tam sayı) var mı? Birkaç karışlık taşmalar sayılmaz. */
function asar(p: number, q: number, r: number): boolean {
  const a = Math.min(p, q, r), b = Math.max(p, q, r);
  return b - a > 0.04 && Math.floor(a + 1e-4) + 1 < b - 1e-4;
}

/** Ağırlıklı köşe: üçgenin üç köşesinin payları ve yerdeki yeri. */
type Pay = readonly [number, number, number, number, number];
/** Çokgeni, f değerinin tam sayı olduğu çizgilerden böler. */
function cizgidenBol(l: Pay[][], f: (p: Pay) => number): Pay[][] {
  const s: Pay[][] = [];
  for (const c of l) {
    const d = c.map(f), a = Math.min(...d), b = Math.max(...d);
    let kalan = c, kd = d;
    for (let n = Math.floor(a + 1e-4) + 1; n < b - 1e-4; n++) {
      const alt: Pay[] = [], ust: Pay[] = [], ud: number[] = [];
      for (let i = 0; i < kalan.length; i++) {
        const j = (i + 1) % kalan.length, p = kalan[i], q = kalan[j], u = kd[i] - n, v = kd[j] - n;
        if (u <= 1e-5) alt.push(p);
        if (u >= -1e-5) { ust.push(p); ud.push(kd[i]); }
        if ((u < -1e-5 && v > 1e-5) || (u > 1e-5 && v < -1e-5)) { const t = u / (u - v), o = p.map((w, k) => w + (q[k] - w) * t) as unknown as Pay; alt.push(o); ust.push(o); ud.push(n); }
      }
      if (alt.length > 2) s.push(alt);
      kalan = ust; kd = ud;
    }
    if (kalan.length > 2) s.push(kalan);
  }
  return s;
}

/**
 * Yüzlerce küçük parçayı malzemeye göre tek geometride birleştirir; bir harita parçası birkaç çizim çağrısıyla çizilir.
 * Ekran kartına dokunmaz, bu yüzden arka plandaki işçide (Web Worker) çalışabilir.
 */
export class Yigin {
  /** Sonraki parçaların yerleşeceği yerel çerçeve (ör. bir evin cephesi). */
  readonly cerceve = new THREE.Matrix4();
  /** Açıkken duvara yapışık parçaların görünmeyen arka yüzü atılır. */
  cephe = false;
  /** Açıkken yalnızca uzaktan görünen kaba biçim kurulur; çok daha çabuktur. */
  yalnizUzak = false;
  /**
   * Parçalar düz bir zemine göre kurulur; yazılırken arazinin yüksekliğine kaldırılır.
   * 'kose': her köşe kendi yerinin yükseltmesi kadar kalkar; yollar, duvarlar ve döşemeler araziye oturur.
   * Sayı: parça eğilmeden bu kadar kalkar; binalar, ağaçlar ve küçük eşyalar dik durur.
   * { bina }: bina dik kalkar, önündeki kaldırım eşyaları araziye oturur.
   */
  kaldir: 'kose' | number | { bina: number } = 0;
  /** Fizik kutuları: konum (3), dönüş (4), yarı boy (3). */
  readonly engeller: number[] = [];
  /** Işık kaynakları: konum (3) ve tür numarası. */
  readonly isiklar: number[] = [];
  private depolar = new Map<string, Depo>();
  private renk = new THREE.Color();
  private m = new THREE.Matrix4();
  private p = new THREE.Vector3();
  private q = new THREE.Quaternion();
  private o = new THREE.Vector3();

  yerel(k: V3, donus: V3 = [0, 0, 0]): THREE.Matrix4 {
    return new THREE.Matrix4().compose(new THREE.Vector3(...k), new THREE.Quaternion().setFromEuler(new THREE.Euler(...donus)), BIRIM);
  }

  dunyaNoktasi(x: number, y: number, z: number): THREE.Vector3 {
    return new THREE.Vector3(x, y, z).applyMatrix4(this.cerceve);
  }
  /** Aynı nokta, arazinin üstüne kaldırılmış olarak: oyunda gerçekten durduğu yer. */
  araziNoktasi(x: number, y: number, z: number): THREE.Vector3 {
    const p = this.dunyaNoktasi(x, y, z);
    p.y += this.yukselt(x, y, z);
    return p;
  }

  /** Yerel noktadaki bir parça araziye mi oturur, yoksa dik mi kalkar? Dönen sayı dik kalkma miktarıdır. */
  private kip(y: number, z: number): 'kose' | number {
    const k = this.kaldir;
    return typeof k !== 'object' ? k : z < -0.18 && y < 1.3 ? 'kose' : k.bina;
  }
  /** Yerel noktanın araziyle birlikte ne kadar kalkacağı. */
  yukselt(x: number, y: number, z: number): number {
    const k = this.kip(y, z), c = this.cerceve.elements;
    return k === 'kose' ? kaldirma(c[0] * x + c[4] * y + c[8] * z + c[12], c[2] * x + c[6] * y + c[10] * z + c[14]) : k;
  }

  private depo(ad: string): Depo {
    let d = this.depolar.get(ad);
    if (!d) this.depolar.set(ad, (d = new Depo()));
    return d;
  }

  private yaz(mal: MalzemeAdi, kon: ArrayLike<number>, nor: ArrayLike<number>, uv: ArrayLike<number> | null, idx: ArrayLike<number>, yer: THREE.Matrix4, s: Secenek, sev: Seviye): void {
    if (sev !== 'uzak') this.yazDepo(this.depo(`${sev === 'ince' ? 'i' : 'o'}:${mal}`), mal, kon, nor, uv, idx, yer, s, false);
    if (sev === 'uzak' || sev === 'hep') this.yazDepo(this.depo('u:uzak'), mal, kon, nor, null, idx, yer, s, true);
  }

  private yazDepo(d: Depo, mal: MalzemeAdi, kon: ArrayLike<number>, nor: ArrayLike<number>, uv: ArrayLike<number> | null, idx: ArrayLike<number>, yer: THREE.Matrix4, s: Secenek, uzak: boolean): void {
    const n = kon.length / 3, a = yer.elements, c = this.cerceve.elements, boy = DOKU_BOYU[mal], bas = d.kose;
    d.yerAc(n, idx.length);
    this.renk.set(s.renk ?? 0xffffff);
    let { r, g, b } = this.renk;
    if (uzak) { const o = ORTALAMA[mal]; if (o) { r *= o[0]; g *= o[1]; b *= o[2]; } }
    const hr = THREE.DataUtils.toHalfFloat(r), hg = THREE.DataUtils.toHalfFloat(g), hb = THREE.DataUtils.toHalfFloat(b), bir = s.parlak ? THREE.DataUtils.toHalfFloat(s.parlak) : 15360;
    for (let i = 0; i < n; i++) {
      const x = kon[i * 3], y = kon[i * 3 + 1], z = kon[i * 3 + 2];
      const px = a[0] * x + a[4] * y + a[8] * z + a[12], py = a[1] * x + a[5] * y + a[9] * z + a[13], pz = a[2] * x + a[6] * y + a[10] * z + a[14];
      let nx: number, ny: number, nz: number;
      if (s.merkez) { nx = px - s.merkez[0]; ny = py - s.merkez[1] + 0.35; nz = pz - s.merkez[2]; }
      else {
        const u = nor[i * 3], v = nor[i * 3 + 1], w = nor[i * 3 + 2];
        nx = a[0] * u + a[4] * v + a[8] * w; ny = a[1] * u + a[5] * v + a[9] * w; nz = a[2] * u + a[6] * v + a[10] * w;
      }
      const l = Math.hypot(nx, ny, nz) || 1;
      nx /= l; ny /= l; nz /= l;
      const k = bas + i;
      if (!uzak) {
        let u = uv ? uv[i * 2] : 0, v = uv ? uv[i * 2 + 1] : 0;
        if (boy && !s.tekDoku) {
          // Doku ölçüsü metreye göredir: duvar büyüse de taş boyu aynı kalır.
          const ax = Math.abs(nx), ay = Math.abs(ny), az = Math.abs(nz);
          if (ay > ax && ay > az) { u = px / boy; v = -pz / boy; } else if (ax > az) { u = (-pz * Math.sign(nx)) / boy; v = py / boy; } else { u = (px * Math.sign(nz)) / boy; v = py / boy; }
        }
        d.uv[k * 2] = u; d.uv[k * 2 + 1] = v;
      }
      d.kon[k * 3] = c[0] * px + c[4] * py + c[8] * pz + c[12]; d.kon[k * 3 + 1] = c[1] * px + c[5] * py + c[9] * pz + c[13]; d.kon[k * 3 + 2] = c[2] * px + c[6] * py + c[10] * pz + c[14];
      d.nor[k * 4] = Math.round(127 * (c[0] * nx + c[4] * ny + c[8] * nz)); d.nor[k * 4 + 1] = Math.round(127 * (c[1] * nx + c[5] * ny + c[9] * nz)); d.nor[k * 4 + 2] = Math.round(127 * (c[2] * nx + c[6] * ny + c[10] * nz));
      d.renk[k * 4] = hr; d.renk[k * 4 + 1] = hg; d.renk[k * 4 + 2] = hb; d.renk[k * 4 + 3] = bir;
    }
    for (let i = 0; i < idx.length; i++) d.idx[d.adet + i] = bas + idx[i];
    d.kose += n;
    const kip = this.kip(a[13], a[14]);
    if (kip === 'kose') this.araziyeOturt(d, bas, idx.length);
    else {
      if (kip) for (let k = bas; k < d.kose; k++) d.kon[k * 3 + 1] += kip;
      d.adet += idx.length;
    }
  }

  /** Son yazılan köşeleri arazinin üstüne kaldırır. Arazi karelerinin sınırını aşan üçgenler bölünür ki yüzey zemine tam otursun. */
  private araziyeOturt(d: Depo, bas: number, adet: number): void {
    const son = d.adet + adet, yeni: number[] = [], A = ARAZI_ADIMI;
    let yaz = d.adet;
    for (let t = d.adet; t < son; t += 3) {
      const a = d.idx[t], b = d.idx[t + 1], c = d.idx[t + 2], x0 = d.kon[a * 3] / A, x1 = d.kon[b * 3] / A, x2 = d.kon[c * 3] / A, z0 = d.kon[a * 3 + 2] / A, z1 = d.kon[b * 3 + 2] / A, z2 = d.kon[c * 3 + 2] / A;
      if (!asar(x0, x1, x2) && !asar(z0, z1, z2) && !asar(x0 - z0, x1 - z1, x2 - z2)) { d.idx[yaz++] = a; d.idx[yaz++] = b; d.idx[yaz++] = c; continue; }
      const u = [a, b, c], x = [x0, x1, x2], z = [z0, z1, z2];
      let l: Pay[][] = [[[1, 0, 0, x[0], z[0]], [0, 1, 0, x[1], z[1]], [0, 0, 1, x[2], z[2]]]];
      l = cizgidenBol(cizgidenBol(cizgidenBol(l, (p) => p[3]), (p) => p[4]), (p) => p[3] - p[4]);
      for (const c of l) {
        d.yerAc(c.length, 0);
        const ilk = d.kose;
        for (const p of c) {
          const k = d.kose++;
          for (const [dizi, en] of [[d.kon, 3], [d.nor, 4], [d.uv, 2], [d.renk, 4]] as const) for (let e = 0; e < en; e++) dizi[k * en + e] = dizi === d.renk ? dizi[u[0] * en + e] : p[0] * dizi[u[0] * en + e] + p[1] * dizi[u[1] * en + e] + p[2] * dizi[u[2] * en + e];
        }
        for (let i = 2; i < c.length; i++) yeni.push(ilk, ilk + i - 1, ilk + i);
      }
    }
    d.yerAc(0, yaz - d.adet + yeni.length);
    for (const k of yeni) d.idx[yaz++] = k;
    d.adet = yaz;
    for (let k = bas; k < d.kose; k++) d.kon[k * 3 + 1] += kaldirma(d.kon[k * 3], d.kon[k * 3 + 2]);
  }

  private gerekmez(s: Seviye): boolean {
    return this.yalnizUzak && s !== 'hep' && s !== 'uzak';
  }

  geo(mal: MalzemeAdi, g: THREE.BufferGeometry, yer: THREE.Matrix4, s: Secenek = {}): void {
    if (this.gerekmez(s.seviye ?? 'orta')) return;
    const n = g.attributes.position.count;
    this.yaz(mal, g.attributes.position.array, g.attributes.normal.array, g.attributes.uv?.array ?? null, g.index ? g.index.array : Array.from({ length: n }, (_, i) => i), yer, s, s.seviye ?? 'orta');
  }

  /** Köşeleri doğrudan verilen dörtgen (a, b, c, d saat yönünün tersine; yüzü yukarı ya da cepheye bakar). */
  dortgen(mal: MalzemeAdi, k: readonly [V3, V3, V3, V3], s: Secenek & { uv?: readonly number[] } = {}): void {
    if (this.gerekmez(s.seviye ?? 'orta')) return;
    const kon = k.flat() as number[], e1 = this.p.set(kon[3] - kon[0], kon[4] - kon[1], kon[5] - kon[2]), e2 = this.o.set(kon[9] - kon[0], kon[10] - kon[1], kon[11] - kon[2]);
    const nr = e1.cross(e2).normalize(), nor = [nr.x, nr.y, nr.z, nr.x, nr.y, nr.z, nr.x, nr.y, nr.z, nr.x, nr.y, nr.z];
    this.yaz(mal, kon, nor, s.uv ?? [0, 0, 1, 0, 1, 1, 0, 1], [0, 1, 2, 0, 2, 3], this.m.identity(), s.uv ? { ...s, tekDoku: true } : s, s.seviye ?? 'orta');
  }

  kutu(mal: MalzemeAdi, k: V3, boy: V3, s: Secenek = {}): void {
    const [bx, by, bz] = boy, o = orta(bx, by, bz), sev = s.seviye ?? (o < 0.075 ? 'ince' : o < 0.42 ? 'orta' : 'hep');
    if (s.engel) this.engel(k, boy, s.donus);
    if (this.gerekmez(sev)) return;
    // Gizli yüzler: ince çubukların uçları ve duvara dayanan arka yüz
    const uc = o < 0.045 ? (bx > by && bx > bz ? 0 : by > bz ? 1 : 2) : -1, arka = this.cephe && !s.donus && k[2] < 0.05 && bz < 0.5 && k[2] + bz / 2 > -0.13;
    const kon: number[] = [], nor: number[] = [], uv: number[] = [], idx: number[] = [];
    for (let y = 0; y < 6; y++) {
      if (y >> 1 === uc || ((arka || (this.cephe && uc >= 0)) && y === 4) || s.atla?.includes(y)) continue;
      const b = kon.length / 3;
      for (let i = y * 4; i < y * 4 + 4; i++) {
        kon.push(KUTU.kon[i * 3] * bx, KUTU.kon[i * 3 + 1] * by, KUTU.kon[i * 3 + 2] * bz);
        nor.push(KUTU.nor[i * 3], KUTU.nor[i * 3 + 1], KUTU.nor[i * 3 + 2]);
        uv.push(KUTU.uv[i * 2], KUTU.uv[i * 2 + 1]);
      }
      idx.push(b, b + 2, b + 1, b + 2, b + 3, b + 1);
    }
    this.yaz(mal, kon, nor, uv, idx, this.yerel(k, s.donus), s, sev);
  }

  /** Görünmeyen fizik kutusu. */
  engel(k: V3, boy: V3, donus?: V3): void {
    new THREE.Matrix4().multiplyMatrices(this.cerceve, this.yerel(k, donus)).decompose(this.p, this.q, this.o);
    const kip = this.kip(k[1], k[2]);
    if (kip === 'kose') this.engeliOturt(boy); else this.p.y += kip;
    this.engeller.push(this.p.x, this.p.y, this.p.z, this.q.x, this.q.y, this.q.z, this.q.w, boy[0] / 2, boy[1] / 2, boy[2] / 2);
  }

  /** Kutuyu arazinin üstüne kaldırır; bir metreden uzun kenarları arazinin eğimine yatar. */
  private engeliOturt(boy: V3): void {
    const { p, q } = this, x = p.x, z = p.z, yat = new THREE.Quaternion();
    let y = kaldirma(x, z);
    if (Math.abs(this.o.set(0, 1, 0).applyQuaternion(q).y) > 0.98) for (const [en, e] of [[boy[0], 0], [boy[2], 2]] as const) {
      if (en < 1) continue;
      const v = (e ? this.o.set(0, 0, 1) : this.o.set(1, 0, 0)).applyQuaternion(q), a = kaldirma(x - (v.x * en) / 2, z - (v.z * en) / 2), b = kaldirma(x + (v.x * en) / 2, z + (v.z * en) / 2);
      y += ((a + b) / 2 - y) / 2;
      yat.premultiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(-v.z, 0, v.x), Math.atan2(b - a, en)));
    }
    p.y += y;
    q.premultiply(yat);
  }

  /** Gece yanan lamba; ışığı yere ve duvarlara vurur. */
  isik(k: V3, tur: LambaTuru): void {
    const p = this.dunyaNoktasi(...k);
    this.isiklar.push(p.x, p.y + this.yukselt(...k), p.z, LAMBA_TURLERI.indexOf(tur));
  }

  silindir(mal: MalzemeAdi, k: V3, r: number, boy: number, s: Secenek & { ust?: number; kenar?: number } = {}): void {
    if (s.engel) this.engel(k, [r * 1.8, boy, r * 1.8], s.donus);
    const o = 2 * r, seviye = s.seviye ?? (o < 0.09 || (boy < 0.09 && r < 0.3) ? 'ince' : o < 0.42 ? 'orta' : 'hep');
    if (this.gerekmez(seviye)) return;
    const g = new THREE.CylinderGeometry(s.ust ?? r, r, boy, s.kenar ?? 12), D = DOKU_BOYU[mal];
    if (D && r > 0.25 && !s.tekDoku) {
      // Taş ve tuğla sıraları gövdeyi ek yeri belli olmadan dolanır.
      const uv = g.attributes.uv as THREE.BufferAttribute, nor = g.attributes.normal, tur = Math.max(1, Math.round((2 * Math.PI * r) / D));
      for (let i = 0; i < uv.count; i++) { const yan = Math.abs(nor.getY(i)) < 0.95; uv.setXY(i, uv.getX(i) * (yan ? tur : (2 * r) / D), uv.getY(i) * (yan ? boy / D : (2 * r) / D)); }
      this.geo(mal, g, this.yerel(k, s.donus), { ...s, seviye, tekDoku: true });
    } else this.geo(mal, g, this.yerel(k, s.donus), { ...s, seviye });
  }

  /** İki yerel nokta arasında ince çubuk. */
  cubuk(mal: MalzemeAdi, a: V3, b: V3, r: number, s: Secenek & { kenar?: number } = {}): void {
    const seviye = s.seviye ?? (r < 0.04 ? 'ince' : 'orta');
    if (this.gerekmez(seviye)) return;
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), y = B.clone().sub(A), l = y.length();
    if (l < 1e-4) return;
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), y.divideScalar(l));
    const g = new THREE.CylinderGeometry(r, r, l, s.kenar ?? (r < 0.02 ? 3 : 5), 1, true);
    this.geo(mal, g, new THREE.Matrix4().compose(A.add(B).multiplyScalar(0.5), q, BIRIM), { ...s, seviye });
  }

  /** Biriken köşeleri malzeme başına tek diziye toplar. */
  bitir(): { yakin: Katman[]; uzak: Katman | null } {
    const adlar = new Set([...this.depolar.keys()].filter((k) => k[0] !== 'u').map((k) => k.slice(2) as MalzemeAdi)), yakin: Katman[] = [];
    for (const mal of adlar) yakin.push(birlestir(mal, this.depolar.get(`o:${mal}`), this.depolar.get(`i:${mal}`)));
    const u = this.depolar.get('u:uzak');
    return { yakin, uzak: u ? { ...birlestir('uzak', u, undefined), uv: null } : null };
  }
}

function birlestir(mal: Katman['mal'], a: Depo | undefined, b: Depo | undefined): Katman {
  const ka = a?.kose ?? 0, kb = b?.kose ?? 0, ia = a?.adet ?? 0, ib = b?.adet ?? 0, n = ka + kb;
  const s: Katman = { mal, kon: new Float32Array(n * 3), nor: new Int8Array(n * 4), uv: new Float32Array(n * 2), renk: new Uint16Array(n * 4), idx: new Uint32Array(ia + ib), orta: ia, kutu: [0, 0, 0, 0, 0, 0] };
  for (const [d, k, i] of [[a, 0, 0], [b, ka, ia]] as const) {
    if (!d) continue;
    s.kon.set(d.kon.subarray(0, d.kose * 3), k * 3); s.nor.set(d.nor.subarray(0, d.kose * 4), k * 4); s.uv!.set(d.uv.subarray(0, d.kose * 2), k * 2); s.renk.set(d.renk.subarray(0, d.kose * 4), k * 4);
    for (let j = 0; j < d.adet; j++) s.idx[i + j] = d.idx[j] + k;
  }
  const en = [Infinity, Infinity, Infinity], cok = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < n * 3; i++) { const e = i % 3; if (s.kon[i] < en[e]) en[e] = s.kon[i]; if (s.kon[i] > cok[e]) cok[e] = s.kon[i]; }
  s.kutu = [...en, ...cok] as Katman['kutu'];
  return s;
}
