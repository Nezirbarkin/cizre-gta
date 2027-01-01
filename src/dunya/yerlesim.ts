import { tohumlu } from '../cekirdek/matematik';
import { icinde, Hat, kutuCizgiUzakligi, KutuIzgarasi, kutuKoseleri, kutularKesisir, uzak2, type N2 } from './geo2';
import { AVLU_CITI, KALE_DUBALARI, KALE_PALMIYELERI } from './kale';
import { parklariDose } from './parkYerlesimi';
import { yeniBolgeleriEkle } from './yeniYerlesim';
import { BANEHANE_CITI, ESKI_MAHALLE, ESKI_PARK, ESKI_YARI, kiyiUzakligi, KOPRU, kuzeyKoprude, MEYDAN, parkta, MERKEZ_YOLLARI, SAG_KIYI, simgede, SOL_KIYI, TARLA, TEL_ORGU, YOLLAR, yolBul, type Yol, type YolAdi } from './harita';

export * from './yerlesimOrtak';
import { CADDE, CARSI, cepheBul, DERINLIK, kenarDuvarlari, kenarNoktalari, lotYap, SIVA, type DukkanAdi, type Duvar, type Esya, type EsyaTuru, type Kenar, type Lot, type LotTuru, type Yerlesim, type YolParcasi } from './yerlesimOrtak';

const ORTULU: DukkanAdi[] = ['baharat', 'kumas', 'bakirci', 'kuyumcu', 'ceyiz', 'hali', 'baharat', 'kuruyemis', 'giyim', 'ayakkabi', 'peynirci', 'terzi'];

interface Doku { secenek: LotTuru[]; en: [number, number]; kat: [number, number]; der: number[]; dukkan: DukkanAdi[] }
const dokuBul = (y: YolAdi, x: number, z: number): Doku => {
  const carsi = y === 'cevreCadde' && x < 66 && z < -236;
  if (y === 'buyukCarsi') return { secenek: ['dukkan'], en: [7, 12.5], kat: [2, 5], der: [9, 7, 5], dukkan: CARSI };
  if (y === 'ortuluCarsi') return { secenek: ['dukkan'], en: [3.8, 7.4], kat: [1, 2], der: [6, 4.4], dukkan: ORTULU };
  if (y === 'kemerSokak' || carsi) return { secenek: ['dukkan'], en: [7, 12], kat: [2, 4], der: [9, 7, 5], dukkan: carsi ? CARSI : CADDE };
  if (y === 'cevreCadde' && x < 176 && z > -236 && (x < 60 || z > -120)) return { secenek: ['dukkan', 'dukkan', 'ev'], en: [8.5, 13], kat: [2, 5], der: [9, 7, 5], dukkan: CADDE };
  if (y === 'bahceSokak') return { secenek: ['avlu', 'ev', 'tas', 'avlu'], en: [9.6, 11.6], kat: [2, 3], der: [9, 7], dukkan: CADDE };
  return { secenek: ['ev', 'avlu', 'ev', 'dukkan', 'tas'], en: [9.4, 12], kat: [2, 4], der: [9, 7, 5], dukkan: CADDE };
};

/** Eski mahalle sokağının elle seçilmiş arsaları. 'bas' yol parçasının başından metre uzaklığıdır. */
type ElLot = [LotTuru, number, number, number, number, (DukkanAdi | 'briket' | '')?];
const ESKI: Record<'sag' | 'sol', ElLot[][]> = {
  sag: [
    [['ev', 1, 11, 0xe9d6b4, 3], ['avlu', 12, 11, 0xe6dccb, 1], ['dukkan', 23.4, 9, 0xd9b48c, 2, 'firin'], ['tas', 32.8, 10, 0xffffff, 1]],
    [['avlu', 1.2, 11.5, 0xe4cdb0, 1, 'briket'], ['ev', 13, 9.5, 0xc9d3c8, 2], ['dukkan', 22.7, 6, 0xe8dcc6, 1, 'cay']],
    [['cayBahcesi', 1.6, 14.2, 0xe6dccb, 1], ['tas', 16.4, 10, 0xffffff, 1], ['avlu', 26.8, 11, 0xe9e0d0, 1]],
  ],
  sol: [
    [['avlu', 1, 11, 0xdfc7a6, 1], ['dukkan', 12.3, 9.4, 0xe6d9c0, 2, 'bakkal'], ['ev', 21.8, 10, 0xd7a58a, 3], ['avlu', 32, 10.6, 0xe8e2d4, 1, 'briket']],
    [['tas', 1.2, 9.6, 0xffffff, 1], ['avlu', 11, 11, 0xe2d2b6, 1], ['ev', 22.2, 7.2, 0xe9dcb9, 2]],
    [['dukkan', 0.6, 10.5, 0xcfc3ae, 1, 'tamir'], ['ev', 11.4, 10.4, 0xe7cfa6, 3], ['avlu', 22, 12, 0xe6dccb, 1]],
  ],
};


