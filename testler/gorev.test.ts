import { beforeEach, describe, expect, it } from 'vitest';
import gorevler from '../src/veri/gorevler.json';
import { Gorevler, GOREV_ADLARI, TEFECI_GOREVLERI, gorevVerisi } from '../src/gorev/gorev';
import { kisiNo } from '../src/gorev/adim';
import type { MetinAnahtari } from '../src/cekirdek/metin';

let g: Gorevler, olay: string[];
const konusmayiBitir = () => { let n = 0; while (g.konusma && n++ < 30) g.devam(); };
const konus = (k: string) => { g.konus(k as never, `selam.${k}` as MetinAnahtari); konusmayiBitir(); };
const gec = (sn: number, surus = false, baygin = false) => { for (let i = 0; i < sn * 60; i++) g.adimla(surus, baygin); };
beforeEach(() => { olay = []; g = new Gorevler({ adim: () => olay.push('adim'), tamam: (ad, odul) => olay.push(`tamam ${ad} ${odul}`), isTamam: () => olay.push('is'), basarisiz: (n) => olay.push(`basarisiz ${n}`) }); });
const sonAdimaGit = () => { konus('halil'); gec(0.1, true); konus('zelal'); };

describe('görev', () => {
  it('ilk görev baştan sona oynanır, ödül bir kez verilir', () => {
    expect(g.hedefKisi()).toBe('halil');
    expect(g.konusulunca('halil')).toEqual({ tur: 'gorev', gorev: 'kopanKayis' });
    g.konus('halil', 'selam.halil' as never);
    expect(g.konusma!.satirlar.length).toBe(3);
    konusmayiBitir();
    expect([g.adim!.tur, g.hedefKisi()]).toEqual(['arac', null]);
    gec(1);
    expect(g.etkin!.adim).toBe(0);
    gec(0.1, true);
    expect(g.hedefKisi()).toBe('zelal');
    expect(g.konusulunca('seydo').tur).toBe('selam');
    konus('zelal');
    expect(g.hedefKisi()).toBe('seydo');
    expect(g.kalan).toBe(gorevler.kopanKayis.adimlar[2].sure);
    konus('seydo');
    expect(olay.at(-1)).toBe(`tamam kopanKayis ${gorevler.kopanKayis.odul}`);
    expect(g.etkin).toBeNull();
    expect(g.siradaki()).toBe('dedeninDefteri');
    // Günlükten seçilince aynı görev yeniden oynanır; ödül bir daha verilmez.
    g.secili = 'kopanKayis';
    sonAdimaGit(); konus('seydo');
    expect(olay.at(-1)).toBe('tamam kopanKayis 0');
    expect(g.siradaki()).toBe('dedeninDefteri');
  });

  it('on görev sırayla açılır ve hikâye biter', () => {
    expect(GOREV_ADLARI).toHaveLength(10);
    TEFECI_GOREVLERI.forEach((ad) => g.biten.add(ad));
    GOREV_ADLARI.forEach((ad, i) => {
      expect(g.siradaki(), `${i}`).toBe(ad);
      expect(g.hedefKisi()).toBe(gorevVerisi(ad).veren);
      konus(gorevVerisi(ad).veren);
      expect(g.etkin!.ad).toBe(ad);
      for (let n = 0; g.etkin && n < 20; n++) { const k = kisiNo(g.adim!); if (k) konus(k); else g.ilerle(); }
      expect(olay.at(-1)).toBe(`tamam ${ad} ${gorevVerisi(ad).odul}`);
    });
    expect([g.siradaki(), g.hedefKisi()]).toEqual([null, null]);
    expect(g.konusulunca('halil').tur).toBe('selam');
  });

  it('tefeci kolu ilk görevden sonra açılır, ana hikâyeyi beklemeden sırayla oynanır', () => {
    expect([g.yanSirada(), g.yanKisi()]).toEqual([null, null]);
    sonAdimaGit(); konus('seydo');
    TEFECI_GOREVLERI.forEach((ad) => {
      expect([g.yanSirada(), g.yanKisi()]).toEqual([ad, gorevVerisi(ad).veren]);
      konus(gorevVerisi(ad).veren);
      expect(g.etkin!.ad).toBe(ad);
      expect(g.yanKisi()).toBeNull();
      for (let n = 0; g.etkin && n < 20; n++) { const k = kisiNo(g.adim!); if (k) konus(k); else g.ilerle(); }
      expect(olay.at(-1)).toBe(`tamam ${ad} ${gorevVerisi(ad).odul}`);
    });
    expect([g.yanSirada(), g.siradaki()]).toEqual([null, 'dedeninDefteri']);
    // Günlükten seçilen görev, aynı kişinin yeni görevinden önce gelir.
    g.biten.delete('borcSenedi'); g.secili = 'kopanKayis';
    expect(g.konusulunca('halil').gorev).toBe('kopanKayis');
  });

  it('süre bitince başarısız olur, yeniden denenince süre dolar', () => {
    sonAdimaGit();
    const sure = gorevler.kopanKayis.adimlar[2].sure!;
    gec(sure - 1);
    expect(olay).not.toContain('basarisiz sure');
    gec(1.1);
    expect(olay).toContain('basarisiz sure');
    g.yenidenDene();
    expect(g.etkin).toMatchObject({ adim: 2, kalan: sure });
  });

  it('konuşurken süre işlemez; bayılınca başarısız olur, bırakınca görev baştan alınabilir', () => {
    sonAdimaGit();
    g.konus('seydo', 'selam.seydo' as never);
    const k = g.etkin!.kalan;
    gec(5);
    expect(g.etkin!.kalan).toBe(k);
    g.konusma = null;
    gec(0.02, false, true);
    expect(olay.at(-1)).toBe('basarisiz baygin');
    g.birak();
    expect(g.konusulunca('halil').tur).toBe('gorev');
  });

  it('emanet araç, verildiği adımdan görevin sonuna kadar geçerlidir', () => {
    g.kur(['kopanKayis', 'dedeninDefteri'], { ad: 'yoldaKalan', adim: 3, kalan: null });
    expect(g.odunc()?.tur).toBe('pikap');
    g.kur([], { ad: 'kopanKayis', adim: 1, kalan: null });
    expect(g.odunc()).toBeNull();
  });
});
