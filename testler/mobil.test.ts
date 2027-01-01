import { describe, expect, it } from 'vitest';
import { direksiyonGucu, dugmeOlcegi } from '../src/girdi/dokunmatik';
import { REHBER_ADIMLARI, siradakiIpucu } from '../src/girdi/rehber';
import { izlemeHizi } from '../src/oyuncu/kamera';
import { VARSAYILAN, ayarTemizle } from '../src/cekirdek/ayarlar';
import metinler from '../src/metin/tr.json';

const TELEFONLAR = [[667, 331], [667, 375], [740, 340], [812, 375], [844, 390], [915, 412], [1180, 820]];

describe('dokunmatik düğmeler', () => {
  it('her telefonda ve her boyda birbirine girmeden sığar', () => {
    for (const [en, boy] of TELEFONLAR) for (const secim of [0.85, 1, 1.2]) {
      const s = dugmeOlcegi(en, boy, secim);
      // Sol küme 220, sağ küme 230, ortadaki hız göstergesi 128 birim; kapı düğmesi üst sıranın altında kalır.
      expect(450 * s + 128).toBeLessThanOrEqual(en);
      expect(220 * s + 74).toBeLessThanOrEqual(boy);
      // Gaz pedalı başparmağın rahat basacağı büyüklüğün altına inmez.
      expect(90 * s).toBeGreaterThanOrEqual(60);
    }
  });
  it('oyuncunun seçimi büyütür ve küçültür', () => {
    expect(dugmeOlcegi(844, 390, 0.85)).toBeLessThan(dugmeOlcegi(844, 390, 1));
    expect(dugmeOlcegi(844, 390, 1.2)).toBeGreaterThan(dugmeOlcegi(844, 390, 1));
  });
  it('direksiyon resmin ortasında tam, kenarda az döner', () => {
    expect(direksiyonGucu(52, 52)).toBe(1);
    expect(direksiyonGucu(90, 52)).toBe(1);
    expect(direksiyonGucu(-10, 52)).toBeGreaterThan(0.45);
    expect(direksiyonGucu(-10, 52)).toBeLessThan(0.6);
  });
});

describe('dokunma ipuçları', () => {
  it('yeşil düğme çıkınca önce onu anlatır, yapılanı bir daha anlatmaz', () => {
    expect(siradakiIpucu(0, false, false)).toBe('yuru');
    expect(siradakiIpucu(1, false, false)).toBe('bak');
    expect(siradakiIpucu(0, false, true)).toBe('is');
    expect(siradakiIpucu(4, false, true)).toBe('yuru');
    expect(siradakiIpucu(7, false, true)).toBeNull();
    expect(siradakiIpucu(7, true, false)).toBe('gaz');
    expect(siradakiIpucu(15, true, true)).toBeNull();
  });
  it('her ipucunun yazısı var', () => { for (const a of REHBER_ADIMLARI) expect(metinler[`rehber.${a}`]).toBeTruthy(); });
  it('telefon metinlerinde klavye ve fare geçmez', () => {
    for (const [k, v] of Object.entries(metinler)) if (/^(dokunma|rehber|yaris|gorev|is|konusma|garaj|giyim)\./.test(k) || k === 'hud.yuzme' || k.endsWith('Dokunma')) expect(`${k}: ${v}`).not.toMatch(/\b(fare|klavye|tıkla|tuşu|tuşuna|tuşuyla)\b/i);
  });
});

describe('telefon kamerası ve ayarları', () => {
  it('yana yürürken döner, düz ve geri giderken dönmez', () => {
    expect(izlemeHizi(1, 0)).toBeGreaterThan(1);
    expect(izlemeHizi(-1, 0)).toBe(-izlemeHizi(1, 0));
    expect(izlemeHizi(0.05, 1)).toBe(0);
    expect(izlemeHizi(0.5, -0.8)).toBe(0);
  });
  it('bozuk telefon ayarlarını düzeltir, geçerlileri korur', () => {
    expect(ayarTemizle({ dugmeBoyu: 40, titresim: 'x', rehber: -3, pilTasarrufu: 1 })).toMatchObject({ dugmeBoyu: 1.2, titresim: true, rehber: 0, pilTasarrufu: false });
    expect(ayarTemizle({ dugmeBoyu: 0.85, titresim: false, kameraIzlesin: false, rehber: 5, pilTasarrufu: true })).toMatchObject({ dugmeBoyu: 0.85, titresim: false, kameraIzlesin: false, rehber: 5, pilTasarrufu: true });
    expect(VARSAYILAN.pilTasarrufu).toBe(false);
  });
});