/** Bütün haritanın yerleşimini hesaplar. Hep aynı tohumla çalışır; her açılışta aynı şehir çıkar. */
export function yerlesimKur(): Yerlesim {
  const r = tohumlu(20261), lotlar: Lot[] = [], duvarlar: Duvar[] = [], esyalar: Esya[] = [], yolParcalari: YolParcasi[] = [];
  const secRenk = () => SIVA[Math.floor(r() * SIVA.length)];

  const eskiUclar = eskiMahalle(lotlar, duvarlar, r);

  // Boş arazinin iki yanındaki evler de bir "yol" kenarıymış gibi dizilir.
  const kenarlar: Kenar[] = [];
  for (const y of MERKEZ_YOLLARI) if (y.ad !== 'eskiMahalle' && y.ad !== 'toprakYol') for (const yan of [1, -1] as const) kenarlar.push({ hat: y.hat, yan, yari: y.yari + y.kaldirim, ad: y.ad, yol: y });
  kenarlar.sort((a, b) => Number(b.ad === 'buyukCarsi' || b.ad === 'ortuluCarsi') - Number(a.ad === 'buyukCarsi' || a.ad === 'ortuluCarsi'));
  kenarlar.push({ hat: new Hat([[-42, -62.2], [-42, -183]]), yan: -1, yari: 0, ad: 'bahceSokak' }, { hat: new Hat([[42, -62.2], [42, -95]]), yan: 1, yari: 0, ad: 'bahceSokak' });

  const uygun = (l: Lot): boolean => {
    if (lotlar.some((o) => Math.hypot(o.x - l.x, o.z - l.z) < 24 && kutularKesisir(o, l, 0.02))) return false;
    for (const y of MERKEZ_YOLLARI) if (y.hat.kutuYakin(l, y.yari + y.kaldirim - 0.06)) return false;
    if (kutuCizgiUzakligi(l, [[MEYDAN.x, MEYDAN.z], [MEYDAN.x + 0.01, MEYDAN.z]]) < MEYDAN.r - 0.2) return false;
    const k = [...kutuKoseleri(l), [l.x, l.z] as N2];
    return !k.some(([x, z]) => (x > 88 && icinde(x, z, ESKI_PARK)) || icinde(x + (l.x - x) * 0.02, z + (l.z - z) * 0.02, TARLA) || (x > 95 && kiyiUzakligi(x, z).d < 12) || (z > -60 && Math.abs(x) < 17) || z > 58);
  };
  const dene = (k: (typeof kenarlar)[number], s: number, en: number, der: number, tur: LotTuru, kat: number): Lot | null => {
    const { ox, oz, nx, nz, l } = cepheBul(k, s, en);
    const yeni = lotYap(tur, ox, oz, nx, nz, l - 0.04, der, kat, secRenk(), Math.floor(r() * 1e6));
    return uygun(yeni) ? yeni : null;
  };
  const dukkanSec = (l: Lot, liste: DukkanAdi[]) => {
    const n = l.en > 8.2 ? 2 : 1;
    for (let i = 0; i < n; i++) {
      let d: DukkanAdi;
      do d = liste[Math.floor(r() * liste.length)]; while (l.dukkanlar.includes(d) || lotlar.slice(-2).some((o) => o.dukkanlar.includes(d)));
      l.dukkanlar.push(d);
    }
  };

  for (const k of kenarlar) {
    let s = 0;
    while (s < k.hat.boy - 3) {
      const p = k.hat.nokta(s), D = dokuBul(k.ad, p.x, p.z), tur = D.secenek[Math.floor(r() * D.secenek.length)];
      const en = Math.min(k.hat.boy - s, D.en[0] + r() * (D.en[1] - D.en[0])), kat = D.kat[0] + Math.floor(r() * (D.kat[1] - D.kat[0] + 1));
      let l: Lot | null = null;
      if (en >= 3.6) {
        const sabit = DERINLIK[tur];
        if (sabit && en >= 9.4) l = dene(k, s, en, sabit, tur, 1);
        const yedek: LotTuru = tur === 'dukkan' || D.secenek[0] === 'dukkan' ? 'dukkan' : 'ev';
        for (const der of D.der) { if (l) break; if (!sabit || yedek !== tur) l = dene(k, s, en, der, sabit ? yedek : tur, kat); }
        // Dar köşelerde daha küçük yapı
        for (const [e, d] of [[en * 0.7, 6], [en * 0.5, 4.4]]) if (!l && e > 3.6) l = dene(k, s, e, d, yedek, Math.min(kat, 2));
      }
      if (!l) { s += 0.5; continue; }
      if (l.tur === 'dukkan') dukkanSec(l, D.dukkan);
      if (l.tur === 'avlu' && r() > 0.6) l.mal = 'briket';
      lotlar.push(l);
      s += l.en + 0.04;
    }
  }

  for (const k of kenarlar) kenarDuvarlari(kenarNoktalari(k), k.yol, lotlar, duvarlar, r, MERKEZ_YOLLARI);
  // Meydanın çevresi
  const M = Math.ceil((MEYDAN.r * 6.283) / 0.5);
  kenarDuvarlari(Array.from({ length: M + 1 }, (_, i) => { const a = (i / M) * Math.PI * 2, nx = Math.cos(a), nz = Math.sin(a); return { x: MEYDAN.x + nx * MEYDAN.r, z: MEYDAN.z + nz * MEYDAN.r, nx, nz }; }), undefined, lotlar, duvarlar, r, MERKEZ_YOLLARI);

  YOLLAR.forEach((y, i) => { const n = Math.max(1, Math.round(y.hat.boy / 3)); for (let j = 0; j < n; j++) yolParcalari.push({ yol: i, s0: (j * y.hat.boy) / n, s1: ((j + 1) * y.hat.boy) / n }); });
  sokakEsyasi(esyalar, r);
  carsiEsyasi(esyalar, r);
  kiyiEsyasi(esyalar, r);
  tarlaEsyasi(esyalar, r);
  const T = (a: N2, b: N2, tip: Duvar['tip'] = 'tas') => duvarlar.push({ a, b, tip, renk: 0xffffff });
  // Parkın köşesindeki özel arsanın duvarı
  T([278.6, -24], [299, -24.3]); T([299, -24.3], [297.6, -9.4]);
  // Kale avlusunun demirli alçak duvarı; Banehane'de spor sahalarının önündeki çit; parkların açık araziye bakan tel örgüsü
  for (const [a, b] of AVLU_CITI) T(a, b, 'park');
  for (const [l, tip] of [...BANEHANE_CITI.map((l) => [l, 'park'] as const), ...TEL_ORGU.map((l) => [l, 'tel'] as const)]) {
    const cit = new Hat(l), n = Math.round(cit.boy / (tip === 'tel' ? 4 : 8));
    for (let i = 0; i < n; i++) { const a = cit.nokta((i * cit.boy) / n), b = cit.nokta(((i + 1) * cit.boy) / n); T([a.x, a.z], [b.x, b.z], tip); }
  }
  // Denizli Sokağı'nın ucu ile Cudi Parkı arasındaki boş araziye geçilmesin
  T([421.5, 86], [430, 82.6]); T([430, 82.6], [432.3, 100.5]);
  // Eski mahalleden tarlaya çıkış: son evlerin köşesinden tarla duvarına
  const [solUc, sagUc] = eskiUclar;
  T([-42.6, -62.1], [-20, -63.4]); T([-20, -63.4], solUc); T(sagUc, [16, -63.4]); T([16, -63.4], [42.6, -62.1]);
  // Güney ucundaki taş kemerli geçit
  for (const s of [-1, 1]) T([s * 3.05, 50.8], [s * 3.05, 52.2], 'avlu');
  yeniBolgeleriEkle(lotlar, duvarlar, esyalar, kenarlar);
  parklariDose(esyalar, duvarlar);
  acikYanlar(lotlar);
  esyalar.push({ tur: 'kapi', x: 0, z: 52.2, yon: 0, boy: 1, tohum: 1 });
  return { lotlar, duvarlar, esyalar, yolParcalari };
}

