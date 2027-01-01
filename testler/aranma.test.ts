import { describe, expect, it } from 'vitest';
import veri from '../src/veri/aranma.json';
import { Aranma, type AranmaOlayi, type Gozlem, type Suc } from '../src/aranma/aranma';

const uzakta: Gozlem = { x: 0, z: 0, goruluyor: false, enYakin: Infinity, hiz: 20, yaya: false, dokunulmaz: false };
const sur = (a: Aranma, sn: number, g: Partial<Gozlem> = {}) => { const o: AranmaOlayi[] = []; for (let i = 0; i < sn * 60; i++) { const e = a.adimla(1 / 60, { ...uzakta, ...g }); if (e) o.push(e); if (e === 'yakalandi') break; } return o; };
/** İki hatayla ilk yıldızı almış biri. */
const basla = () => { const a = new Aranma(); a.suc('aracAlma', 0, 0); expect(a.suc('yaya', 0, 0)).toBe('basladi'); return a; };

describe('aranma', () => {
  it('hiçbir hata tek başına yıldız getirmez; birikince getirir, zamanla unutulur', () => {
    for (const tur of Object.keys(veri.suclar) as Suc[]) {
      const a = new Aranma();
      expect(a.suc(tur, 0, 0), tur).toBeNull();
      expect([a.kademe, a.durum], tur).toEqual([0, 'yok']);
      expect(a.uyari, tur).toBeGreaterThan(0.2);
      sur(a, 60);
      expect(a.uyari, tur).toBe(0);
    }
    const a = new Aranma();
    for (let i = 0; i < 2; i++) { expect(a.suc('yaya', 0, 0)).toBeNull(); sur(a, 4.1); }
    expect(a.suc('yaya', 0, 0)).toBe('basladi');
    expect([a.kademe, a.durum, a.uyari]).toEqual([1, 'takip', 0]);
  });

  it('aynı suç art arda sayılmaz; yıldızlar en az 15 saniye arayla ve birer birer artar, beşi geçmez', () => {
    const a = basla();
    expect(a.suc('yaya', 0, 0)).toBeNull();
    let z = 0, son = 0;
    const artis: number[] = [];
    while (a.kademe < 5 && z < 400) {
      const once = a.kademe;
      for (const tur of Object.keys(veri.suclar) as Suc[]) a.suc(tur, 0, 0);
      expect(a.kademe - once).toBeLessThanOrEqual(1);
      if (a.kademe > once) { artis.push(z - son); son = z; }
      sur(a, 0.5, { goruluyor: true, enYakin: 40 }); z += 0.5;
    }
    expect(a.kademe).toBe(5);
    expect(a.ekipSayisi).toBe(veri.ekip[5]);
    for (const s of artis) expect(s).toBeGreaterThanOrEqual(veri.artisArasi - 0.5);
    for (const tur of Object.keys(veri.suclar) as Suc[]) a.suc(tur, 0, 0);
    expect(a.kademe).toBe(5);
  });

  it('aranırken biriken hatalar da unutulur, kazanılmış yıldız durur', () => {
    const a = basla();
    sur(a, veri.artisArasi + 1, { goruluyor: true, enYakin: 40 });
    a.suc('itme', 0, 0);
    expect(a.puan).toBeGreaterThan(1.2);
    sur(a, 40, { goruluyor: true, enYakin: 40 });
    expect(a.puan).toBe(1);
    expect(a.kademe).toBe(1);
  });

  it('her kademede ceza, ekip, hız ve kaçış süresi artar', () => {
    for (const l of [veri.ceza, veri.ekip, veri.enHiz, veri.kacis, veri.cember]) { expect(l.length).toBe(6); for (let i = 1; i < 6; i++) expect(l[i]).toBeGreaterThan(l[i - 1]); }
  });

  it('gözden kaybolan önce aranır, süre dolunca kurtulur; görülürse takip yeniden başlar', () => {
    const a = basla();
    expect(sur(a, veri.ihbar + 0.2)).toEqual(['kayboldu']);
    sur(a, 5);
    expect(a.kalan).toBeLessThan(a.kacisSuresi - 4);
    expect(sur(a, 0.1, { goruluyor: true, enYakin: 50 })).toEqual(['goruldu']);
    expect(sur(a, a.kacisSuresi + 1)).toEqual(['kayboldu', 'kurtuldu']);
    expect([a.durum, a.kademe]).toEqual(['yok', 0]);
  });

  it('çemberin dışında iz iki kat çabuk soğur', () => {
    const sure = (x: number) => { const a = new Aranma(); a.kur(3, 0, 0); sur(a, veri.ihbar + 0.1); let n = 0; while (a.araniyor && n++ < 6000) a.adimla(1 / 60, { ...uzakta, x }); return n; };
    expect(sure(300)).toBeLessThan(sure(10) * 0.56);
  });

  it('yakında yavaşlayan yakalanır; hızlı giden, uzaktaki ve dinî yapının avlusundaki yakalanmaz', () => {
    const dene = (g: Partial<Gozlem>) => { const a = basla(); return sur(a, 6, { goruluyor: true, enYakin: 5, hiz: 0, ...g }); };
    expect(dene({})).toEqual(['yakalandi']);
    expect(dene({ yaya: true, hiz: 4, enYakin: 4 })).toEqual(['yakalandi']);
    expect(dene({ hiz: 9 })).toEqual([]);
    expect(dene({ enYakin: 20 })).toEqual([]);
    expect(dene({ dokunulmaz: true })).toEqual([]);
  });
});
