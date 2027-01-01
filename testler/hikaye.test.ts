import { describe, expect, it } from 'vitest';
import gorevler from '../src/veri/gorevler.json';
import isler from '../src/veri/isler.json';
import fotolar from '../src/veri/fotolar.json';
import aletler from '../src/veri/aletler.json';
import kiyafetler from '../src/veri/kiyafetler.json';
import kisiler from '../src/veri/kisiler.json';
import tuslar from '../src/veri/tuslar.json';
import araclar from '../src/veri/araclar.json';
import tr from '../src/metin/tr.json';
import { GOREV_ADLARI, TEFECI_GOREVLERI, TUM_GOREVLER, gorevVerisi } from '../src/gorev/gorev';
import type { Adim } from '../src/gorev/adim';
import { isKur, ISLER, IS_ADLARI, isUcreti } from '../src/isler/isler';
import { YARISLAR } from '../src/yaris/parkur';
import { kalede, simgede, sinirda, suDerinligi } from '../src/dunya/harita';
import { tohumlu } from '../src/cekirdek/matematik';
import { silahYasak } from '../src/silah/yasak';
import { HASIMLAR, silahMi } from '../src/silah/silahlar';
import { kareyiPuanla } from '../src/oyun/fotoMakinesi';

const M = tr as Record<string, string>;
const gorevAdimlari = TUM_GOREVLER.flatMap((ad) => gorevVerisi(ad).adimlar.map((a, i) => [`${ad} ${i}`, a] as [string, Adim]));
/** Adımın işi için gereken alanlar. */
const GEREKEN: Partial<Record<Adim['tur'], (keyof Adim)[]>> = { konus: ['kisi', 'konusma'], git: ['yer'], topla: ['noktalar', 'nesne'], cek: ['cekilen', 'yer', 'hedef2'], foto: ['konular'], takip: ['takip'], it: ['noktalar'], kac: ['kademe'], catisma: ['yer', 'r', 'dalgalar', 'silah', 'mermi'], yaris: ['yaris', 'sira'], yolcu: ['yer'], ara: ['noktalar', 'nesne'], teslim: ['yer'] };
const denetle = (no: string, a: Adim) => {
  for (const k of GEREKEN[a.tur] ?? []) expect(a[k], `${no} ${k}`).toBeDefined();
  for (const k of [a.hedef, a.hedef2, a.yerAdi, ...(a.konusma ?? []).map((s) => s[1])]) if (k) expect(M[k], `${no} ${k}`).toBeTruthy();
  for (const s of a.konusma ?? []) expect(s[0] in kisiler, `${no} ${s[0]}`).toBe(true);
  for (const v of [a.odunc, a.cekilen, a.takip]) if (v) expect(v.tur in araclar, no).toBe(true);
  if (a.yaris) { expect(a.yaris in YARISLAR, no).toBe(true); expect(a.sira).toBeLessThanOrEqual(YARISLAR[a.yaris as keyof typeof YARISLAR].rakipler.length); }
  for (const k of a.konular ?? []) expect(k in fotolar, `${no} ${k}`).toBe(true);
  for (const y of [a.yer, a.odunc?.yer, a.cekilen?.yer, a.takip?.bas, a.takip?.son, ...(a.noktalar ?? [])]) if (y) { expect(sinirda(y[0], y[1], 1), `${no} ${y} sınırda`).toBe(false); expect(suDerinligi(y[0], y[1]), `${no} ${y} suda`).toBeLessThan(0.05); }
};

