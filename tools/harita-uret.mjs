// OpenStreetMap verisinden (© OpenStreetMap contributors, ODbL) oyunun küçültülmüş haritasını üretir.
// Kullanım: node tools/harita-uret.mjs <roads.geojson ve nature.geojson klasörü>
// Sokak adları bilerek alınmaz: oyunda gerçek kişi adı kullanılmıyor.
import { readFileSync, writeFileSync } from 'node:fs';

const K = process.argv[2], OLCEK = 0.6, kx = 111320 * Math.cos((37.325 * Math.PI) / 180), kz = 110574;
const cevir = ([lon, lat]) => [((lon - 42.19) * kx + 20) * OLCEK - 3, (-(lat - 37.325) * kz + 235) * OLCEK - 125];
const oku = (ad) => JSON.parse(readFileSync(`${K}/${ad}.geojson`, 'utf8')).features;
const yollar = new Map(oku('roads').map((f) => [f.id.replace('way/', ''), f.geometry.coordinates.map(cevir)]));
const uz = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const enYakin = (l, p) => l.reduce((e, q, i) => (uz(q, p) < uz(l[e], p) ? i : e), 0);
/** Yolun a noktasından b noktasına kadar olan parçası. */
const parca = (id, a, b) => {
  const l = yollar.get(String(id));
  if (!a) return l;
  const i = enYakin(l, a), j = enYakin(l, b);
  return i <= j ? l.slice(i, j + 1) : l.slice(j, i + 1).reverse();
};
/** Biçimi bozmadan gereksiz noktaları atar (Ramer-Douglas-Peucker). */
function sadelestir(l, pay) {
  if (l.length < 3) return l;
  const [a, b] = [l[0], l.at(-1)], L = uz(a, b) || 1e-6;
  let en = 0, k = 0;
  for (let i = 1; i < l.length - 1; i++) {
    const t = Math.max(0, Math.min(1, ((l[i][0] - a[0]) * (b[0] - a[0]) + (l[i][1] - a[1]) * (b[1] - a[1])) / L ** 2));
    const d = uz(l[i], [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
    if (d > en) { en = d; k = i; }
  }
  return en < pay ? [a, b] : [...sadelestir(l.slice(0, k + 1), pay).slice(0, -1), ...sadelestir(l.slice(k), pay)];
}
const yuvarla = (l) => l.map((p) => p.map((v) => +v.toFixed(1)));
const birlestir = (...p) => p.reduce((s, l) => (s.length && uz(s.at(-1), l[0]) < 1 ? [...s, ...l.slice(1)] : [...s, ...l]), []);
const yol = (pay, ...p) => yuvarla(sadelestir(birlestir(...p), pay));

const anaBas = parca(94852356, [-98, -272], [-3, -131]);
const su = oku('nature').find((f) => f.id === 'relation/3091698').geometry;
const halka = (su.type === 'MultiPolygon' ? su.coordinates.flat() : su.coordinates)[0].map(cevir);
const dilim = (a, b) => { const i = enYakin(halka, a), j = enYakin(halka, b); return i <= j ? halka.slice(i, j + 1) : [...halka.slice(i), ...halka.slice(1, j + 1)]; };
const kuzeySol = halka.reduce((e, q) => (q[0] < 260 && q[1] < e[1] ? q : e), [0, 0]);

/** Bölünmüş caddenin iki şeridinin ortası. */
const ortasi = (a, b) => a.map((p) => { let e = [0, 0], d = Infinity; for (let i = 0; i + 1 < b.length; i++) { const [q, r] = [b[i], b[i + 1]], L = uz(q, r) || 1e-6, t = Math.max(0, Math.min(1, ((p[0] - q[0]) * (r[0] - q[0]) + (p[1] - q[1]) * (r[1] - q[1])) / L ** 2)), n = [q[0] + (r[0] - q[0]) * t, q[1] + (r[1] - q[1]) * t]; if (uz(n, p) < d) { d = uz(n, p); e = n; } } return [(p[0] + e[0]) / 2, (p[1] + e[1]) / 2]; });
const ters = (l) => [...l].reverse();

const harita = {
  kaynak: '© OpenStreetMap contributors (ODbL 1.0), 0.6 ölçek',
  yollar: {
    anaCadde: yol(0.5, anaBas, parca(69978280, [-3, -131], [192, -38])),
    carsiCadde: yol(0.5, parca(221161164, [-98, -272], [193, -156]), parca(220565723, [193, -156], [273, -3])),
    kemerSokak: yol(0.5, parca(342800162, [-21, -147], [56, -263])),
    araCadde: yol(0.5, parca(223422237, [155, -42], [193, -156])),
    guneyCadde: yol(0.5, parca(233955152, [192, -38], [190, -8]), parca(220565729, [190, -8], [273, -3])),
    bahceSokak: yol(0.5, parca(658727879, [89, -250], [149, -331])),
    buyukCarsi: yol(0.5, parca(1285494069, [-54, -201], [16, -276])),
    ortuluCarsi: yol(0.5, parca(1285494068, [-18, -224], [-51, -289])),
  },
  // 7. aşama: yeni mahalleler, eski şehrin güneyi ve kuzey köprüsü
  yeniYollar: {
    bulvar: yol(0.7, ters(ortasi(parca(94852332, [-41, 532], [-246, -460]), parca(94852272)))),
    kuzeyCadde: yol(0.7, parca(94852356, [-98, -272], [-222, -470])),
    kuzeyYolu: yol(0.7, ters(parca(94879050, [-82, -501], [-217, -488])), ters(parca(69978271)), ters(parca(69978282)), parca(1076123946).slice(0, 2).reverse(), parca(69978277), parca(925065320, [402, -472], [758, -435])),
    yeniCadde: yol(0.7, ters(parca(220575663, [-392, -140], [-263, -80])), parca(220575388, [-392, -140], [-445, 8]), parca(220575022, [-445, 8], [-301, 7])),
    parkSokak: yol(0.7, ters(parca(220691872))),
    surYolu: yol(0.7, parca(1094037216), parca(221161172, [-173, 27], [-115, 71]), parca(1040769984, [-115, 71], [-152, 211])),
    medreseYolu: yol(0.7, ters(parca(1040769984, [-68, 2], [-115, 71])), parca(223422191)),
    uluCamiYolu: yol(0.7, ters(parca(223422237, [56, 287], [155, -42]))),
    guneyYolu: yol(0.7, ters(parca(220566056)), ters(parca(220575182)), parca(220575141)),
  },
  patikalar: [
    yol(0.8, parca(1096192775)),
    yol(0.8, [[273, -194], [282, -176]], parca(1096771931, [282, -176], [422, 62])),
    yol(0.8, parca(1096771932)), yol(0.8, parca(1096771937)), yol(0.8, parca(1096771936)),
    yol(0.8, parca(1096771929)), yol(0.8, parca(1096192771)), yol(0.8, parca(1096192772)),
    yol(0.8, parca(1096771942, [241, -192], [250, -217])), yol(0.8, parca(1096771926, [306, -75], [371, 39])),
  ],
  solKiyi: yol(1.2, dilim(kuzeySol, [458, 89])),
  sagKiyi: yol(1.2, dilim([456, -195], [268, -415])),
  sagKiyiKuzey: yol(1.5, dilim([240, -430], [265, -900])),
  kopru: yol(0.5, parca(1490199564)),
};
writeFileSync('src/veri/harita.json', JSON.stringify(harita) + '\n');
for (const [k, v] of Object.entries(harita.yollar)) console.log(k, v.length, JSON.stringify(v));
for (const [k, v] of Object.entries(harita.yeniYollar)) console.log(k, v.length, JSON.stringify(v));
console.log('sag kuzey', JSON.stringify(harita.sagKiyiKuzey));
console.log('sol', harita.solKiyi.length, harita.solKiyi[0], harita.solKiyi.at(-1), 'sag', harita.sagKiyi.length, harita.sagKiyi[0], harita.sagKiyi.at(-1), harita.kopru);
harita.patikalar.forEach((p) => console.log(JSON.stringify(p)));
