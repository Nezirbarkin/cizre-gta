import veri from '../veri/yaya.json';
import { Hat, uzak2, type N2 } from '../dunya/geo2';
import { KOPRU, KUZEY_KOPRU, kuzeyKoprude, PATIKALAR, YOLLAR, yolBul, zeminY } from '../dunya/harita';

/** Yayaların yürüdüğü çizgi: kaldırım, çarşı sokağı, park yolu, yaya geçidi ya da köprü. */
export interface YayaHatti {
  tur: keyof typeof veri.agirlik;
  dongu: boolean;
  boy: number;
  /** Sınır kutusu: x0, z0, x1, z1 */
  kutu: [number, number, number, number];
  /** Her metrede bir: yer, ilerleme yönü, basılan yükseklik ve taşıt yolunda mı bilgisi. */
  x: Float32Array; z: Float32Array; yx: Float32Array; yz: Float32Array; y: Float32Array; yolda: Uint8Array;
  adim: number;
  /** Çizginin ortasından iki yana gidilebilecek pay. */
  en: number;
  /** Başka çizgilere geçilen yerler. */
  baglar: { s: number; hat: number; s2: number }[];
  /** Köprü gibi, doluluk haritasının bilmediği yükseklikteki yol. */
  yuksekte: boolean;
}

const KALDIRIM_Y = 0.13, KOPRU_KALDIRIMI = 0.18, BAG = 4.5;
const TASIT = YOLLAR.filter((y) => y.kaldirim > 0);
/** Nokta bir taşıt yolunun içinde mi? */
export const tasitYolunda = (x: number, z: number, pay = 0): boolean => TASIT.some((y) => y.hat.yakin(x, z, y.yari + pay));

/** Nokta şehir dışındaki ana yolun üstünde mi? */
const kirYolunda = (x: number, z: number): boolean => KUZEY_KOPRU.hat.yakin(x, z, KUZEY_KOPRU.yari + 0.5);