describe('hikâye ve yan işler', () => {
  it('her görevin adı, özeti, konuşması, ödülü ve yapılabilir adımları vardır', () => {
    for (const ad of TUM_GOREVLER) {
      const V = gorevVerisi(ad);
      expect(V.odul, ad).toBeGreaterThan(0);
      expect(V.veren in kisiler, ad).toBe(true);
      for (const k of [V.ad, V.ozet, ...V.giris.map((s) => s[1])]) expect(M[k], k).toBeTruthy();
    }
    gorevAdimlari.forEach(([no, a]) => denetle(no, a));
    expect([...new Set(GOREV_ADLARI.map((a) => gorevVerisi(a).bolum))]).toEqual([1, 2, 3]);
    expect([...new Set(TEFECI_GOREVLERI.map((a) => gorevVerisi(a).bolum))]).toEqual([4]);
  });

  it('görevlerin çoğunda başarısız olunabilir ve her neden için yazı vardır', () => {
    for (const ad of TUM_GOREVLER) expect(gorevVerisi(ad).adimlar.some((a) => a.sure || a.yuk || ['yaris', 'takip', 'kac', 'catisma'].includes(a.tur)), ad).toBe(true);
    for (const n of ['sure', 'baygin', 'yuk', 'yolcu', 'kacti', 'farkedildi', 'yakalandi', 'sira', 'halat']) expect(M[`gorev.neden.${n}`], n).toBeTruthy();
  });

  it('tarihî yerlerde kovalamaca, itişme ve yarış yoktur', () => {
    for (const [no, a] of gorevAdimlari) if (['it', 'takip', 'kac'].includes(a.tur)) for (const y of [...(a.noktalar ?? []), ...(a.takip ? [a.takip.bas, a.takip.son] : [])]) expect(!!simgede(y[0], y[1]) || kalede(y[0], y[1]), no).toBe(false);
  });

  it('çatışmalar dinî ve tarihî yerlerden uzaktadır, yapılabilir ve mermisi yeter', () => {
    const l = gorevAdimlari.filter(([, a]) => a.tur === 'catisma');
    expect(l.length).toBeGreaterThanOrEqual(4);
    for (const [no, a] of l) {
      const [x, z] = a.yer!;
      for (let i = 0; i < 16; i++) { const u = (i / 16) * 6.283, r = a.r! + 12; expect(silahYasak(x + Math.sin(u) * r, z + Math.cos(u) * r), no).toBe(false); }
      for (const s of a.siper ?? []) expect(Math.hypot(s[0] - x, s[1] - z), no).toBeLessThan(a.r! + 6);
      expect(silahMi(a.silah), no).toBe(true);
      (a.agir ?? []).forEach((n, i) => expect(n, no).toBeLessThanOrEqual(a.dalgalar![i]));
      // Her hasıma en az dört mermi düşer.
      expect(a.mermi! / a.dalgalar!.reduce((t, n) => t + n, 0), no).toBeGreaterThan(4);
    }
    expect(HASIMLAR.cete.can).toBeLessThan(HASIMLAR.agir.can);
  });

  it('yan işler her seferinde kurulabilir; ücret özene göre artar', () => {
    const r = tohumlu(3);
    for (const ad of IS_ADLARI) {
      for (let n = 0; n < 12; n++) { const l = isKur(ad, r); expect(l.length, ad).toBeGreaterThan(0); l.forEach((a, i) => { denetle(`${ad} ${i}`, a); if (a.tur !== 'arac') expect(a.sure, `${ad} ${i}`).toBeGreaterThan(40); }); }
      const az = isUcreti(ad, { hiz: 0, ozen: 0, yildiz: 3 }), cok = isUcreti(ad, { hiz: 1, ozen: 1, yildiz: 9 });
      expect([az.bahsis, az.ucret]).toEqual([0, ISLER[ad].ucret]);
      expect(cok.bahsis, ad).toBeGreaterThan(0);
    }
    // Dolmuşa binen herkes iner.
    const d = isKur('dolmus', r);
    expect(d.reduce((s, a) => s + (a.al ?? 0) - (a.indir ?? 0), 0)).toBe(0);
  });

  it('otuz alet birbirinden ayrı yerlerdedir ve hepsinin adı vardır', () => {
    const l = aletler.liste;
    expect(l).toHaveLength(30);
    expect(new Set(l.map((a) => M[a.ad])).size).toBe(30);
    l.forEach((a, i) => { expect(suDerinligi(a.yer[0], a.yer[1]), a.ad).toBeLessThan(0.05); l.slice(i + 1).forEach((b) => expect(Math.hypot(a.yer[0] - b.yer[0], a.yer[1] - b.yer[1]), `${a.ad} ${b.ad}`).toBeGreaterThan(20)); });
  });

  it('kullanılan bütün metinler dosyadadır', async () => {
    const { readFileSync, readdirSync, statSync } = (await import('node:fs' as string)) as { readFileSync: (y: string, k: string) => string; readdirSync: (y: string) => string[]; statSync: (y: string) => { isDirectory: () => boolean } };
    const dosyalar = (k: string): string[] => readdirSync(k).flatMap((a) => (statSync(`${k}/${a}`).isDirectory() ? dosyalar(`${k}/${a}`) : a.endsWith('.ts') ? [`${k}/${a}`] : []));
    const eksik = new Set<string>();
    for (const y of dosyalar('src')) for (const m of readFileSync(y, 'utf8').matchAll(/\bt\(\s*'([a-zA-Z]+\.[^']+)'/g)) if (!(m[1] in tr)) eksik.add(`${y} ${m[1]}`);
    for (const j of [gorevler, isler, fotolar, aletler, kisiler, tuslar]) for (const m of JSON.stringify(j).matchAll(/"(?:ad|ozet|hedef2?|selam|metin)":"([a-zA-Z]+\.[^"]+)"/g)) if (!(m[1] in tr)) eksik.add(m[1]);
    for (const tur of ['ust', 'alt', 'bas', 'goz', 'kol', 'sac'] as const) for (const p of kiyafetler[tur]) if (!(`kiyafet.${tur}.${p.no}` in tr)) eksik.add(`kiyafet.${tur}.${p.no}`);
    expect([...eksik]).toEqual([]);
  });

  it('metinlerde gerçek marka, siyaset ve olay adı geçmez', () => {
    const yasak = /\b(Toyota|Renault|Ford|Fiat|Mercedes|BMW|Tofaş|Coca|Pepsi|GTA|Rockstar|parti|seçim|terör|örgüt|asker|savaş)\b/i;
    expect(Object.entries(M).filter(([, y]) => yasak.test(y)).map(([k, y]) => `${k}: ${y}`)).toEqual([]);
  });

  it('fotoğraf, ortalanıp kareyi doldurdukça daha çok yıldız alır', () => {
    expect([kareyiPuanla(0.1, 0.7), kareyiPuanla(0.5, 0.35), kareyiPuanla(0.8, 0.2), kareyiPuanla(1.2, 0.7), kareyiPuanla(0, 0.05)]).toEqual([3, 2, 1, 0, 0]);
  });
});
