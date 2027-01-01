// Geliştirme sırasında tarayıcı konsolundan kullanılan sınama yardımcıları:
//   const T = await import('/testler/tarayici.js')
const O = () => window.__oyun;

export async function hazir() {
  for (let i = 0; i < 400 && (!O() || O().arayuz.ekran === 'yukleme'); i++) await new Promise((r) => setTimeout(r, 100));
  if (O().arayuz.ekran !== 'oyun') await yeniOyun();
  kare(5);
  return O().arayuz.ekran;
}
/** Ekrandaki düğmeye yazısından bulup basar. */
export const dugme = (yazi) => { const d = [...document.querySelectorAll('.levha button')].find((b) => b.textContent.startsWith(yazi)); if (!d) throw new Error('düğme yok: ' + yazi); d.click(); return O().arayuz.ekran; };
/** Menüden, son yuvada yeni oyun başlatır. yer: mahalle | carsi | kiyi */
export async function yeniOyun(yer = 'mahalle', yuva = 2) {
  if (O().arayuz.ekran === 'duraklat') dugme('Ana menü');
  dugme('Yeni oyun');
  document.querySelectorAll(".secim-yuva input")[yuva].click();
  document.querySelectorAll(".secim-yer input")[["mahalle", "carsi", "kiyi"].indexOf(yer)].click();
  dugme('Oyuna başla');
  if (O().arayuz.ekran !== 'oyun') document.querySelector('.kap button')?.click();
  for (let i = 0; i < 300 && O().arayuz.ekran !== 'oyun'; i++) await new Promise((r) => setTimeout(r, 100));
  kare(3);
  return O().arayuz.ekran;
}
export function kare(n = 1, dt = 1 / 60) { for (let i = 0; i < n; i++) O().kare(dt); }
/** Çizim yapmadan oyunu ilerletir; uzun hareket sınamaları çabuk biter. */
export function ilerlet(sn) { const g = O().grafik, c = g.ciz; g.ciz = () => {}; try { kare(Math.round(sn * 60)); } finally { g.ciz = c; } }
/** yaw: bakılan yön (0 = kuzey, artı değer sola). */
export function git(x, y, z, yaw = 0, pitch = -0.12) {
  const o = O();
  if (o.binis.aracta) o.binis.sifirla(); // araçtayken ışınlanan beden aracı fırlatır
  o.oyuncu.isinla(new o.THREE.Vector3(x, y, z), yaw + Math.PI);
  o.kamera.sifirla(yaw + Math.PI);
  o.kamera.dikey = pitch;
  ilerlet(0.4);
  kare(2);
  return konum();
}
export const konum = () => O().oyuncu.konum.toArray().map((v) => +v.toFixed(2));
export function tus(kod, basili) { window.dispatchEvent(new KeyboardEvent(basili ? 'keydown' : 'keyup', { code: kod, bubbles: true })); }
export function bas(kod) { tus(kod, true); tus(kod, false); }
export function tut(kodlar, sn) { kodlar.forEach((k) => tus(k, true)); ilerlet(sn); kodlar.forEach((k) => tus(k, false)); return konum(); }
let asil = null;
/** Serbest kamera: birak() çağrılana kadar oyunun kamerası yerine bu bakış kullanılır. */
export function bak(px, py, pz, hx, hy, hz) {
  const { grafik: g } = O();
  asil ??= g.ciz;
  g.ciz = function (dt) { g.kamera.position.set(px, py, pz); g.kamera.lookAt(hx, hy, hz); g.kamera.updateMatrixWorld(); O().modelGetir().kok.visible = true; asil.call(g, dt); };
  kare(2);
}
export function birak() { if (asil) { O().grafik.ciz = asil; asil = null; } }
export function sure(n = 6) {
  const g = O().grafik, gl = g.cizici.getContext(), px = new Uint8Array(4);
  const bitir = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
  kare(2); bitir();
  const s = performance.now();
  for (let i = 0; i < n; i++) { kare(1); bitir(); }
  return +((performance.now() - s) / n).toFixed(1);
}
/** Verilen yere gider, çevresinin bütün ayrıntısıyla kurulmasını bekler. */
export async function gez(x, z, yaw = 0, pitch = -0.08, r = 100) {
  const H = await import('/src/dunya/harita.ts');
  git(x, H.yolY(x, z) + 0.06, z, yaw, pitch);
  await O().dunya.hazirla(O().oyuncu.konum, r, () => {});
  git(x, H.yolY(x, z) + 0.06, z, yaw, pitch); // köprü gibi yüksek yerler kurulunca bir daha
  kare(4);
  const { triangles, calls } = O().grafik.cizici.info.render;
  return [konum(), triangles, calls];
}
/** Adı verilen yolda, baştan s metre ileride durur. geri: ters yöne bakar; yan: yolun ortasından sağa kayma. */
export async function yolda(ad, s, { geri = false, yan = 0, p = -0.05 } = {}) {
  const H = await import('/src/dunya/harita.ts'), h = H.yolBul(ad).hat, n = h.nokta(s), [x, z] = h.yan(s, yan);
  return [Math.round(h.boy), ...(await gez(x, z, Math.atan2(n.yx, n.yz) + (geri ? 0 : Math.PI), p))];
}
export function kalite(k) { O().grafik.kaliteSec(k); }
/** En hızlı ve ortanca kare süresi (ms); bilgisayardaki dalgalanmadan daha az etkilenir. */
export function sureler(n = 14) {
  const l = Array.from({ length: n }, () => sure(1)).sort((a, b) => a - b);
  return [l[1], l[n >> 1]];
}
