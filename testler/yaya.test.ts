import { beforeAll, describe, expect, it } from 'vitest';
import { HaritaKurucu } from '../src/dunya/parcaKur';
import { KUZEY_KOPRU, kuzeyKoprude, MEYDAN, yolBul, zeminY } from '../src/dunya/harita';
import { Doluluk } from '../src/yaya/doluluk';
import { bankKoltuklari, banklariBul } from '../src/yaya/koltuklar';
import { Yayalar, type YayaAraci, type YayaOrtami } from '../src/yaya/yayalar';
import { tasitYolunda, yayaYollariKur } from '../src/yaya/yayaYollari';

const doluluk = new Doluluk();
let banklar = new Float32Array();
beforeAll(() => { const k = new HaritaKurucu(1); banklar = banklariBul(k.yerlesim.esyalar) as typeof banklar; for (const p of k.parcalar) doluluk.isaretle(k.kur(p.id, false).engeller); }, 60000);

const BAKIS = { x: MEYDAN.x, z: MEYDAN.z + 9, yx: 0, yz: -1 };
const ortam = (d: Partial<YayaOrtami> = {}): YayaOrtami => ({ dt: 1 / 30, oyuncu: { x: 1e4, z: 1e4, yaya: true }, araclar: [], yarista: false, ...d });
const kalabalik = (tohum: number, saat = 11): Yayalar => { const y = new Yayalar(doluluk, bankKoltuklari(banklar), tohum); y.enCok = 28; for (let i = 0; i < 6; i++) y.yenile(1, saat, 'acik', BAKIS); return y; };

describe('yaya yolları', () => {
  const L = yayaYollariKur();
  it('çizgiler birbirine bağlıdır ve kaldırımın basılan yüksekliği doğrudur', () => {
    expect(L.length).toBeGreaterThan(20);
    for (const h of L) if (!h.dongu) expect(h.baglar.length, `${h.tur} ${h.x[0].toFixed(0)},${h.z[0].toFixed(0)}`).toBeGreaterThan(0);
    for (const h of L.filter((h) => h.tur === 'kaldirim')) for (let i = 0; i < h.x.length; i++) expect(h.y[i]).toBeCloseTo(h.yolda[i] ? 0 : !h.yuksekte ? 0.13 : kuzeyKoprude(h.x[i], h.z[i]) ? KUZEY_KOPRU.y(KUZEY_KOPRU.hat.enYakin(h.x[i], h.z[i]).s) + 0.18 : zeminY(h.x[i], h.z[i]) + 0.03, 5);
    // Kuzey Köprüsü'nün iki kaldırımında da yürünür.
    expect(L.filter((h) => h.x.some((x, i) => kuzeyKoprude(x, h.z[i]))).length).toBe(2);
  });
  it('yürünen çizgilerin çoğu engelsizdir', () => {
    for (const h of L.filter((h) => !h.yuksekte && h.tur !== 'patika')) {
      let bos = 0;
      for (let i = 0; i < h.x.length; i++) if ([-1, -0.5, 0, 0.5, 1].some((k) => !doluluk.dolu(h.x[i] - h.yz[i] * k * h.en, h.z[i] + h.yx[i] * k * h.en))) bos++;
      expect(bos / h.x.length, `${h.tur} ${h.x[0].toFixed(0)},${h.z[0].toFixed(0)}`).toBeGreaterThan(0.93);
    }
  });
});

