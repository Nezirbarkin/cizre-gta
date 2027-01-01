import { beforeEach, describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { Fizik } from '../src/dunya/fizik';
import { Arac, PARK, type SurusKomutu } from '../src/arac/arac';
import type { Yuzey } from '../src/dunya/yuzey';

const BOS: SurusKomutu = { gaz: 0, fren: 0, direksiyon: 0, elFreni: false };
const GAZ: SurusKomutu = { ...BOS, gaz: 1 };
let zemin: Yuzey = { tutus: 1, direnc: 1, toz: 0 };
let f: Fizik, a: Arac;

function engel(x: number, y: number, z: number, en: number, boy: number, der: number, egimX = 0) {
  f.kutu(new THREE.Matrix4().makeRotationX(egimX).setPosition(x, y, z), [en, boy, der]);
}
function ilerlet(sn: number, k: SurusKomutu = BOS, her?: () => void) {
  for (let i = 0; i < Math.round(sn * 60); i++) { a.adimla(k, () => zemin); f.adimla(); a.araDeger(1); her?.(); }
}
const yukari = () => new THREE.Vector3(0, 1, 0).applyQuaternion(a.donus).y;
/** Gövdenin gidiş yönüne göre kayma açısı (derece). */
const kaymaAcisi = () => {
  const v = a.govde.linvel(), y = a.yon, i = v.x * Math.sin(y) + v.z * Math.cos(y), s = v.x * Math.cos(y) - v.z * Math.sin(y);
  return Math.abs((Math.atan2(s, Math.abs(i)) * 180) / Math.PI);
};

beforeEach(async () => {
  zemin = { tutus: 1, direnc: 1, toz: 0 };
  f = await Fizik.kur();
  engel(0, -0.5, 0, 2000, 1, 2000);
  f.adimla();
  a = new Arac(f, 'sedan', { konum: new THREE.Vector3(0, 0.02, 0), yon: 0 });
  ilerlet(1, PARK);
});

describe('araç sürüşü', () => {
  it('park hâlinde yere gömülmez, titremez ve kaymaz', () => {
    const b = a.konum.clone();
    ilerlet(10, PARK);
    expect(a.konum.distanceTo(b)).toBeLessThan(0.01);
    expect(Math.abs(a.konum.y)).toBeLessThan(0.03);
    expect(a.tekerler.every((t) => t.temas)).toBe(true);
  });

  it('hızlanır, vites büyütür ve son hızı sınırlıdır', () => {
    let yuz = 0, sn = 0;
    ilerlet(14, GAZ, () => { sn += 1 / 60; if (!yuz && a.kmsa >= 100) yuz = sn; });
    console.log('0-100', yuz.toFixed(1), 'sn');
    expect(yuz).toBeGreaterThan(5);
    expect(yuz).toBeLessThan(13);
    expect(a.vites).toBeGreaterThanOrEqual(4);
    ilerlet(40, GAZ);
    console.log('son hız', a.kmsa.toFixed(0));
    expect(a.kmsa).toBeGreaterThan(130);
    expect(a.kmsa).toBeLessThan(180);
    expect(Math.abs(a.konum.x)).toBeLessThan(1);
  });

  it('60 km/sa hızdan frenle kısa mesafede durur, sonra geri gider', () => {
    a.isinla(new THREE.Vector3(0, 0.02, 0), 0);
    let n = 0;
    while (a.kmsa < 60 && n++ < 900) ilerlet(1 / 60, GAZ);
    const z = a.konum.z;
    n = 0;
    while (a.ileriHiz > 0.6 && n++ < 600) ilerlet(1 / 60, { ...BOS, fren: 1 });
    console.log('fren mesafesi', (a.konum.z - z).toFixed(1));
    expect(a.konum.z - z).toBeLessThan(26);
    expect(yukari()).toBeGreaterThan(0.98);
    ilerlet(4, { ...BOS, fren: 1 });
    expect(a.vites).toBe(-1);
    expect(a.ileriHiz).toBeLessThan(-5);
    expect(a.kmsa).toBeLessThan(40);
  });

  it('direksiyon sola kırılınca sola, sağa kırılınca sağa döner', () => {
    ilerlet(1.5, GAZ);
    ilerlet(1.5, { ...GAZ, gaz: 0.4, direksiyon: -1 });
    expect(a.konum.x).toBeGreaterThan(1); // +x sürücünün solu
    a.isinla(new THREE.Vector3(0, 0.02, 0), 0);
    ilerlet(1.5, GAZ);
    ilerlet(1.5, { ...GAZ, gaz: 0.4, direksiyon: 1 });
    expect(a.konum.x).toBeLessThan(-1);
  });

  it('dar yerde dönebilir', () => {
    let x0 = 0, x1 = 0;
    ilerlet(9, { ...BOS, gaz: 0.22, direksiyon: 1 }, () => { x0 = Math.min(x0, a.konum.x); x1 = Math.max(x1, a.konum.x); });
    console.log('dönüş çapı', (x1 - x0).toFixed(1), 'hız', a.kmsa.toFixed(0));
    expect(x1 - x0).toBeLessThan(13);
  });

  it('yüksek hızda tam direksiyonla takla atmaz ve savrulup dönmez', () => {
    for (const hiz of [50, 90, 130]) {
      a.isinla(new THREE.Vector3(0, 0.02, 0), 0);
      let n = 0;
      while (a.kmsa < hiz && n++ < 2400) ilerlet(1 / 60, GAZ);
      let enAz = 1, kay = 0;
      ilerlet(2.5, { ...GAZ, direksiyon: 1 }, () => { enAz = Math.min(enAz, yukari()); kay = Math.max(kay, kaymaAcisi()); });
      ilerlet(1.2, { ...GAZ, direksiyon: -1 }, () => { enAz = Math.min(enAz, yukari()); kay = Math.max(kay, kaymaAcisi()); });
      console.log(hiz, 'yatma', enAz.toFixed(3), 'kayma', kay.toFixed(0));
      expect(enAz).toBeGreaterThan(0.95);
      expect(kay).toBeLessThan(40);
    }
  });

  it('el freniyle arka kayar, bırakınca toparlanır', () => {
    let n = 0;
    while (a.kmsa < 60 && n++ < 900) ilerlet(1 / 60, GAZ);
    let kay = 0;
    ilerlet(1.0, { ...BOS, direksiyon: 1, elFreni: true }, () => (kay = Math.max(kay, kaymaAcisi())));
    const izKayma = Math.max(...a.tekerler.map((t) => t.kayma));
    ilerlet(0.8, { ...GAZ, direksiyon: 1 }, () => (kay = Math.max(kay, kaymaAcisi())));
    console.log('el freni kayma', kay.toFixed(0), 'iz', izKayma.toFixed(2));
    expect(kay).toBeGreaterThan(18);
    expect(kay).toBeLessThan(100);
    expect(izKayma).toBeGreaterThan(0.4);
    ilerlet(2, { ...BOS, gaz: 0.5 });
    expect(kaymaAcisi()).toBeLessThan(8);
  });

  it('toprakta gazla arka kayar ama dönüp kalmaz', () => {
    zemin = { tutus: 0.66, direnc: 2.6, toz: 1 };
    ilerlet(3, GAZ);
    let kay = 0;
    ilerlet(3, { ...GAZ, direksiyon: 1 }, () => (kay = Math.max(kay, kaymaAcisi())));
    console.log('toprak kayma', kay.toFixed(0), 'hız', a.kmsa.toFixed(0));
    expect(kay).toBeGreaterThan(8);
    expect(kay).toBeLessThan(75);
  });

  it('hızla vurduğu duvardan geçmez, darbeyi bildirir', () => {
    engel(0, 2, 60, 20, 4, 0.2);
    f.adimla();
    ilerlet(8, GAZ);
    expect(a.konum.z).toBeLessThan(58.5);
    expect(a.darbe).toBeGreaterThan(6);
  });

  it('kaldırıma ve eğime çıkar', () => {
    engel(0, 0.07, 14, 12, 0.14, 6);
    const aci = 0.2;
    engel(0, 1.0, 34, 12, 0.3, 14, -aci);
    f.adimla();
    let tepe = 0;
    ilerlet(5, { ...GAZ, gaz: 0.7 }, () => (tepe = Math.max(tepe, a.konum.y)));
    expect(tepe).toBeGreaterThan(1.5);
    expect(a.konum.z).toBeGreaterThan(34);
  });

  it('devrilince kendini düzeltir', () => {
    a.govde.setTranslation({ x: 0, y: 1.6, z: 0 }, true);
    a.govde.setRotation({ x: 0, y: 0, z: 1, w: 0 }, true);
    ilerlet(6, BOS);
    expect(yukari()).toBeGreaterThan(0.98);
    expect(a.konum.y).toBeLessThan(0.1);
  });
});
