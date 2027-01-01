import { describe, expect, it } from 'vitest';
import { VARSAYILAN, ayarTemizle } from '../src/cekirdek/ayarlar';
import { t } from '../src/cekirdek/metin';
import { OtoKalite } from '../src/grafik/otoKalite';

describe('ayarlar', () => {
  it('bozuk kayıt oyunu çökertmez', () => {
    for (const ham of [undefined, null, 5, 'x', [], { kalite: 'uçuk', hassasiyet: NaN, tersY: 'evet', yaziBoyu: null, karakter: 3, yer: 'toString' }]) expect(ayarTemizle(ham)).toEqual(VARSAYILAN);
  });
  it('sınır dışı değeri sınıra çeker, geçerli değeri korur', () => {
    expect(ayarTemizle({ hassasiyet: 99, kalite: 'dusuk', karakter: 'kadin', yer: 'kiyi' })).toMatchObject({ hassasiyet: 3, kalite: 'dusuk', karakter: 'kadin', yer: 'kiyi' });
    expect(ayarTemizle({ karakter: 'ceketli' }).karakter).toBe('ceketli');
    expect(ayarTemizle({ karakter: 'bilinmeyen' }).karakter).toBe('erkek');
  });
  it('otomatik kalitenin bulduğu düzey saklanır', () => {
    expect(ayarTemizle({ otoDuzey: 'dusuk' }).otoDuzey).toBe('dusuk');
    expect(ayarTemizle({ otoDuzey: 'orta' }).otoDuzey).toBe('orta');
    // Hiç ölçülmediyse oyun cihaza göre kendi başlangıcını seçer.
    expect(ayarTemizle({ otoDuzey: 'oto' }).otoDuzey).toBeNull();
  });
  it('metinlere değer yerleştirir', () => expect(t('hud.kamera', { ad: 'uzak' })).toBe('Kamera: uzak'));
});

describe('otomatik kalite', () => {
  const calistir = (o: OtoKalite, fps: number, sn: number) => { for (let i = 0; i < sn * fps; i++) o.olc(1 / fps); };
  it('yavaş cihazda kaliteyi, sonra çözünürlüğü düşürür ve geri zıplamaz', () => {
    const o = new OtoKalite();
    calistir(o, 20, 20);
    expect(o.kalite).toBe('dusuk');
    expect(o.olcek).toBeLessThan(1);
    calistir(o, 60, 120);
    expect(o.kalite).toBe('dusuk');
    expect(o.olcek).toBe(1);
  });
  it('pil tasarrufunda 30 kareyi yavaşlık saymaz, 20 kareyi sayar', () => {
    const o = new OtoKalite();
    for (let i = 0; i < 900; i++) o.olc(1 / 30, true);
    expect([o.kalite, o.olcek]).toEqual(['orta', 1]);
    for (let i = 0; i < 200; i++) o.olc(1 / 20, true);
    expect(o.kalite).toBe('dusuk');
  });
  it('hızlı cihazda yükseltir', () => {
    const o = new OtoKalite();
    calistir(o, 60, 40);
    expect(o.kalite).toBe('yuksek');
  });
});
