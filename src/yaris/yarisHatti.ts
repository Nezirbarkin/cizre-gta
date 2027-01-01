import type { AracVerisi } from '../arac/arac';
import { sinirla } from '../cekirdek/matematik';
import type { Hat } from '../dunya/geo2';
import type { Yuzey } from '../dunya/yuzey';
import type { Parkur } from './parkur';

/** Bir aracın yarış çizgisinin her noktasında güvenle gidebileceği hız. */
export type HizProfili = Float64Array;

/** Bir parkurun yarış çizgisi: virajı içten alan hat. Kapalı turda baş ile son birleşiktir. */
export class YarisHatti {
  readonly adet: number;
  readonly adim: number;
  readonly boy: number;
  readonly yol: Hat;
  readonly kapali: boolean;
  /** Yolun s metredeki yarı eni. */
  readonly yari: (s: number) => number;
  private x: Float64Array;
  private z: Float64Array;
  /** Yolun ortasından sağa kayma ve oradaki sağ yön. */
  private kay: Float64Array;
  private sagX: Float64Array;
  private sagZ: Float64Array;
  private egrilik: Float64Array;

  constructor(p: Parkur) {
    const yol = (this.yol = p.hat), kapali = (this.kapali = p.kapali);
    this.yari = p.yari;
    this.boy = yol.boy;
    const parca = Math.round(yol.boy / 3), n = (this.adet = kapali ? parca : parca + 1), d = (this.adim = yol.boy / parca), dizi = () => new Float64Array(n);
    [this.x, this.z, this.kay, this.sagX, this.sagZ, this.egrilik] = [dizi(), dizi(), dizi(), dizi(), dizi(), dizi()];
    const cx = dizi(), cz = dizi(), enCok = dizi(), i1 = (i: number) => this.sira(i);
    for (let i = 0; i < n; i++) { const q = yol.nokta(i * d); cx[i] = q.x; cz[i] = q.z; enCok[i] = Math.max(0.2, p.yari(i * d) - 1.6); }
    for (let i = 0; i < n; i++) {
      const tx = cx[i1(i + 1)] - cx[i1(i - 1)], tz = cz[i1(i + 1)] - cz[i1(i - 1)], l = Math.hypot(tx, tz) || 1;
      this.sagX[i] = -tz / l; this.sagZ[i] = tx / l;
      this.x[i] = cx[i]; this.z[i] = cz[i];
    }
    // Her noktayı iki komşusunun ortasına doğru çeker; yolun dışına taşırmaz.
    for (let k = 0; k < 90; k++) for (let i = kapali ? 0 : 1; i < (kapali ? n : n - 1); i++) {
      const a = i1(i - 1), b = i1(i + 1), mx = (this.x[a] + this.x[b]) / 2 - cx[i], mz = (this.z[a] + this.z[b]) / 2 - cz[i];
      this.kay[i] = sinirla(mx * this.sagX[i] + mz * this.sagZ[i], -enCok[i], enCok[i]);
      this.x[i] = cx[i] + this.sagX[i] * this.kay[i];
      this.z[i] = cz[i] + this.sagZ[i] * this.kay[i];
    }
    for (let i = 0; i < n; i++) {
      const a = i1(i - 2), b = i1(i + 2), ax = this.x[i] - this.x[a], az = this.z[i] - this.z[a], bx = this.x[b] - this.x[i], bz = this.z[b] - this.z[i];
      const aci = Math.abs(Math.atan2(ax * bz - az * bx, ax * bx + az * bz));
      this.egrilik[i] = aci / Math.max(1, (Math.hypot(ax, az) + Math.hypot(bx, bz)) / 2);
    }
  }

  private sira(i: number): number { const n = this.adet; return this.kapali ? (i + n) % n : sinirla(i, 0, n - 1); }

  /** Aracın yol tutuşuna ve zemine göre viraj hızları; frene basılacak yer geriye doğru hesaplanır. */
  profil(a: AracVerisi, yuzey: (x: number, z: number) => Yuzey): HizProfili {
    const n = this.adet, v = new Float64Array(n), t = new Float64Array(n), { yan, fren, enHiz } = a.yaris;
    for (let i = 0; i < n; i++) {
      const y = yuzey(this.x[i], this.z[i]).tutus, tut = y < 0.9 ? y + (0.95 - y) * 0.6 * a.lastik.arazi : y;
      t[i] = Math.min(1, tut * tut * 1.05);
      v[i] = Math.min(enHiz * (y < 0.9 ? 0.86 : 1), Math.sqrt((yan * t[i]) / Math.max(this.egrilik[i], 1e-4)));
    }
    for (let k = 0; k < (this.kapali ? 2 : 1); k++) for (let i = n - 1; i >= 0; i--) if (this.kapali || i < n - 1) v[i] = Math.min(v[i], Math.sqrt(v[this.sira(i + 1)] ** 2 + 2 * fren * t[i] * this.adim));
    return v;
  }

  private yer(s: number): [number, number, number] {
    const t = this.kapali ? (((s % this.boy) + this.boy) % this.boy) / this.adim : sinirla(s, 0, this.boy) / this.adim, i = Math.min(this.adet - 1, Math.floor(t));
    return [i, this.sira(i + 1), t - Math.floor(t)];
  }

  /** s metredeki güvenli hız (m/sn). */
  hiz(p: HizProfili, s: number): number {
    const [i, j, t] = this.yer(s);
    return p[i] + (p[j] - p[i]) * t;
  }

  /** Yarış çizgisinin yolun ortasından sağa uzaklığı. */
  kayma(s: number): number {
    const [i, j, t] = this.yer(s);
    return this.kay[i] + (this.kay[j] - this.kay[i]) * t;
  }

  /** Yolun ortasından 'sag' metre sağdaki nokta ve gidiş yönü (aracın 'yon' değeriyle aynı düzen). */
  nokta(s: number, sag: number): { x: number; z: number; yon: number } {
    const [i, j, t] = this.yer(s), ara = (d: Float64Array) => d[i] + (d[j] - d[i]) * t, sx = ara(this.sagX), sz = ara(this.sagZ), l = Math.hypot(sx, sz) || 1, k = this.kayma(s);
    return { x: ara(this.x) + (sx / l) * (sag - k), z: ara(this.z) + (sz / l) * (sag - k), yon: Math.atan2(sz / l, -sx / l) };
  }

  /** İki yer arasındaki fark; kapalı turda kısa olan yönden (-boy/2 .. boy/2). */
  fark(a: number, b: number): number {
    if (!this.kapali) return a - b;
    const f = (((a - b) % this.boy) + this.boy * 1.5) % this.boy;
    return f - this.boy / 2;
  }
}
