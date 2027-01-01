import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { Gosteri } from '../src/oyuncu/gosteri';
import { varlikOzeti } from '../src/oyun/varlik';
import { yeniArac } from '../src/garaj/filo';
import type { Kayit } from '../src/kayit/kayit';

const YER = new THREE.Vector3(3, 1, -2);
/** Gösteriyi belli süre oynatır; her karede bakılanları toplar. */
function oynat(g: Gosteri, sn: number, bak: (g: Gosteri) => void): void {
  for (let t = 0; t < sn; t += 1 / 30) { g.kare(1 / 30, YER); bak(g); }
}

describe('açılış gösterisi', () => {
  it('karakter bir turda her yönünü gösterir, eğilip kalkar, zıplar ve koşar', () => {
    const g = new Gosteri(), yonler = new Set<number>(), yapilan = new Set<string>();
    g.basla(YER, 0.7);
    oynat(g, 24, () => {
      yonler.add(((Math.round(((g.yon - 0.7) / Math.PI) * 4) % 8) + 8) % 8);
      if (g.selam > 0.9) yapilan.add('selam');
      if (g.egik) yapilan.add('egil');
      if (g.konum.y > YER.y + 0.3) yapilan.add('zipla');
      if (g.gercekHiz > 3) yapilan.add('kos');
      expect(g.poz).toBeNull();
    });
    expect(yonler.size).toBe(8);
    expect([...yapilan].sort()).toEqual(['egil', 'kos', 'selam', 'zipla']);
  });

  it('eğildikten ve zıpladıktan sonra hep ayakta ve yerde kalır', () => {
    const g = new Gosteri();
    g.basla(YER, 0);
    oynat(g, 60, () => {
      if (g.hareket === 'egil') return;
      expect(g.egik).toBe(false);
      if (g.durum === 'yerde') expect(g.konum.y).toBe(YER.y);
    });
  });

  it('silahı olan oyuncu her turda sıradaki silahını gösterir', () => {
    const g = new Gosteri(), gorulen: string[] = [];
    g.silahlar = ['tabanca', 'piyade'];
    g.basla(YER, 0);
    oynat(g, 62, () => { if (g.poz && gorulen.at(-1) !== g.poz.ad) gorulen.push(g.poz.ad); });
    expect(gorulen).toEqual(['tabanca', 'piyade']);
  });

  it('parmakla çevrilince döner, bırakınca el sallamadan başlayıp yine kameraya bakar', () => {
    const g = new Gosteri();
    g.basla(YER, 0);
    oynat(g, 4, () => {});
    g.cevir(1.5);
    const once = g.yon;
    g.kare(1 / 30, YER);
    expect(g.hareket).toBe('bekle');
    expect(Math.abs(g.yon - once)).toBeGreaterThan(1);
    oynat(g, 4, () => {});
    expect(g.hareket).toBe('selam');
    expect(Math.abs(Math.sin(g.yon))).toBeLessThan(0.1);
  });
});

describe('varlık özeti', () => {
  it('kayıt yokken başlangıçta verilenleri gösterir', () => {
    const v = varlikOzeti(null);
    expect(v).toMatchObject({ ilk: true, para: 0, silahlar: [], giysi: 0 });
    expect(v.araclar.map((a) => a.tur)).toEqual(['sedan']);
  });

  it('kayıttaki para, araç, silah ve ilerlemeyi olduğu gibi gösterir; kullanılan araç başta durur', () => {
    const yer = { x: 0, y: 0, z: 0, yon: 0 };
    const k = {
      para: 4200, etkinArac: 1, araclar: [{ ...yeniArac('sedan'), ...yer, hasar: 22.6 }, { ...yeniArac('spor'), ...yer, renk: '#123456' }], gardirop: ['ust:mavi', 'oyuncu:kadin'], bitenGorevler: ['a', 'b'], aletler: [1, 4, 9],
      silahlik: { elde: null, silahlar: [{ ad: 'piyade', sarjor: 30, yedek: 60 }, { ad: 'tabanca', sarjor: 5, yedek: 0 }] },
    } as unknown as Kayit, v = varlikOzeti(k);
    expect(v.araclar.map((a) => [a.tur, a.etkin, a.hasar])).toEqual([['spor', true, 0], ['sedan', false, 23]]);
    expect(v.araclar[0].renk).toBe('#123456');
    expect(v.silahlar).toEqual([{ ad: 'tabanca', mermi: 5 }, { ad: 'piyade', mermi: 90 }]);
    expect([v.para, v.giysi, v.gorev[0], v.alet[0]]).toEqual([4200, 1, 2, 3]);
  });
});
