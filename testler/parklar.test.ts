import { beforeAll, describe, expect, it } from 'vitest';
import { kiyiUzakligi, parkta, suDerinligi, KUZEY_KOPRU, yolY } from '../src/dunya/harita';
import { HaritaKurucu } from '../src/dunya/parcaKur';

let k: HaritaKurucu;
beforeAll(() => { k = new HaritaKurucu(0.5); }, 60000);

describe('nehir boyu parkları', () => {
  it('her harita parçasının sınır kutusu sayıdır (bozuk kutulu parça hiç çizilmez)', () => {
    expect(k.parcalar.filter((p) => !p.kutu.every(Number.isFinite)).map((p) => p.id)).toEqual([]);
  });
  it('Dicle Fırat ve Cudi parkları yürünebilir karadır', () => {
    for (const [x, z] of [[110, -760], [140, -700], [104, -736], [478, 166], [546, 236]]) {
      expect([x, z, parkta(x, z), suDerinligi(x, z) < 0, kiyiUzakligi(x, z).d > 0]).toEqual([x, z, true, true, true]);
    }
  });
  it('köprü güvertesi uçlarda yol yüksekliğindedir, ortada kemerlere yer açacak kadar yükselir ve eğimi aracı zorlamaz', () => {
    const { s0, s1, y, hat } = KUZEY_KOPRU;
    expect(y(s0)).toBe(0);
    expect(y(s1)).toBe(0);
    expect(y((s0 + s1) / 2)).toBeGreaterThan(3);
    for (let s = s0; s < s1; s += 1) expect(Math.abs(y(s + 1) - y(s))).toBeLessThan(0.11);
    const m = hat.nokta((s0 + s1) / 2);
    expect(yolY(m.x, m.z)).toBeCloseTo(y((s0 + s1) / 2), 1);
  });
  it('eski oyundan taşınan öğeler yerleşimdedir', () => {
    const turler = new Set(k.yerlesim.esyalar.map((e) => e.tur));
    for (const t of ['basamak', 'basketSahasi', 'voleybolSahasi', 'havuzKademe', 'hazne', 'cizreYazi', 'cicekTuneli', 'dikeyDuvar', 'kayaDolgu', 'sazlik', 'golgelik', 'bircaKapi', 'surKapi', 'parkKemeri', 'memKapi', 'otoKapi', 'konakKapi', 'melayeKapi', 'memDuvari', 'parkDuvari', 'surDuvari', 'yolDuvari', 'kabartma']) expect([t, turler.has(t as never)]).toEqual([t, true]);
  });
});
