import { tohumlu } from '../cekirdek/matematik';
import { Hat, icinde, KutuIzgarasi, kutuKoseleri, kutularKesisir, parcaUzakligi, uzak2, type N2 } from './geo2';
import ekDuvarlar from '../veri/ekDuvarlar.json';
import { dunyaNoktasi, SIMGE_LEVHALARI, simgeYapisi } from './simgeler';
import { ACIK_ALANLAR, acikAlanda, haritada, kapida, KIR, kiyiUzakligi, MERKEZ_YOLLARI, PATIKALAR, parkta, SEYIR, simgeBul, simgede, SIMGELER, TARLA, YOLLAR, yolBul, yolZ, zeminY, kuzeyKoprude, type Yol, type YolAdi } from './harita';
import type { TabelaAdi } from './tabelaDuzeni';
import { CADDE, cepheBul, DERINLIK, kenarDuvarlari, kenarNoktalari, lotYap, SIVA, type DukkanAdi, type Duvar, type Esya, type EsyaTuru, type Kenar, type Lot, type LotTuru } from './yerlesimOrtak';

/*
 * 7. aşamanın yerleşimi. Merkez eski tohumuyla aynen kurulur; sonra yeni yollara ve simge yapılara denk gelen evler, duvarlar
 * ve eşyalar kaldırılır, yeni yolların kenarları ayrı bir tohumla doldurulur.
 */
const YENI = YOLLAR.filter((y) => !MERKEZ_YOLLARI.includes(y));
const koridorda = (x: number, z: number, pay: number, yollar: readonly Yol[] = YENI): boolean => yollar.some((y) => y.hat.yakin(x, z, y.yari + y.kaldirim + pay));

const MODERN = [0xeee6d6, 0xe9dfcb, 0xf2ede2, 0xe3d3b8, 0xd9cfc0, 0xe8d8c4, 0xdcd9d2, 0xe6cdb0];
const USTA: DukkanAdi[] = ['tamir', 'kaporta', 'lastikci', 'otoElektrik', 'egzozcu', 'yedekParca', 'demirci', 'marangoz'];
interface Doku { secenek: LotTuru[]; en: [number, number]; kat: [number, number]; der: number[]; dukkan: DukkanAdi[]; ara?: number }
const dokuBul = (y: YolAdi, z: number): Doku => {
  if (y === 'sanayiCadde' || y === 'sanayiSokak' || (y === 'bulvar' && z > 452)) return { secenek: ['atolye', 'atolye', 'depo', 'atolye', 'hurda'], en: [13, 19], kat: [1, 1], der: [13, 10, 8], dukkan: USTA };
  if (y === 'bulvar') return { secenek: ['apartman'], en: [14.5, 20], kat: [5, 8], der: [13, 11, 8], dukkan: CADDE, ara: 0.45 };
  if (y === 'yeniCadde') return { secenek: ['apartman'], en: [13, 18], kat: [4, 7], der: [12, 10, 8], dukkan: CADDE, ara: 0.4 };
  if (y === 'bulvarParkSokak' || y === 'beyazitSokak') return { secenek: ['apartman'], en: [13, 18], kat: [4, 7], der: [12, 10, 8], dukkan: CADDE, ara: 0.5 };
  if (y === 'imamHatipCadde' || y === 'parkCadde' || y === 'dereCadde') return { secenek: ['apartman', 'ev', 'dukkan', 'ev'], en: [10.5, 15], kat: [2, 5], der: [11, 9, 7], dukkan: CADDE, ara: 0.12 };
  if (y === 'hayyamSokak') return { secenek: ['apartman', 'ev', 'apartman'], en: [12, 16], kat: [3, 5], der: [11, 9, 7], dukkan: CADDE, ara: 0.2 };
  if (y === 'kuzeyYolu') return { secenek: ['apartman', 'dukkan', 'ev'], en: [11, 16], kat: [3, 6], der: [12, 9, 7], dukkan: CADDE, ara: 0.2 };
  if (y === 'kuzeyCadde') return { secenek: ['dukkan', 'ev', 'dukkan', 'apartman'], en: [9.5, 14], kat: [2, 5], der: [10, 8, 6], dukkan: CADDE };
  if (y === 'uluCamiYolu' && z < 40) return { secenek: ['dukkan', 'dukkan', 'ev'], en: [8.5, 13], kat: [2, 4], der: [9, 7, 5], dukkan: CADDE };
  if (y === 'guneyYolu') return { secenek: ['ev', 'dukkan', 'ev', 'avlu'], en: [9.4, 12.5], kat: [2, 4], der: [9, 7, 5], dukkan: CADDE };
  return { secenek: ['avlu', 'tas', 'ev', 'avlu', 'dukkan', 'tas'], en: [9.4, 12], kat: [1, 3], der: [9, 7, 5], dukkan: CADDE };
};
const SABIT: Partial<Record<LotTuru, number>> = { ...DERINLIK, atolye: 13, depo: 14, hurda: 13, modifiye: 15 };

