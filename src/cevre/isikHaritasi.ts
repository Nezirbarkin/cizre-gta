import * as THREE from 'three';
import veri from '../veri/cevre.json';
import { haleMalzemesi } from './hale';
import { LAMBA_TURLERI } from './lambaTurleri';
import { CEVRE, HARITA_ISIK, HARITA_Y, HARITA_Y0 } from './ortak';

/** Haritanın kapladığı kare (metre), çözünürlüğü ve oyuncu ortadan ne kadar uzaklaşınca yeniden kurulacağı. */
const EN = 480, W = 704, KAYMA = 70;
/** Yeniden kurulurken bir karede işlenen lamba sayısı. */
const DILIM = 70;
const ALFA0 = (255 * (6.4 - HARITA_Y0)) / HARITA_Y;

interface Pencere { x0: number; z0: number; isik: Float32Array; enGuclu: Float32Array; veri: Uint8Array }
const pencere = (): Pencere => ({ x0: 0, z0: 0, isik: new Float32Array(W * W * 3), enGuclu: new Float32Array(W * W), veri: new Uint8Array(W * W * 4) });

/**
 * Oyuncunun çevresindeki sokak lambalarının yere ve duvarlara düşen ışığını tek bir kuş bakışı dokuda toplar.
 * Yüzlerce lamba için ışık hesabı yapılmaz; her yüzey kendi yerindeki ışığı bu dokudan okur.
 * Oyuncu ilerledikçe doku arka planda, birkaç kareye bölünerek yeni yer için yeniden kurulur.
 */
export class IsikHaritasi {
  readonly grup = new THREE.Group();
  readonly doku: THREE.DataTexture;
  /** x, y, z, tür numarası */
  readonly lambalar: number[] = [];
  private on = pencere();
  private arka = pencere();
  /** Arka pencerede sıradaki lamba; -1: kurulum yok. */
  private sira = -1;
  private merkez: [number, number] = [Infinity, Infinity];
  private hale: THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial>;
  /** Araç farları da aynı parıltı malzemesini kullanır. */
  readonly haleMal = haleMalzemesi();
  private kirli = false;
  private haleKirli = false;
  private bekle = 0;

  constructor() {
    this.doku = new THREE.DataTexture(new Uint8Array(W * W * 4), W, W, THREE.RGBAFormat, THREE.UnsignedByteType);
    this.doku.magFilter = this.doku.minFilter = THREE.LinearFilter;
    // Three.js ortak değerleri malzeme başına kopyalar; bu işaret kapalıyken doku kopyalanmaz, tek kopya paylaşılır.
    (this.doku as { isTexture: boolean }).isTexture = false;
    CEVRE.lambaHaritasi.value = this.doku;
    this.temizle(this.on, -EN / 2, -EN / 2);
    this.yayinla();
    this.hale = new THREE.Points(new THREE.BufferGeometry(), this.haleMal);
    this.hale.frustumCulled = false;
    this.hale.renderOrder = 5;
    this.grup.add(this.hale);
  }

  private temizle(p: Pencere, x0: number, z0: number): void {
    p.x0 = x0; p.z0 = z0;
    p.isik.fill(0); p.enGuclu.fill(0); p.veri.fill(0);
    for (let i = 3; i < p.veri.length; i += 4) p.veri[i] = ALFA0;
  }

  /** Bir lambanın ışığını pencereye ekler; pencerenin dışındakiler hemen elenir. */
  private isle(p: Pencere, i: number): void {
    const [x, y, z, t] = [this.lambalar[i], this.lambalar[i + 1], this.lambalar[i + 2], this.lambalar[i + 3]], v = veri.lambalar[LAMBA_TURLERI[t]], r = v.yaricap;
    if (x < p.x0 - r || z < p.z0 - r || x > p.x0 + EN + r || z > p.z0 + EN + r) return;
    const c = R.set(`#${v.renk}`), px = ((x - p.x0) / EN) * W, pz = ((z - p.z0) / EN) * W, rx = (r / EN) * W, tepe = (255 * (Math.min(HARITA_Y + HARITA_Y0, v.hale ? y : Math.max(y, 5.5)) - HARITA_Y0)) / HARITA_Y;
    // En dıştaki sıra hep karanlık kalır; pencerenin dışı bu sırayı okur.
    for (let j = Math.max(1, Math.floor(pz - rx)); j <= Math.min(W - 2, pz + rx); j++) for (let k = Math.max(1, Math.floor(px - rx)); k <= Math.min(W - 2, px + rx); k++) {
      const u = ((k + 0.5 - px) / rx) ** 2 + ((j + 0.5 - pz) / rx) ** 2;
      if (u >= 1) continue;
      const g = v.guc * (1 - u) ** 2.2, n = j * W + k;
      p.isik[n * 3] += c.r * g; p.isik[n * 3 + 1] += c.g * g; p.isik[n * 3 + 2] += c.b * g;
      for (let q = 0; q < 3; q++) p.veri[n * 4 + q] = 255 * Math.sqrt(Math.min(1, p.isik[n * 3 + q] / HARITA_ISIK));
      if (g > p.enGuclu[n]) { p.enGuclu[n] = g; p.veri[n * 4 + 3] = tepe; }
    }
  }

