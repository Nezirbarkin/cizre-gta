import { beforeAll, describe, expect, it } from 'vitest';
import { icinde, kutularKesisir, type Kutu2 } from '../src/dunya/geo2';
import { ACIK_ALANLAR, acikAlanda, kiyiUzakligi, KOPRU, KUZEY_KOPRU, parkta, SEYIR, simgeBul, simgede, SIMGELER, SINIR_HATLARI, SU_Y, suDerinligi, TARLA, YOLLAR, yoldaki, yolY, zeminY, bolgeBul } from '../src/dunya/harita';
import { YERLER, yoldaYer } from '../src/dunya/baslangic';
import { HaritaKurucu } from '../src/dunya/parcaKur';
import { yuzeyBul } from '../src/dunya/yuzey';

let k: HaritaKurucu;
const engeller: Float32Array[] = [];
beforeAll(() => {
  k = new HaritaKurucu(0.5);
  for (const p of k.parcalar) engeller.push(k.kur(p.id, false).engeller);
}, 60000);

const kisalt = (l: Kutu2, p: number): Kutu2 => ({ ...l, hx: l.hx - p, hz: l.hz - p });

describe('yerleşim', () => {
  it('binalar birbirine, yola, parka ve nehre girmez', () => {
    const { lotlar } = k.yerlesim, sorun: string[] = [];
    lotlar.forEach((l, i) => {
      const a = kisalt(l, 0.2), ad = `${l.tur} ${l.x.toFixed(0)},${l.z.toFixed(0)}`;
      for (let j = i + 1; j < lotlar.length; j++) if (Math.hypot(l.x - lotlar[j].x, l.z - lotlar[j].z) < 30 && kutularKesisir(a, kisalt(lotlar[j], 0.2))) sorun.push(`${ad} bina`);
      for (const y of YOLLAR) if (y.hat.kutuYakin(a, y.yari - 0.05)) sorun.push(`${ad} ${y.ad}`);
      if (parkta(l.x, l.z) || kiyiUzakligi(l.x, l.z).d < 11) sorun.push(`${ad} park/nehir`);
    });
    expect(sorun).toEqual([]);
    expect(lotlar.length).toBeGreaterThan(200);
  });

  it('araç yollarının üstünde engel olmaz', () => {
    const kati = new Set(['lamba', 'direk', 'agac', 'selvi', 'palmiye', 'bank', 'saksiAgac', 'masa', 'seyyar', 'duba', 'cop', 'tas', 'cesme', 'parkLamba', 'moloz']);
    const y = YOLLAR.filter((y) => y.arac && y.ad !== 'eskiMahalle');
    expect(k.yerlesim.esyalar.filter((e) => kati.has(e.tur) && y.some((h) => h.hat.yakin(e.x, e.z, h.yari - 0.05) && !h.hat.yakin(e.x, e.z, h.refuj / 2))).map((e) => `${e.tur} ${e.x.toFixed(0)},${e.z.toFixed(0)}`)).toEqual([]);
  });

  it('yeni oyunda oyuncu ve araç zeminin üstünde başlar', () => {
    for (const [ad, { oyuncu: o, arac: a }] of Object.entries(YERLER)) {
      const oyuncuPayi = o.konum.y - zeminY(o.konum.x, o.konum.z), aracPayi = a.konum.y - yolY(a.konum.x, a.konum.z);
      expect([ad, oyuncuPayi > 0 && oyuncuPayi < 0.2, aracPayi > 0 && aracPayi < 0.1]).toEqual([ad, true, true]);
    }
  });

  it('başlangıç yerleri açıkta ve doğru zemindedir', () => {
    for (const y of Object.values(YERLER)) {
      expect(yoldaki(y.arac.konum.x, y.arac.konum.z)?.arac).toBe(true);
      expect(Math.abs(y.oyuncu.konum.y - zeminY(y.oyuncu.konum.x, y.oyuncu.konum.z))).toBeLessThan(0.2);
      expect(Math.abs(y.arac.konum.y - yolY(y.arac.konum.x, y.arac.konum.z))).toBeLessThan(0.1);
      expect(y.oyuncu.konum.distanceTo(y.arac.konum)).toBeLessThan(25);
    }
    const dolu = (x: number, z: number, r: number) => engeller.some((d) => { for (let i = 0; i < d.length; i += 10) { const a = 2 * Math.atan2(d[i + 4], d[i + 6]), dx = x - d[i], dz = z - d[i + 2], c = Math.cos(a), s = Math.sin(a); if (d[i + 1] + d[i + 8] > zeminY(x, z) + 0.15 && d[i + 1] - d[i + 8] < zeminY(x, z) + 1.7 && Math.abs(dx * c - dz * s) < d[i + 7] + r && Math.abs(dx * s + dz * c) < d[i + 9] + r) return true; } return false; });
    for (const [ad, y] of Object.entries(YERLER)) expect([ad, dolu(y.oyuncu.konum.x, y.oyuncu.konum.z, 0.6), dolu(y.arac.konum.x, y.arac.konum.z, 0.9)]).toEqual([ad, false, false]);
    expect(bolgeBul(YERLER.carsi.oyuncu.konum.x, YERLER.carsi.oyuncu.konum.z)).toBe('carsi');
    expect(bolgeBul(YERLER.kiyi.oyuncu.konum.x, YERLER.kiyi.oyuncu.konum.z)).toBe('kiyi');
    for (const ad of ['bulvar', 'sanayi', 'dagYolu'] as const) expect(bolgeBul(YERLER[ad].oyuncu.konum.x, YERLER[ad].oyuncu.konum.z)).toBe(ad);
  });
});