/** Oyuncunun ileride aracını değiştireceği atölye. */
const MODIFIYE = { ad: 'sanayiSokak' as YolAdi, s: 48, yan: 1 as 1 | -1, en: 22 };

export function yeniBolgeleriEkle(lotlar: Lot[], duvarlar: Duvar[], esyalar: Esya[], eskiKenarlar: readonly Kenar[]): void {
  temizle(lotlar, duvarlar, esyalar);
  const r = tohumlu(70701), kenarlar: Kenar[] = [];
  for (const y of YENI) if (y.kaldirim) for (const yan of [1, -1] as const) kenarlar.push({ hat: y.hat, yan, yari: y.yari + y.kaldirim, ad: y.ad, yol: y });
  arsalar(lotlar, kenarlar, r);
  koyEvleri(lotlar, r);

  // Boş kalan aralıklar: yeni yolların kenarı, kaldırılan evlerin yeri ve simge yapıların çevresi
  const eski = new KutuIzgarasi(duvarlar.map((d) => { const l = uzak2(d.a, d.b) || 1; return { ...d, x: (d.a[0] + d.b[0]) / 2, z: (d.a[1] + d.b[1]) / 2, cx: (d.b[0] - d.a[0]) / l, cz: (d.b[1] - d.a[1]) / l, hx: l / 2, hz: 0.2 }; })), onceden = (x: number, z: number) => eski.yakin(x, z).some((d) => parcaUzakligi(x, z, d.a, d.b) < 0.75);
  const kapi = yolBul('kapiSokak');
  for (const yan of [1, -1] as const) kenarlar.push({ hat: kapi.hat, yan, yari: kapi.yari + 0.25, ad: 'kapiSokak', yol: kapi });
  for (const k of kenarlar) kenarDuvarlari(kenarNoktalari(k), k.yol, lotlar, duvarlar, r, YOLLAR, (p) => onceden(p.x, p.z) || kuzeyKoprude(p.x, p.z));
  for (const k of eskiKenarlar) kenarDuvarlari(kenarNoktalari(k), k.yol, lotlar, duvarlar, r, YOLLAR, (p) => (!koridorda(p.x, p.z, 28) && !ACIK_ALANLAR.some(({ kutu: b }) => p.x > b[0] - 16 && p.z > b[1] - 16 && p.x < b[2] + 16 && p.z < b[3] + 16)) || onceden(p.x, p.z));
  for (const s of SIMGELER) if (s.ad !== 'tarihiKopru') simgeDuvari(s.alan, lotlar, duvarlar, r);
  for (const a of ACIK_ALANLAR) if (a.ad !== 'guneyPark' && a.ad !== 'stad' && a.ad !== 'kucukPark') alanDuvari(a.alan, lotlar, duvarlar, r);
  // Medresenin parka bakan arka kenarı: araçlar parktan duvarına yanaşamasın
  const med = simgeBul('medrese').alan, m0 = med[med.length - 1], m1 = med[0];
  for (let j = 0; j < 4; j++) { const P = (t: number): N2 => [m0[0] + ((m1[0] - m0[0]) * t) / 4, m0[1] + ((m1[1] - m0[1]) * t) / 4]; duvarlar.push({ a: P(j), b: P(j + 1), tip: 'park', renk: 0xffffff }); }
  // Ev sıralarının arasında kalan boşluklar (tools/bosluk-kapat.ts bulur)
  (ekDuvarlar as number[][]).forEach(([x0, z0, x1, z1], i) => {
    const l = Math.hypot(x1 - x0, z1 - z0), n = Math.ceil(l / 12), P = (t: number): N2 => [x0 + ((x1 - x0) * t) / n, z0 + ((z1 - z0) * t) / n];
    for (let j = 0; j < n; j++) duvarlar.push({ a: P(j), b: P(j + 1), tip: l > 16 ? 'tas' : 'avlu', renk: l > 16 ? 0xffffff : SIVA[(i * 5) % SIVA.length] });
  });

  const E = (tur: EsyaTuru, x: number, z: number, yon = 0, boy = 1, ek: Partial<Esya> = {}) => esyalar.push({ tur, x, z, yon, boy, tohum: Math.floor(r() * 1e6), ...ek });
  for (const s of SIMGE_LEVHALARI) E('bilgi', s.x, s.z, s.yon, 1, { yazi: s.ad });
  simgeDubalari(lotlar, duvarlar, E);
  E('duba', ...dunyaNoktasi('tarihiKopru', 12, 15.5));
  duraklar(esyalar, E);
  sokaklar(E, r);
  kirsal(E, r);
}

