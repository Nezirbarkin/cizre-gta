import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { sadelestir } from '../grafik/sadelestir';
import { ARACLAR, type AracAdi } from './arac';
import { aracUret } from './aracUret';
import { MALZEMELER, type AracMalzemesi, type Montaj } from './montaj';
import { tekerUret } from './tekerModeli';

/*
 * Kalabalıkta (trafik, rakipler, güvenlik) çizilen araçların sadeleştirilmiş modelleri. Üretmesi birkaç saniye sürdüğü için
 * oyunda değil, önceden yapılır: tools/araclari-pisir.ts sonucu public/modeller/araclar.bin dosyasına yazar, oyun onu okur.
 * Köşe başına 13 bayt: yer (3×int16, 1/8192 m), normal (3×int8), renk (3×uint8, sRGB), malzeme no | teker no << 4.
 */
export interface TopluModel { yakin: THREE.BufferGeometry; uzak: THREE.BufferGeometry }
export type TopluModeller = Record<AracAdi, TopluModel>;
interface Baslik { ad: AracAdi; tur: 'yakin' | 'uzak'; kose: number; uc: number }
const OLCEK = 8192, KOSE = 13;
const RENK: Partial<Record<AracMalzemesi, number>> = { cam: 0x0c1110, far: 0xe9eef0, stop: 0x8c120c, geri: 0xd8d8d2 };

/** Bir malzemenin geometrisine malzeme ve teker numarasını, gerekiyorsa sabit rengini işler. */
function isaretle(g: THREE.BufferGeometry, mal: AracMalzemesi, teker: number): THREE.BufferGeometry {
  const n = g.attributes.position.count, sabit = RENK[mal];
  g.deleteAttribute('uv');
  if (sabit !== undefined) { const c = new THREE.Color(sabit), r = new Float32Array(n * 3); for (let i = 0; i < n; i++) c.toArray(r, i * 3); g.setAttribute('color', new THREE.BufferAttribute(r, 3)); }
  g.setAttribute('tur', new THREE.BufferAttribute(new Uint8Array(n).fill(MALZEMELER.indexOf(mal) | (teker << 4)), 1));
  return g;
}

/** Sadeleştirmeden sonra hiçbir üçgenin kullanmadığı köşeleri atar; kalanları kullanım sırasına dizer. */
function sikistir(g: THREE.BufferGeometry): THREE.BufferGeometry {
  const yeni = new Map<number, number>(), idx = Array.from(g.index!.array, (i) => { let n = yeni.get(i); if (n === undefined) yeni.set(i, (n = yeni.size)); return n; }), s = new THREE.BufferGeometry();
  for (const [ad, a] of Object.entries(g.attributes)) {
    const w = a.itemSize, d = ad === 'tur' ? new Uint8Array(yeni.size * w) : new Float32Array(yeni.size * w);
    for (const [e, n] of yeni) for (let c = 0; c < w; c++) d[n * w + c] = a.getComponent(e, c);
    s.setAttribute(ad, new THREE.BufferAttribute(d, w));
  }
  s.setIndex(idx);
  return s;
}

/** Tek bir aracı üretir. teker no: 1..4 fizikteki sırayla tekerler, 5 gidon (önle birlikte döner). */
export function topluUret(ad: AracAdi): TopluModel {
  const V = ARACLAR[ad], T = V.teker, moto = ad === 'motosiklet', yap = (uzak: boolean): THREE.BufferGeometry => {
    const l: THREE.BufferGeometry[] = [], p = aracUret(ad, 0xffffff, true), pay = uzak ? 0.05 : 0.27, hata = uzak ? 0.03 : 0.008;
    const al = (M: Montaj, no: number, m?: THREE.Matrix4) => { for (const a of M.malzemeler) { const g = sadelestir(M.geometri(a), pay, hata); l.push(isaretle(m ? g.applyMatrix4(m) : g, a, no)); } };
    // Kapılar kapalı durur; gövdeyle birlikte tek parça sadeleşir.
    al(p.govde, 0);
    if (p.kapilar) { al(p.kapilar.sol, 0); al(p.kapilar.sag, 0); }
    if (moto) al(p.direksiyon, uzak ? 0 : 5, new THREE.Matrix4().compose(new THREE.Vector3(...V.simit), new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.43, 0, 0)), new THREE.Vector3(1, 1, 1)));
    for (let i = 0; i < 4; i++) {
      const on = i < 2, s = i % 2 ? -1 : 1;
      if (moto && s < 0) continue;
      const r = on ? T.yaricap : T.yaricapArka ?? T.yaricap, m = new THREE.Matrix4().makeRotationY(s < 0 ? Math.PI : 0).setPosition(moto ? 0 : s * (on ? T.yan : T.yanArka ?? T.yan), r, on ? T.on : T.arka);
      if (!uzak) { al(tekerUret(ad, 'sac', !on, true), i + 1, m); continue; }
      const en = moto ? 0.07 : ad === 'traktor' && !on ? 0.36 : 0.19, boya = (g: THREE.BufferGeometry, c: number, mal: AracMalzemesi) => { const n = g.attributes.position.count, k = new THREE.Color(c), d = new Float32Array(n * 3); for (let j = 0; j < n; j++) k.toArray(d, j * 3); g.setAttribute('color', new THREE.BufferAttribute(d, 3)); l.push(isaretle(g.applyMatrix4(m), mal, 0)); };
      boya(new THREE.CylinderGeometry(r, r, en, 12).rotateZ(Math.PI / 2), 0x1b1a19, 'mat');
      if (!moto) boya(new THREE.CylinderGeometry(r * 0.58, r * 0.58, en + 0.01, 9).rotateZ(Math.PI / 2), ad === 'traktor' ? 0xd9a521 : 0xb9b6ae, 'mat');
    }
    return sikistir(mergeGeometries(l));
  };
  return { yakin: yap(false), uzak: yap(true) };
}