export function yayaYollariKur(): YayaHatti[] {
  const L: YayaHatti[] = [];
  const ekle = (tur: YayaHatti['tur'], hat: Hat, yan: number, en: number, yuk: (x: number, z: number, s: number, yolda: boolean) => number, yuksekte = false) => {
    const dongu = uzak2(hat.n[0], hat.n[hat.n.length - 1]) < 1, n = Math.max(2, Math.round(hat.boy));
    let p: { k: N2; s: number }[] = Array.from({ length: n + 1 }, (_, i) => { const s = (hat.boy * i) / n; return { k: hat.yan(s, yan), s }; });
    // Uçlar başka bir yolun içinde kalıyorsa kırpılır.
    if (!dongu && tur !== 'gecit') { while (p.length > 3 && (tasitYolunda(p[0].k[0], p[0].k[1], 0.7) || (tur === 'patika' && kirYolunda(p[0].k[0], p[0].k[1])))) p = p.slice(1); while (p.length > 3 && tasitYolunda(p[p.length - 1].k[0], p[p.length - 1].k[1], 0.7)) p.pop(); }
    if (p.length < 5) return;
    // Köşelerde üst üste binen noktalar seyreltilir, aralık eşitlenir.
    const c = new Hat(p.map((q) => q.k).filter((k, i, a) => i === 0 || uzak2(k, a[i - 1]) > 0.35)), m = Math.max(3, Math.round(c.boy)), dizi = () => new Float32Array(m + 1);
    const h: YayaHatti = { tur, dongu, boy: c.boy, kutu: [Infinity, Infinity, -Infinity, -Infinity], x: dizi(), z: dizi(), yx: dizi(), yz: dizi(), y: dizi(), yolda: new Uint8Array(m + 1), adim: c.boy / m, en, baglar: [], yuksekte };
    for (let i = 0; i <= m; i++) {
      const s = (c.boy * i) / m, q = c.nokta(s);
      h.x[i] = q.x; h.z[i] = q.z; h.yx[i] = q.yx; h.yz[i] = q.yz;
      h.yolda[i] = !yuksekte && tasitYolunda(q.x, q.z, 0.05) ? 1 : 0;
      h.y[i] = yuk(q.x, q.z, p[0].s + s, h.yolda[i] === 1);
      h.kutu = [Math.min(h.kutu[0], q.x), Math.min(h.kutu[1], q.z), Math.max(h.kutu[2], q.x), Math.max(h.kutu[3], q.z)];
    }
    L.push(h);
  };
  for (const y of TASIT) for (const yan of [1, -1]) ekle('kaldirim', y.hat, yan * (y.yari + y.kaldirim / 2 + 0.15), y.kaldirim / 2 - 0.25, (_x, _z, _s, yolda) => (yolda ? 0 : KALDIRIM_Y));
  // Kuzey Köprüsü'nün iki kaldırımı; doğuda tarihî köprünün patikasına kadar yol kenarından sürer.
  for (const yan of [1, -1]) {
    const h = KUZEY_KOPRU.hat, s0 = KUZEY_KOPRU.s0 - 2, s1 = KUZEY_KOPRU.s1 + 30, m = Math.ceil((s1 - s0) / 3), k = yan * (KUZEY_KOPRU.yari + 0.8);
    ekle('kaldirim', new Hat(Array.from({ length: m + 1 }, (_, i) => h.yan(s0 + ((s1 - s0) * i) / m, k))), 0, 0.45, (x, z) => (kuzeyKoprude(x, z) ? KUZEY_KOPRU.y(KUZEY_KOPRU.hat.enYakin(x, z).s) + KOPRU_KALDIRIMI : zeminY(x, z) + 0.03), true);
  }
  for (const yan of [2.4, -2.4]) ekle('buyukCarsi', yolBul('buyukCarsi').hat, yan, 1.3, () => 0);
  for (const yan of [0.75, -0.75]) ekle('ortuluCarsi', yolBul('ortuluCarsi').hat, yan, 0.6, () => 0);
  for (const yan of [1.35, -1.35]) ekle('eskiMahalle', yolBul('eskiMahalle').hat, yan, 0.7, () => 0);
  ekle('toprakYol', yolBul('toprakYol').hat, 0, 1, () => 0);
  for (const p of PATIKALAR) ekle('patika', p.hat, 0, p.en / 2 - 0.4, (x, z) => zeminY(x, z) + 0.04);
  ekle('kopru', KOPRU.hat, 0, 1.1, (_x, _z, s) => KOPRU.y(s) + 0.02, true);
  // Çarşı ağızlarındaki yaya geçitleri: sokağın içinden karşı kaldırıma
  for (const [ad, son] of [['buyukCarsi', false], ['buyukCarsi', true], ['ortuluCarsi', true]] as const) {
    const h = yolBul(ad).hat, u = son ? h.boy : 0, a = h.nokta(son ? u - 8 : 8), b = h.nokta(u), l = uzak2([a.x, a.z], [b.x, b.z]), dx = (b.x - a.x) / l, dz = (b.z - a.z) / l, cadde = yolBul('cevreCadde');
    let g = 0;
    while (g < 20 && cadde.hat.yakin(b.x + dx * g, b.z + dz * g, cadde.yari + 1.1)) g += 0.25;
    ekle('gecit', new Hat([[a.x, a.z], [b.x + dx * g, b.z + dz * g]]), 0, 1.1, (_x, _z, s) => (s > l + g - 1 ? KALDIRIM_Y : 0));
  }
  // Bir çizginin ucu, yakınındaki öbür çizgilere bağlanır. Taşıt yolunun ortasına bağlanılmaz; yola hep kenardan, bakarak girilir.
  const goz = new Map<number, number[]>(), no = (x: number, z: number) => Math.floor(x / BAG) * 4096 + Math.floor(z / BAG);
  L.forEach((o, j) => { for (let q = 0; q < o.x.length; q++) if (!o.yolda[q]) { const g = no(o.x[q], o.z[q]), l = goz.get(g); if (l) l.push(j, q); else goz.set(g, [j, q]); } });
  L.forEach((h, i) => {
    if (h.dongu) return;
    for (const u of [0, h.x.length - 1]) {
      const en = new Map<number, [number, number]>();
      for (let gx = -1; gx <= 1; gx++) for (let gz = -1; gz <= 1; gz++) {
        const l = goz.get(no(h.x[u] + gx * BAG, h.z[u] + gz * BAG)) ?? [];
        for (let n = 0; n < l.length; n += 2) { const o = L[l[n]], d = Math.hypot(o.x[l[n + 1]] - h.x[u], o.z[l[n + 1]] - h.z[u]); if (l[n] !== i && d < (en.get(l[n])?.[1] ?? BAG)) en.set(l[n], [l[n + 1], d]); }
      }
      for (const [j, [k]] of [...en].sort((a, b) => a[0] - b[0])) {
        h.baglar.push({ s: u * h.adim, hat: j, s2: k * L[j].adim });
        L[j].baglar.push({ s: k * L[j].adim, hat: i, s2: u * h.adim });
      }
    }
  });
  return L;
}