/** Yeni yolların ve simge yapıların üstüne düşen eski ev, duvar ve eşyaları kaldırır. */
function temizle(lotlar: Lot[], duvarlar: Duvar[], esyalar: Esya[]): void {
  const sil = <T>(l: T[], at: (o: T) => boolean) => { let n = 0; for (const o of l) if (!at(o)) l[n++] = o; l.length = n; };
  sil(lotlar, (l) => YENI.some((y) => y.hat.kutuYakin(l, y.yari + y.kaldirim + 0.05)) || [...kutuKoseleri(l), [l.x, l.z] as N2].some(([x, z]) => simgede(x, z) || parkta(x, z) || acikAlanda(x, z)));
  sil(esyalar, (e) => koridorda(e.x, e.z, 0.35) || !!simgede(e.x, e.z));
  const kalan: Duvar[] = [];
  for (const d of duvarlar) {
    const l = uzak2(d.a, d.b), n = Math.max(1, Math.ceil(l / 0.25)), P = (i: number): N2 => [d.a[0] + ((d.b[0] - d.a[0]) * i) / n, d.a[1] + ((d.b[1] - d.a[1]) * i) / n];
    if (!koridorda((d.a[0] + d.b[0]) / 2, (d.a[1] + d.b[1]) / 2, l / 2 + 1)) { kalan.push(d); continue; }
    let bas = -1;
    for (let i = 0; i <= n + 1; i++) {
      const p = P(Math.min(i, n)), acik = i <= n && !koridorda(p[0], p[1], 0.05);
      if (acik && bas < 0) bas = i;
      if (!acik && bas >= 0) { if (i - 1 - bas > 1) kalan.push({ ...d, a: P(bas), b: P(i - 1) }); bas = -1; }
    }
  }
  duvarlar.length = 0;
  duvarlar.push(...kalan);
}

