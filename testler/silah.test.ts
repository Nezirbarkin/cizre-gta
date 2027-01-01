import { describe, expect, it } from 'vitest';
import veri from '../src/veri/aranma.json';
import tr from '../src/metin/tr.json';
import { KALE_ALANI, SIMGELER } from '../src/dunya/harita';
import { Silahlik } from '../src/silah/silahlik';
import { SILAHLAR, SILAH_ADLARI, SILAH_DUKKANLARI } from '../src/silah/silahlar';
import { silahYasak } from '../src/silah/yasak';

const sik = (s: Silahlik, sn: number, tetik = true) => { const l: string[] = []; for (let i = 0; i < sn * 60; i++) { const o = s.adimla(1 / 60, tetik); if (o) l.push(o); } return l; };

describe('silah', () => {
  it('parası yeten alır, aynı silah iki kez satılmaz; mermi taşınabilecek kadar alınır', () => {
    const s = new Silahlik(), kasa = { para: SILAHLAR.tabanca.fiyat - 1 };
    expect(s.satinAl('tabanca', kasa)).toBe(false);
    kasa.para = 100000;
    expect([s.satinAl('tabanca', kasa), s.satinAl('tabanca', kasa)]).toEqual([true, false]);
    expect(kasa.para).toBe(100000 - SILAHLAR.tabanca.fiyat);
    expect(s.mermiAl('piyade', kasa)).toBe(false);
    let n = 0; while (s.mermiAl('tabanca', kasa) && n < 99) n++;
    expect(s.sahip.get('tabanca')!.yedek).toBe(SILAHLAR.tabanca.enCok);
    expect(kasa.para).toBe(100000 - SILAHLAR.tabanca.fiyat - n * SILAHLAR.tabanca.paketFiyati);
  });

  it('şarjör bitince kendiliğinden değişir, yedek de bitince boş tık sesi gelir', () => {
    for (const ad of SILAH_ADLARI) {
      const s = new Silahlik(), V = SILAHLAR[ad];
      s.ver(ad, V.sarjor); s.sec(ad);
      const l: string[] = [];
      for (let i = 0; i < 60 * 90 && !l.includes('bos'); i++) { const o = s.adimla(1 / 60, V.otomatik || i % 2 === 0); if (o) l.push(o); }
      expect(l.filter((o) => o === 'ates').length, ad).toBe(V.sarjor * 2);
      expect([l.includes('doldur'), l.includes('doldu'), l.at(-1), s.mermisiz], ad).toEqual([true, true, 'bos', true]);
      s.topla();
      expect(s.mermisiz, ad).toBe(false);
    }
  });

  it('otomatik silah basılı tutunca sürer, tek atan her basışta bir kez ateş eder', () => {
    for (const ad of SILAH_ADLARI) {
      const s = new Silahlik(), V = SILAHLAR[ad];
      s.ver(ad, 300); s.sec(ad);
      sik(s, 0.5, false);
      const n = sik(s, 1).filter((o) => o === 'ates').length;
      if (V.otomatik) expect(Math.abs(n - V.atim), ad).toBeLessThanOrEqual(1.5); else expect(n, ad).toBe(1);
    }
  });

  it('görevde verilen silah eldekini ve fazla mermiyi bozmaz', () => {
    const s = new Silahlik();
    s.sagla('tabanca', 60);
    expect([s.elde, s.sahip.get('tabanca')!.yedek]).toEqual(['tabanca', 60]);
    s.sahip.get('tabanca')!.yedek = 90;
    s.sagla('tabanca', 60); s.sagla('seri', 30);
    expect([s.elde, s.sahip.get('tabanca')!.yedek]).toEqual(['tabanca', 90]);
    const k = new Silahlik(); k.kur(structuredClone(s.kayit()));
    expect(k.kayit()).toEqual(s.kayit());
  });

  it('dinî ve tarihî yapıların içinde ve çevresinde silah işlemez; silahçılar bu alanların dışındadır', () => {
    for (const alan of [KALE_ALANI, ...SIMGELER.map((s) => s.alan)]) for (const [x, z] of alan) expect(silahYasak(x, z)).toBe(true);
    for (const [x, z] of SILAH_DUKKANLARI) expect(silahYasak(x, z)).toBe(false);
  });

  it('yıldız arttıkça ekip, görevli ve helikopter azalmaz; helikopter üç yıldızda gelir', () => {
    for (const l of [veri.ekip, veri.memur, veri.helikopter]) { expect(l).toHaveLength(6); for (let i = 1; i < 6; i++) expect(l[i]).toBeGreaterThanOrEqual(l[i - 1]); }
    expect(veri.helikopter.map((n) => n > 0)).toEqual([false, false, false, true, true, true]);
  });

  it('silahların adı yazılıdır, pahalı olan daha etkilidir', () => {
    for (const ad of SILAH_ADLARI) expect((tr as Record<string, string>)[`silah.${ad}`], ad).toBeTruthy();
    const guc = (a: keyof typeof SILAHLAR) => SILAHLAR[a].hasar * (SILAHLAR[a].sacma ?? 1);
    expect(guc('keskin')).toBeGreaterThan(guc('piyade'));
    expect(SILAHLAR.makineli.sarjor).toBeGreaterThan(SILAHLAR.seri.sarjor);
  });
});
