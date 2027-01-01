import veri from '../src/veri/aranma.json';
import { beforeAll, describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { Arac, PARK } from '../src/arac/arac';
import type { AranmaOlayi } from '../src/aranma/aranma';
import { Guvenlik } from '../src/aranma/guvenlik';
import { yoldaYer } from '../src/dunya/baslangic';
import { Fizik } from '../src/dunya/fizik';
import { yoldaki } from '../src/dunya/harita';
import { yuzeyBul } from '../src/dunya/yuzey';
import { zeminKur } from '../src/dunya/zemin';
import { Trafik, type Bakis } from '../src/trafik/trafik';

let f: Fizik, a: Arac, T: Trafik, G: Guvenlik, b: Bakis, olay: AranmaOlayi[];
beforeAll(async () => {
  f = await Fizik.kur();
  const d = new THREE.Texture();
  zeminKur(f, { toprak: d, cimen: d, suNormal: d } as never);
  T = new Trafik(f, 5);
  T.enCok = 0;
  G = new Guvenlik({ fizik: f, trafik: () => T, bakis: () => b, arasiKapali: () => false }, (o) => olay.push(o));
  a = new Arac(f, 'sedan', { konum: new THREE.Vector3(0, 0, 40), yon: 0 });
});
const kur = (x: number, z: number) => { const y = yoldaYer(x, z); G.temizle(); olay = []; a.isinla(y.konum, y.yon); b = { x: y.konum.x, z: y.konum.z, yx: Math.sin(y.yon), yz: Math.cos(y.yon) }; };
const ilerlet = (sn: number, dur: () => boolean = () => false) => { let i = 0; for (; i < sn * 60 && !dur(); i++) { const g = a.govde.linvel(); a.adimla(PARK, yuzeyBul); G.adimla({ x: a.konum.x, y: a.konum.y, z: a.konum.z, vx: g.x, vz: g.z, yaya: false, kmsa: a.kmsa }); f.adimla(); a.araDeger(1); G.araDeger(1); } return i / 60; };

describe('güvenlik ekibi', () => {
  it.each([['bulvar', -262, -60], ['dağ yolu', 560, -600]])('%s: ekip görünmeden doğar, yoldan gelir ve duran oyuncuyu yakalar', (_ad, x, z) => {
    kur(x, z);
    G.suc('aracAlma', a.konum.x, a.konum.z);
    expect(olay).toEqual([]);
    G.suc('yaya', a.konum.x, a.konum.z);
    expect(olay).toEqual(['basladi']);
    ilerlet(3, () => G.ekipler.length > 0);
    const e = G.ekipler[0].arac.konum;
    expect(Math.hypot(e.x - a.konum.x, e.z - a.konum.z)).toBeGreaterThan(50);
    expect(yoldaki(e.x, e.z)).not.toBeNull();
    expect(ilerlet(50, () => olay.includes('yakalandi'))).toBeLessThan(50);
    expect(a.durum.hasar).toBeLessThan(15);
  }, 30000);

  it('kademe arttıkça ekip çoğalır; uzaklaşan oyuncu kurtulur ve ekipler dağılır', () => {
    kur(-262, -60);
    G.aranma.kur(4, a.konum.x, a.konum.z);
    ilerlet(6);
    expect(G.ekipler.length).toBe(veri.ekip[4]);
    const y = yoldaYer(12, 560);
    a.isinla(y.konum, y.yon);
    b.x = y.konum.x; b.z = y.konum.z;
    // İhbar süresi biter, eski ekipler oyuncuyu görmez olur; sonra iz soğur.
    (G.aranma as unknown as { ihbar: number }).ihbar = 0;
    ilerlet(0.4);
    expect(G.aranma.durum).toBe('arama');
    G.aranma.kalan = 0.4;
    ilerlet(3, () => !G.aranma.araniyor);
    expect(olay).toContain('kurtuldu');
    ilerlet(4);
    expect(G.ekipler.filter((e) => Math.hypot(e.arac.konum.x - a.konum.x, e.arac.konum.z - a.konum.z) > 185)).toEqual([]);
    G.temizle();
    expect(G.ekipler).toEqual([]);
  }, 30000);
});