function arsalar(lotlar: Lot[], kenarlar: readonly Kenar[], r: () => number): void {
  const izgara = new KutuIzgarasi(lotlar), koy = (l: Lot) => { lotlar.push(l); izgara.ekle(l); };
  const uygun = (l: Lot): boolean => {
    if (izgara.biri(l.x, l.z, Math.hypot(l.hx, l.hz), (o) => kutularKesisir(o, l, 0.02))) return false;
    for (const y of YOLLAR) if (y.hat.kutuYakin(l, y.yari + y.kaldirim - 0.06)) return false;
    const k = kutuKoseleri(l), nokta = [...k, ...k.map((p, i): N2 => [(p[0] + k[(i + 1) % 4][0]) / 2, (p[1] + k[(i + 1) % 4][1]) / 2]), [l.x, l.z] as N2];
    return !nokta.some(([x, z]) => {
      const ix = x + (l.x - x) * 0.03, iz = z + (l.z - z) * 0.03;
      return parkta(ix, iz) || !!acikAlanda(ix, iz) || kapida(ix, iz, 1.5) || !!simgede(ix, iz) || (Math.abs(x) < 43 && z < -60 && z > -185 && icinde(ix, iz, TARLA)) || (x > 95 && kiyiUzakligi(x, z).d < 12) || (z > -62 && z < 53 && Math.abs(x) < 17) || !haritada(x, z);
    });
  };
  const dene = (k: Kenar, s: number, en: number, der: number, tur: LotTuru, kat: number, renkler: readonly number[]): Lot | null => {
    const { ox, oz, nx, nz, l } = cepheBul(k, s, en), yeni = lotYap(tur, ox, oz, nx, nz, l - 0.04, der, kat, renkler[Math.floor(r() * renkler.length)], Math.floor(r() * 1e6));
    return uygun(yeni) ? yeni : null;
  };
  const m = kenarlar.find((k) => k.ad === MODIFIYE.ad && k.yan === MODIFIYE.yan)!, garaj = dene(m, MODIFIYE.s, MODIFIYE.en, SABIT.modifiye!, 'modifiye', 1, [0xffffff]);
  if (garaj) { garaj.dukkanlar = ['modifiye']; koy(garaj); }
  let sonDukkan: DukkanAdi[] = [];
  for (const k of kenarlar) {
    let s = 0;
    while (s < k.hat.boy - 3) {
      const p = k.hat.nokta(s), D = dokuBul(k.ad, p.z), tur = D.secenek[Math.floor(r() * D.secenek.length)], modern = tur === 'apartman';
      const en = Math.min(k.hat.boy - s, D.en[0] + r() * (D.en[1] - D.en[0])), kat = D.kat[0] + Math.floor(r() * (D.kat[1] - D.kat[0] + 1)), renkler = modern ? MODERN : SIVA;
      const sanayi = tur === 'atolye' || tur === 'depo' || tur === 'hurda', sabit = SABIT[tur], yedek: LotTuru = sanayi ? 'atolye' : modern ? 'apartman' : 'ev';
      let l: Lot | null = null;
      if (en >= 3.6) {
        if (sabit && en >= 9.4) l = dene(k, s, en, sabit, tur, 1, renkler);
        for (const der of D.der) if (!l && (!sabit || yedek !== tur || der !== sabit)) l = dene(k, s, en, der, sabit ? yedek : tur, kat, renkler);
        // Dar köşelerde daha küçük yapı
        for (const [e, d] of [[en * 0.7, 6], [en * 0.5, 4.4]]) if (!l && e > 3.6) l = dene(k, s, e, d, sanayi ? 'atolye' : 'ev', Math.min(kat, 2), renkler);
      }
      if (!l) { s += 0.5; continue; }
      const dukkanli = l.tur === 'dukkan' || l.tur === 'atolye' || (l.tur === 'apartman' && (l.tohum % 10) < (k.ad === 'bulvar' ? 7 : 4));
      if (dukkanli) {
        const n = l.tur === 'atolye' ? 1 : Math.min(4, Math.max(1, Math.round((l.en - (l.tur === 'apartman' ? 3 : 0)) / 4.6)));
        for (let i = 0; i < n; i++) { let d: DukkanAdi, say = 0; do d = D.dukkan[Math.floor(r() * D.dukkan.length)]; while (say++ < 20 && (l.dukkanlar.includes(d) || sonDukkan.includes(d))); l.dukkanlar.push(d); }
        sonDukkan = l.dukkanlar;
      }
      if (l.tur === 'avlu' && r() > 0.6) l.mal = 'briket';
      koy(l);
      s += l.en + 0.04 + (D.ara && r() < D.ara ? 3 + r() * 2.5 : 0);
    }
  }
}

/** Dicle'nin doğusunda, yolun kuzeyindeki birkaç köy evi. */
function koyEvleri(lotlar: Lot[], r: () => number): void {
  const y = yolBul('sehirDisi'), k: Kenar = { hat: y.hat, yan: -1, yari: y.yari + 10, ad: 'sehirDisi', yol: y };
  for (const [x, tur, en] of [[414, 'avlu', 11.5], [432, 'tas', 10], [452, 'avlu', 12], [482, 'avlu', 11], [500, 'ev', 10], [521, 'avlu', 11.5]] as const) {
    const { ox, oz, nx, nz, l } = cepheBul(k, y.hat.enYakin(x, yolZ(x)).s, en), lot = lotYap(tur, ox, oz, nx, nz, l, SABIT[tur] ?? 8, tur === 'ev' ? 2 : 1, SIVA[Math.floor(r() * SIVA.length)], Math.floor(r() * 1e6));
    lot.kirda = true;
    if (tur === 'avlu' && r() > 0.5) lot.mal = 'briket';
    lotlar.push(lot);
  }
}

