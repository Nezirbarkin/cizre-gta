import type { N2 } from './geo2';
import { KAVSAKLAR, KUZEY_KOPRU, MEYDAN, PATIKALAR, YOLLAR, duzYolY, duzY, type Patika, type Yol } from './harita';
import type { YolParcasi } from './yerlesim';
import type { MalzemeAdi, V3, Yigin } from './yigin';

const YOL_MALZEME: Record<Yol['yuzey'], [MalzemeAdi, number]> = { asfalt: ['asfalt', 0xffffff], parke: ['parke', 0xffffff], carsi: ['carsi', 0xffffff], toprak: ['beton', 0xcdb08a] };
const K = 0.13, CIZGI = 0xcfccc2;
type Yukseklik = number | ((x: number, z: number) => number);

/** İki uzaklık arasında, yolu izleyen yatay şerit. */
function serit(Y: Yigin, y: Yol['hat'], s0: number, s1: number, a: number, b: number, h: Yukseklik, mal: MalzemeAdi, renk: number): void {
  const yuk = (p: N2): V3 => [p[0], typeof h === 'number' ? h : h(p[0], p[1]), p[1]];
  Y.dortgen(mal, [yuk(y.yan(s0, b)), yuk(y.yan(s1, b)), yuk(y.yan(s1, a)), yuk(y.yan(s0, a))], { renk, seviye: 'hep' });
}

/** Tepelerde yol zemini izlesin diye şerit enine ve boyuna bölünür. */
function egriSerit(Y: Yigin, y: Yol['hat'], s0: number, s1: number, a: number, b: number, h: Yukseklik, mal: MalzemeAdi, renk: number): void {
  const n = Math.max(1, Math.ceil((s1 - s0) / 1.6)), m = Math.max(1, Math.ceil((b - a) / 2));
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) serit(Y, y, s0 + ((s1 - s0) * i) / n, s0 + ((s1 - s0) * (i + 1)) / n, a + ((b - a) * j) / m, a + ((b - a) * (j + 1)) / m, h, mal, renk);
}

const kavsakta = (y: Yol, x: number, z: number, pay: number) => YOLLAR.some((o) => o !== y && o.hat.yakin(x, z, o.yari + pay)) || KAVSAKLAR.some((k) => Math.hypot(x - k.x, z - k.z) < k.r + pay);
/** Refüjün, dönüşler için açık bırakıldığı yerler. */
const refujAcik = (y: Yol, x: number, z: number) => YOLLAR.some((o) => o !== y && o.hat.yakin(x, z, o.yari + 7.5)) || KAVSAKLAR.some((k) => Math.hypot(x - k.x, z - k.z) < k.r + 3);

export function yolKur(Y: Yigin, p: YolParcasi): void {
  const y = YOLLAR[p.yol], [mal, renk] = YOL_MALZEME[y.yuzey], h = y.hat;
  let { s0, s1 } = p;
  if (y.kirsal) {
    if (y.ad === 'sehirDisi') { if (s0 < KUZEY_KOPRU.s0) s1 = Math.min(s1, KUZEY_KOPRU.s0); else if (s1 > KUZEY_KOPRU.s1) s0 = Math.max(s0, KUZEY_KOPRU.s1); else return; }
    if (s1 - s0 > 0.01) kirYolu(Y, y, s0, s1);
    return;
  }
  // Kavşakta öncelikli yolun altında tamamen kalan dilimler çizilmez; kalanı birkaç milimetre alçaktır.
  const ortu = YOLLAR.some((o) => o.kat < y.kat && [h.yan(s0, y.yari), h.yan(s1, y.yari), h.yan(s0, -y.yari), h.yan(s1, -y.yari)].every(([x, z]) => o.hat.yakin(x, z, o.yari - 0.2)));
  const genis = y.yari + (y.kaldirim ? 0 : y.yuzey === 'toprak' ? 0 : y.ad === 'eskiMahalle' || y.ad === 'kapiSokak' ? 0.8 : 0.5), taban = -0.004 * y.kat;
  if (!ortu) serit(Y, h, s0, s1, -genis, genis, taban, mal, renk);
  if (y.ad === 'eskiMahalle') { serit(Y, h, s0, s1, -0.17, 0.17, 0.02, 'beton', 0x9b948a); for (const k of [-0.2, 0.2]) serit(Y, h, s0, s1, k - 0.035, k + 0.035, 0.026, 'beton', 0xc9c2b6); return; }
  if (y.yuzey === 'asfalt') {
    const m = h.nokta((s0 + s1) / 2), acik = !kavsakta(y, m.x, m.z, 2);
    if (acik && Math.round(s0 / (s1 - s0)) % 2 === 0) for (const k of y.refuj ? [-1, 1].map((s) => (s * (y.yari + y.refuj)) / 2) : [0]) serit(Y, h, s0, s0 + 1.6, k - 0.07, k + 0.07, 0.012, 'plastik', CIZGI);
  }
  if (y.refuj) refujKur(Y, y, s0, s1);
  if (!y.kaldirim) return;
  // Kaldırım: kavşak ağızlarında kesilir
  const n = Math.max(1, Math.round((s1 - s0) / 0.75));
  for (const yan of [-1, 1]) {
    const acik = (a: number, b: number) => ![h.yan(a, yan * y.yari), h.yan(b, yan * y.yari), h.yan((a + b) / 2, yan * (y.yari + y.kaldirim))].some(([x, z]) => kavsakta(y, x, z, 0));
    kaldirimSerit(Y, h, s0, s1, n, acik, (a, b) => {
      const [d1, d2] = [yan * (y.yari + 0.16), yan * (y.yari + y.kaldirim + 0.4)];
      serit(Y, h, a, b, Math.min(d1, d2), Math.max(d1, d2), K, 'parke', 0xf0e2d2);
      bordur(Y, h, a, b, yan * y.yari, yan);
    }, yan * (y.yari + y.kaldirim / 2 + 0.1), y.kaldirim + 0.2);
  }
}