describe('zemin ve nehir', () => {
  it('şehir düzdür, kıyı suya iner, nehir yüzülecek kadar derindir', () => {
    expect(zeminY(0, 0)).toBe(0);
    expect(zeminY(150, -260)).toBe(0);
    let enDerin = 0;
    for (let x = 200; x < 480; x += 4) enDerin = Math.max(enDerin, suDerinligi(x, -200));
    expect(enDerin).toBeGreaterThan(2.5);
    expect(SU_Y).toBeLessThan(-1);
  });
  it('köprünün iki ucu yere oturur ve su üstünden geçer', () => {
    const { hat, y } = KOPRU, a = hat.nokta(0), b = hat.nokta(hat.boy), m = hat.nokta(hat.boy / 2);
    for (const [p, h] of [[a, y(0)], [b, y(hat.boy)]] as const) expect(Math.abs(h - zeminY(p.x, p.z))).toBeLessThan(0.3);
    expect(suDerinligi(m.x, m.z)).toBeGreaterThan(1);
    expect(y(hat.boy / 2)).toBeGreaterThan(SU_Y + 3);
  });
  it('yüzey türleri yerine göre değişir', () => {
    const c = YOLLAR[0].hat.nokta(200), t = TARLA[0];
    expect(yuzeyBul(c.x, c.z).tutus).toBeGreaterThan(1);
    expect(yuzeyBul(t[0] + 5, t[1] - 5).toz).toBe(1);
    expect(yuzeyBul(200, -200).direnc).toBeGreaterThan(yuzeyBul(c.x, c.z).direnc);
  });
  it('suya giren araç yakındaki yola bırakılır', () => {
    const y = yoldaYer(330, -200);
    expect(yoldaki(y.konum.x, y.konum.z)?.arac).toBe(true);
    expect(suDerinligi(y.konum.x, y.konum.z)).toBeLessThan(0);
  });
});

