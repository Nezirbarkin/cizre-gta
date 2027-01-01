import { beforeEach, describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { Fizik } from '../src/dunya/fizik';
import { Oyuncu, type Komut } from '../src/oyuncu/oyuncu';

const DUR: Komut = { x: 0, y: 0, kos: false, bakisYonu: 0 };
const ILERI: Komut = { ...DUR, y: 1 };
let f: Fizik, o: Oyuncu;

function engel(x: number, y: number, z: number, en: number, boy: number, der: number, egimX = 0) {
  f.kutu(new THREE.Matrix4().makeRotationX(egimX).setPosition(x, y, z), [en, boy, der]);
}
function ilerlet(sn: number, k: Komut = DUR, her?: () => void) {
  for (let i = 0; i < Math.round(sn * 60); i++) { o.adimla(k); f.adimla(); o.araDeger(1); her?.(); }
}

beforeEach(async () => {
  f = await Fizik.kur();
  engel(0, -0.5, 0, 200, 1, 200);
  f.adimla();
  o = new Oyuncu(f, { konum: new THREE.Vector3(0, 0.05, 0), yon: Math.PI });
  ilerlet(0.3);
});

describe('oyuncu hareketi', () => {
  it('kameranın baktığı yöne yürür, koşunca hızlanır ve yere gömülmez', () => {
    let enAlt = 1;
    ilerlet(2, ILERI, () => (enAlt = Math.min(enAlt, o.konum.y)));
    const yuru = -o.konum.z;
    expect(yuru).toBeGreaterThan(2.8);
    ilerlet(2, { ...ILERI, kos: true }, () => (enAlt = Math.min(enAlt, o.konum.y)));
    expect(-o.konum.z - yuru).toBeGreaterThan(yuru * 2);
    expect(enAlt).toBeGreaterThan(-0.005);
  });

  it('zıplar ve yere geri iner', () => {
    let tepe = 0;
    o.zipla();
    ilerlet(1.2, DUR, () => (tepe = Math.max(tepe, o.konum.y)));
    expect(tepe).toBeGreaterThan(0.6);
    expect(tepe).toBeLessThan(1.1);
    expect(o.durum).toBe('yerde');
  });

  it('duvarın içinden geçmez', () => {
    engel(0, 2, -3, 10, 4, 0.2);
    f.adimla();
    ilerlet(4, { ...ILERI, kos: true });
    expect(o.konum.z).toBeGreaterThan(-2.65);
  });

  it.each([0.6, 1.1, 2.0])('%s m duvara tırmanıp üstünde durur', (h) => {
    engel(0, h / 2, -3, 6, h, 3);
    f.adimla();
    ilerlet(1.2, ILERI);
    o.zipla();
    ilerlet(0.05);
    expect(o.durum).toBe('tirmanma');
    ilerlet(2);
    expect(o.durum).toBe('yerde');
    expect(o.konum.y).toBeCloseTo(h, 1);
  });

  it('20 cm kalınlığındaki duvarın üstünde de durabilir', () => {
    engel(0, 0.75, -2, 6, 1.5, 0.2);
    f.adimla();
    ilerlet(1.5, ILERI);
    o.zipla();
    ilerlet(1.6);
    expect(o.konum.y).toBeCloseTo(1.5, 1);
  });

  it('çok yüksek duvara tırmanamaz', () => {
    engel(0, 1.6, -2, 6, 3.2, 1);
    f.adimla();
    ilerlet(1.2, ILERI);
    o.zipla();
    ilerlet(1.5);
    expect(o.konum.y).toBeLessThan(0.1);
  });

  it('merdiven eğiminden dama çıkar', () => {
    const aci = Math.atan2(3.24, 5.2), uz = Math.hypot(3.24, 5.2);
    engel(0, 1.62 - Math.cos(aci) * 0.15, -4.6 + Math.sin(aci) * -0.15, 1.1, 0.3, uz, aci);
    engel(0, 1.62, -9.2, 8, 3.24, 4);
    f.adimla();
    ilerlet(7, ILERI);
    expect(o.konum.y).toBeCloseTo(3.24, 1);
  });

  it('alçak tavan altında eğilince ayağa kalkamaz', () => {
    engel(0, 1.5, -3, 4, 0.4, 3);
    f.adimla();
    o.egilDegistir();
    ilerlet(2.6, ILERI);
    expect(o.konum.z).toBeLessThan(-2);
    expect(o.egilDegistir()).toBe(false);
    expect(o.egik).toBe(true);
    // Kalkmak istediği unutulmaz: tavanın altından çıkınca kendiliğinden kalkar.
    ilerlet(3, ILERI);
    expect(o.egik).toBe(false);
  });

  it('şehrin dev zemininde yürürken yere gömülmez; eğilip yürüdükten sonra her zaman kalkar', () => {
    const d = new Oyuncu(f, { konum: new THREE.Vector3(700, 0.05, 45), yon: 0 });
    engel(487.5, -0.5, 45, 615, 1, 1210);
    f.adimla();
    for (let i = 0; i < 24; i++) {
      const yon = i * 2.4;
      for (let n = 0; n < 40; n++) { d.adimla({ ...ILERI, bakisYonu: yon, kos: i % 2 > 0 }); f.adimla(); d.araDeger(1); expect(d.konum.y).toBeGreaterThan(-0.005); }
      d.egilDegistir();
      for (let n = 0; n < 40; n++) { d.adimla({ ...ILERI, bakisYonu: yon }); f.adimla(); d.araDeger(1); }
      expect(d.egik).toBe(true);
      expect(d.egilDegistir()).toBe(true);
      expect(d.egik).toBe(false);
    }
  });

  it('duvara yaslanmış eğilen oyuncu da kalkar', () => {
    engel(0, 2, -2, 10, 4, 0.2);
    f.adimla();
    o.egilDegistir();
    ilerlet(3, ILERI);
    expect(o.konum.z).toBeLessThan(-1.4);
    expect(o.egilDegistir()).toBe(true);
    expect(o.egik).toBe(false);
  });

  it('yüksekten düşünce canı azalır, çok yüksekten bayılıp başa döner', () => {
    o.isinla(new THREE.Vector3(5, 7, 5), 0);
    ilerlet(1.5);
    expect(o.can).toBeLessThan(100);
    expect(o.can).toBeGreaterThan(0);
    o.isinla(new THREE.Vector3(5, 25, 5), 0);
    ilerlet(2.2);
    expect(o.durum).toBe('baygin');
    ilerlet(3);
    expect(o.can).toBe(100);
    expect(o.konum.x).toBeCloseTo(0, 1);
  });

  it('enerji bitince koşamaz, dinlenince yeniden koşar', () => {
    ilerlet(12, { ...ILERI, kos: true });
    expect(o.kosuyor).toBe(false);
    ilerlet(3);
    ilerlet(0.2, { ...ILERI, kos: true });
    expect(o.kosuyor).toBe(true);
  });
});
