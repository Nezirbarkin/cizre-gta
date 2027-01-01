import { beforeEach, describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { Fizik } from '../src/dunya/fizik';
import { Oyuncu, type Komut } from '../src/oyuncu/oyuncu';

/** Kara z > 0 tarafında düzdür; kıyı eğimle iner, z = -12'den sonra su 3 m derindir. */
const SU = -0.6, DIP = -3.6, egim = (z: number) => (z >= 0 ? 0 : Math.max(DIP, (z / 12) * -DIP));
const DUR: Komut = { x: 0, y: 0, kos: false, bakisYonu: 0 }, ILERI: Komut = { ...DUR, y: 1 }, GERI: Komut = { ...DUR, y: -1 };
let f: Fizik, o: Oyuncu;
const ilerlet = (sn: number, k: Komut = DUR, her?: () => void) => { for (let i = 0; i < Math.round(sn * 60); i++) { o.adimla(k); f.adimla(); o.araDeger(1); her?.(); } };

beforeEach(async () => {
  f = await Fizik.kur();
  f.kutu(new THREE.Matrix4().setPosition(0, -0.5, 25), [80, 1, 50]);
  const boy = Math.hypot(12, DIP);
  f.kutu(new THREE.Matrix4().makeRotationX(-Math.atan2(-DIP, 12)).multiply(new THREE.Matrix4().setPosition(0, 0, 0)).setPosition(0, DIP / 2 - 0.5 * (12 / boy), -6 + 0.5 * (-DIP / boy) * -1), [80, 1, boy]);
  f.kutu(new THREE.Matrix4().setPosition(0, DIP - 0.5, -60), [80, 1, 97]);
  f.adimla();
  o = new Oyuncu(f, { konum: new THREE.Vector3(0, 0.05, 1), yon: Math.PI }, { y: SU, derinlik: (_x, z) => SU - egim(z) });
  ilerlet(0.2);
});

describe('yüzme', () => {
  it('derine girince yüzer, başı suyun üstünde kalır ve canı azalmaz', () => {
    ilerlet(12, ILERI);
    expect(o.durum).toBe('yuzuyor');
    let alt = 9, ust = -9;
    ilerlet(6, DUR, () => { alt = Math.min(alt, o.konum.y); ust = Math.max(ust, o.konum.y); });
    expect(alt + 1.78).toBeGreaterThan(SU + 0.2);
    expect(ust).toBeLessThan(SU - 1);
    expect(o.can).toBe(100);
  });
  it('kıyıya dönünce yürüyerek çıkar', () => {
    ilerlet(12, ILERI);
    ilerlet(16, GERI);
    expect(o.durum).toBe('yerde');
    expect(Math.abs(o.konum.y)).toBeLessThan(0.1);
  });
  it('sudan alçak bir iskeleye tırmanır', () => {
    f.kutu(new THREE.Matrix4().setPosition(0, SU + 0.4, -22), [6, 0.2, 4]);
    f.adimla();
    let cikti = false;
    ilerlet(24, ILERI, () => { if (o.konum.z < -19.2) o.zipla(); if (o.durum === 'yerde' && o.konum.y > SU + 0.4) cikti = true; });
    expect(cikti).toBe(true);
  });
  it('yüksekten suya atlamak can götürmez', () => {
    o.isinla(new THREE.Vector3(0, 9, -30), 0);
    ilerlet(4);
    expect(o.durum).toBe('yuzuyor');
    expect(o.can).toBe(100);
  });
});
