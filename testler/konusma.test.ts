import { describe, expect, it } from 'vitest';
import gorevler from '../src/veri/gorevler.json';
import kisiler from '../src/veri/kisiler.json';
import ku from '../src/metin/ku.json';
import tr from '../src/metin/tr.json';
import { ayarTemizle } from '../src/cekirdek/ayarlar';
import { soz } from '../src/cekirdek/metin';
import sesListesi from '../public/konusma/ku/liste.json';
import { okunacak, sesSec, sozDosyasi } from '../src/ses/konusma';

const K = ku as Record<string, string>, T = tr as Record<string, string>;
/** Görevlerdeki [kişi, söz] çiftleri ile kişilerin selamları. */
const sozler = (() => { const l = new Set<string>(Object.values(kisiler).map((k) => k.selam)); const gez = (o: unknown): void => { if (Array.isArray(o)) { if (o.length === 2 && typeof o[0] === 'string' && o[0] in kisiler && typeof o[1] === 'string') l.add(o[1]); else o.forEach(gez); } else if (o && typeof o === 'object') Object.values(o).forEach(gez); }; gez(gorevler); for (const k in T) if (k.startsWith('sokak.')) l.add(k); return [...l]; })();

describe('konuşma', () => {
  it('bütün sözlerin Kürtçesi vardır; ad aynı sayıda geçer, fazlalık yoktur', () => {
    expect(sozler.length).toBeGreaterThan(80);
    for (const a of sozler) { expect(T[a], a).toBeTruthy(); expect(K[a], a).toBeTruthy(); expect((K[a].match(/\{ad\}/g) ?? []).length, a).toBe((T[a].match(/\{ad\}/g) ?? []).length); }
    for (const a in K) expect(sozler, a).toContain(a);
  });

  it('söz istenen dilde gelir, bilinmeyen dilde Türkçeye döner', () => {
    expect(soz('selam.hacer', { ad: 'Baran' }, 'tr')).toContain('Gel Baran');
    expect(soz('selam.hacer', { ad: 'Baran' }, 'ku')).toContain('Were Baran');
    expect(soz('selam.hacer', { ad: 'Baran' }, 'xx')).toContain('Gel Baran');
  });

  it('her Kürtçe sözün güncel ses dosyası vardır; fazla dosya yoktur', () => {
    // Söz değiştiyse: node tools/kurtce-ses.mjs <araç klasörü>
    const liste = sesListesi as Record<string, { metin: string; sn: number }>, dosyalar = new Set(Object.keys(import.meta.glob('../public/konusma/ku/*.mp3')).map((y) => y.split('/').pop()!.slice(0, -4))), beklenen = new Set<string>();
    for (const a in K) for (const kadin of [false, true]) {
      const ad = sozDosyasi(a, kadin).split('/').pop()!.slice(0, -4);
      beklenen.add(ad);
      expect(dosyalar, ad).toContain(ad);
      expect(liste[ad]?.metin, ad).toBe(okunacak(soz(a as 'selam.hacer', { ad: '' }, 'ku')));
      expect(liste[ad].sn, ad).toBeGreaterThan(0.5);
    }
    expect(dosyalar.size).toBe(beklenen.size);
    expect(Object.keys(liste).length).toBe(beklenen.size);
  });

  it('dilin sesi yoksa başka dilin sesi kullanılmaz; konuşana uyan ses seçilir', () => {
    const l = [{ lang: 'en-US', name: 'Zira' }, { lang: 'tr_TR', name: 'Microsoft Tolga' }, { lang: 'tr-TR', name: 'Microsoft Emel Online (Natural)' }, { lang: 'tr-TR', name: 'Microsoft Ahmet Online (Natural)' }];
    expect(sesSec(l, true)).toMatchObject({ ses: { name: 'Microsoft Emel Online (Natural)' }, uyar: true });
    expect(sesSec(l, false)).toMatchObject({ ses: { name: 'Microsoft Ahmet Online (Natural)' }, uyar: true });
    expect(sesSec(l.slice(0, 2), true)).toMatchObject({ ses: { name: 'Microsoft Tolga' }, uyar: false });
    expect(sesSec(l.slice(0, 1), true)).toBeNull();
  });

  it('ad atlanınca sözün noktalaması bozulmaz', () => {
    for (const a of sozler) for (const dil of ['tr', 'ku']) { const y = okunacak(soz(a as 'selam.hacer', { ad: '' }, dil)); expect(y, a).not.toMatch(/\s[,.!?;:]|^[,.!?]|[“”…{}]|\s{2}|,\s*[,.!?]/); expect(y.length).toBeGreaterThan(3); }
    expect(okunacak('Gel , çay yeni demlendi.')).toBe('Gel, çay yeni demlendi.');
  });

  it('bozuk kayıttaki konuşma ayarları düzelir', () => {
    expect(ayarTemizle({ konusmaDili: 'xx', sesKonusma: 7 })).toMatchObject({ konusmaDili: 'tr', sesKonusma: 1 });
    expect(ayarTemizle({ konusmaDili: 'ku', sesKonusma: 0 })).toMatchObject({ konusmaDili: 'ku', sesKonusma: 0 });
  });
});
