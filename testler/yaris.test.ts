import { beforeEach, describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { Fizik } from '../src/dunya/fizik';
import { Arac } from '../src/arac/arac';
import { yuzeyBul } from '../src/dunya/yuzey';
import { Yaris, type YarisOlayi } from '../src/yaris/yaris';

const BOS = { gaz: 0, fren: 0, direksiyon: 0, elFreni: false };
let f: Fizik, a: Arac, y: Yaris;
beforeEach(async () => {
  f = await Fizik.kur();
  f.kutu(new THREE.Matrix4().setPosition(0, -0.5, 0), [2000, 1, 2000]);
  a = new Arac(f, 'sedan', { konum: new THREE.Vector3(0, 0.05, 0), yon: 0 });
  y = new Yaris(f, a);
  y.baslat('carsiTuru');
});
/** Bir adım: oyuncu ya verilen kumandayla ya da bilgisayar gibi sürer. */
function adim(kendi: boolean): YarisOlayi {
  const o = y.oyuncu;
  a.adimla(y.oyuncuKomutu(kendi ? o.surucu.komut(a, o.s, y.surenler.map((r) => r.arac)) : BOS), yuzeyBul);
  const s = y.adimla(yuzeyBul);
  f.adimla();
  a.araDeger(1);
  y.araDeger(1);
  return s;
}

describe('yarış', () => {
  it('geri sayımda kimse kıpırdamaz, sonra yarış başlar', () => {
    const bas = y.yarismacilar.map((r) => r.arac.govde.translation()), olay: YarisOlayi[] = [];
    let n = 0;
    while (y.durum === 'sayim' && n++ < 600) olay.push(adim(true));
    expect(n / 60).toBeGreaterThan(3);
    expect(olay.at(-1)).toBe('basla');
    y.yarismacilar.forEach((r, i) => { const p = r.arac.govde.translation(); expect(Math.hypot(p.x - bas[i].x, p.z - bas[i].z)).toBeLessThan(0.1); });
  });

  it('bütün araçlar iki turu bitirir, sıralama süreye göredir', () => {
    const olay: Record<string, number> = {};
    let n = 0;
    while (y.durum !== 'bitti' && n++ < 60 * 200) { const o = adim(true); if (o) olay[o] = (olay[o] ?? 0) + 1; }
    expect(olay).toEqual({ basla: 1, kapi: 19, tur: 1, bitti: 1 });
    expect(y.sonuclar.map((s) => s.ad).sort()).toEqual(['Baran', 'Berfin', 'Hogir', 'Narin', 'Zilan', null].sort());
    const s = y.sonuclar.map((r) => r.sure);
    expect([...s].sort((p, q) => p - q)).toEqual(s);
    expect(s[0]).toBeGreaterThan(70);
    expect(s[5]).toBeLessThan(190);
    // Oyuncu bitirdikten sonra geride kalan rakipler de yolunu tamamlar.
    for (let i = 0; i < 60 * 25; i++) adim(true);
    expect(y.yarismacilar.filter((r) => r.bitis === null).map((r) => r.ad)).toEqual([]);
    y.bitir();
    expect(y.suruyor).toBe(false);
    expect(y.rakipler.every((r) => !r.govde.isEnabled())).toBe(true);
  }, 60000);

  it('elemede her süre dolduğunda en arkadaki çıkar, son kalan kazanır', () => {
    y.baslat('sanayi');
    y.oyuncu.surucu.beceri = 1;
    let n = 0;
    const cikan: (string | null)[] = [];
    while (y.durum !== 'bitti' && n++ < 60 * 150) if (adim(true) === 'elendi') { cikan.push(y.sonElenen); expect(y.siralama().filter((r) => r.elendi === null).length).toBe(6 - cikan.length); }
    expect(y.durum).toBe('bitti');
    expect(cikan.length).toBeGreaterThan(0);
    expect(new Set(cikan).size).toBe(cikan.length);
    // İlk elenen listenin sonundadır; oyuncu elendiyse yarış onun için biter.
    expect(y.sonuclar.at(-1)!.ad).toBe(cikan[0]);
    expect(y.sonuclar.length).toBe(6);
    // Eleme anları: 40. saniye, sonra 25 saniyede bir; elenmeyenler elenmiş gibi yazılmaz.
    y.sonuclar.filter((s) => !s.tahmin).reverse().forEach((s, i) => expect(s.sure).toBeCloseTo(40 + 25 * i, 0));
    expect(y.sonuclar.filter((s) => s.tahmin).length).toBe(y.surenler.length);
    expect(y.sonuclar.findIndex((s) => s.ad === null) === 0 || y.oyuncu.elendi !== null).toBe(true);
  }, 60000);

  it('kestirmeden giden kontrol noktasını geçmiş sayılmaz', () => {
    let n = 0;
    while (y.oyuncu.gecilen < 1 && n++ < 1200) adim(true);
    expect(y.oyuncu.gecilen).toBe(1);
    // Üç kontrol noktası ileriye ışınlanır; dördüncünün içinden geçer.
    const p = y.hat.nokta(y.kapiYeri(4) - 12, 0);
    a.isinla(new THREE.Vector3(p.x, 0.05, p.z), p.yon);
    for (let i = 0; i < 60 * 6; i++) adim(true);
    expect(y.oyuncu.gecilen).toBe(1);
    expect(y.oyuncu.mesafe).toBeLessThan(y.kapiYeri(1) - y.kapiYeri(0));
  });
});
