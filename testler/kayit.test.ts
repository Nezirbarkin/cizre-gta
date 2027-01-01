import { describe, expect, it } from 'vitest';
import { disaAktar, iceAktar, KayitDeposu, kayitTemizle, type Kayit } from '../src/kayit/kayit';
import { oku, yaz } from '../src/kayit/depo';
import { YERLER } from '../src/dunya/baslangic';
import { SILAHLAR } from '../src/silah/silahlar';
import { SEYIR, yolY, YOLLAR, zeminY } from '../src/dunya/harita';

const sedan = { tur: 'sedan', renk: '#1b4f8f', jant: 'bes', motor: 2, fren: 1, hasar: 12.5 } as const;
const ornek = (d: Partial<Kayit> = {}): Kayit => ({
  surum: 1, tarih: 1000, sure: 60, karakter: 'kadin', para: 2500, can: 80, enerji: 50, oyuncu: { x: 10, y: 0, z: -20, yon: 1 }, aracta: true,
  araclar: [{ x: 12, y: 0, z: -20, yon: 2, ...sedan }, { x: 12, y: 0, z: -20, yon: 2, ...sedan, tur: 'traktor' }], etkinArac: 1, odunc: { ...sedan, tur: 'pikap' }, aranma: 3, bitenGorevler: [], etkinGorev: { ad: 'kopanKayis', adim: 2, kalan: 90 },
  yarislar: { carsiTuru: { enIyi: 120.5, enIyiTur: 59.1, enIyiSira: 2, enIyiPuan: null, kosulan: 3 }, dagYolu: { enIyi: null, enIyiTur: null, enIyiSira: 1, enIyiPuan: 7200, kosulan: 1 } }, saat: 21.5, hava: 'yagmurlu',
  isim: 'Şîlan', aletler: [3, 0, 29], isler: { dolmus: { yapilan: 4, enCok: 1290 } }, gardirop: ['ust:bordo', 'bas:kasket'], giysi: { ust: 'bordo', alt: 'ilk', bas: 'kasket', goz: 'yok', kol: 'yok', sac: 'ilk' },
  silahlik: { silahlar: [{ ad: 'tabanca', sarjor: 7, yedek: 24 }], elde: 'tabanca' }, ...d,
});

