import type * as THREE from 'three';
import type { Arac } from '../arac/arac';
import type { Binis } from '../arac/binis';
import { sinirla, yumusakAdim } from '../cekirdek/matematik';
import type { Cevre } from '../cevre/cevre';
import { YERLER } from '../dunya/baslangic';
import { nehirYeri } from '../dunya/harita';
import { adimZemini } from '../dunya/yuzey';
import type { Girdi } from '../girdi/girdi';
import type { Oyuncu } from '../oyuncu/oyuncu';
import type { TrafikAraci } from '../trafik/trafik';
import type { OyunSesi, SesAraci, SesDurumu } from './oyunSesi';

interface Ortam {
  ses: OyunSesi; kamera: THREE.PerspectiveCamera; arac: Arac; binis: Binis; oyuncu: Oyuncu; girdi: Girdi; cevre: Cevre;
  trafik: () => readonly TrafikAraci[]; digerleri: () => readonly { arac: Arac; tepe?: boolean }[]; araniyor: () => boolean;
  helikopterler: () => readonly { x: number; y: number; z: number }[];
}

/** Oyundaki şeylerin sesini toplar ve her karede ses motoruna verir. */
export class SesKaynaklari {
  private d: SesDurumu;
  private nehirZ = 0;
  /** Yolu oyuncu tarafından kesilen sürücülerin bekleme süresi; bekleyen korna çalar. */
  private bekleyen = new WeakMap<TrafikAraci, number>();
  private kapi = 0;

  constructor(private o: Ortam) {
    const k = o.oyuncu.konum, c = YERLER.carsi.oyuncu.konum;
    this.d = {
      oyunda: false, kamera: o.kamera, arac: { ad: o.arac.ad, x: 0, y: 0, z: 0, icinde: false, calisir: false, hiz: 0, vites: 0, vitesler: o.arac.veri.vitesler, gaz: 0, kayma: 0, yolda: true, korna: false },
      yaya: { x: 0, y: 0, z: 0, hiz: 0, yerde: false, yuzuyor: false, zemin: () => adimZemini(k.x, k.z) }, digerleri: [], helikopterler: [], yagmur: 0, ruzgar: 0, gece: 0, kalabalik: 0, nehir: { x: 0, z: 0, d: 200 }, carsi: { x: c.x, z: c.z },
    };
  }

  kare(dt: number, oyunda: boolean): void {
    const { ses, arac: a, binis: b, oyuncu: o, girdi, cevre, kamera } = this.o;
    if (!ses.acik) return;
    const d = this.d, h = cevre.hava.d, surus = b.durum === 'surus', tekerler = a.tekerler.filter((t) => t.temas), e = kamera.matrixWorld.elements;
    d.oyunda = oyunda;
    Object.assign(d.arac, {
      ad: a.ad, x: a.konum.x, y: a.konum.y, z: a.konum.z, icinde: b.aracta, calisir: surus, hiz: a.ileriHiz, vites: a.vites, vitesler: a.veri.vitesler, gaz: surus ? (a.vites < 0 ? girdi.surus.fren : girdi.surus.gaz) : 0,
      kayma: tekerler.reduce((m, t) => Math.max(m, t.kayma), 0), yolda: !!tekerler.length && ['tas', 'ahsap'].includes(adimZemini(a.konum.x, a.konum.z)), korna: surus && girdi.korna,
    });
    Object.assign(d.yaya, { x: o.konum.x, y: o.konum.y, z: o.konum.z, hiz: b.aracta ? 0 : o.gercekHiz, yerde: !b.aracta && o.durum === 'yerde', yuzuyor: !b.aracta && o.durum === 'yuzuyor' });
    d.yagmur = h.yagmur;
    d.ruzgar = sinirla(0.12 + h.toz * 0.8 + h.yagmur * 0.35 + Math.max(0, e[13] - 6) * 0.015, 0, 1);
    d.gece = cevre.karanlik;
    d.kalabalik = (0.12 + 0.88 * yumusakAdim(7, 9.5, cevre.saat) * (1 - yumusakAdim(18.5, 21.5, cevre.saat))) * (1 - h.yagmur * 0.55);
    if ((this.nehirZ -= dt) <= 0) { this.nehirZ = 0.3; Object.assign(d.nehir, nehirYeri(e[12], e[14])); }
    const l: SesAraci[] = [], araniyor = this.o.araniyor();
    for (const t of this.o.trafik()) l.push({ no: t, ad: t.tur, x: t.x, y: t.y, z: t.z, v: t.v, korna: this.kornaMi(t, dt) });
    for (const g of this.o.digerleri()) l.push({ no: g.arac, ad: g.arac.ad, x: g.arac.konum.x, y: g.arac.konum.y, z: g.arac.konum.z, v: g.arac.ileriHiz, siren: !!g.tepe && araniyor });
    d.digerleri = l;
    d.helikopterler = this.o.helikopterler();
    // Kapı açılırken mandal, kapanırken gövde sesi gelir.
    const kapi = Math.max(b.kapiSol, b.kapiSag);
    if (oyunda && a.veri.binis.kapi) { if (this.kapi <= 0.02 && kapi > 0.02) ses.cal('kapi', { x: a.konum.x, y: a.konum.y + 1, z: a.konum.z, guc: 0.8 }); if (this.kapi > 0.06 && kapi <= 0.06) ses.cal('kapiKapan', { x: a.konum.x, y: a.konum.y + 1, z: a.konum.z, guc: 0.9 }); }
    this.kapi = kapi;
    ses.kare(dt, d);
  }

  /** Önü oyuncu ya da aracı tarafından kapanan sürücü, biraz bekleyip iki kısa korna çalar. */
  private kornaMi(t: TrafikAraci, dt: number): boolean {
    const { oyuncu: o, arac, binis } = this.o, s = Math.sin(t.yon), c = Math.cos(t.yon), onde = (x: number, z: number, pay: number) => { const dx = x - t.x, dz = z - t.z, on = dx * s + dz * c; return on > 0 && on < t.on + 4.5 + pay && Math.abs(-dx * c + dz * s) < t.yari + 0.5; };
    if (t.v > 0.5 || !(onde(arac.konum.x, arac.konum.z, 2) || (!binis.aracta && onde(o.konum.x, o.konum.z, 0)))) { this.bekleyen.delete(t); return false; }
    const b = (this.bekleyen.get(t) ?? 0) + dt, k = (b - 2.2) % 7;
    this.bekleyen.set(t, b);
    return b > 2.2 && (k < 0.22 || (k > 0.36 && k < 0.8));
  }
}