describe('sınırlar', () => {
  // 0,5 metrelik ızgara; başlangıçtan yayılarak nerelere gidilebildiği bulunur.
  const A = 0.5, X0 = -500, Z0 = -860, NX = 2920, NZ = 3040, YAN = [-1, 1, -NX, NX];
  const no = (x: number, z: number) => Math.floor((z - Z0) / A) * NX + Math.floor((x - X0) / A);
  /** pay: gezenin yarıçapı; en alcak: geçişi durduran en alçak engel. */
  const gez = (bas: [number, number], pay: number, enAlcak: number, enDerin = Infinity): { kuyruk: number[]; gezildi: Uint8Array; kacak: boolean } => {
    const dolu = new Uint8Array(NX * NZ), gezildi = new Uint8Array(NX * NZ), kuyruk = [no(...bas)];
    const isle = (x: number, z: number, c: number, s: number, hx: number, hz: number) => {
      const r = Math.hypot(hx, hz) + pay + A;
      for (let j = Math.max(0, Math.floor((z - r - Z0) / A)); j <= Math.min(NZ - 1, (z + r - Z0) / A); j++) for (let i = Math.max(0, Math.floor((x - r - X0) / A)); i <= Math.min(NX - 1, (x + r - X0) / A); i++) {
        const dx = X0 + (i + 0.5) * A - x, dz = Z0 + (j + 0.5) * A - z;
        if (Math.abs(dx * c - dz * s) < hx + pay && Math.abs(dx * s + dz * c) < hz + pay) dolu[j * NX + i] = 1;
      }
    };
    for (const e of engeller) for (let i = 0; i < e.length; i += 10) {
      const [x, y, z, qx, qy, qz, qw, hx, hy, hz] = e.subarray(i, i + 10), t = yolY(x, z);
      if (Math.abs(qx) + Math.abs(qz) > 0.05 || y + hy < t + enAlcak || y - hy > t + 1.5) continue;
      const a = 2 * Math.atan2(qy, qw);
      isle(x, z, Math.cos(a), Math.sin(a), hx, hz);
    }
    for (const h of SINIR_HATLARI) for (let i = 0; i + 1 < h.length; i++) {
      const dx = h[i + 1][0] - h[i][0], dz = h[i + 1][1] - h[i][1], a = Math.atan2(dx, dz);
      isle((h[i][0] + h[i + 1][0]) / 2, (h[i][1] + h[i + 1][1]) / 2, Math.cos(a), Math.sin(a), 0.5, Math.hypot(dx, dz) / 2 + 0.5);
    }
    if (enDerin < 10) for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) { const x = X0 + (i + 0.5) * A, z = Z0 + (j + 0.5) * A; if (x > 150 && yolY(x, z) < SU_Y - enDerin) dolu[j * NX + i] = 1; }
    gezildi[kuyruk[0]] = 1;
    for (let q = 0; q < kuyruk.length; q++) {
      const n = kuyruk[q], i = n % NX, j = (n / NX) | 0;
      if (i === 0 || j === 0 || i === NX - 1 || j === NZ - 1) return { kuyruk, gezildi, kacak: true };
      for (const d of YAN) { const m = n + d; if (!gezildi[m] && !dolu[m]) { gezildi[m] = 1; kuyruk.push(m); } }
    }
    return { kuyruk, gezildi, kacak: false };
  };
  const simgeNoktasi = (ad: Parameters<typeof simgeBul>[0], a: number, b: number): [number, number] => { const s = simgeBul(ad); return [s.x + s.cx * a - s.cz * b, s.z + s.cz * a + s.cx * b]; };
  /** Avluların ve meydanların içinden birer nokta */
  const AVLULAR = [['Ulu Cami avlusu', ...simgeNoktasi('uluCami', -3, -2)], ['Ulu Cami meydanı', ...simgeNoktasi('uluCami', 0, -18)], ['Medrese avlusu', ...simgeNoktasi('medrese', -1, 0)], ['Nuh meydanı', ...simgeNoktasi('nuh', 4, -1)], ['Mem û Zîn', ...simgeNoktasi('memuZin', 0, 4.4)]] as [string, number, number][];
  const yakinda = (n: number, g: Uint8Array) => [0, 1, -1, 2, -2, NX, -NX, 2 * NX, -2 * NX].some((d) => g[n + d]);

  it('oyuncu haritanın dışına ve binaların arkasına yürüyemez, her yere yürüyerek varır', () => {
    // Oyuncunun yarıçapından biraz az pay verilir; 40 cm'den dar aralık geçit sayılmaz.
    const { kuyruk, gezildi, kacak } = gez([-0.4, 45], 0.24, 2.35), kacaklar = new Map<string, number>();
    expect(kacak).toBe(false);
    const acik = (x: number, z: number) => parkta(x, z) || !!acikAlanda(x, z) || !!simgede(x, z) || icinde(x, z, TARLA);
    for (const n of kuyruk) {
      const x = X0 + ((n % NX) + 0.5) * A, z = Z0 + (((n / NX) | 0) + 0.5) * A;
      if (x > 88) { const k = kiyiUzakligi(x, z); if (!k.sol || k.d < 12) continue; }
      if (YOLLAR.some((y) => y.hat.yakin(x, z, y.yari + y.kaldirim + 5)) || acik(x, z) || [[6, 0], [-6, 0], [0, 6], [0, -6]].some(([a, b]) => acik(x + a, z + b))) continue;
      if (k.yerlesim.lotlar.some((l) => Math.abs((x - l.x) * l.cx + (z - l.z) * l.cz) < l.hx + 0.3 && Math.abs(-(x - l.x) * l.cz + (z - l.z) * l.cx) < l.hz + 0.3)) continue;
      const g = `${Math.round(x / 20) * 20},${Math.round(z / 20) * 20}`;
      kacaklar.set(g, (kacaklar.get(g) ?? 0) + 1);
    }
    expect([...kacaklar].filter(([, n]) => n > 100)).toEqual([]);
    const uc = KOPRU.hat.nokta(KOPRU.hat.boy), kemer = simgeNoktasi('tarihiKopru', -6, 0);
    const yerler: [string, number, number][] = [...Object.entries(YERLER).map(([ad, y]): [string, number, number] => [ad, y.oyuncu.konum.x, y.oyuncu.konum.z]), ...AVLULAR, ...ACIK_ALANLAR.map((a): [string, number, number] => [a.ad, (a.kutu[0] + a.kutu[2]) / 2, (a.kutu[1] + a.kutu[3]) / 2]), ['iskele', 266, -247], ['karşı kıyı', uc.x, uc.z], ['tarihî köprünün altı', ...kemer], ['seyir terası', SEYIR.x, SEYIR.z]];
    expect(yerler.filter(([, x, z]) => !yakinda(no(x, z), gezildi)).map(([ad]) => ad)).toEqual([]);
  }, 60000);

  it('bütün yollar araca açıktır ama simge yapılara ve kaleye araç giremez', () => {
    const { gezildi, kuyruk } = gez([1.15, 38.4], 0.8, 0.45, 0.9);
    const girilen = AVLULAR.filter(([, x, z]) => yakinda(no(x, z), gezildi)).map(([ad]) => ad);
    for (const n of kuyruk) {
      const x = X0 + ((n % NX) + 0.5) * A, z = Z0 + (((n / NX) | 0) + 0.5) * A, ad = simgede(x, z) ?? (x > 128 && x < 190 && z > -285 && z < -272 ? 'kale avlusu' : null);
      if (ad && !girilen.includes(ad) && !YOLLAR.some((y) => y.hat.yakin(x, z, y.yari + y.kaldirim + 2)) && !(ad === 'tarihiKopru' && zeminY(x, z) < SU_Y)) girilen.push(ad);
    }
    expect(girilen).toEqual([]);
    // Yollar baştan sona açıktır.
    const kapali = YOLLAR.filter((y) => y.arac && y.ad !== 'eskiMahalle').flatMap((y) => { let k2 = 0; for (let s = 3; s < y.hat.boy - 3; s += 2) { const [x, z] = y.hat.yan(s, y.refuj ? y.yari * 0.6 : 0); if (!yakinda(no(x, z), gezildi)) k2++; } return k2 ? [`${y.ad} ${k2}`] : []; });
    expect(kapali).toEqual([]);
  }, 60000);

  it('kesişen yolların çizim sırası farklıdır', () => {
    const sorun: string[] = [];
    YOLLAR.forEach((a, i) => YOLLAR.slice(i + 1).forEach((b) => { if (a.kat !== b.kat) return; const uc = (x: number, z: number, y: typeof a) => [0, y.hat.boy].some((s) => { const p = y.hat.nokta(s); return Math.hypot(p.x - x, p.z - z) < 10; }); for (let s = 0; s <= a.hat.boy; s += 2) { const p = a.hat.nokta(s); if (!(uc(p.x, p.z, a) && uc(p.x, p.z, b)) && b.hat.yakin(p.x, p.z, a.yari + b.yari - 0.6)) { sorun.push(`${a.ad}-${b.ad} ${p.x.toFixed(0)},${p.z.toFixed(0)}`); return; } } }));
    expect(sorun).toEqual([]);
  });

  it('simge yapılar yolun ve evlerin üstüne taşmaz', () => {
    const sorun: string[] = [];
    for (const s of SIMGELER) {
      for (const [x, z] of s.alan) for (const y of YOLLAR) if (y.hat.yakin(x, z, y.yari)) sorun.push(`${s.ad} ${y.ad}`);
      for (const l of k.yerlesim.lotlar) if (icinde(l.x, l.z, s.alan)) sorun.push(`${s.ad} ev`);
    }
    expect(sorun).toEqual([]);
    expect(KUZEY_KOPRU.s1).toBeGreaterThan(KUZEY_KOPRU.s0 + 60);
  });
});
