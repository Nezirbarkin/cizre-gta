import * as THREE from 'three';
import { ISKELE } from './yerlesim';
import { PATIKALAR, YOLLAR, yolBul, yolY, zeminY, type YolAdi } from './harita';
import type { BaslangicYeri } from '../cekirdek/ayarlar';

export interface Yer { konum: THREE.Vector3; yon: number }

/** Verilen noktaya en yakın taşıt yolunda, sağ şeritte bir yer. */
export function yoldaYer(x: number, z: number, ileri = 0): Yer {
  let en = YOLLAR[0], s = 0, d = Infinity;
  for (const y of YOLLAR) if (y.arac) { const k = y.hat.enYakin(x, z); if (k.d - y.yari < d) { d = k.d - y.yari; s = k.s; en = y; } }
  s = Math.min(en.hat.boy - 4, Math.max(4, s + ileri));
  const p = en.hat.nokta(s), [px, pz] = en.hat.yan(s, en.yari * 0.42);
  return { konum: new THREE.Vector3(px, yolY(px, pz) + 0.05, pz), yon: Math.atan2(p.yx, p.yz) };
}

/** Taşıt yolunda bir yer ve onun sağındaki kaldırımda bekleyen kişinin yeri. bos: kaldırımdaki nokta boş mu? */
export function yolKiyisi(x: number, z: number, bos: (x: number, z: number) => boolean = () => true): { arac: Yer; kaldirim: { x: number; z: number; yon: number } } {
  let y = YOLLAR[0], s0 = 0, d = Infinity;
  for (const q of YOLLAR) if (q.arac) { const k = q.hat.enYakin(x, z); if (k.d - q.yari < d) { d = k.d - q.yari; s0 = k.s; y = q; } }
  for (const kay of [0, 2, -2, 4, -4, 7, -7, 10, -10, 14, -14]) {
    const s = Math.min(y.hat.boy - 4, Math.max(4, s0 + kay)), p = y.hat.nokta(s), [px, pz] = y.hat.yan(s, y.yari * 0.42), [kx, kz] = y.hat.yan(s, y.yari + Math.max(0.8, y.kaldirim * 0.5));
    if (!bos(kx, kz)) continue;
    return { arac: { konum: new THREE.Vector3(px, yolY(px, pz) + 0.05, pz), yon: Math.atan2(p.yx, p.yz) }, kaldirim: { x: kx, z: kz, yon: Math.atan2(px - kx, pz - kz) } };
  }
  const a = yoldaYer(x, z), sx = -Math.cos(a.yon), sz = Math.sin(a.yon);
  return { arac: a, kaldirim: { x: a.konum.x + sx * 1.9, z: a.konum.z + sz * 1.9, yon: Math.atan2(-sx, -sz) } };
}

/** Adı verilen yolun kenarında, verilen noktaya en yakın yer: oyuncu kaldırımda, aracı az ileride yolda. */
function yolKenari(ad: YolAdi, x: number, z: number, yan: 1 | -1 = 1): { oyuncu: Yer; arac: Yer } {
  const y = yolBul(ad), s = y.hat.enYakin(x, z).s, p = y.hat.nokta(s), [px, pz] = y.hat.yan(s, yan * (y.yari + Math.max(0.9, y.kaldirim * 0.5))), [ax, az] = y.hat.yan(s + yan * 6, yan * (y.yari - 1.5)), q = y.hat.nokta(s + yan * 6);
  const yon = (n: { yx: number; yz: number }) => Math.atan2(n.yx * yan, n.yz * yan);
  return { oyuncu: { konum: new THREE.Vector3(px, Math.max(yolY(px, pz), zeminY(px, pz)) + (y.kaldirim ? 0.19 : 0.06), pz), yon: yon(p) }, arac: { konum: new THREE.Vector3(ax, yolY(ax, az) + 0.05, az), yon: yon(q) } };
}

/** Ana menüdeki başlangıç yerleri: oyuncu ve hemen yanında aracı. */
export const YERLER: Record<BaslangicYeri, { oyuncu: Yer; arac: Yer }> = (() => {
  const v = (x: number, z: number) => new THREE.Vector3(x, zeminY(x, z) + 0.06, z);
  const carsi = yolBul('buyukCarsi').hat, c = carsi.nokta(9.5), [cx, cz] = carsi.yan(9.5, 2.6);
  // Kıyı: park yolunun caddeye açıldığı, iskeleye en yakın uç
  const cevre = yolBul('cevreCadde').hat;
  let uc = { x: 0, z: 0, yon: 0 }, en = Infinity;
  for (const { hat } of PATIKALAR) for (const son of [false, true]) {
    const p = hat.nokta(son ? hat.boy : 0), d = Math.hypot(p.x - ISKELE.x, p.z - ISKELE.z);
    if (cevre.yakin(p.x, p.z, 9) && d < en) { const q = hat.nokta(son ? hat.boy - 6 : 6); en = d; uc = { x: q.x, z: q.z, yon: son ? Math.atan2(-p.yx, -p.yz) : Math.atan2(p.yx, p.yz) }; }
  }
  return {
    mahalle: { oyuncu: { konum: v(-0.4, 45), yon: Math.PI }, arac: { konum: new THREE.Vector3(1.15, yolY(1.15, 38.4) + 0.05, 38.4), yon: Math.PI } },
    carsi: { oyuncu: { konum: v(cx, cz), yon: Math.atan2(c.yx, c.yz) }, arac: yoldaYer(carsi.nokta(0).x, carsi.nokta(0).z, 12) },
    kiyi: { oyuncu: { konum: v(uc.x, uc.z), yon: uc.yon }, arac: yoldaYer(uc.x, uc.z, 9) },
    bulvar: yolKenari('bulvar', -262, -60),
    uluCami: yolKenari('uluCamiYolu', 94.3, 224.7),
    sanayi: yolKenari('sanayiCadde', 12, 560),
    dagYolu: yolKenari('dagYolu', 640, -640),
  };
})();