export function pisir(modeller: TopluModeller): Uint8Array {
  const bas: Baslik[] = [], veri: Uint8Array[] = [];
  for (const ad of Object.keys(modeller) as AracAdi[]) for (const tur of ['yakin', 'uzak'] as const) {
    const g = modeller[ad][tur], A = g.attributes, n = A.position.count, u = g.index!.count;
    // Alanlar ayrı ayrı dizilir; benzer sayılar yan yana gelince dosya daha iyi sıkışır.
    const b = new Uint8Array(n * KOSE + (n % 2) + u * 2), d = new DataView(b.buffer), c = new THREE.Color();
    for (let i = 0; i < n; i++) {
      for (let k = 0; k < 3; k++) { d.setInt16((i + k * n) * 2, Math.round(A.position.getComponent(i, k) * OLCEK), true); d.setInt8(n * 6 + i + k * n, Math.round(A.normal.getComponent(i, k) * 127)); }
      c.fromBufferAttribute(A.color as THREE.BufferAttribute, i).convertLinearToSRGB().toArray().forEach((x, k) => d.setUint8(n * 9 + i + k * n, Math.round(x * 255)));
      d.setUint8(n * 12 + i, A.tur.getX(i));
    }
    const o = n * KOSE + (n % 2);
    for (let i = 0; i < u; i++) d.setUint16(o + i * 2, g.index!.getX(i), true);
    bas.push({ ad, tur, kose: n, uc: u });
    veri.push(b);
  }
  let metin = JSON.stringify(bas);
  while ((metin.length + 4) % 4) metin += ' ';
  const son = new Uint8Array(4 + metin.length + veri.reduce((s, v) => s + v.length, 0));
  new DataView(son.buffer).setUint32(0, metin.length, true);
  son.set(new TextEncoder().encode(metin), 4);
  let o = 4 + metin.length;
  for (const v of veri) { son.set(v, o); o += v.length; }
  return son;
}

export function topluOku(tampon: ArrayBuffer): TopluModeller {
  const d = new DataView(tampon), boy = d.getUint32(0, true), bas = JSON.parse(new TextDecoder().decode(new Uint8Array(tampon, 4, boy))) as Baslik[], son = {} as TopluModeller, c = new THREE.Color();
  let o = 4 + boy;
  for (const { ad, tur, kose: n, uc } of bas) {
    const kon = new Float32Array(n * 3), nor = new Int8Array(n * 4), renk = new Float32Array(n * 3), t = new Uint8Array(n * 4);
    for (let i = 0; i < n; i++) {
      for (let k = 0; k < 3; k++) { kon[i * 3 + k] = d.getInt16(o + (i + k * n) * 2, true) / OLCEK; nor[i * 4 + k] = d.getInt8(o + n * 6 + i + k * n); }
      c.setRGB(d.getUint8(o + n * 9 + i) / 255, d.getUint8(o + n * 10 + i) / 255, d.getUint8(o + n * 11 + i) / 255, THREE.SRGBColorSpace).toArray(renk, i * 3);
      const x = d.getUint8(o + n * 12 + i);
      t[i * 4] = x & 15; t[i * 4 + 1] = x >> 4;
    }
    o += n * KOSE + (n % 2);
    const idx = new Uint16Array(tampon.slice(o, o + uc * 2));
    o += uc * 2;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(kon, 3));
    g.setAttribute('normal', new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(nor, 4), 3, 0, true));
    g.setAttribute('color', new THREE.BufferAttribute(renk, 3));
    g.setAttribute('tur', new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(t, 4), 2, 0));
    g.setIndex(new THREE.BufferAttribute(idx, 1));
    (son[ad] ??= {} as TopluModel)[tur] = g;
  }
  return son;
}