/** Dönen değer: sol ve sağ sıranın kuzeydeki son köşesi. */
function eskiMahalle(lotlar: Lot[], duvarlar: Duvar[], r: () => number): [N2, N2] {
  const son = {} as Record<'sag' | 'sol', N2>;
  for (const taraf of ['sag', 'sol'] as const) {
    const isaret = taraf === 'sag' ? 1 : -1, uclar: [N2, N2][] = [];
    ESKI[taraf].forEach((liste, p) => {
      const a = ESKI_MAHALLE[p], b = ESKI_MAHALLE[p + 1], l = uzak2(a, b), yx = (b[0] - a[0]) / l, yz = (b[1] - a[1]) / l, nx = -yz * isaret, nz = yx * isaret;
      for (const [tur, bas, en, renk, kat, ek] of liste) {
        const t = bas + en / 2, lot = lotYap(tur, a[0] + yx * t + nx * ESKI_YARI, a[1] + yz * t + nz * ESKI_YARI, nx, nz, en, ek === 'cay' ? 6 : DERINLIK[tur] ?? 9, kat, renk, Math.floor(r() * 1e6));
        if (ek === 'briket') lot.mal = 'briket';
        else if (ek) lot.dukkanlar = [ek];
        lotlar.push(lot);
        uclar.push([[lot.ox - (yx * en) / 2, lot.oz - (yz * en) / 2], [lot.ox + (yx * en) / 2, lot.oz + (yz * en) / 2]]);
      }
    });
    for (let i = 0; i + 1 < uclar.length; i++) { const d = uzak2(uclar[i][1], uclar[i + 1][0]); if (d > 0.06 && d < 9) duvarlar.push({ a: uclar[i][1], b: uclar[i + 1][0], tip: 'avlu', renk: 0xd8c6a8 }); }
    son[taraf] = uclar[uclar.length - 1][1];
  }
  return [son.sol, son.sag];
}