/** Simge yapının yola bakmayan kenarlarını bazalt duvarla kapatır. */
function simgeDuvari(alan: readonly N2[], lotlar: Lot[], duvarlar: Duvar[], r: () => number): void {
  for (let i = 0; i < alan.length; i++) {
    const a = alan[i], b = alan[(i + 1) % alan.length], l = uzak2(a, b), n = Math.ceil(l / 0.5), nx = (b[1] - a[1]) / l, nz = -(b[0] - a[0]) / l, bas = duvarlar.length;
    const p = Array.from({ length: n + 1 }, (_, j) => ({ x: a[0] + ((b[0] - a[0]) * j) / n, z: a[1] + ((b[1] - a[1]) * j) / n, nx, nz }));
    kenarDuvarlari(p, undefined, lotlar, duvarlar, r, YOLLAR, (q) => YOLLAR.some((y) => y.hat.yakin(q.x, q.z, y.yari + y.kaldirim + 3.2)));
    for (let j = bas; j < duvarlar.length; j++) if (duvarlar[j].tip === 'avlu') Object.assign(duvarlar[j], { tip: 'tas', renk: 0xffffff });
  }
}

/** Simge yapıların yaya girişi olan açık kenarlarına, araç geçmesin diye duba dizer. */
function simgeDubalari(lotlar: Lot[], duvarlar: Duvar[], ekle: Ekle): void {
  for (const { ad, alan } of SIMGELER) {
    if (ad === 'tarihiKopru' || ad === 'memuZin') continue; // ikisinin de kendi çiti var
    const h = new Hat([...alan, alan[0]]), n = Math.round(h.boy / 0.25), D = duvarlar.filter((d) => Math.hypot((d.a[0] + d.b[0]) / 2 - alan[0][0], (d.a[1] + d.b[1]) / 2 - alan[0][1]) < 70);
    const kapali = (i: number): boolean => {
      const p = h.nokta((((i % n) + n) % n) * (h.boy / n)), ic: N2 = [p.x - p.yz * 1.3, p.z + p.yx * 1.3], dis: N2 = [p.x + p.yz * 1.2, p.z - p.yx * 1.2];
      if (simgeYapisi(ad, ...ic) || simgeYapisi(ad, ...dis) || parkta(...ic) || parkta(...dis)) return true;
      if (D.some((d) => { const l2 = (d.b[0] - d.a[0]) ** 2 + (d.b[1] - d.a[1]) ** 2, t = Math.max(0, Math.min(1, ((p.x - d.a[0]) * (d.b[0] - d.a[0]) + (p.z - d.a[1]) * (d.b[1] - d.a[1])) / l2)); return Math.hypot(d.a[0] + (d.b[0] - d.a[0]) * t - p.x, d.a[1] + (d.b[1] - d.a[1]) * t - p.z) < 0.5; })) return true;
      return lotlar.some((l) => { const X = p.x - l.x, Z = p.z - l.z; return Math.abs(X * l.cx + Z * l.cz) < l.hx + 0.4 && Math.abs(X * l.cz - Z * l.cx) < l.hz + 0.4; });
    };
    const k = Array.from({ length: n }, (_, i) => kapali(i)), bas = k.indexOf(true);
    for (let i = 1, ilk = -1; i <= n; i++) {
      const c = k[(bas + i) % n];
      if (!c && ilk < 0) ilk = i;
      if (c && ilk >= 0) {
        const s0 = (bas + ilk - 1) * 0.25, l = (i - ilk + 1) * 0.25, m = Math.ceil(l / 1.32);
        for (let j = 1; j < m; j++) { const p = h.nokta((s0 + (l * j) / m) % h.boy); ekle('duba', p.x, p.z); }
        ilk = -1;
      }
    }
  }
}

