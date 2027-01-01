import { describe, expect, it } from 'vitest';
import { bosIsik, gunesYonu, gunIsigi, SAAT_HIZI, saatSar, saatYaz } from '../src/cevre/zaman';
import { Hava, HAVALAR } from '../src/cevre/hava';
import { yuzeyBul, ZEMIN_DURUMU } from '../src/dunya/yuzey';
import { haritada, yolBul } from '../src/dunya/harita';
import { HaritaKurucu } from '../src/dunya/parcaKur';
import { LAMBA_TURLERI } from '../src/cevre/lambaTurleri';

const DT = 1 / 10;

describe('gece ve gündüz', () => {
  it('bir gün oyunda 24 dakika sürer', () => {
    expect((24 * 60) * SAAT_HIZI).toBeCloseTo(24, 6);
    expect(saatSar(25.5)).toBeCloseTo(1.5);
    expect(saatSar(-1)).toBeCloseTo(23);
    expect(saatYaz(9.5)).toBe('09:30');
    expect(saatYaz(23.999)).toMatch(/^(23:5\d|00:00)$/);
  });
  it('güneş doğudan doğar, öğlen güneyde ve yüksektedir, batıdan batar', () => {
    const sabah = gunesYonu(8).clone(), ogle = gunesYonu(12.6).clone(), aksam = gunesYonu(17.5).clone(), gece = gunesYonu(0.5).clone();
    expect(sabah.x).toBeGreaterThan(0.3);
    expect(aksam.x).toBeLessThan(-0.3);
    expect(ogle.y).toBeGreaterThan(Math.max(sabah.y, aksam.y));
    expect(ogle.z).toBeGreaterThan(0);
    expect(gece.y).toBeLessThan(0);
  });
  it('ışık gün boyunca sıçramadan değişir; lambalar yalnızca karanlıkta yanar', () => {
    const g = bosIsik();
    let once = -1, enSicrama = 0;
    for (let s = 0; s <= 24; s += 0.02) { gunIsigi(s % 24, g); if (once >= 0) enSicrama = Math.max(enSicrama, Math.abs(g.yGuc - once)); once = g.yGuc; expect(g.lamba).toBeGreaterThanOrEqual(0); expect(g.lamba).toBeLessThanOrEqual(1); if (g.guc > 0.02) expect(g.yon.y).toBeGreaterThan(-0.02); }
    expect(enSicrama).toBeLessThan(0.05);
    expect(gunIsigi(12, g).lamba).toBe(0);
    expect(gunIsigi(23, g).lamba).toBe(1);
    expect(gunIsigi(12, g).guc).toBeGreaterThan(gunIsigi(23, bosIsik()).guc * 3);
  });
});

describe('hava', () => {
  it('dört hava da kendiliğinden görülür ve geçişler yumuşaktır', () => {
    let x = 7;
    const h = new Hava(() => (x = (x * 16807) % 2147483647) / 2147483647), gorulen = new Set<string>();
    let once = h.d.yagmur, enSicrama = 0;
    for (let i = 0; i < 60 * 60 * 3 / DT; i++) { h.guncelle(DT); gorulen.add(h.simdi); enSicrama = Math.max(enSicrama, Math.abs(h.d.yagmur - once)); once = h.d.yagmur; }
    expect([...gorulen].sort()).toEqual([...HAVALAR].sort());
    expect(enSicrama).toBeLessThan(0.05);
  });
  it('yağmurda yer yavaşça ıslanır, sonra kurur; seçilen hava kendiliğinden değişmez', () => {
    const h = new Hava(() => 0.5);
    h.sabit = true;
    h.sec('yagmurlu', true);
    h.guncelle(DT);
    expect(h.simdi).toBe('yagmurlu');
    for (let i = 0; i < 600 / DT; i++) h.guncelle(DT);
    expect(h.simdi).toBe('yagmurlu');
    expect(h.islak).toBeGreaterThan(0.95);
    h.sec('acik', false);
    for (let i = 0; i < 20 / DT; i++) h.guncelle(DT);
    expect(h.islak).toBeGreaterThan(0.3);
    for (let i = 0; i < 300 / DT; i++) h.guncelle(DT);
    expect(h.islak).toBeLessThan(0.02);
  });
  it('ıslak yolda tutuş azalır, toz kalkmaz', () => {
    const p = yolBul('cevreCadde').hat.nokta(300), oku = (i: number) => { ZEMIN_DURUMU.islak = i; const y = { ...yuzeyBul(p.x, p.z) }; ZEMIN_DURUMU.islak = 0; return y; };
    const kuru = oku(0), islak = oku(1);
    expect(islak.tutus).toBeLessThan(kuru.tutus * 0.85);
    expect(islak.tutus).toBeGreaterThan(kuru.tutus * 0.6);
    expect(islak.toz).toBe(0);
  });
});

describe('sokak ışıkları', () => {
  it('her semtte lamba vardır ve hepsi haritanın içindedir', () => {
    const k = new HaritaKurucu(1), sayi = new Map<string, number>();
    for (const p of k.parcalar) { const l = k.kur(p.id, false).isiklar; for (let i = 0; i < l.length; i += 4) { const t = LAMBA_TURLERI[l[i + 3]]; sayi.set(t, (sayi.get(t) ?? 0) + 1); expect(haritada(l[i], l[i + 2]), `${t} ${l[i]},${l[i + 2]}`).toBe(true); } }
    for (const t of LAMBA_TURLERI) expect(sayi.get(t) ?? 0, t).toBeGreaterThan(2);
  }, 60000);
});
