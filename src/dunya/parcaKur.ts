import { tohumlu } from '../cekirdek/matematik';
import { KAVSAKLAR, KOPRU, KUZEY_KOPRU, MEYDAN, PATIKALAR, YOLLAR } from './harita';
import { duvarKur, esyaKur } from './esyalar';
import { KALE, kaleKur, type KaleParcasi } from './kale';
import { kopruKur } from './kopru';
import { KUZEY_KOPRU_KESIM, kuzeyKopruKur } from './kuzeyKopru';
import { lotKur, type Etkilesim } from './lotlar';
import { SIMGE_PARCALARI, simgeKur, type SimgeParcasi } from './simgeler';
import { YapiKiti, type ModelAdi } from './yapiKiti';
import { yerlesimKur, type Duvar, type Esya, type Lot, type YolParcasi } from './yerlesim';
import { kavsakKur, meydanKur, patikaKur, yolKur } from './yolCizimi';
import { Yigin, type Katman } from './yigin';
import { kaldirma } from './yukseklik';

export const PARCA_BOYU = 40;
export interface ParcaBilgisi { id: number; /** Sınır kutusu: x0, z0, x1, z1 */ kutu: [number, number, number, number] }
export interface ParcaSonucu {
  id: number;
  yakin: Katman[] | null;
  uzak: Katman | null;
  engeller: Float32Array;
  modeller: [ModelAdi, Float32Array][];
  konaklar: Float32Array;
  etkilesimler: Etkilesim[];
  /** Lambalar: konum (3) ve tür numarası. */
  isiklar: Float32Array;
}
interface Icerik { lotlar: Lot[]; duvarlar: Duvar[]; esyalar: Esya[]; yollar: YolParcasi[]; patika: [number, number, number][]; kopru: [number, number][]; kuzeyKopru: number[]; kavsak: number[]; kale: KaleParcasi[]; simge: SimgeParcasi[]; meydan: boolean; kutu: [number, number, number, number] }

/** Bir metreden geniş eşyaların yarı boyu. */
const ESYA_PAYI: Partial<Record<Esya['tur'], number>> = { sekizCardak: 3, yesilCardak: 3, saha: 15, seyirTerasi: 12, bariyer: 3, kapi: 5 };

/** Dik duran eşyalar; ötekiler bulundukları yerin eğimine uyar. İskele ve kayık suyun düzeyindedir, orada arazi hep 0'dır. */
const DIK = new Set<Esya['tur']>(['agac', 'selvi', 'palmiye', 'cali', 'cimen', 'cicek', 'kamis', 'tas', 'sogut', 'saksiAgac', 'lamba', 'parkLamba', 'inceLamba', 'yesilLamba', 'susluLamba', 'iskele', 'kayik']);

/** Haritayı 40 metrelik parçalara böler ve istenen parçayı kurar. */
export class HaritaKurucu {
  readonly parcalar: ParcaBilgisi[] = [];
  readonly yerlesim = yerlesimKur();
  private icerik: Icerik[] = [];