/** Küçük parkın ve otoparkın, yola değil evlerin arkasındaki boşluğa bakan kenarlarını duvarla kapatır. */
function alanDuvari(alan: readonly N2[], lotlar: Lot[], duvarlar: Duvar[], r: () => number): void {
  const h = new Hat([...alan, alan[0]]), n = Math.ceil(h.boy / 0.5), don = alan.reduce((t, p, i) => { const q = alan[(i + 1) % alan.length]; return t + p[0] * q[1] - q[0] * p[1]; }, 0) > 0 ? 1 : -1;
  const l = Array.from({ length: n + 1 }, (_, i) => { const p = h.nokta((i * h.boy) / n); return { x: p.x, z: p.z, nx: p.yz * don, nz: -p.yx * don }; });
  kenarDuvarlari(l, undefined, lotlar, duvarlar, r, YOLLAR, (q) => !!simgede(q.x + q.nx * 0.8, q.z + q.nz * 0.8) || YOLLAR.some((y) => y.hat.yakin(q.x, q.z, y.yari + y.kaldirim + 1.4)));
}

type Ekle = (tur: EsyaTuru, x: number, z: number, yon?: number, boy?: number, ek?: Partial<Esya>) => void;

/** Dolmuş durakları: yol, yakın nokta ve yolun hangi yanı. */
export const DURAKLAR: readonly { ad: YolAdi; x: number; z: number; yon: number; s: number; yan: 1 | -1 }[] = ([
  ['cevreCadde', 34, -270, 1], ['cevreCadde', -30, -168, -1], ['cevreCadde', 70, -80, 1], ['bulvar', -281, -140, 1], ['bulvar', -263, -60, -1], ['bulvar', -216, 125, 1], ['bulvar', -181, 275, -1], ['bulvar', -150, 380, 1],
  ['yeniCadde', -345, -119, 1], ['kuzeyYolu', -60, -499, -1], ['uluCamiYolu', 108, 190, 1], ['guneyYolu', -70, 231, -1], ['sanayiCadde', 45, 584, 1],
] as const).map(([ad, x, z, yan]) => {
  const y = yolBul(ad), s = y.hat.enYakin(x, z).s, [px, pz] = y.hat.yan(s, yan * (y.yari + y.kaldirim - 0.75)), n = y.hat.nokta(s), t = Math.atan2(n.yx, n.yz);
  // Durağın önü (yerel +z) yola bakar.
  return { ad, x: px, z: pz, yon: t + (yan > 0 ? Math.PI / 2 : -Math.PI / 2), s, yan };
});

function duraklar(esyalar: Esya[], ekle: Ekle): void {
  let n = 0;
  for (const e of esyalar) if (!DURAKLAR.some((d) => Math.hypot(d.x - e.x, d.z - e.z) < 2.9)) esyalar[n++] = e;
  esyalar.length = n;
  for (const d of DURAKLAR) ekle('durak', d.x, d.z, d.yon, 1, { yazi: 'durak' });
}

const durakta = (x: number, z: number, pay: number) => DURAKLAR.some((d) => Math.hypot(d.x - x, d.z - z) < pay);
const disinda = (x: number, z: number, haric: Yol, pay: number) => !YOLLAR.some((y) => y !== haric && y.hat.yakin(x, z, y.yari + pay));