/** Kaldırım ya da refüj dilimlerini gezer; bitişik dilimlere tek fizik kutusu koyar. */
function kaldirimSerit(Y: Yigin, h: Yol['hat'], s0: number, s1: number, n: number, acik: (a: number, b: number) => boolean, ciz: (a: number, b: number) => void, orta: number, en: number): void {
  let bas = -1;
  for (let i = 0; i <= n; i++) {
    const a = s0 + ((s1 - s0) * i) / n, b = s0 + ((s1 - s0) * (i + 1)) / n, var_ = i < n && acik(a, b);
    if (var_) { ciz(a, b); if (bas < 0) bas = a; }
    if ((!var_ || i === n) && bas >= 0) {
      const p0 = h.yan(bas, orta), p1 = h.yan(Math.min(a, s1), orta), dx = p1[0] - p0[0], dz = p1[1] - p0[1];
      Y.engel([(p0[0] + p1[0]) / 2, K / 2 - 0.1, (p0[1] + p1[1]) / 2], [en, K + 0.2, Math.hypot(dx, dz) + 0.06], [0, Math.atan2(dx, dz), 0]);
      bas = -1;
    }
  }
}

/** Kenar taşı: üst yüzü yolun dışına, dik yüzü yola bakar. yan: yolun hangi yanında olduğu. */
function bordur(Y: Yigin, h: Yol['hat'], a: number, b: number, o: number, yan: number): void {
  const [k1, k2] = [o, o + yan * 0.18];
  serit(Y, h, a, b, Math.min(k1, k2), Math.max(k1, k2), K + 0.004, 'beton', 0xd4ccbd);
  const p0 = h.yan(a, o), p1 = h.yan(b, o), [A, B] = yan > 0 ? [p1, p0] : [p0, p1];
  Y.dortgen('beton', [[A[0], -0.03, A[1]], [B[0], -0.03, B[1]], [B[0], K + 0.004, B[1]], [A[0], K + 0.004, A[1]]], { renk: 0xb9b1a2, seviye: 'orta' });
}

/** Bulvarın çimli orta refüjü. */
function refujKur(Y: Yigin, y: Yol, s0: number, s1: number): void {
  const h = y.hat, r = y.refuj;
  kaldirimSerit(Y, h, s0, s1, 2, (a, b) => { const m = h.nokta((a + b) / 2); return !refujAcik(y, m.x, m.z); }, (a, b) => {
    serit(Y, h, a, b, -r + 0.16, r - 0.16, K - 0.01, 'cimen', 0xffffff);
    for (const s of [-1, 1]) bordur(Y, h, a, b, s * r, -s);
    // Refüjün açıldığı yerdeki uç yüzü
    for (const [u, d, q] of [[a, a - 0.75, -1], [b, b + 0.75, 1]] as const) { const m = h.nokta(d); if (refujAcik(y, m.x, m.z)) { const [A, B] = q < 0 ? [h.yan(u, r), h.yan(u, -r)] : [h.yan(u, -r), h.yan(u, r)]; Y.dortgen('beton', [[A[0], -0.03, A[1]], [B[0], -0.03, B[1]], [B[0], K, B[1]], [A[0], K, A[1]]], { renk: 0xb9b1a2, seviye: 'orta' }); } }
  }, 0, r * 2);
}

