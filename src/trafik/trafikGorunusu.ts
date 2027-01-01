import * as THREE from 'three';
import type { AracKalabaligi } from '../arac/kalabalik';
import { aciFarki, karistir } from '../cekirdek/matematik';
import type { Trafik, TrafikAraci } from './trafik';

/** Trafikteki araçların duruşunu hesaplayıp toplu çizime verir: yokuşta yola uyar, frende burnu eğilir, virajda yatar. */
export class TrafikGorunusu {
  private e = new THREE.Euler(0, 0, 0, 'YXZ');
  private q = new THREE.Quaternion();
  private v = new THREE.Vector3();
  private egim = new WeakMap<TrafikAraci, { on: number; yan: number }>();

  constructor(private trafik: Trafik, private kalabalik: AracKalabaligi) {}

  /** a: iki fizik adımı arasındaki oran. */
  guncelle(a: number, dt: number): void {
    for (const o of this.trafik.araclar) {
      const x = karistir(o.ox, o.x, a), z = karistir(o.oz, o.z, a), taban = karistir(o.oy, o.y, a), yon = o.oyon + aciFarki(o.yon, o.oyon) * a, moto = o.tur === 'motosiklet';
      const e = this.egim.get(o) ?? { on: 0, yan: 0 }, t = 1 - Math.exp(-7 * dt), don = (o.v * o.v * Math.tan(o.direksiyon)) / o.dingil;
      e.on += (Math.max(-0.035, Math.min(0.02, -o.ivme * 0.007)) - e.on) * t;
      // Araba viraja ters yatar, motosiklet virajın içine.
      e.yan += ((moto ? -Math.max(-0.5, Math.min(0.5, Math.atan(don / 9.81))) : Math.max(-0.04, Math.min(0.04, don * 0.009))) - e.yan) * t;
      this.egim.set(o, e);
      this.kalabalik.koy(o.tur, this.v.set(x, taban, z), this.q.setFromEuler(this.e.set(e.on - o.egim, yon, e.yan)), { renk: `#${o.renk}`, yol: o.yol, direksiyon: o.direksiyon, fren: o.fren });
    }
  }
}
