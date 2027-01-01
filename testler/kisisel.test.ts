import { describe, expect, it } from 'vitest';
import { ayarTemizle, isimTemizle, VARSAYILAN } from '../src/cekirdek/ayarlar';
import { RENKLER, RENK_SURUMU, renkDuzeniSec } from '../src/cekirdek/renkler';
import { gardiropTemizle, giysiFiyati, giysiTemizle, GIYSI_TURLERI, ILK_GIYSI, PARCALAR } from '../src/garaj/kiyafet';
import { tusAta, tusCakismasi, TUS_LISTESI, tusTemizle, TUS_VARSAYILAN } from '../src/girdi/tuslar';

/** Rengin göze gelen parlaklığı. */
const isik = (r: string) => { const k = [1, 3, 5].map((i) => { const c = parseInt(r.slice(i, i + 2), 16) / 255; return c <= 0.04 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }); return k[0] * 0.2126 + k[1] * 0.7152 + k[2] * 0.0722; };

describe('tuşlar', () => {
  it('varsayılan düzende çakışma yoktur, her iş için tuş vardır', () => { expect(tusCakismasi(TUS_VARSAYILAN)).toBe(false); expect(Object.keys(TUS_VARSAYILAN)).toHaveLength(TUS_LISTESI.length); });
  it('kullanılan tuş verilince ikisi yer değiştirir; hiçbir iş tuşsuz kalmaz', () => {
    const y = tusAta(TUS_VARSAYILAN, 'korna', TUS_VARSAYILAN.radyo);
    expect([y.korna, y.radyo]).toEqual([TUS_VARSAYILAN.radyo, TUS_VARSAYILAN.korna]);
    expect(tusCakismasi(y)).toBe(false);
  });
  it('yasak tuş ve bozuk kayıt düzeni bozmaz', () => {
    expect(tusAta(TUS_VARSAYILAN, 'korna', 'Escape')).toBe(TUS_VARSAYILAN);
    expect(tusTemizle({ ileri: 'KeyS' })).toEqual(TUS_VARSAYILAN);
    for (const c of [null, 5, 'x', [], { ileri: 4 }, { ileri: 'F5' }]) expect(tusTemizle(c)).toEqual(TUS_VARSAYILAN);
  });
});

describe('kişisel ayarlar', () => {
  it('ad temizlenir ve en çok 14 harf olur', () => {
    expect(isimTemizle('  Şêrko   Can ')).toBe('Şêrko Can');
    expect(isimTemizle('<b>{ad}</b>')).not.toMatch(/[<>{}]/);
    expect(isimTemizle('a'.repeat(40))).toHaveLength(14);
    expect(isimTemizle(42)).toBe('');
  });
  it('ses düzeyi, renk düzeni ve tam ekran seçimi bozuk veride varsayılana döner', () => {
    expect(ayarTemizle({ sesAna: 9, sesRadyo: -1, renk: 'mor', tamEkran: 3 })).toMatchObject({ sesAna: 1, sesRadyo: 0, renk: 'normal', tamEkran: true });
    expect(ayarTemizle({}).sesEfekt).toBe(VARSAYILAN.sesEfekt);
  });
  it('renk körü düzenlerinde yan yana duran işaretlerin parlaklığı da farklıdır', () => {
    for (const ad of ['kirmiziYesil', 'maviSari'] as const) {
      const once = RENK_SURUMU.no;
      renkDuzeniSec(ad);
      expect(RENK_SURUMU.no).toBeGreaterThan(once);
      const l = (['gorev', 'yaris', 'garaj'] as const).map((k) => isik(RENKLER[k])).sort((a, b) => a - b);
      for (let i = 1; i < l.length; i++) expect((l[i] + 0.05) / (l[i - 1] + 0.05), `${ad} ${i}`).toBeGreaterThan(1.25);
    }
    renkDuzeniSec('normal');
  });
});

describe('kıyafet', () => {
  it('ilk giysi parasızdır, denenen takımın yalnız alınmamış parçaları ödenir', () => {
    expect(giysiFiyati(new Set(), ILK_GIYSI)).toBe(0);
    const g = { ...ILK_GIYSI, ust: 'bordo', alt: 'kot', bas: 'kasket' }, f = (tur: 'ust' | 'alt' | 'bas') => PARCALAR[tur].find((p) => p.no === g[tur])!.fiyat;
    expect(giysiFiyati(new Set(), g)).toBe(f('ust') + f('alt') + f('bas'));
    expect(giysiFiyati(new Set(['ust:bordo']), g)).toBe(f('alt') + f('bas'));
  });
  it('kayıttaki uydurma ya da alınmamış parça giyilmez', () => {
    expect(gardiropTemizle(['ust:bordo', 'ust:altin', 5, 'bas:yok', 'ust:bordo'])).toEqual(['ust:bordo']);
    expect(giysiTemizle({ ust: 'bordo', alt: 'kot', bas: 7 }, ['ust:bordo'])).toEqual({ ...ILK_GIYSI, ust: 'bordo' });
    for (const c of [null, 5, []]) expect(giysiTemizle(c, [])).toEqual(ILK_GIYSI);
    for (const tur of GIYSI_TURLERI) {
      expect(PARCALAR[tur][0].fiyat).toBe(0);
      expect(new Set(PARCALAR[tur].map((p) => p.no)).size, tur).toBe(PARCALAR[tur].length);
    }
    expect(gardiropTemizle(['oyuncu:kadin', 'goz:pilot', 'kol:altin', 'oyuncu:ejderha'])).toEqual(['goz:pilot', 'kol:altin', 'oyuncu:kadin']);
  });
});