function sokaklar(ekle: Ekle, r: () => number): void {
  for (const y of YENI) {
    if (!y.kaldirim) continue;
    const sanayi = y.ad.startsWith('sanayi'), aralik = y.ad === 'medreseYolu' || y.ad === 'hayyamSokak' ? 21 : 26;
    if (y.refuj) refuj(y, ekle, r);
    else for (let s = 7, i = 0; s < y.hat.boy - 4; s += aralik / 2, i++) {
      const yan = i % 2 ? 1 : -1, [x, z] = y.hat.yan(s, yan * (y.yari + 0.45)), p = y.hat.nokta(s);
      if (disinda(x, z, y, 2.6) && !y.hat.yakin(x, z, y.yari + 0.2) && !durakta(x, z, 2.6)) ekle('lamba', x, z, Math.atan2(p.yx, p.yz) + (yan > 0 ? Math.PI / 2 : -Math.PI / 2));
    }
    if (y.kaldirim >= 1.8) for (let s = 13; s < y.hat.boy - 6; s += sanayi ? 19 : 13) for (const yan of [1, -1]) {
      const [x, z] = y.hat.yan(s + yan * 3, yan * (y.yari + 0.75));
      if (r() < 0.35 || !disinda(x, z, y, 3.4) || durakta(x, z, 3.6) || simgede(...y.hat.yan(s + yan * 3, yan * (y.yari + y.kaldirim + 3)))) continue;
      ekle('agac', x, z, r() * 6.28, (sanayi ? 5 : 4.4) + r() * 1.3);
    }
    for (let s = 19; s < y.hat.boy; s += 47) { const [x, z] = y.hat.yan(s, y.yari + 0.5); if (disinda(x, z, y, 2.4) && !durakta(x, z, 2.6)) ekle('cop', x, z, r() * 6.28); }
    // Yaya geçitleri: başka yola bağlanan uçlarda
    for (const son of [false, true]) {
      const u = y.hat.nokta(son ? y.hat.boy : 0), ana = YOLLAR.filter((o) => o !== y && o.hat.yakin(u.x, u.z, 1.5)).sort((a, b) => b.yari - a.yari)[0], d = ana ? ana.yari + ana.kaldirim + 2.4 : 0;
      if (!ana || y.refuj || d > y.hat.boy / 2) continue;
      const p = y.hat.nokta(son ? y.hat.boy - d : d);
      ekle('zebra', p.x, p.z, Math.atan2(p.yx, p.yz), y.yari);
    }
  }
  const S = yolBul('sanayiCadde').hat, T = yolBul('sanayiSokak').hat;
  for (const [h, s, yan, tur] of [[S, 24, -5.7, 'varil'], [S, 96, 5.8, 'lastikYigini'], [S, 128, -5.8, 'varil'], [S, 170, 5.8, 'lastikYigini'], [T, 40, 5, 'lastikYigini'], [T, 88, -5, 'varil']] as const) { const [x, z] = h.yan(s, yan); if (disinda(x, z, yolBul(h === S ? 'sanayiCadde' : 'sanayiSokak'), 3)) ekle(tur, x, z, r() * 6.28); }
  // Yol kenarındaki yer adları
  const levha = (ad: YolAdi, x: number, z: number, yan: number, yazi: TabelaAdi, ters = false) => { const y = yolBul(ad), s = y.hat.enYakin(x, z).s, p = y.hat.nokta(s), [a, b] = y.hat.yan(s, yan * (y.yari + 0.7)); ekle('levha', a, b, Math.atan2(p.yx, p.yz) + (ters ? 0 : Math.PI), 1, { yazi }); };
  levha('sehirDisi', 262, -478, -1, 'levhaSehir', true); levha('sehirDisi', 246, -480, 1, 'levhaSehirCikis');
  levha('sehirDisi', 348, -472, 1, 'levhaDag'); levha('sehirDisi', 745, -438, 1, 'levhaDag'); levha('dagYolu', 868, -600, -1, 'levhaSeyir'); levha('sehirDisi', 283, -477, 1, 'levhaBanehane');
  levha('bulvar', -100, 463, 1, 'levhaSanayi'); levha('bulvar', -291, -430, -1, 'levhaMerkez', true);
}

/** Bulvarın ortasındaki palmiyeler ve çift kollu lambalar. */
function refuj(y: Yol, ekle: Ekle, r: () => number): void {
  for (let s = 12, i = 0; s < y.hat.boy - 12; s += 9.5, i++) {
    const p = y.hat.nokta(s);
    if (!disinda(p.x, p.z, y, 10.5)) continue;
    if (i % 3 === 1) ekle('ciftLamba', p.x, p.z, Math.atan2(p.yx, p.yz)); else ekle('palmiye', p.x, p.z, r() * 6.28, 3.8 + r() * 1.6);
  }
}