describe('yayalar', () => {
  it('çarşıda yürür, durur, sohbet eder ve oturur; duvarın içine girmez, yığılmaz', () => {
    const y = kalabalik(3), hal = new Map<string, number>();
    let icerde = 0, icice = 0, say = 0, enSicrama = 0;
    expect(y.kisiler.length).toBeGreaterThan(20);
    for (let k = 0; k < 30 * 120; k++) {
      const once = y.kisiler.map((q) => [q, q.x, q.z] as const);
      y.guncelle(ortam());
      if (k % 12 === 0) y.yenile(0.4, 11, 'acik', BAKIS);
      for (const [q, x, z] of once) { const d = Math.hypot(q.x - x, q.z - z); enSicrama = Math.max(enSicrama, d); }
      if (k % 30) continue;
      for (const q of y.kisiler) {
        say++;
        hal.set(q.hal, (hal.get(q.hal) ?? 0) + 1);
        if (q.hal !== 'otur' && q.oturus === 0 && !y.hatlar[q.hat].yuksekte && doluluk.dolu(q.x, q.z)) icerde++;
        for (const e of y.kisiler) if (e !== q && Math.hypot(e.x - q.x, e.z - q.z) < 0.35) icice++;
      }
    }
    // Kimse bir yerden bir yere ışınlanmaz.
    expect(enSicrama).toBeLessThan(0.35);
    for (const h of ['yuru', 'dur', 'sohbet', 'otur']) expect(hal.get(h) ?? 0, h).toBeGreaterThan(10);
    expect(hal.get('kac') ?? 0).toBe(0);
    expect(icerde / say).toBeLessThan(0.01);
    expect(icice / say).toBeLessThan(0.01);
    expect((hal.get('yuru') ?? 0) / say).toBeGreaterThan(0.35);
  });

  it('kaldırımda hızla giden aracın önünden kaçar, kimse aracın altında kalmaz', () => {
    const h = yolBul('cevreCadde').hat;
    let kacan = 0, altinda = 0, enYakin = 99;
    for (const hiz of [6, 14, 27]) for (const tohum of [1, 2, 3]) {
      const y = new Yayalar(doluluk, [], tohum);
      y.enCok = 40;
      const o = h.nokta(430);
      for (let i = 0; i < 6; i++) y.yenile(1, 11, 'acik', { x: o.x, z: o.z, yx: 0, yz: 1 });
      for (let k = 0; k < 60 * 6; k++) {
        // Araç kaldırımın üstünden geçer.
        const s = 370 + (k / 60) * hiz, [x, z] = h.yan(s, 5.9), [x2, z2] = h.yan(s + 0.5, 5.9), a: YayaAraci = { x, z, yon: Math.atan2(x2 - x, z2 - z), v: hiz, durur: false, on: 2.1, arka: 2.35, yari: 0.83 };
        y.guncelle(ortam({ dt: 1 / 60, araclar: [a] }));
        for (const q of y.kisiler) {
          if (q.hal === 'kac') kacan++;
          const dx = q.x - x, dz = q.z - z, S = Math.sin(a.yon), C = Math.cos(a.yon), i = dx * S + dz * C, yan = Math.abs(-dx * C + dz * S);
          if (i > -2.35 && i < 2.1) { enYakin = Math.min(enYakin, yan); if (yan < 0.83) altinda++; }
        }
      }
    }
    expect(kacan).toBeGreaterThan(100);
    expect(altinda).toBe(0);
    expect(enYakin).toBeGreaterThan(0.85);
  });

  it('araç gelirken yola adım atmaz; yarışta yola hiç çıkmaz', () => {
    const y = kalabalik(5);
    let yolda = 0;
    for (let k = 0; k < 30 * 120; k++) { y.guncelle(ortam({ yarista: true })); if (k > 30 * 12) for (const q of y.kisiler) if (tasitYolunda(q.x, q.z, -0.6)) yolda++; }
    expect(yolda).toBe(0);
  });

  it('oyuncu üstüne yürüyünce yol verir', () => {
    const y = kalabalik(8), q = y.kisiler.find((k) => k.hal === 'yuru')!;
    y.kisiler.splice(0, y.kisiler.length, q);
    q.hal = 'dur'; q.sure = 60;
    const x = q.x + 0.1, z = q.z;
    for (let k = 0; k < 45; k++) y.guncelle(ortam({ oyuncu: { x, z, yaya: true } }));
    expect(Math.hypot(q.x - x, q.z - z)).toBeGreaterThan(0.5);
  });

  it('gece ve yağmurda sokaklar tenhalaşır', () => {
    const say = (saat: number, hava: 'acik' | 'yagmurlu') => { const y = new Yayalar(doluluk, [], 4); y.enCok = 28; for (let i = 0; i < 6; i++) y.yenile(1, saat, hava, BAKIS); return y.kisiler.length; };
    const gunduz = say(11, 'acik');
    expect(say(2, 'acik')).toBeLessThan(gunduz * 0.25);
    expect(say(11, 'yagmurlu')).toBeLessThan(gunduz * 0.6);
  });
});