/** Her arsanın hangi yanının açıkta kaldığını ve arkadaki boşluğa bakan yan aralıklarını bulur. */
function acikYanlar(lotlar: Lot[]): void {
  const izgara = new KutuIzgarasi(lotlar), lotta = (l: Lot, x: number, z: number) => izgara.yakin(x, z).some((o) => o !== l && Math.abs((x - o.x) * o.cx + (z - o.z) * o.cz) < o.hx && Math.abs(-(x - o.x) * o.cz + (z - o.z) * o.cx) < o.hz);
  for (const l of lotlar) for (const [i, s] of [[0, -1], [1, 1]] as const) {
    const x = l.x + l.cx * s * (l.hx + 0.7), z = l.z + l.cz * s * (l.hx + 0.7);
    l.acik[i] = !lotta(l, x, z);
    const n = Math.ceil(l.der), px = (d: number) => l.ox + (l.nx * d) + l.cx * s * (l.hx + 0.35), pz = (d: number) => l.oz + (l.nz * d) + l.cz * s * (l.hx + 0.35);
    for (let j = 0, bas = -1; j <= n; j++) {
      const d = ((j + 0.5) * l.der) / n, bos = j < n && !lotta(l, px(d), pz(d)) && !YOLLAR.some((y) => y.hat.yakin(px(d), pz(d), y.yari + 1.2)) && !simgede(px(d), pz(d));
      if (bos && bas < 0) bas = j;
      if (!bos && bas >= 0) { l.bosluk.push([s, (bas * l.der) / n, (j * l.der) / n]); bas = -1; }
    }
  }
}

const yolDisi = (x: number, z: number, haric: Yol | null, pay: number) => !MERKEZ_YOLLARI.some((y) => y !== haric && y.hat.yakin(x, z, y.yari + pay));