  private yayinla(): void {
    (this.doku.image as { data: Uint8Array }).data = this.on.veri;
    CEVRE.cevreYer.value.set([this.on.x0, this.on.z0, 1 / EN, 1 / EN]);
    this.doku.needsUpdate = true;
  }

  /** Yeni kurulan harita parçasının lambalarını işler. */
  ekle(d: ArrayLike<number>): void {
    for (let i = 0; i < d.length; i += 4) {
      const n = this.lambalar.length;
      this.lambalar.push(d[i], d[i + 1], d[i + 2], d[i + 3]);
      this.isle(this.on, n);
      this.kirli = this.haleKirli = true;
    }
  }

  /** gece: lambaların parlaklığı; boy: çizim yüksekliği (piksel); goz: kameranın yeri. */
  guncelle(dt: number, gece: number, sis: number, boy: number, fov: number, goz: { x: number; z: number }): void {
    this.hale.visible = gece > 0.01;
    const u = this.hale.material.uniforms;
    u.gece.value = gece;
    u.sis.value = sis;
    u.olcek.value = boy / Math.tan((fov * Math.PI) / 360) / 2;
    if (gece > 0) this.kaydir(goz);
    // Dünya kurulurken art arda gelen lambalar toplu yüklenir.
    if ((this.bekle -= dt) > 0 || gece <= 0) return;
    if (this.kirli) { this.kirli = false; this.bekle = 1.5; this.doku.needsUpdate = true; }
    if (this.haleKirli) { this.haleKirli = false; this.bekle = 1.5; this.haleKur(); }
  }

  private kaydir(goz: { x: number; z: number }): void {
    const uzaklik = Math.max(Math.abs(goz.x - this.merkez[0]), Math.abs(goz.z - this.merkez[1]));
    if (this.sira < 0 && uzaklik > KAYMA) { this.merkez = [goz.x, goz.z]; this.temizle(this.arka, goz.x - EN / 2, goz.z - EN / 2); this.sira = 0; }
    if (this.sira < 0) return;
    // Uzağa ışınlanınca beklenmez.
    const son = uzaklik > EN / 2 ? Infinity : this.sira + DILIM * 4;
    for (; this.sira < this.lambalar.length && this.sira < son; this.sira += 4) this.isle(this.arka, this.sira);
    if (this.sira < this.lambalar.length) return;
    this.sira = -1;
    [this.on, this.arka] = [this.arka, this.on];
    this.kirli = false;
    this.yayinla();
  }

  private haleKur(): void {
    const kon: number[] = [], renk: number[] = [];
    for (let i = 0; i < this.lambalar.length; i += 4) {
      const v = veri.lambalar[LAMBA_TURLERI[this.lambalar[i + 3]]];
      if (!v.hale) continue;
      kon.push(this.lambalar[i], this.lambalar[i + 1], this.lambalar[i + 2]);
      R.set(`#${v.renk}`);
      renk.push(R.r, R.g, R.b, v.hale);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(kon, 3));
    g.setAttribute('renk', new THREE.Float32BufferAttribute(renk, 4));
    this.hale.geometry.dispose();
    this.hale.geometry = g;
  }

  /** Yerdeki lamba ışığı (0–3); yalnızca okumak için. */
  isikAl(x: number, z: number): number {
    const k = Math.floor(((x - this.on.x0) / EN) * W), j = Math.floor(((z - this.on.z0) / EN) * W);
    return k < 0 || j < 0 || k >= W || j >= W ? 0 : this.on.isik[(j * W + k) * 3];
  }
}
const R = new THREE.Color();