/** Şehir dışı yolu: zeminin eğimini izler; asfaltta kenar çizgileri ve çakıl banket, toprakta tekerlek izleri olur. */
function kirYolu(Y: Yigin, y: Yol, s0: number, s1: number): void {
  const h = y.hat, w = y.yari, taban = (k: number) => (x: number, z: number) => duzYolY(x, z) + 0.024 - 0.004 * y.kat + k, orta = h.nokta((s0 + s1) / 2);
  const ortu = YOLLAR.some((o) => o.kat < y.kat && [h.yan(s0, w), h.yan(s1, w), h.yan(s0, -w), h.yan(s1, -w)].every(([x, z]) => o.hat.yakin(x, z, o.yari - 0.2)));
  if (ortu) return;
  const kavsak = kavsakta(y, orta.x, orta.z, 1.5);
  if (y.yuzey === 'toprak') {
    egriSerit(Y, h, s0, s1, -w, w, taban(0), 'toprak', 0xf2d9b0);
    for (const k of [-0.85, 0.85]) egriSerit(Y, h, s0, s1, k - 0.28, k + 0.28, taban(0.008), 'toprak', 0xc9a67c);
    return;
  }
  egriSerit(Y, h, s0, s1, -w, w, taban(0), 'asfalt', 0xffffff);
  for (const s of [-1, 1]) { const [a, b] = [s * w, s * (w + 0.8)]; egriSerit(Y, h, s0, s1, Math.min(a, b), Math.max(a, b), taban(-0.012), 'toprak', 0xd8c6a6); }
  if (kavsak || w < 3.3) return;
  if (Math.round(s0 / (s1 - s0)) % 2 === 0) egriSerit(Y, h, s0, s0 + 1.8, -0.07, 0.07, taban(0.014), 'plastik', CIZGI);
  for (const s of [-1, 1]) egriSerit(Y, h, s0, s1, s * (w - 0.3) - 0.06, s * (w - 0.3) + 0.06, taban(0.014), 'plastik', CIZGI);
}

/** Park yolu: geniş beton gezi yolu, gri taş rıhtım, beyaz taşla yay deseni verilmiş arnavut kaldırımı ya da ince beton yol. */
const PATIKA: Record<Patika['tur'], { mal: MalzemeAdi; renk: number; kenar: number }> = { ana: { mal: 'beton', renk: 0xf0e9dc, kenar: 0xd8d0c0 }, tas: { mal: 'parke', renk: 0xc9cfd6, kenar: 0xa9adb0 }, arnavut: { mal: 'bazalt', renk: 0xffffff, kenar: 0xe9e2d2 }, beton: { mal: 'beton', renk: 0xe2d8c6, kenar: 0xc9c1b1 } };
export function patikaKur(Y: Yigin, i: number, s0: number, s1: number): void {
  const p = PATIKALAR[i], w = p.en / 2, T = PATIKA[p.tur], yuk = (x: number, z: number) => duzY(x, z) + 0.03 + p.kat * 0.005;
  serit(Y, p.hat, s0, s1, -w, w, yuk, T.mal, T.renk);
  for (const s of [-1, 1]) serit(Y, p.hat, s0, s1, s * w - 0.09, s * w + 0.09, (x, z) => yuk(x, z) + 0.03, 'beton', T.kenar);
  if (p.tur !== 'arnavut' || p.en < 2) return;
  // Beyaz taş dizileri: yol boyunca birbirine yaslanan yaylar
  const l = s1 - s0, u = w - 0.35, n = 5, P = (t: number, d: number): V3 => { const [x, z] = p.hat.yan(s0 + l * (0.08 + 0.72 * Math.sin(t * Math.PI)) + d, -u + 2 * u * t); return [x, yuk(x, z) + 0.012, z]; };
  for (let j = 0; j < n; j++) Y.dortgen('kumtasi', [P(j / n, 0), P((j + 1) / n, 0), P((j + 1) / n, 0.13), P(j / n, 0.13)].reverse() as unknown as [V3, V3, V3, V3], { renk: 0xf6f0e2, seviye: 'orta' });
}

/** Yolların geniş açıyla birleştiği yerde aradaki boşluğu dolduran asfalt. */
export function kavsakKur(Y: Yigin, { x, z, r, parke }: (typeof KAVSAKLAR)[number]): void {
  const n = 28;
  for (let i = 0; i < n; i++) { const P = (q: number, R: number): V3 => [x + Math.cos(q) * R, -0.016, z + Math.sin(q) * R], a = (i / n) * Math.PI * 2, b = ((i + 1) / n) * Math.PI * 2; Y.dortgen(parke ? 'parke' : 'asfalt', [P(b, 0.01), P(b, r), P(a, r), P(a, 0.01)], { seviye: 'hep' }); }
}

/** Çarşı sokaklarının birleştiği yuvarlak meydan döşemesi. */
export function meydanKur(Y: Yigin): void {
  const { x, z, r } = MEYDAN, n = 40;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2, b = ((i + 1) / n) * Math.PI * 2, P = (q: number, R: number, h: number): V3 => [x + Math.cos(q) * R, h, z + Math.sin(q) * R];
    Y.dortgen('carsi', [P(b, 0.01, -0.02), P(b, r + 0.6, -0.02), P(a, r + 0.6, -0.02), P(a, 0.01, -0.02)], { seviye: 'hep' });
    Y.dortgen('kumtasi', [P(b, 5.1, 0.008), P(b, 5.5, 0.008), P(a, 5.5, 0.008), P(a, 5.1, 0.008)], { seviye: 'orta', renk: 0xe8d7b4 });
  }
}
