import * as THREE from 'three';
import { sinirla, yumusakAdim } from '../cekirdek/matematik';

/** Duvarın yarıçapı ve yüksekliği; karakterin durduğu yuvarlak kürsünün yarıçapı ve yüksekliği (metre). */
export const DUVAR = 7.2, KURSU = 1.28, KURSU_Y = 0.17;
const SIRA = 0.44, SIRA_SAYISI = 15, ACIKLIK = 2.15;
const ACIK = new THREE.Color('#e3cda0'), KOYU = new THREE.Color('#4b4744'), ZEMIN = new THREE.Color('#a8957a'), DERZ = new THREE.Color('#1d1a18');

/** Düzlemdeki (u, v) noktasını, d kadar öne çıkarılmış olarak dünyaya taşır. */
type Yuzey = (u: number, v: number, d: number) => THREE.Vector3;

/**
 * Menülerin arkasındaki taş avlu: bir sıra kumtaşı, bir sıra bazalt (Cizre'nin almaşık duvarı), ortada yuvarlak kürsü.
 * Her taş ayrı, kenarı pahlı bir parçadır; hepsi tek ağdır ve şehirdeki beton yüzeyiyle çizilir, yeni gölgelendirici gerekmez.
 */
export function studyoKur(mal: THREE.Material): THREE.Mesh {
  const yer: number[] = [], nor: number[] = [], ren: number[] = [], uv: number[] = [], c = new THREE.Color();
  let tohum = 7;
  const r = () => ((tohum = (tohum * 16807) % 2147483647) - 1) / 2147483646;
  const a = new THREE.Vector3(), b = new THREE.Vector3();
  const dortgen = (p: THREE.Vector3[], t: readonly (readonly [number, number])[], renk: THREE.Color) => {
    const n = a.copy(p[1]).sub(p[0]).cross(b.copy(p[2]).sub(p[0])).normalize();
    for (const i of [0, 1, 2, 0, 2, 3]) { yer.push(p[i].x, p[i].y, p[i].z); nor.push(n.x, n.y, n.z); ren.push(renk.r, renk.g, renk.b); uv.push(t[i][0], t[i][1]); }
  };
  /** Derzin üstünde duran pahlı taş. isik: o noktanın aydınlığı. */
  const tas = (Y: Yuzey, u0: number, u1: number, v0: number, v1: number, renk: THREE.Color, isik: number, cikinti = 0.02, pah = 0.016) => {
    const g = 0.007, ton = 0.86 + r() * 0.28, k = r() * 7, d = cikinti * (0.75 + r() * 0.5), D = [[u0 + g, v0 + g], [u1 - g, v0 + g], [u1 - g, v1 - g], [u0 + g, v1 - g]] as const, I = [[u0 + pah, v0 + pah], [u1 - pah, v0 + pah], [u1 - pah, v1 - pah], [u0 + pah, v1 - pah]] as const;
    const on = I.map(([u, v]) => Y(u, v, d)), arka = D.map(([u, v]) => Y(u, v, 0)), T = (l: readonly (readonly number[])[]) => l.map(([u, v]) => [(u + k) * 0.42, (v + k * 1.7) * 0.42] as const), ti = T(I), td = T(D);
    dortgen(on, ti, c.copy(renk).multiplyScalar(ton * isik));
    for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; dortgen([arka[i], arka[j], on[j], on[i]], [td[i], td[j], ti[j], ti[i]], c); }
  };

  // Duvar: taşlar sırayla kayar; ışık kürsünün arkasında toplanır, kenarlara ve yukarıya doğru azalır.
  const duvar: Yuzey = (u, v, d) => { const t = u / DUVAR; return new THREE.Vector3(Math.sin(t) * (DUVAR - d), v, -Math.cos(t) * (DUVAR - d)); };
  const uc = ACIKLIK * DUVAR, duvarIsigi = (u: number, v: number) => (1 - 0.72 * yumusakAdim(0.25, 1, Math.abs(u) / uc)) * (1 - 0.7 * yumusakAdim(1.6, 6.2, v));
  for (let i = 0; i < SIRA_SAYISI; i++) for (let u = -uc - r() * 0.5; u < uc;) {
    const en = Math.min(0.62 + r() * 0.62, uc - u), v = i * SIRA;
    if (en > 0.12) tas(duvar, u, u + en, v, v + SIRA, i % 2 ? ACIK : KOYU, duvarIsigi(u + en / 2, v), 0.026);
    u += Math.max(en, 0.12);
  }
  for (let i = 0; i < 48; i++) { const u0 = -uc + (i / 48) * uc * 2, u1 = u0 + (uc * 2) / 48, H = SIRA * SIRA_SAYISI; dortgen([duvar(u0, 0, 0), duvar(u1, 0, 0), duvar(u1, H, 0), duvar(u0, H, 0)], [[0, 0], [0.4, 0], [0.4, 3], [0, 3]], DERZ); }

  // Zemin: kare taşlar, kenara doğru kararır
  const zemin: Yuzey = (u, v, d) => new THREE.Vector3(u, d - 0.006, -v), R = DUVAR + 1.4, K = 0.92;
  for (let x = -R; x < R; x += K) for (let z = -R; z < R; z += K) {
    const o = Math.hypot(x + K / 2, z + K / 2);
    if (o < R && o + K * 0.72 > KURSU) tas(zemin, x, x + K, z, z + K, ZEMIN, 1 - 0.78 * yumusakAdim(1.6, 7.4, o), 0.006, 0.01);
  }
  dortgen([zemin(-R, -R, -0.002), zemin(R, -R, -0.002), zemin(R, R, -0.002), zemin(-R, R, -0.002)], [[0, 0], [5, 0], [5, 5], [0, 5]], DERZ);

  // Kürsü: dışta kumtaşı halka, içte bazalt arnavut kaldırımı, ortada sekiz köşeli taş
  const halka = (ic: number, dis: number, n: number, renk: THREE.Color, kay = 0, cikinti = 0.006) => {
    const Y: Yuzey = (u, v, d) => new THREE.Vector3(Math.sin(u / dis) * v, KURSU_Y + d, Math.cos(u / dis) * v);
    for (let i = 0; i < n; i++) { const A = ((Math.PI * 2) / n) * dis; tas(Y, (i + kay) * A, (i + kay + 1) * A, dis, ic, renk, 1, cikinti, 0.011); }
  };
  halka(1.02, KURSU, 22, ACIK);
  for (let i = 0; i < 6; i++) { const dis = 1.02 - i * 0.14; halka(dis - 0.14, dis, Math.round(dis * 44), KOYU, (i % 2) / 2, 0.012); }
  halka(0.005, 0.18, 8, ACIK);
  const yan: Yuzey = (u, v, d) => new THREE.Vector3(Math.sin(u / KURSU) * (KURSU + d - 0.01), v, Math.cos(u / KURSU) * (KURSU + d - 0.01));
  for (let i = 0; i < 22; i++) { const A = (Math.PI * 2 * KURSU) / 22; tas(yan, i * A, (i + 1) * A, 0, KURSU_Y + 0.004, ACIK, 0.8, 0.012, 0.01); }
  for (let i = 0; i < 40; i++) { const t0 = (i / 40) * Math.PI * 2, t1 = ((i + 1) / 40) * Math.PI * 2, n = (t: number, q: number) => new THREE.Vector3(Math.sin(t) * q, KURSU_Y - 0.003, Math.cos(t) * q); dortgen([n(t0, 0), n(t0, KURSU - 0.01), n(t1, KURSU - 0.01), n(t1, 0)], [[0, 0], [0, 0.4], [0.1, 0.4], [0.1, 0]], DERZ); }

  const g = new THREE.BufferGeometry();
  for (const [ad, d, n] of [['position', yer, 3], ['normal', nor, 3], ['color', ren.map((x) => sinirla(x, 0, 1)), 3], ['uv', uv, 2]] as const) g.setAttribute(ad, new THREE.Float32BufferAttribute(d, n));
  const m = new THREE.Mesh(g, mal);
  m.receiveShadow = true;
  m.castShadow = false;
  return m;
}