  constructor(private yaprakOrani: number) {
    const m = new Map<string, Icerik>();
    const al = (x: number, z: number, pay: number): Icerik => {
      const k = `${Math.floor(x / PARCA_BOYU)},${Math.floor(z / PARCA_BOYU)}`;
      let i = m.get(k);
      if (!i) m.set(k, (i = { lotlar: [], duvarlar: [], esyalar: [], yollar: [], patika: [], kopru: [], kuzeyKopru: [], kavsak: [], kale: [], simge: [], meydan: false, kutu: [x, z, x, z] }));
      const b = i.kutu;
      b[0] = Math.min(b[0], x - pay); b[1] = Math.min(b[1], z - pay); b[2] = Math.max(b[2], x + pay); b[3] = Math.max(b[3], z + pay);
      return i;
    };
    const y = this.yerlesim;
    for (const l of y.lotlar) al(l.x, l.z, Math.max(l.hx, l.hz)).lotlar.push(l);
    for (const d of y.duvarlar) al((d.a[0] + d.b[0]) / 2, (d.a[1] + d.b[1]) / 2, Math.hypot(d.a[0] - d.b[0], d.a[1] - d.b[1]) / 2).duvarlar.push(d);
    for (const e of y.esyalar) al(e.x, e.z, e.alan ? Math.max(...e.alan.map((p) => Math.max(Math.abs(p[0] - e.x), Math.abs(p[1] - e.z)))) : e.en ? Math.max(e.en, e.der ?? 0) / 2 : ESYA_PAYI[e.tur] ?? 1).esyalar.push(e);
    for (const p of KALE) al(p.x, p.z, p.pay).kale.push(p);
    for (const p of SIMGE_PARCALARI) al(p.x, p.z, p.pay).simge.push(p);
    for (const p of y.yolParcalari) { const n = YOLLAR[p.yol].hat.nokta((p.s0 + p.s1) / 2); al(n.x, n.z, YOLLAR[p.yol].yari).yollar.push(p); }
    PATIKALAR.forEach((p, i) => { const n = Math.ceil(p.hat.boy / 1.6); for (let j = 0; j < n; j++) { const s0 = (j * p.hat.boy) / n, s1 = ((j + 1) * p.hat.boy) / n, k = p.hat.nokta((s0 + s1) / 2); if (!YOLLAR.some((y) => y.hat.yakin(k.x, k.z, y.yari + 1))) al(k.x, k.z, 2).patika.push([i, s0, s1]); } });
    for (let j = 0; j + 1 < KOPRU.kesim.length; j++) { const s0 = KOPRU.kesim[j], s1 = KOPRU.kesim[j + 1], k = KOPRU.hat.nokta((s0 + s1) / 2); al(k.x, k.z, 3).kopru.push([s0, s1]); }
    for (let j = 0; j + 1 < KUZEY_KOPRU_KESIM.length; j++) { const k = KUZEY_KOPRU.hat.nokta((KUZEY_KOPRU_KESIM[j] + KUZEY_KOPRU_KESIM[j + 1]) / 2); al(k.x, k.z, KUZEY_KOPRU.dis).kuzeyKopru.push(j); }
    KAVSAKLAR.forEach((k, j) => al(k.x, k.z, k.r).kavsak.push(j));
    al(MEYDAN.x, MEYDAN.z, MEYDAN.r).meydan = true;
    for (const i of m.values()) { this.parcalar.push({ id: this.icerik.length, kutu: i.kutu }); this.icerik.push(i); }
  }

  kur(id: number, yakin: boolean): ParcaSonucu {
    const i = this.icerik[id], r = tohumlu(9000 + id * 131), Y = new Yigin(), kit = new YapiKiti(Y, r, this.yaprakOrani), etkilesimler: Etkilesim[] = [];
    Y.yalnizUzak = !yakin;
    for (const l of i.lotlar) lotKur(kit, l, r, etkilesimler);
    Y.kaldir = 'kose';
    for (const d of i.duvarlar) duvarKur(kit, d);
    for (const e of i.esyalar) { Y.kaldir = DIK.has(e.tur) ? kaldirma(e.x, e.z) : 'kose'; esyaKur(kit, e, etkilesimler); }
    Y.kaldir = 'kose';
    for (const [a, b] of i.kopru) kopruKur(kit, a, b);
    for (const j of i.kuzeyKopru) kuzeyKopruKur(kit, j);
    for (const p of i.kale) kaleKur(kit, p);
    for (const p of i.simge) simgeKur(kit, p);
    Y.cerceve.identity();
    if (i.meydan) meydanKur(Y);
    for (const j of i.kavsak) kavsakKur(Y, KAVSAKLAR[j]);
    for (const p of i.yollar) yolKur(Y, p);
    for (const [p, a, b] of i.patika) patikaKur(Y, p, a, b);
    const s = Y.bitir();
    return {
      id, yakin: yakin ? s.yakin : null, uzak: s.uzak, engeller: new Float32Array(Y.engeller), etkilesimler, isiklar: new Float32Array(Y.isiklar),
      modeller: [...kit.modeller].map(([ad, l]) => [ad, new Float32Array(l.flatMap((m) => m.elements))]),
      konaklar: new Float32Array(kit.konaklar.flatMap((k) => k.toArray())),
    };
  }
}
