import { describe, expect, it } from 'vitest';
import { yolBul, yolY } from '../src/dunya/harita';
import { SeritAgi } from '../src/trafik/serit';
import { aracEngeli, Trafik, saatYogunlugu, TrafikAraci, type Engel } from '../src/trafik/trafik';
import veri from '../src/veri/trafik.json';

const BAKIS = { x: 60, z: -190, yx: 0, yz: 1 };
/** İki aracın (ya da aracın ve engelin) kapladığı daireler arasındaki boşluk; eksi değer iç içe demektir. */
const daireler = (a: TrafikAraci) => aracEngeli(a, a.tur);
const bosluk = (A: Engel[], B: Engel[]) => Math.min(...A.flatMap((p) => B.map((q) => Math.hypot(p.x - q.x, p.z - q.z) - p.r - q.r)));

describe('şerit ağı', () => {
  const ag = new SeritAgi();
  it('her şerit bir sonrakine bağlanır, araçlar hep yolda kalır', () => {
    for (const s of ag.seritler) {
      expect(s.sonraki.length, `şerit ${s.id}`).toBeGreaterThan(0);
      for (const n of s.sonraki) { const o = ag.seritler[n], u = s.x.length - 1; expect(Math.hypot(o.x[0] - s.x[u], o.z[0] - s.z[u])).toBeLessThan(0.3); expect(s.yx[u] * o.yx[0] + s.yz[u] * o.yz[0]).toBeGreaterThan(0.45); }
      if (s.yol) { const y = yolBul(s.yol); for (let i = 0; i < s.x.length; i++) { expect(y.hat.enYakin(s.x[i], s.z[i]).d).toBeLessThan(y.yari - 0.65); expect(s.y[i]).toBeCloseTo(yolY(s.x[i], s.z[i]), 3); if (i) expect(Math.abs(s.y[i] - s.y[i - 1])).toBeLessThan(0.3); } }
    }
  });
  it('sağdan gidilir: karşı yönlü şeritler çakışmaz', () => {
    const [a, b] = ag.seritler;
    for (let i = 5; i < a.x.length - 5; i += 9) { let en = Infinity; for (let j = 0; j < b.x.length; j++) en = Math.min(en, Math.hypot(a.x[i] - b.x[j], a.z[i] - b.z[j])); expect(en).toBeGreaterThan(3.4); }
  });
});

