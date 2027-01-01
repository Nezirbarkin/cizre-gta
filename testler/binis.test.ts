import { beforeEach, describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { Fizik } from '../src/dunya/fizik';
import { Oyuncu, type Komut } from '../src/oyuncu/oyuncu';
import { Arac, PARK, type SurusKomutu } from '../src/arac/arac';
import { Binis } from '../src/arac/binis';

const DUR: Komut = { x: 0, y: 0, kos: false, bakisYonu: 0 };
const BOS: SurusKomutu = { gaz: 0, fren: 0, direksiyon: 0, elFreni: false };
const zemin = { tutus: 1, direnc: 1, toz: 0 };
let f: Fizik, o: Oyuncu, a: Arac, b: Binis;

const engel = (x: number, y: number, z: number, en: number, boy: number, der: number) => { f.kutu(new THREE.Matrix4().setPosition(x, y, z), [en, boy, der]); f.adimla(); };
/** Oyundaki adım sırasının aynısı. */
function ilerlet(sn: number, surus: SurusKomutu = BOS, yaya: Komut = DUR) {
  const olay: string[] = [];
  for (let i = 0; i < Math.round(sn * 60); i++) {
    o.adimla(b.yayaKomutu(yaya));
    a.adimla(b.durum === 'surus' ? (b.inmekIstiyor ? { ...BOS, fren: a.ileriHiz > 0.6 ? 1 : 0, elFreni: a.ileriHiz < 1 } : surus) : PARK, () => zemin);
    const s = b.adimla();
    if (s) olay.push(s);
    f.adimla();
    a.araDeger(1);
    if (b.durum === 'surus') o.aractaKonum(a.konum, a.yon);
    o.araDeger(1);
  }
  return olay;
}
/** Oyuncunun araca göre yeri (+x sürücü tarafı). */
const yerel = () => o.konum.clone().sub(a.konum).applyQuaternion(a.donus.clone().invert());
const koy = (x: number, z: number) => { o.isinla(new THREE.Vector3(x, 0.03, z), 0); ilerlet(0.2); };

beforeEach(async () => {
  f = await Fizik.kur();
  engel(0, -0.5, 0, 400, 1, 400);
  o = new Oyuncu(f, { konum: new THREE.Vector3(3, 0.05, 0), yon: 0 });
  a = new Arac(f, 'sedan', { konum: new THREE.Vector3(0, 0.02, 0), yon: 0 });
  b = new Binis(f, o, a);
  ilerlet(0.6);
});

describe('araca binme ve inme', () => {
  it('uzaktan binilemez', () => {
    koy(6, 0);
    expect(b.binebilir).toBe(false);
    b.iste();
    expect(b.durum).toBe('yaya');
  });

  it.each([['sürücü yanı', 1.9, 0.5], ['tam kapı önü', 1.28, -0.42], ['yolcu yanı', -1.9, 0], ['ön', 0.2, 3.2], ['arka', -0.4, -3.4], ['ön sağ köşe', -1.4, 3]])('%s: kapıya yürüyüp biner, sürer, iner', (_ad, x, z) => {
    koy(x, z);
    expect(b.binebilir).toBe(true);
    b.iste();
    expect(b.durum).toBe('yaklas');
    expect(ilerlet(7)).toEqual(['bindi']);
    expect(b.durum).toBe('surus');
    expect(o.carpisan.isEnabled()).toBe(false);
    ilerlet(2, { ...BOS, gaz: 0.6 });
    expect(a.konum.z).toBeGreaterThan(3);
    expect(o.konum.distanceTo(a.konum)).toBeLessThan(0.01);
    b.iste();
    expect(b.inmekIstiyor).toBe(true);
    expect(ilerlet(4)).toEqual(['indi']);
    expect(o.durum).toBe('yerde');
    expect(o.carpisan.isEnabled()).toBe(true);
    expect(yerel().x).toBeCloseTo(1.28, 1);
    expect(o.konum.y).toBeLessThan(0.05);
    ilerlet(1, BOS, { ...DUR, y: 1, bakisYonu: -Math.PI / 2 });
    expect(yerel().x).toBeGreaterThan(2);
  });

  it('kapıya yürürken hareket tuşu binmeyi iptal eder', () => {
    koy(0.2, 3.2);
    b.iste();
    ilerlet(0.3);
    ilerlet(0.2, BOS, { ...DUR, y: 1 });
    expect(b.durum).toBe('yaya');
    expect(o.durum).toBe('yerde');
  });

  it('sürücü kapısı duvara dayalıysa yolcu kapısından iner', () => {
    koy(1.9, 0);
    b.iste();
    ilerlet(6);
    engel(1.25, 1, 0, 0.3, 2, 8);
    b.iste();
    ilerlet(3);
    expect(b.durum).toBe('yaya');
    expect(yerel().x).toBeLessThan(-1);
  });

  it('iki yan da kapalıysa arkadan iner; her yer kapalıysa araçta kalır', () => {
    koy(1.9, 0);
    b.iste();
    ilerlet(6);
    engel(1.25, 1.5, 0, 0.3, 3, 12);
    engel(-1.25, 1.5, 0, 0.3, 3, 12);
    b.iste();
    ilerlet(3);
    expect(b.durum).toBe('yaya');
    expect(yerel().z).toBeLessThan(-2.4);
    b.iste();
    b.sifirla();
    b.durum = 'surus';
    o.aracaGir();
    engel(0, 1.5, -2.9, 3, 3, 0.4);
    engel(0, 1.5, 2.7, 3, 3, 0.4);
    engel(0, 2.2, 0, 3, 0.3, 8);
    expect(b.iste()).toBe('yerYok');
    expect(b.durum).toBe('surus');
  });

  it('binerken eller, ayaklar ve kapı değerleri sıçramaz', () => {
    koy(1.9, 0);
    b.iste();
    let onceki: THREE.Vector3 | null = null, enCok = 0;
    for (let i = 0; i < 360; i++) {
      ilerlet(1 / 60);
      const p = b.oturus();
      if (!p) continue;
      if (onceki) enCok = Math.max(enCok, onceki.distanceTo(p.kalca));
      onceki = p.kalca.clone();
      expect(b.kapiSol).toBeGreaterThanOrEqual(0);
      expect(b.kapiSol).toBeLessThanOrEqual(1);
    }
    expect(enCok).toBeLessThan(0.08);
  });
});
