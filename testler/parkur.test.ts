import { beforeAll, describe, expect, it } from 'vitest';
import * as THREE from 'three';
import garaj from '../src/veri/garaj.json';
import { Arac } from '../src/arac/arac';
import { Fizik } from '../src/dunya/fizik';
import { kalede, simgede, YOLLAR, yoldaki } from '../src/dunya/harita';
import { yuzeyBul } from '../src/dunya/yuzey';
import { zeminKur } from '../src/dunya/zemin';
import type { YarisAdi } from '../src/kayit/kayit';
import { DriftSayaci } from '../src/yaris/drift';
import { parkurKur, YARIS_ADLARI, YARISLAR } from '../src/yaris/parkur';
import { Yaris } from '../src/yaris/yaris';
import { YarisHatti } from '../src/yaris/yarisHatti';

let f: Fizik;
beforeAll(async () => {
  f = await Fizik.kur();
  const d = new THREE.Texture();
  zeminKur(f, { toprak: d, cimen: d, suNormal: d } as never);
});

describe('parkurlar', () => {
  it('beş türden en az altı yarış vardır; rakipli olanlarda beş rakip sürer', () => {
    expect(YARIS_ADLARI.length).toBeGreaterThanOrEqual(6);
    expect(new Set(YARIS_ADLARI.map((a) => YARISLAR[a].bicim))).toEqual(new Set(['tur', 'noktadan', 'zaman', 'drift', 'eleme']));
    for (const a of YARIS_ADLARI) {
      const V = YARISLAR[a];
      expect(V.rakipler.length, a).toBe(V.hedefler ? 0 : 5);
      expect(V.oduller.length).toBe(3);
      if (!V.hedefler) expect(new Set(V.rakipler.map((r) => r.beceri)).size, `${a} becerileri`).toBeGreaterThan(3);
    }
  });

  it.each(YARIS_ADLARI)('%s: yarış çizgisi yolun üstünde kalır, keskin kırılmaz, dinî ve tarihî yapılara girmez', (ad) => {
    const p = parkurKur(ad), H = new YarisHatti(p);
    let dis = 0, n = 0, once = H.nokta(0, H.kayma(0)).yon;
    for (let s = 0; s <= H.boy; s += 2, n++) {
      const q = H.nokta(s, H.kayma(s));
      if (!yoldaki(q.x, q.z, 0.4)) dis++;
      expect(simgede(q.x, q.z)).toBeNull();
      expect(kalede(q.x, q.z)).toBe(false);
      const d = Math.abs(Math.atan2(Math.sin(q.yon - once), Math.cos(q.yon - once)));
      expect(d, `${ad} ${s}. metrede kırılma`).toBeLessThan(0.75);
      once = q.yon;
    }
    expect(dis / n).toBeLessThan(0.015);
  });

  it('başlangıç yerleri birbirinden ve garajlardan ayrıdır', () => {
    const y = new Yaris(f, new Arac(f, 'sedan', { konum: new THREE.Vector3(0, 0, 40), yon: 0 })), yer = [...YARIS_ADLARI.map((a) => y.basvuruYeri(a)), ...Object.values(garaj.yerler)];
    yer.forEach((a, i) => yer.forEach((b, j) => { if (j > i) expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThan(25); }));
    for (const g of Object.values(garaj.yerler)) expect(Math.min(...YOLLAR.map((r) => r.hat.enYakin(g.x, g.z).d - r.yari))).toBeLessThan(14);
  });

  it.each<[YarisAdi, number, number]>([['dicleKiyisi', 60, 110], ['kopruler', 50, 100], ['toprakYol', 100, 190]])('%s: herkes takılmadan bitirir', (ad, enAz, enCok) => {
    const a = new Arac(f, 'sedan', { konum: new THREE.Vector3(0, 0.05, 40), yon: 0 }), y = new Yaris(f, a);
    y.baslat(ad);
    y.oyuncu.surucu.beceri = 0.95;
    let n = 0, kurtarma = 0;
    const koy = y.yolaKoy.bind(y);
    y.yolaKoy = (q) => { kurtarma++; koy(q); };
    while (y.durum !== 'bitti' && n++ < 60 * 220) { const o = y.oyuncu; a.adimla(y.oyuncuKomutu(o.surucu.komut(a, o.s, y.surenler.map((r) => r.arac))), yuzeyBul); y.adimla(yuzeyBul); f.adimla(); a.araDeger(1); y.araDeger(1); }
    expect(y.durum).toBe('bitti');
    expect(y.oyuncu.bitis!).toBeGreaterThan(enAz);
    expect(y.oyuncu.bitis!).toBeLessThan(enCok);
    expect(kurtarma).toBeLessThan(3);
    if (YARISLAR[ad].hedefler) expect(y.madalya()).toBe(0);
    else expect(y.sonuclar.length).toBe(6);
    y.bitir();
    a.govde.setEnabled(false);
  }, 60000);

  it('drift yarışı süre dolunca o anki puanla biter', () => {
    const a = new Arac(f, 'sedan', { konum: new THREE.Vector3(0, 0.05, 40), yon: 0 }), y = new Yaris(f, a);
    y.baslat('dagYolu');
    let olay = null, n = 0;
    while (olay !== 'bitti' && n++ < 60 * 130) { olay = y.adimla(yuzeyBul); if (n === 600) y.drift.toplam = 900; }
    expect(y.sure).toBeCloseTo(YARISLAR.dagYolu.sureSiniri!, 0);
    expect(y.durum).toBe('bitti');
    expect(y.madalya()).toBe(2);
    y.bitir();
    a.govde.setEnabled(false);
  });

  it('drift: kaymak puan getirir, düz gitmek getirmez, çarpınca süren puan yanar', () => {
    const a = new Arac(f, 'spor', { konum: new THREE.Vector3(0, 0.05, 40), yon: 0 }), D = new DriftSayaci(), Z = { tutus: 1.04, direnc: 1, toz: 0 };
    f.kutu(new THREE.Matrix4().setPosition(0, 199.5, 0), [2000, 1, 2000]);
    const sur = (sn: number, gaz: number, direksiyon: number, elFreni: boolean) => { const o: string[] = []; for (let i = 0; i < sn * 60; i++) { a.adimla({ gaz, fren: 0, direksiyon, elFreni }, () => Z); const s = D.adimla(a, true); if (s) o.push(s); f.adimla(); a.araDeger(1); } return o; };
    a.isinla(new THREE.Vector3(0, 200.05, 0), 0);
    D.sifirla(a);
    sur(3, 1, 0, false);
    expect(D.toplam + D.zincir).toBe(0);
    sur(0.5, 0.5, 1, true);
    sur(1.5, 1, 1, false);
    expect(D.zincir).toBeGreaterThan(100);
    a.durum.hasar += 5;
    expect(sur(0.1, 1, 0, false)).toEqual(['yandi']);
    expect(D.toplam).toBe(0);
    sur(0.5, 0.5, 1, true);
    sur(1.2, 1, 1, false);
    expect(sur(4, 1, 0, false)).toContain('yazildi');
    expect(D.toplam).toBeGreaterThan(100);
    a.govde.setEnabled(false);
  });
});
