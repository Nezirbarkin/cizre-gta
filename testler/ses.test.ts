import { describe, expect, it } from 'vitest';
import { ARACLAR, type AracAdi } from '../src/arac/arac';
import { calgila, KANALLAR, notaOku, PARCALAR, type ParcaAdi } from '../src/ses/muzik';
import { ARAC_SESI, motorDevri } from '../src/ses/oyunSesi';
import { efektler, HZ, motor, tel } from '../src/ses/uret';

const olc = (s: Float32Array) => { let tepe = 0, kare = 0, bozuk = 0; for (const x of s) { if (!Number.isFinite(x)) bozuk++; tepe = Math.max(tepe, Math.abs(x)); kare += x * x; } return { tepe, rms: Math.sqrt(kare / s.length), bozuk }; };

describe('ses', () => {
  it('bütün efektler üretilir; bozuk ya da patlayan örnek yoktur, döngülerin eki duyulmaz', () => {
    const l = new Map(efektler());
    expect(l.size).toBeGreaterThan(45);
    for (const [ad, s] of l) { const o = olc(s); expect(o.bozuk, ad).toBe(0); expect(o.tepe, ad).toBeLessThanOrEqual(1); expect(o.rms, ad).toBeGreaterThan(0.01); }
    for (const ad of ['carsi', 'nehir', 'yagmur', 'pembe', 'lastik', 'motor-benzin-0', 'motor-dizel-1', 'siren']) {
      // Sondan başa geçişteki sıçrama, sesin içindeki en büyük adımdan büyük olmamalı.
      const s = l.get(ad)!; let enCok = 0;
      for (let i = 1; i < s.length; i++) enCok = Math.max(enCok, Math.abs(s[i] - s[i - 1]));
      expect(Math.abs(s[0] - s[s.length - 1]), ad).toBeLessThanOrEqual(enCok);
    }
    for (const V of Object.values(ARAC_SESI)) for (const k of [`motor-${V.motor}-0`, `motor-${V.motor}-1`, V.korna]) expect(l.has(k), k).toBe(true);
  }, 60000);

  it('tel istenen perdeden çalar', () => {
    for (const f of [147, 220, 330, 587]) {
      const s = tel(f, 0.6, (() => { let a = 5; return () => ((a = (a * 16807) % 2147483647) / 2147483647); })());
      // Özilinti: sekiz perde boyu ötedeki en benzer yer; kulak 10 sent (yarım sesin onda biri) kaymayı seçmez.
      const N = (HZ / f) * 8; let en = 0, k = 0;
      for (let g = Math.floor(N * 0.96); g < N * 1.04; g++) { let t = 0; for (let i = 3000; i < 7000; i++) t += s[i] * s[i + g]; if (t > en) { en = t; k = g; } }
      expect(Math.abs(1200 * Math.log2(k / N)), String(f)).toBeLessThan(10);
    }
  });

  it('ezgilerin ölçüleri tamdır, bütün kanalların parçası vardır', () => {
    for (const [ad, P] of Object.entries(PARCALAR)) {
      for (const [b, y] of Object.entries(P.ezgi)) y.split('|').forEach((o, i) => expect(notaOku(o).reduce((s, n) => s + n.sure, 0), `${ad} ${b} ${i}`).toBe(P.olcu));
      for (const b of P.bicim.split(' ')) expect(b === '_' || b in P.ezgi, `${ad} ${b}`).toBe(true);
      expect(P.def.length === P.olcu || P.def.length === P.olcu * 2, ad).toBe(true);
    }
    expect(new Set(KANALLAR.flatMap((k) => k.parcalar as readonly ParcaAdi[])).size).toBe(Object.keys(PARCALAR).length);
  });

  it.each(Object.keys(PARCALAR) as ParcaAdi[])('%s baştan sona çalar', (ad) => {
    const s = calgila(ad), o = olc(s);
    expect(o.bozuk).toBe(0);
    expect(o.tepe).toBeLessThanOrEqual(1);
    expect(o.rms).toBeGreaterThan(0.03);
    expect(s.length / HZ).toBeGreaterThan(40);
  }, 60000);

  it('motor devri vites içinde yükselir, vites büyüyünce düşer', () => {
    for (const ad of Object.keys(ARACLAR) as AracAdi[]) {
      const v = ARACLAR[ad].vitesler;
      expect(motorDevri(0, 0, v, 0), ad).toBeLessThan(1000);
      expect(motorDevri(v[0] * 0.9, 1, v, 1), ad).toBeGreaterThan(motorDevri(v[0] * 0.3, 1, v, 1));
      if (v.length > 1) expect(motorDevri(v[0] + 1, 2, v, 1), ad).toBeLessThan(motorDevri(v[0], 1, v, 1));
      for (let k = 0; k < 220; k += 10) for (let n = -1; n <= v.length + 1; n++) { const d = motorDevri(k, n, v, 1); expect(d >= 850 && d <= 5600, `${ad} ${k} ${n} ${d}`).toBe(true); }
    }
    expect(olc(motor('tek', 1000)).bozuk).toBe(0);
  });
});
