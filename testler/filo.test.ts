import { describe, expect, it } from 'vitest';
import araclar from '../src/veri/araclar.json';
import garaj from '../src/veri/garaj.json';
import { SATILIK } from '../src/arac/arac';
import { EN_COK_DUZEY, Filo, gelistirmeFiyati, gorunusFiyati, onarimFiyati, yeniArac } from '../src/garaj/filo';
import { enYuksekHiz, karne } from '../src/garaj/karne';

describe('garaj', () => {
  it('parası yetmeyen araç alamaz; aynı araç iki kez alınmaz; güvenlik aracı satılmaz', () => {
    const f = new Filo();
    f.para = 8000;
    expect(f.satinAl('hatchback')).toBe(false);
    f.para = 9000;
    expect(f.satinAl('hatchback')).toBe(true);
    expect(f.para).toBe(500);
    f.para = 1e6;
    expect(f.satinAl('hatchback')).toBe(false);
    expect(f.satinAl('sedan')).toBe(false);
    expect(f.satinAl('guvenlik')).toBe(false);
    expect(f.para).toBe(1e6);
    for (const t of SATILIK) if (f.sahip(t) < 0) expect(f.satinAl(t), t).toBe(true);
    expect(f.araclar.length).toBe(SATILIK.length);
  });

  it('boya ve jant yalnız değişince ücretlidir', () => {
    const f = new Filo(), a = f.araclar[0];
    f.para = 1000;
    expect(gorunusFiyati(a, a.renk, a.jant)).toBe(0);
    expect(f.gorunusUygula(a, a.renk, a.jant)).toBe(false);
    expect(f.gorunusUygula(a, '#1b4f8f', 'siyah')).toBe(false);
    expect(a.renk).toBe(araclar.sedan.boya);
    expect(f.gorunusUygula(a, '#1b4f8f', 'sac')).toBe(true);
    expect([f.para, a.renk]).toEqual([1000 - garaj.boya, '#1b4f8f']);
  });

  it('geliştirme en üst düzeyde biter, aracı gerçekten hızlandırır', () => {
    const f = new Filo(), a = f.araclar[0];
    f.para = 1e6;
    for (let i = 0; i < EN_COK_DUZEY; i++) expect(f.gelistir(a, 'motor')).toBe(true);
    expect(gelistirmeFiyati(a, 'motor')).toBeNull();
    expect(f.gelistir(a, 'motor')).toBe(false);
    expect(f.para).toBe(1e6 - garaj.motor.reduce((x, y) => x + y));
    expect(enYuksekHiz('sedan', 3)).toBeGreaterThan(enYuksekHiz('sedan', 0) + 5);
    for (const t of SATILIK) for (const v of Object.values(karne(t, 3, 3))) { expect(v).toBeGreaterThan(0); expect(v).toBeLessThanOrEqual(1); }
  });

  it('onarım hasara göredir, Halil Usta yarısını alır; ceza borç bırakmaz', () => {
    const f = new Filo(), a = f.araclar[0];
    expect(onarimFiyati(a, 'modifiye')).toBe(0);
    a.hasar = 50;
    expect(onarimFiyati(a, 'modifiye')).toBe(50 * garaj.onarim);
    expect(onarimFiyati(a, 'tamirhane')).toBe(25 * garaj.onarim);
    f.para = 600;
    expect(f.onar(a, 'modifiye')).toBe(false);
    expect(f.onar(a, 'tamirhane')).toBe(true);
    expect([a.hasar, f.para]).toEqual([0, 50]);
    expect(f.cezaKes(250)).toBe(50);
    expect(f.para).toBe(0);
  });

  it('yoldan alınan araç kendi araçlarının yerine geçmez', () => {
    const f = new Filo();
    f.odunc = yeniArac('pikap');
    expect(f.simdiki.tur).toBe('pikap');
    expect(f.araclar.map((a) => a.tur)).toEqual(['sedan']);
    f.odunc = null;
    expect(f.simdiki.tur).toBe('sedan');
  });
});