/** Dicle'nin doğusu: tarlalar, köy, tepeler, dağ yolunun bariyerleri ve seyir terası. */
function kirsal(ekle: Ekle, r: () => number): void {
  const D = yolBul('sehirDisi'), dag = yolBul('dagYolu'), kopru = simgeBul('tarihiKopru');
  const yolda = (x: number, z: number, pay: number) => YENI.some((y) => y.kirsal && y.hat.yakin(x, z, y.yari + pay)) || PATIKALAR.some((p) => p.dogu && p.hat.yakin(x, z, p.en / 2 + pay));
  const evde = (x: number, z: number) => x > 400 && x < 540 && z < yolZ(x) - 4 && z > yolZ(x) - 32;
  const bos = (x: number, z: number, pay: number) => icinde(x, z, KIR) && !parkta(x, z) && kiyiUzakligi(x, z).d > 4 && !yolda(x, z, pay) && !evde(x, z) && Math.hypot(x - SEYIR.x, z - SEYIR.z) > SEYIR.r + pay && !icinde(x, z, kopru.alan);
  // Elektrik direkleri
  const direkler: N2[] = [];
  for (let s = D.hat.enYakin(276, -478).s; s < D.hat.boy - 20; s += 36) { const p = D.hat.yan(s, -(D.yari + 3.4)); if (!yolda(...p, 1)) direkler.push(p); }
  direkler.forEach(([x, z], i) => ekle('direk', x, z, 0, 7.8, { uc: direkler[i + 1] }));
  // Yamacın dik indiği yanlarda bariyer
  for (let s = 6; s < dag.hat.boy - 10; s += 4) for (const yan of [-1, 1]) {
    const o = yan * (dag.yari + 0.75), a = dag.hat.yan(s, o), b = dag.hat.yan(s + 4, o), y = zeminY(...a);
    const inis = Math.max(...[7, 12, 18].map((d) => (y - zeminY(...dag.hat.yan(s + 2, yan * (dag.yari + d)))) / d));
    if (inis < 0.17 || YENI.some((q) => q !== dag && q.kirsal && (q.hat.yakin(...a, q.yari + 2) || q.hat.yakin(...b, q.yari + 2))) || (Math.hypot(a[0] - SEYIR.x, a[1] - SEYIR.z) < SEYIR.r + 5)) continue;
    ekle('bariyer', a[0], a[1], 0, 1, { uc: b });
  }
  ekle('seyirTerasi', SEYIR.x, SEYIR.z);
  // Biçilmiş tarlada saman balyaları
  for (let i = 0, n = 0; i < 900 && n < 46; i++) { const x = 350 + r() * 420, z = -468 + r() * 130; if (z > yolZ(x) + 12 && bos(x, z, 4)) { ekle('balya', x, z, r() * 6.28); n++; } }
  const dik = (adet: number, pay: number, ara: number, kur: (x: number, z: number, yamac: boolean) => void) => { const k: N2[] = []; for (let i = 0; i < adet * 14 && k.length < adet; i++) { const x = 222 + r() * 720, z = -800 + r() * 480; if (!bos(x, z, pay) || k.some((q) => (q[0] - x) ** 2 + (q[1] - z) ** 2 < ara * ara)) continue; const yamac = z < yolZ(x) - 14; if (!yamac && x > 340 && r() > 0.28) continue; k.push([x, z]); kur(x, z, yamac); } };
  dik(170, 2.6, 10, (x, z, yamac) => ekle(!yamac && r() < 0.3 ? 'selvi' : 'agac', x, z, r() * 6.28, yamac ? 3 + r() * 1.7 : 4.6 + r() * 2));
  dik(520, 1.1, 3.4, (x, z) => ekle('cali', x, z, 0, 0.5 + r() * 0.9));
  dik(260, 1.4, 4, (x, z) => ekle('tas', x, z, r() * 6.28, 0.25 + r() * r() * 1.1));
  // Dağ yolunun başındaki ve sonundaki dik uyarı taşları
  for (let s = 40; s < dag.hat.boy - 30; s += 100) { const p = dag.hat.nokta(s), [x, z] = dag.hat.yan(s, dag.yari + 1.4); if (Math.hypot(x - SEYIR.x, z - SEYIR.z) > 16) ekle('kmTasi', x, z, Math.atan2(p.yx, p.yz)); }
}