function sokakEsyasi(E: Esya[], r: () => number): void {
  const ekle = (tur: EsyaTuru, x: number, z: number, yon: number, boy = 1) => E.push({ tur, x, z, yon, boy, tohum: Math.floor(r() * 1e6) });
  for (const y of MERKEZ_YOLLARI) {
    if (!y.kaldirim) continue;
    const aralik = y.ad === 'bahceSokak' ? 21 : 26;
    for (let s = 7, i = 0; s < y.hat.boy - 4; s += aralik / 2, i++) {
      const yan = i % 2 ? 1 : -1, [x, z] = y.hat.yan(s, yan * (y.yari + 0.45)), p = y.hat.nokta(s), yon = Math.atan2(p.yx, p.yz);
      if (yolDisi(x, z, y, y === yolBul('buyukCarsi') ? 1 : 2.6) && !y.hat.yakin(x, z, y.yari + 0.2)) ekle('lamba', x, z, yon + (yan > 0 ? Math.PI / 2 : -Math.PI / 2));
    }
    if (y.ad === 'cevreCadde') for (let s = 13; s < y.hat.boy - 6; s += 13) for (const yan of [1, -1]) {
      const [x, z] = y.hat.yan(s + yan * 3, yan * (y.yari + 0.75)), [ix, iz] = y.hat.yan(s + yan * 3, yan * (y.yari + 5));
      if (parkta(ix, iz) || r() < 0.3 || !yolDisi(x, z, y, 3.4)) continue;
      ekle('agac', x, z, r() * 6.28, 4.6 + r() * 1.2);
    }
    for (let s = 19; s < y.hat.boy; s += 47) { const [x, z] = y.hat.yan(s, y.yari + 0.5); if (yolDisi(x, z, y, 2.4)) ekle('cop', x, z, r() * 6.28); }
  }
  // Eski mahallenin elektrik direkleri
  const yer: N2[] = [[2.55, 50], [2.55, 33], [2.55, 17], [2.2, 3], [-1.6, -13], [-4.2, -27], [-3.2, -44], [-1.4, -61]];
  yer.forEach((p, i) => E.push({ tur: 'direk', x: p[0], z: p[1], yon: 0, boy: 7.8, tohum: i, uc: yer[i + 1] }));
}

const CEVRE_YARI = yolBul('cevreCadde').yari;

function carsiEsyasi(E: Esya[], r: () => number): void {
  const ekle = (tur: EsyaTuru, x: number, z: number, yon: number, boy = 1, uc?: N2) => E.push({ tur, x, z, yon, boy, tohum: Math.floor(r() * 1e6), uc });
  const B = yolBul('buyukCarsi'), O = yolBul('ortuluCarsi'), meydanda = (x: number, z: number, p = 1) => Math.hypot(x - MEYDAN.x, z - MEYDAN.z) < MEYDAN.r + p;
  ekle('cesme', MEYDAN.x, MEYDAN.z, 0);
  for (let i = 0; i < 6; i++) { const a = (i / 6) * 6.283 + 0.35, x = MEYDAN.x + Math.cos(a) * 7.2, z = MEYDAN.z + Math.sin(a) * 7.2; if (i % 2) ekle('saksiAgac', x, z, a, 5.6); else ekle('bank', x, z, -a - Math.PI / 2); }
  // Meydanı akşam aydınlatan üç fener
  for (let k = 0; k < 3; k++) { const a = 0.874 + k * 2.094; E.push({ tur: 'susluLamba', x: MEYDAN.x + Math.cos(a) * 7.2, z: MEYDAN.z + Math.sin(a) * 7.2, yon: -a, boy: 1, tohum: 71 + k }); }
  let i = 0;
  for (let s = 9; s < B.hat.boy - 7; s += 6.6, i++) {
    const p = B.hat.nokta(s), yon = Math.atan2(p.yx, p.yz), yan = (i % 2 ? 1 : -1) * 0.7, [x, z] = B.hat.yan(s, yan);
    if (meydanda(x, z, 2)) continue;
    if (i % 3 === 0) ekle('saksiAgac', x, z, yon, 5.4 + r());
    else if (i % 3 === 1) ekle('masa', x, z, yon + r() * 0.4);
    else ekle(r() > 0.35 ? 'seyyar' : 'bank', x, z, yon + (r() > 0.5 ? 0 : Math.PI));
  }
  for (let s = 6; s < B.hat.boy - 4; s += 11) { const a = B.hat.yan(s, 5.3), b = B.hat.yan(s + 3, -5.3); if (!meydanda(a[0], a[1], 0) && !meydanda(b[0], b[1], 0)) ekle('bayrak', a[0], a[1], 0, 6.2 + r(), b); }
  for (let s = 10.5; s < O.hat.boy - 1.6; s += 3.1) { const p = O.hat.nokta(s); ekle('ortu', p.x, p.z, Math.atan2(p.yx, p.yz), 3.9); }
  for (const [y, son] of [[B, 0], [B, B.hat.boy], [O, O.hat.boy]] as const) { const p = y.hat.nokta(son); ekle('zebra', p.x, p.z, Math.atan2(p.yx, p.yz), CEVRE_YARI); }
  // Araç girmesin diye çarşı ağızlarına dubalar
  for (const [y, uclar] of [[B, [6.6, B.hat.boy - 6]], [O, [O.hat.boy - 6]]] as const) for (const s of uclar) for (let k = -y.yari + 0.5; k <= y.yari - 0.4; k += 1.25) { const [x, z] = y.hat.yan(s, k); if (!MERKEZ_YOLLARI.some((o) => o.arac && o.hat.yakin(x, z, o.yari))) ekle('duba', x, z, 0); }
}