describe('kayıt', () => {
  it('bütün başlangıç yerlerinde ve haritanın uçlarında alınan kayıt geçerlidir', () => {
    for (const [ad, y] of Object.entries(YERLER)) expect(kayitTemizle({ ...ornek(), oyuncu: { ...y.oyuncu.konum, yon: 0 }, araclar: [{ ...y.arac.konum, yon: 0, tur: 'sedan' }] }), ad).toMatchObject({ oyuncu: y.oyuncu.konum, aracta: true });
    for (const y of YOLLAR) for (let s = 0; s <= y.hat.boy; s += 5) { const p = y.hat.nokta(s); expect(kayitTemizle({ ...ornek(), oyuncu: { x: p.x, y: yolY(p.x, p.z), z: p.z, yon: 0 } }), y.ad).not.toBeNull(); }
    expect(kayitTemizle({ ...ornek(), oyuncu: { x: SEYIR.x, y: zeminY(SEYIR.x, SEYIR.z), z: SEYIR.z, yon: 0 } })).not.toBeNull();
  });
  it('sağlam kayıt değişmeden geçer, dosyaya yazılıp geri okunur', () => {
    const k = ornek();
    expect(kayitTemizle(structuredClone(k))).toEqual(k);
    expect(iceAktar(disaAktar(k))).toEqual(k);
  });

  it('bozuk veri oyunu çökertmez', () => {
    const cop = [undefined, null, 5, 'x', [], {}, { surum: 2 }, { surum: 1 }, { ...ornek(), surum: 99 }, { ...ornek(), oyuncu: { x: NaN, y: 0, z: 0, yon: 0 } }, { ...ornek(), oyuncu: { x: 1e9, y: 0, z: 0, yon: 0 } }];
    for (const c of cop) expect(kayitTemizle(c)).toBeNull();
    for (const y of ['', '{', 'null', '[]', '{"dosya":"baska"}', '{"dosya":"tas-ve-toz-kayit"}', '{"dosya":"tas-ve-toz-kayit","kayit":{"surum":1}}']) expect(iceAktar(y)).toBeNull();
  });

  it('saat ve hava bilgisi olmayan eski kayıt sabah ve açık havayla açılır', () => {
    const { saat: _s, hava: _h, ...eski } = ornek();
    expect(kayitTemizle(eski)).toMatchObject({ saat: 10, hava: 'acik', para: 2500 });
    expect(kayitTemizle({ ...ornek(), saat: 99, hava: 'dolu' })).toMatchObject({ saat: 10, hava: 'acik' });
  });

  it('0.8.0 kaydı görev, alet ve giysi alanları olmadan açılır; bozukları ayıklanır', () => {
    const { isim: _i, aletler: _a, isler: _s, gardirop: _g, giysi: _y, silahlik: _k, ...eski } = ornek();
    expect(kayitTemizle(eski)).toMatchObject({ para: 2500, isim: '', aletler: [], isler: {}, gardirop: [], giysi: { ust: 'ilk', alt: 'ilk', bas: 'yok', goz: 'yok', kol: 'yok', sac: 'ilk' }, silahlik: { silahlar: [], elde: null }, etkinGorev: { ad: 'kopanKayis', adim: 2 } });
    expect(kayitTemizle({ ...ornek(), isim: 5, aletler: [1, 1, 30, -1, 2.5, 'x'], isler: { dolmus: { yapilan: 'x', enCok: -5 }, uydurma: {} }, gardirop: 'x', giysi: { ust: 'bordo' } })).toMatchObject({ isim: '', aletler: [1], isler: { dolmus: { yapilan: 0, enCok: 0 } }, gardirop: [], giysi: { ust: 'ilk' } });
  });
  it('1.2.0 kaydındaki giysi yeni parçalarla tamamlanır; uydurma silah ve mermi ayıklanır', () => {
    expect(kayitTemizle({ ...ornek(), giysi: { ust: 'bordo', alt: 'ilk', bas: 'kasket' } })!.giysi).toEqual(ornek().giysi);
    const k = kayitTemizle({ ...ornek(), silahlik: { silahlar: [{ ad: 'tabanca', sarjor: 999, yedek: -5 }, { ad: 'tabanca', sarjor: 1, yedek: 1 }, { ad: 'top', sarjor: 1, yedek: 1 }, null], elde: 'piyade' } })!;
    expect(k.silahlik.elde).toBeNull();
    expect(k.silahlik.silahlar).toEqual([{ ad: 'tabanca', sarjor: SILAHLAR.tabanca.sarjor, yedek: 0 }]);
  });
  it('yalnız sedanı tanıyan 7. aşama kaydı fabrika çıkışı araçla açılır', () => {
    const { etkinArac: _e, odunc: _o, aranma: _a, ...eski } = ornek();
    expect(kayitTemizle({ ...eski, araclar: [{ x: 12, y: 0, z: -20, yon: 2, tur: 'sedan' }] })).toMatchObject({ araclar: [{ x: 12, tur: 'sedan', renk: '#6e0f0d', jant: 'sac', motor: 0, fren: 0, hasar: 0 }], etkinArac: 0, odunc: null, aranma: 0 });
  });

  it('araç listesindeki uydurmaları ayıklar', () => {
    const y = { x: 1, y: 0, z: 1, yon: 0 };
    const k = kayitTemizle({ ...ornek(), araclar: [{ ...y, ...sedan, motor: 99, fren: -4, renk: 'javascript:', jant: 'altin', hasar: 1e9 }, { ...y, ...sedan }, { ...y, ...sedan, tur: 'guvenlik' }], etkinArac: 7, odunc: { tur: 'guvenlik' }, aranma: 44 })!;
    expect(k.araclar).toEqual([{ ...y, tur: 'sedan', renk: '#6e0f0d', jant: 'sac', motor: 3, fren: 0, hasar: 100 }]);
    expect(k).toMatchObject({ etkinArac: 0, odunc: null, aranma: 5 });
  });

  it('küçük bozuklukların yerine güvenli değer koyar', () => {
    const k = kayitTemizle({
      ...ornek(), para: -50, can: 'yok', enerji: 1e9, aracta: true, karakter: 'ejderha', araclar: [{ x: 1, y: 0, z: 1, yon: 0, tur: 'ucak' }, 7, null],
      bitenGorevler: ['kopanKayis', 'kopanKayis', '__proto__', 4], etkinGorev: { ad: 'kopanKayis', adim: 55, kalan: 3 }, yarislar: { carsiTuru: { enIyi: -4, enIyiTur: 'a', kosulan: 2.7 }, sahte: {} },
    })!;
    expect(k).toMatchObject({ para: 0, can: 100, enerji: 100, aracta: false, karakter: 'erkek', araclar: [], bitenGorevler: ['kopanKayis'], etkinGorev: null });
    expect(k.yarislar).toEqual({ carsiTuru: { enIyi: null, enIyiTur: null, enIyiSira: null, enIyiPuan: null, kosulan: 2 } });
  });

  it('üç yuva ayrı durur; asıl kayıt bozulursa yedek açılır, ikisi de bozuksa yuva bozuk görünür', async () => {
    const d = await KayitDeposu.yukle();
    expect(d.yuvalar.map((y) => y.durum)).toEqual(['bos', 'bos', 'bos']);
    expect(d.son).toBe(-1);
    await d.kaydet(0, ornek({ para: 100 }));
    await d.kaydet(0, ornek({ para: 200, tarih: 2000 }));
    await d.kaydet(2, ornek({ para: 300, tarih: 3000 }));
    let y = await KayitDeposu.yukle();
    expect(y.son).toBe(2);
    expect(y.yuvalar.map((v) => (v.durum === 'dolu' ? v.kayit.para : v.durum))).toEqual([200, 'bos', 300]);
    await yaz('kayit0', { surum: 1, bozuk: true });
    y = await KayitDeposu.yukle();
    expect(y.yuvalar[0]).toMatchObject({ durum: 'dolu', kayit: { para: 100 } });
    await yaz('kayit0.yedek', 'çöp');
    y = await KayitDeposu.yukle();
    expect(y.yuvalar[0].durum).toBe('bozuk');
    await y.sil(0);
    await y.sil(2);
    expect(await oku('kayit2')).toBeUndefined();
    y = await KayitDeposu.yukle();
    expect(y.yuvalar.map((v) => v.durum)).toEqual(['bos', 'bos', 'bos']);
    expect(y.son).toBe(-1);
  });
});
