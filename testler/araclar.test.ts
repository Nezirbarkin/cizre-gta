import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { Fizik } from '../src/dunya/fizik';
import { Arac, ARACLAR, PARK, SATILIK, type AracAdi, type SurusKomutu } from '../src/arac/arac';
import type { Yuzey } from '../src/dunya/yuzey';

const BOS: SurusKomutu = { gaz: 0, fren: 0, direksiyon: 0, elFreni: false }, GAZ: SurusKomutu = { ...BOS, gaz: 1 };
const ASFALT: Yuzey = { tutus: 1.04, direnc: 1, toz: 0 }, TOPRAK: Yuzey = { tutus: 0.66, direnc: 2.6, toz: 1 };
const HEPSI = Object.keys(ARACLAR) as AracAdi[];
let f: Fizik, a: Arac, zemin = ASFALT;
beforeAll(async () => {
  f = await Fizik.kur();
  f.kutu(new THREE.Matrix4().setPosition(0, -0.5, 0), [4000, 1, 12000]);
  f.kutu(new THREE.Matrix4().setPosition(500, 1, 40), [30, 2, 1]);
  a = new Arac(f, 'sedan', { konum: new THREE.Vector3(0, 0.02, 0), yon: 0 });
});
beforeEach(() => { zemin = ASFALT; });
const ilerlet = (sn: number, k: SurusKomutu = BOS, her?: () => void) => { for (let i = 0; i < Math.round(sn * 60); i++) { a.adimla(k, () => zemin); f.adimla(); a.araDeger(1); her?.(); } };
// Motosikletin virajdaki yatışı yalnız görüntüdür; devrilme gövdeden okunur.
const yukari = () => { const q = a.govde.rotation(); return 1 - 2 * (q.x * q.x + q.z * q.z); };
const kur = (ad: AracAdi) => { a.turSec(ad); a.durum.hasar = a.durum.motor = a.durum.fren = 0; a.isinla(new THREE.Vector3(0, 0.02, 0), 0); ilerlet(1, PARK); };
const hizlan = (kmsa: number, enCok = 30) => { let n = 0; while (a.kmsa < kmsa && n++ < enCok * 60) ilerlet(1 / 60, GAZ); return n / 60; };

interface Olcum { hizlanma: number; son: number; fren: number; cap: number; toprak: number }
const olcum = {} as Record<AracAdi, Olcum>;

describe('araç türleri', () => {
  it.each(HEPSI)('%s: yere oturur, hızlanır, durur, döner ve devrilmez', (ad) => {
    kur(ad);
    const b = a.konum.clone();
    ilerlet(3, PARK);
    expect(a.konum.distanceTo(b)).toBeLessThan(0.02);
    expect(Math.abs(a.konum.y)).toBeLessThan(0.035);
    expect(a.tekerler.every((t) => t.temas)).toBe(true);
    const O = (olcum[ad] = {} as Olcum), sinir = ad === 'traktor' ? 25 : 60;
    O.hizlanma = hizlan(sinir);
    const z = a.konum.z;
    let n = 0;
    while (a.ileriHiz > 0.6 && n++ < 600) ilerlet(1 / 60, { ...BOS, fren: 1 });
    O.fren = a.konum.z - z;
    ilerlet(45, GAZ);
    O.son = a.kmsa;
    expect(Math.abs(a.konum.x)).toBeLessThan(3);
    // Tam hızda sert direksiyon
    let enAz = 1;
    ilerlet(2, { ...GAZ, direksiyon: 1 }, () => (enAz = Math.min(enAz, yukari())));
    ilerlet(2, { ...GAZ, direksiyon: -1 }, () => (enAz = Math.min(enAz, yukari())));
    expect(enAz, 'yatma').toBeGreaterThan(0.93);
    kur(ad);
    let x0 = 0, x1 = 0;
    ilerlet(11, { ...BOS, gaz: 0.2, direksiyon: 1 }, () => { x0 = Math.min(x0, a.konum.x); x1 = Math.max(x1, a.konum.x); });
    O.cap = x1 - x0;
    zemin = TOPRAK;
    kur(ad);
    O.toprak = hizlan(sinir);
    console.log(ad.padEnd(11), `0-${sinir} ${O.hizlanma.toFixed(1)} sn, toprakta ${O.toprak.toFixed(1)}, son ${O.son.toFixed(0)} km/sa, fren ${O.fren.toFixed(1)} m, dönüş çapı ${O.cap.toFixed(1)} m, dik ${enAz.toFixed(3)}, hasar ${a.durum.hasar}`);
    expect(a.durum.hasar).toBe(0);
    expect(O.fren).toBeLessThan(30);
    expect(O.cap).toBeLessThan(16);
  }, 30000);

  it('her aracın karakteri ayrıdır', () => {
    expect(SATILIK.length).toBeGreaterThanOrEqual(8);
    const o = olcum;
    expect(o.spor.son).toBeGreaterThan(o.sedan.son + 25);
    expect(o.spor.hizlanma).toBeLessThan(o.hatchback.hizlanma);
    expect(o.traktor.son).toBeLessThan(48);
    expect(o.dolmus.hizlanma).toBeGreaterThan(o.sedan.hizlanma);
    expect(o.motosiklet.hizlanma).toBeLessThan(o.sedan.hizlanma);
    // Arazi araçları toprakta daha az yavaşlar.
    expect(o.suv.toprak / o.suv.hizlanma).toBeLessThan(o.spor.toprak / o.spor.hizlanma);
    expect(new Set(SATILIK.map((ad) => o[ad].son.toFixed(0))).size).toBeGreaterThan(6);
  });

  it('geliştirme hızlandırır, hasar yavaşlatır', () => {
    kur('sedan');
    const duz = hizlan(80);
    kur('sedan');
    a.durum.motor = 3;
    const guclu = hizlan(80);
    kur('sedan');
    a.durum.hasar = 100;
    const hasarli = hizlan(80);
    console.log('0-80', duz.toFixed(1), guclu.toFixed(1), hasarli.toFixed(1));
    expect(guclu).toBeLessThan(duz * 0.85);
    expect(hasarli).toBeGreaterThan(duz * 1.2);
  });

  it('duvara çarpınca önden hasar alır', () => {
    kur('hatchback');
    a.isinla(new THREE.Vector3(500, 0.02, 0), 0);
    const yer: THREE.Vector3[] = [];
    a.carpinca = (p) => yer.push(p);
    ilerlet(4, GAZ);
    a.carpinca = null;
    expect(a.durum.hasar).toBeGreaterThan(10);
    expect(a.durum.hasar).toBeLessThan(60);
    expect(yer[0].z).toBeGreaterThan(1.4);
    expect(Math.abs(yer[0].x)).toBeLessThan(0.3);
  });
});