/** Kale çevresinin palmiyeleri, köprü ve kale rampasının dubaları, nehir kenarının taşları, kamışları ve kayıkları. */
function kiyiEsyasi(E: Esya[], r: () => number): void {
  const ekle = (tur: EsyaTuru, x: number, z: number, yon: number, boy = 1) => E.push({ tur, x, z, yon, boy, tohum: Math.floor(r() * 1e6) });
  const koprude = (x: number, z: number) => KOPRU.hat.yakin(x, z, 6) || (KOPRU.hat.yakin(x, z, 14) && Math.abs(kiyiUzakligi(x, z).d) < 14);
  for (const [x, z] of KALE_PALMIYELERI) ekle('palmiye', x, z, r() * 6.28, 6.4 + r());
  for (const [x, z] of KALE_DUBALARI) ekle('duba', x, z, 0);
  ekle('duba', 147.3, -253.95, 0);
  const sx = Math.sin(ISKELE.yon), sz = Math.cos(ISKELE.yon), iskeleHatti = new Hat([[ISKELE.x, ISKELE.z], [ISKELE.x + sx * ISKELE.boy, ISKELE.z + sz * ISKELE.boy]]);
  for (const [kiyi, adet] of [[SOL_KIYI, 3], [SAG_KIYI, 2]] as const) {
    const h = new Hat(kiyi.filter((p) => p[1] > (kiyi === SAG_KIYI ? -474 : -636) && p[1] < (kiyi === SAG_KIYI ? 18 : 76)));
    for (let s = 0; s < h.boy; s += 2.3) for (let k = 0; k < adet; k++) {
      const [x, z] = h.yan(s + r() * 2, (r() - 0.45) * 5);
      if (iskeleHatti.yakin(x, z, 3) || koprude(x, z) || kuzeyKoprude(x, z)) continue;
      ekle(r() > 0.3 ? 'tas' : 'kamis', x, z, r() * 6.28, 0.25 + r() * r() * 0.75);
    }
  }
  for (const [s, t] of [[0.5, 0], [KOPRU.hat.boy - 0.5, 1]]) for (const k of [-2.5, -1.25, 0, 1.25, 2.5]) { const [x, z] = KOPRU.hat.yan(s, k); ekle('duba', x, z, t); }
  // Kayıklar iskelenin iki yanına bağlı, biri açıkta demirli
  ekle('iskele', ISKELE.x, ISKELE.z, ISKELE.yon);
  for (const [yan, ileri, don] of [[-2.25, 21, 0.05], [2.3, 17.5, 3.1], [9, 24, 2.2]]) ekle('kayik', ISKELE.x + sx * ileri + sz * yan, ISKELE.z + sz * ileri - sx * yan, ISKELE.yon + don);
}
/** Marina gibi içeri giren küçük koydaki ahşap iskele. */
export const ISKELE = { x: 266, z: -247, yon: Math.atan2(1, -0.1), boy: 26.7, /** Tahtaların üstü */ y: -1.59 };

function tarlaEsyasi(E: Esya[], r: () => number): void {
  const ekle = (tur: EsyaTuru, x: number, z: number, boy: number) => E.push({ tur, x, z, yon: r() * 6.28, boy, tohum: Math.floor(r() * 1e6) });
  const bos = (x: number, z: number, p: number) => icinde(x, z, TARLA) && yolDisi(x, z, null, p + 1.5);
  for (let i = 0; i < 130; i++) { const x = -41 + r() * 82, z = -64 - r() * 105; if (bos(x, z, 1.8)) ekle('cali', x, z, 0.4 + r() * 0.75); }
  for (const [x, z, h] of [[-25, -76, 5], [24, -82, 5.6], [-33, -128, 6], [31, -70, 4.8]] as const) ekle('agac', x, z, h);
  for (let i = 0; i < 34; i++) { const x = -40 + r() * 80, z = -66 - r() * 100; if (bos(x, z, 3.4)) ekle('tas', x, z, 0.2 + r() * 0.5); }
  ekle('moloz', -28, -104, 1);
}