describe('trafik', () => {
  it('beş dakika boyunca araçlar çarpışmaz, kilitlenmez ve yan sokaktan çıkarken durur', () => {
    const t = new Trafik(null, 4), son = new Map<object, { s: number; id: number; z: number }>();
    t.enCok = 14;
    let enAz = 99, enUzunDurma = 0, enKeskin = 0, sokakCikis = 0, durmadan = 0;
    const onceki = new Map<object, { serit: number; bekleme: number }>();
    for (let k = 0; k < 60 * 300; k++) {
      t.adimla(BAKIS, []);
      if (k % 6 === 0) t.yenile(0.1, 10, 'acik', BAKIS);
      for (const a of t.araclar) {
        const o = onceki.get(a);
        if (o) enKeskin = Math.max(enKeskin, Math.abs(Math.atan2(Math.sin(a.yon - a.oyon), Math.cos(a.yon - a.oyon))));
        if (o && o.serit !== a.serit && t.ag.seritler[a.serit].oncelik === 0 && t.ag.seritler[a.serit].tur === 'donus') { sokakCikis++; if (o.bekleme < 0.6) durmadan++; }
        onceki.set(a, { serit: a.serit, bekleme: a.bekleme });
      }
      if (k % 15) continue;
      for (const a of t.araclar) {
        const o = son.get(a);
        if (!o || Math.abs(o.s - a.s) > 0.5 || o.id !== a.serit) son.set(a, { s: a.s, id: a.serit, z: 0 }); else enUzunDurma = Math.max(enUzunDurma, (o.z += 0.25));
        for (const b of t.araclar) if (b !== a && Math.abs(a.x - b.x) + Math.abs(a.z - b.z) < 14) enAz = Math.min(enAz, bosluk(daireler(a), daireler(b)));
      }
    }
    expect(t.araclar.length).toBeGreaterThan(8);
    expect(enAz).toBeGreaterThan(0);
    // Dar köşelerde bile burun bir adımda (1/60 sn) birkaç dereceden çok dönmez.
    expect(enKeskin).toBeLessThan(0.045);
    expect(enUzunDurma).toBeLessThan(35);
    expect(sokakCikis).toBeGreaterThan(3);
    expect(durmadan).toBe(0);
  });

  it('yoldaki yayaya çarpmadan durur, yol açılınca sürer', () => {
    const t = new Trafik(null, 9);
    t.enCok = 1;
    while (!t.araclar.length || t.ag.seritler[t.araclar[0].serit].boy - t.araclar[0].s < 70) { t.bosalt(); t.dogumBekleme(); t.yenile(1, 10, 'acik', BAKIS); }
    const a = t.araclar[0], p = t.ag.yer(a.serit, a.s + 45), yaya: Engel = { x: p.x, z: p.z, r: 0.4, vx: 0, vz: 0 };
    let en = 99;
    for (let k = 0; k < 60 * 14; k++) { t.adimla(BAKIS, [yaya]); en = Math.min(en, Math.hypot(a.x - yaya.x, a.z - yaya.z)); if (a.hedefKay) break; }
    expect(en).toBeGreaterThan(2.5);
    const s = a.s;
    for (let k = 0; k < 60 * 6; k++) t.adimla(BAKIS, []);
    expect(a.s).toBeGreaterThan(s + 10);
  });

  it('yolu kapatan aracın yanından dolanır', () => {
    const t = new Trafik(null, 9);
    t.enCok = 1;
    while (!t.araclar.length || t.ag.seritler[t.araclar[0].serit].boy - t.araclar[0].s < 70) { t.bosalt(); t.dogumBekleme(); t.yenile(1, 10, 'acik', BAKIS); }
    const a = t.araclar[0], E: Engel[] = [-1.4, 0, 1.4].map((u) => { const p = t.ag.yer(a.serit, a.s + 32 + u); return { x: p.x, z: p.z, r: 0.95, vx: 0, vz: 0 }; }), bas = a.s;
    let en = 99;
    for (let k = 0; k < 60 * 30; k++) { t.adimla(BAKIS, E); en = Math.min(en, bosluk(daireler(a), E)); if (a.s > bas + 50) break; }
    expect(a.s).toBeGreaterThan(bas + 45);
    expect(en).toBeGreaterThan(0.05);
  });

  it('dolmuş durağa sağdan yanaşır, bekler ve yoluna devam eder', () => {
    const t = new Trafik(null, 3), durakli = [...(t as unknown as { duraklar: Map<number, { no: number; s: number }[]> }).duraklar];
    // Bütün durakların şeridi bulunmuştur.
    expect(new Set(durakli.flatMap(([, l]) => l.map((d) => d.no))).size).toBeGreaterThan(9);
    for (const [serit, [{ s, no }]] of durakli.slice(0, 5)) {
      const a = new TrafikAraci(serit, Math.max(0, s - 45), 'ffffff', 'dolmus');
      t.araclar.length = 0;
      t.araclar.push(a);
      a.sonraki = t.ag.seritler[serit].sonraki[0];
      let durdu = 0, sag = 0;
      for (let k = 0; k < 60 * 40 && a.serit === serit; k++) { t.adimla(BAKIS, []); if (a.v < 0.1 && Math.abs(a.s - s) < 3) { durdu += 1 / 60; sag = a.kay; } }
      expect(durdu, `durak ${no}`).toBeGreaterThan(4);
      expect(durdu).toBeLessThan(9);
      expect(sag).toBeGreaterThan(0.15);
    }
  });

  it('sokakta türler çeşitlidir, traktör yalnızca kır yolunda görülür', () => {
    const say = (b: typeof BAKIS) => { const t = new Trafik(null, 21), l = new Set<string>(); t.enCok = 24; for (let k = 0; k < 40; k++) { t.bosalt(); t.dogumBekleme(); t.yenile(1, 10, 'acik', b); for (const a of t.araclar) l.add(a.tur); } return l; };
    const sehir = say(BAKIS), kir = say({ x: 700, z: -560, yx: 0, yz: -1 });
    expect(sehir.size).toBeGreaterThan(5);
    expect(sehir.has('dolmus')).toBe(true);
    expect(kir.has('traktor')).toBe(true);
  });

  it('gece ve fırtınada araç azalır', () => {
    const say = (saat: number) => saatYogunlugu(veri.saatler, saat);
    expect(say(3)).toBeLessThan(0.2);
    expect(say(9)).toBe(1);
    expect(say(23)).toBeLessThan(say(17));
    const t = new Trafik(null, 2);
    t.enCok = 12;
    for (let k = 0; k < 40; k++) t.yenile(1, 9, 'acik', BAKIS);
    const gunduz = t.araclar.length;
    for (let k = 0; k < 400; k++) t.yenile(1, 3, 'acik', { ...BAKIS, yx: Math.sin(k), yz: Math.cos(k) });
    expect(gunduz).toBe(12);
    expect(t.araclar.length).toBeLessThan(4);
  });
});
