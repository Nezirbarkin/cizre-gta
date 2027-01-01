import { beforeAll, describe, expect, it } from 'vitest';
import * as THREE from 'three';
import kisiler from '../src/veri/kisiler.json';
import { Arac } from '../src/arac/arac';
import { Fizik } from '../src/dunya/fizik';
import { uzak2, type N2 } from '../src/dunya/geo2';
import { bolgeBul, doguPark, kalede, KOPRU, parkta, YOLLAR, zeminY } from '../src/dunya/harita';
import { HaritaKurucu } from '../src/dunya/parcaKur';
import { CARDAK_SIRASI, PIKNIK } from '../src/dunya/parkYerlesimi';
import { rotaBul } from '../src/dunya/rota';
import { yuzeyBul } from '../src/dunya/yuzey';
import { zeminKur } from '../src/dunya/zemin';
import { Oyuncu } from '../src/oyuncu/oyuncu';

let f: Fizik, o: Oyuncu, k: HaritaKurucu;
beforeAll(async () => {
  f = await Fizik.kur();
  const d = new THREE.Texture();
  zeminKur(f, { toprak: d, cimen: d, suNormal: d } as never);
  k = new HaritaKurucu(0.5);
  // Yalnızca sınanan yerlerin çevresi: köprü, kale ve karşı kıyı
  for (const p of k.parcalar) if (p.kutu[2] > 100 && p.kutu[1] < -60) f.kutular(k.kur(p.id, false).engeller);
  f.adimla();
  o = new Oyuncu(f, { konum: new THREE.Vector3(300, 0.1, -110), yon: 0 });
}, 60000);

/** Oyuncuyu noktalar boyunca koşturur; en son noktaya uzaklığı döndürür. */
function yuru(bas: N2, noktalar: readonly N2[], y0 = zeminY(...bas) + 0.05, her?: () => void): number {
  o.isinla(new THREE.Vector3(bas[0], y0, bas[1]), 0);
  for (const n of noktalar) for (let i = 0; i < 60 * 40 && uzak2([o.konum.x, o.konum.z], n) > 0.35; i++) {
    const once = [o.konum.x, o.konum.z] as N2;
    o.adimla({ x: 0, y: 1, kos: uzak2(once, n) > 2, bakisYonu: Math.atan2(-(n[0] - o.konum.x), -(n[1] - o.konum.z)) });
    f.adimla(); o.araDeger(1); her?.();
    if (i > 240 && i % 60 === 0 && uzak2(once, n) > 0.35 && Math.hypot(o.hiz.x, o.hiz.z) < 0.05) break;
  }
  return uzak2([o.konum.x, o.konum.z], noktalar[noktalar.length - 1]);
}

describe('köprü, kale ve parklar', () => {
  it('asma köprü bir uçtan öbür uca yürünür', () => {
    const { hat, y } = KOPRU, P = (s: number) => hat.yan(s, 0.62);
    let enAz = 1;
    const uz = yuru(P(-2.5), [P(9), P(40), P(100), P(160), P(hat.boy + 2.5)], undefined, () => { const s = hat.enYakin(o.konum.x, o.konum.z).s; if (s > 2 && s < hat.boy - 2) enAz = Math.min(enAz, o.konum.y - y(s)); });
    expect(uz).toBeLessThan(0.5);
    expect(enAz).toBeGreaterThan(-0.2);
    expect(doguPark(o.konum.x, o.konum.z)).toBe(true);
  }, 30000);

  it('kale avlusuna rampadan çıkılır', () => {
    expect(yuru([215.5, -270.2], [[211.5, -270.4], [201, -272.2], [186, -273.6]])).toBeLessThan(0.5);
    expect(o.konum.y).toBeGreaterThan(3.2);
    expect(bolgeBul(o.konum.x, o.konum.z)).toBe('kale');
  }, 30000);

  it('araç köprüye ve kaleye giremez', () => {
    const a = new Arac(f, 'sedan', { konum: new THREE.Vector3(230, 0.1, -268), yon: 0 });
    const sur = (bas: N2, son: N2) => { a.isinla(new THREE.Vector3(bas[0], 0.1, bas[1]), Math.atan2(son[0] - bas[0], son[1] - bas[1])); for (let i = 0; i < 300; i++) { a.adimla({ gaz: 1, fren: 0, direksiyon: 0, elFreni: false }, yuzeyBul); f.adimla(); } return a.govde.translation(); };
    for (const z of [-271, -270.3, -272]) expect(sur([227, z + 1], [200, z - 1.4]).x).toBeGreaterThan(212);
    for (const t of [0, 0.7, -0.7]) { const p = sur(KOPRU.hat.yan(-14, t), KOPRU.hat.yan(20, t)), u = KOPRU.hat.enYakin(p.x, p.z); expect([t, u.s > 2 && u.d < 2.2 && p.y > KOPRU.y(u.s)]).toEqual([t, false]); }
    a.govde.setEnabled(false);
  }, 30000);

  it('çardakların içine girilir', () => {
    const sorun: string[] = [];
    for (const [l, ic] of [[CARDAK_SIRASI.filter((_, i) => i % 6 === 0), 1.9], [PIKNIK.filter((_, i) => i % 5 === 0), 1.5]] as const) for (const p of l) {
      const dis: N2 = [p.x + Math.sin(p.yon) * 3.6, p.z + Math.cos(p.yon) * 3.6], icte: N2 = [p.x + Math.sin(p.yon) * ic * 0.8, p.z + Math.cos(p.yon) * ic * 0.8];
      if (yuru(dis, [icte]) > 0.9) sorun.push(`${p.x.toFixed(0)},${p.z.toFixed(0)}`);
    }
    expect(sorun).toEqual([]);
  }, 30000);

  it('Banehane’de her çardağın mangalı vardır, dördünde insanlar oturur', () => {
    expect(PIKNIK.length).toBeGreaterThan(25);
    expect(PIKNIK.filter((p) => p.dolu && p.kilim).length).toBe(4);
    for (const p of PIKNIK) { expect(doguPark(p.x, p.z)).toBe(true); expect(uzak2([p.x, p.z], [p.mangal.x, p.mangal.z])).toBeLessThan(6); }
    expect(k.yerlesim.esyalar.filter((e) => ['agac', 'selvi', 'sogut', 'bank'].includes(e.tur) && kalede(e.x, e.z))).toEqual([]);
  });
});

describe('rota', () => {
  const [halil, zelal, seydo] = [kisiler.halil.yer, kisiler.zelal.yer, kisiler.seydo.yer] as unknown as N2[];
  it('araçla giden rota araç yollarını izler, yalnızca kıyı parkında yoldan ayrılır', () => {
    for (const [a, b] of [[halil, zelal], [zelal, seydo], [seydo, halil]]) {
      const r = rotaBul(a, b, true);
      expect(r.boy).toBeLessThan(uzak2(a, b) * 3 + 60);
      const disarida = r.noktalar.slice(1, -1).filter(([x, z]) => !YOLLAR.some((y) => y.arac && y.hat.yakin(x, z, y.yari + 2)) && !parkta(x, z) && uzak2([x, z], a) > 45 && uzak2([x, z], b) > 45);
      expect(disarida).toEqual([]);
    }
  });
  it('karşı kıyıya yürüyen rota köprüden geçer', () => {
    const p = PIKNIK.find((q) => q.dolu)!, r = rotaBul(halil, [p.x, p.z], false), m = KOPRU.hat.nokta(KOPRU.hat.boy / 2);
    expect(Math.min(...r.noktalar.map((n) => uzak2(n, [m.x, m.z])))).toBeLessThan(5);
  });
});
