import * as THREE from 'three';
import kaliteVeri from '../veri/kalite.json';
import type { KaliteAdi, KaliteSecimi } from '../cekirdek/ayarlar';
import { golgelendiricileriYamala } from '../cevre/ortak';
import { Ortme } from './ortme';
import { SonIslem } from './sonIslem';
import { Yuzeyler } from './yuzeyler';
import { OtoKalite } from './otoKalite';

export type KaliteDegeri = (typeof kaliteVeri)['orta'];
/** Günün saatine ve havaya göre değişen ana ışıklar. */
export interface AnaIsik { yon: THREE.Vector3; renk: THREE.Color; guc: number; yUst: THREE.Color; yAlt: THREE.Color; yGuc: number; sis: THREE.Color; sisYogunluk: number; pozlama: number }
/** Güneş bu kadar dönünce gölge yönü yenilenir; her karede dönse gölge kenarları titrer. */
const YON_ADIMI = Math.cos((0.35 * Math.PI) / 180);
/** Ekran kartına gönderilecek dokuların malzemedeki adları */
const DOKULAR = ['map', 'emissiveMap', 'normalMap', 'roughnessMap', 'metalnessMap'] as const;
/** Küp yansımanın en küçük basamağı (piksel) */
const YANSIMA_SON = 8;
/** Menüdeki avluda gölge haritasının yarı eni (metre) */
const VITRIN_GOLGE = 6;
const ara = (): Promise<void> => new Promise((t) => setTimeout(t, 0));

/** Çizici, güneş, gökyüzü ve kalite ayarlarının tek sahibi. */
export class Grafik {
  readonly cizici: THREE.WebGLRenderer;
  readonly sahne = new THREE.Scene();
  readonly kamera = new THREE.PerspectiveCamera(58, 1, 0.08, 1100);
  readonly gunes = new THREE.DirectionalLight(0xffdfb0, 4.2);
  kaliteAdi: KaliteAdi = 'orta';
  private kareNo = 0;
  private secim?: KaliteSecimi;
  /** Otomatik kalite düzey değiştirince haber verir. */
  otoDegisti?: (k: KaliteAdi) => void;
  private oto = new OtoKalite();
  /** Pil tasarrufu ya da menü yüzünden saniyede 30 kare çiziliyorsa true. */
  kareSinirli = false;
  private sonIslem?: SonIslem;
  readonly ortme: Ortme;
  private yuzeyler = new Yuzeyler();
  /** Şu an ayrıntılı yüzeyler mi çiziliyor? Oyun hep sade yüzeylerle açılır; ayrıntılılar arka planda hazırlanıp öyle geçilir. */
  private ayrintili = false;
  private gecis = 0;
  private gecisSuruyor = false;
  /** İlk görüntü çizilebilir mi? */
  hazir = false;
  /** Ayrıntılı yüzeylerin dokularını indirir; yalnızca gerekince, bir kez çağrılır. */
  ayrintiIndir: () => Promise<void> = async () => {};
  private ayrintiIndirildi?: Promise<void>;
  private gunesYonu = new THREE.Vector3(0.55, 0.74, 0.38).normalize();
  private yarimKure = new THREE.HemisphereLight(0xf4efe6, 0xc9a878, 0.85);
  private sis = new THREE.FogExp2(0xd9cdb8, 0.0021);
  private dokular = new Set<THREE.Texture>();
  private dinleyiciler = new Set<(k: KaliteDegeri) => void>();

  constructor(readonly tuval: HTMLCanvasElement) {
    golgelendiricileriYamala();
    this.cizici = new THREE.WebGLRenderer({ canvas: tuval, antialias: true, powerPreference: 'high-performance' });
    this.cizici.toneMapping = THREE.ACESFilmicToneMapping;
    this.cizici.toneMappingExposure = 0.86;
    this.cizici.shadowMap.enabled = true;
    this.cizici.info.autoReset = false;
    this.sahne.fog = this.sis;
    this.gunes.castShadow = true;
    this.gunes.shadow.bias = -0.0003;
    this.gunes.shadow.normalBias = 0.035;
    this.sahne.add(this.gunes, this.gunes.target, this.yarimKure);
    this.kamera.rotation.order = 'YXZ';
    // Derleme hataları yalnızca geliştirirken sorulur; sormak ekran kartını bekletir.
    this.cizici.debug.checkShaderErrors = import.meta.env.DEV;
    this.ortme = new Ortme(this.cizici);
    this.sahne.add(this.ortme.grup);
    // Çizim listesi kurulurken örtülenler gizlenir ve sade eşler araya girer; liste kurulunca (gölge haritasından hemen önce) sahne eski hâline döner.
    const gm = this.cizici.shadowMap as unknown as { render: (...a: unknown[]) => void }, golgeCiz = gm.render;
    this.sahne.onBeforeRender = () => { this.listeSonrasi(); if (!this.vitrin) this.ortme.gizle(this.kamera); if (!this.ayrintili) this.yuzeyler.degistir(this.sahne); };
    gm.render = (...a) => { this.listeSonrasi(); golgeCiz.apply(gm, a); };
    addEventListener('resize', () => this.boyutla());
  }

  private listeSonrasi(): void { this.yuzeyler.geriAl(); this.ortme.geriAl(); }

  get kalite(): KaliteDegeri {
    return kaliteVeri[this.kaliteAdi];
  }

  /**
   * Yüzeylere yansıyan gökyüzünü kurar; görünen gökyüzünü 'Gokyuzu' çizer. Dosyada küpün bütün pürüzlülük basamakları hazırdır
   * (tools/yansima-pisir.js); açılışta hesaplansa ekran kartı ilk seferinde iki saniye beklerdi. Piksel başına 4 bayt: RGB9E5.
   */
  gokyuzunuKur(veri: ArrayBuffer, boy: number): void {
    const c = this.cizici, gl = c.getContext() as WebGL2RenderingContext, v = new Uint32Array(veri), hedef = new THREE.WebGLCubeRenderTarget(boy, { minFilter: THREE.LinearMipmapLinearFilter, generateMipmaps: false, type: THREE.HalfFloatType, colorSpace: THREE.LinearSRGBColorSpace, depthBuffer: false }), d = hedef.texture;
    for (let n = boy; n >= YANSIMA_SON; n >>= 1) (d.mipmaps as unknown as { width: number; height: number }[]).push({ width: n, height: n });
    d.isPMREMTexture = true;
    c.initRenderTarget(hedef);
    c.state.bindTexture(gl.TEXTURE_CUBE_MAP, (c.properties.get(d) as { __webglTexture: WebGLTexture }).__webglTexture);
    for (const [ad, deger] of [[gl.UNPACK_FLIP_Y_WEBGL, false], [gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false], [gl.UNPACK_ALIGNMENT, 4]] as const) (c.state as unknown as { pixelStorei(a: number, b: number | boolean): void }).pixelStorei(ad, deger);
    let i = 0;
    for (let n = boy, lod = 0; n >= YANSIMA_SON; n >>= 1, lod++) for (let yuz = 0; yuz < 6; yuz++) {
      const s = new Uint16Array(n * n * 4);
      for (let k = 0; k < s.length; k += 4) {
        const p = v[i++], u = 2 ** ((p >>> 27) - 24);
        s[k] = THREE.DataUtils.toHalfFloat((p & 511) * u);
        s[k + 1] = THREE.DataUtils.toHalfFloat(((p >>> 9) & 511) * u);
        s[k + 2] = THREE.DataUtils.toHalfFloat(((p >>> 18) & 511) * u);
        s[k + 3] = 15360;
      }
      gl.texSubImage2D(gl.TEXTURE_CUBE_MAP_POSITIVE_X + yuz, lod, 0, 0, n, n, gl.RGBA, gl.HALF_FLOAT, s);
    }
    this.sahne.environment = d;
    this.sahne.environmentIntensity = 0.72;
  }

  isikAyarla(i: AnaIsik): void {
    if (this.gunesYonu.dot(i.yon) < YON_ADIMI) this.gunesYonu.copy(i.yon);
    this.gunes.color.copy(i.renk);
    this.gunes.intensity = i.guc;
    this.yarimKure.color.copy(i.yUst);
    this.yarimKure.groundColor.copy(i.yAlt);
    this.yarimKure.intensity = i.yGuc;
    this.sis.color.copy(i.sis);
    this.sis.density = i.sisYogunluk;
    this.cizici.toneMappingExposure = i.pozlama;
  }

  dokuKaydet(d: THREE.Texture): void {
    this.dokular.add(d);
    d.anisotropy = Math.min(this.kalite.anizotropi, this.cizici.capabilities.getMaxAnisotropy());
  }

  kaliteDinle(d: (k: KaliteDegeri) => void): void {
    this.dinleyiciler.add(d);
    d(this.kalite);
  }

  /** Otomatik kalitenin başlayacağı düzey: cihazın geçen seferki sonucu. İlk seçimden önce çağrılır. */
  otoBasla(k: KaliteAdi): void { this.oto.kalite = k; }

  kaliteSec(s: KaliteSecimi): void {
    if (s === this.secim) return;
    this.secim = s;
    this.oto.sifirla();
    this.kaliteUygula(s === 'oto' ? this.oto.kalite : s);
  }

  private kaliteUygula(ad: KaliteAdi): void {
    this.kaliteAdi = ad;
    const k = this.kalite;
    this.cizici.shadowMap.type = THREE.PCFShadowMap;
    const g = this.gunes.shadow;
    g.mapSize.set(k.golgeBoyu, k.golgeBoyu);
    g.map?.dispose();
    g.map = null;
    this.golgeAlani();
    this.kamera.far = k.gorusUzakligi;
    const aniz = Math.min(k.anizotropi, this.cizici.capabilities.getMaxAnisotropy());
    for (const d of this.dokular) this.anizotropiAyarla(d, aniz);
    this.kareNo = 0;
    this.boyutla();
    if (this.hazir) void this.gorunumSec();
    this.dinleyiciler.forEach((d) => d(k));
  }

  /** Gölge haritasının kapladığı alan; menüdeki küçük avluda daralır, gölge keskinleşir. */
  private golgeAlani(): void {
    const m = this.vitrin ? VITRIN_GOLGE : this.kalite.golgeMesafesi, K = this.gunes.shadow.camera;
    if (K.right === m) return;
    Object.assign(K, { left: -m, right: m, top: m, bottom: -m, near: 1, far: 140 });
    K.updateProjectionMatrix();
  }

  /** Yalnızca bu nesneler çizilir (menüdeki avlu); null: bütün şehir. */
  private vitrin: readonly THREE.Object3D[] | null = null;
  /** Avlu, şehirden önce hazır olur; menü görüntüsü beklemez. */
  vitrinHazir = false;
  vitrinSec(l: readonly THREE.Object3D[] | null): void { this.vitrin = l; this.golgeAlani(); }

  /** Dokuyu yeniden göndermeden süzme ayarını değiştirir. */
  private anizotropiAyarla(d: THREE.Texture, n: number): void {
    if (d.anisotropy === n) return;
    d.anisotropy = n;
    const c = this.cizici, gl = c.getContext(), ek = gl.getExtension('EXT_texture_filter_anisotropic'), w = (c.properties.get(d) as { __webglTexture?: WebGLTexture }).__webglTexture;
    if (!w || !ek) return;
    c.state.bindTexture(gl.TEXTURE_2D, w);
    gl.texParameterf(gl.TEXTURE_2D, ek.TEXTURE_MAX_ANISOTROPY_EXT, n);
  }

  /** Nesneyi önce arka planda hazırlar, sonra sahneye ekler; eklendiği karede oyun takılmaz. */
  async ekle(o: THREE.Object3D): Promise<void> {
    if (this.hazir) await this.isit(this.ayrintili, this.sonIslem?.hedef ?? null, () => false, undefined, o);
    this.sahne.add(o);
  }

  /** İlk görüntüyü hazırlar: sade yüzeylerle. Kalite daha fazlasını istiyorsa kalanı oyun açıldıktan sonra arka planda tamamlanır. */
  async hazirla(ilerleme: (oran: number) => void, once: readonly THREE.Object3D[] = []): Promise<void> {
    for (const [i, o] of once.entries()) await this.isit(false, null, () => false, (n) => ilerleme(((i + n) / once.length) * 0.3), o);
    this.vitrinHazir = once.length > 0;
    await this.isit(false, null, () => false, (n) => ilerleme(0.3 + n * 0.7));
    this.hazir = true;
    void this.gorunumSec();
  }

  /** Kaliteye uygun yüzeylere ve son işleme, hepsi hazır olunca tek seferde geçer; oyun bu sırada takılmaz. */
  private async gorunumSec(): Promise<void> {
    const no = ++this.gecis, k = this.kalite, bitti = () => no !== this.gecis;
    let yeni: SonIslem | undefined;
    this.gecisSuruyor = true;
    try {
      if (k.yuzeyAyrintisi && !this.ayrintili) await (this.ayrintiIndirildi ??= this.ayrintiIndir().catch((h) => { this.ayrintiIndirildi = undefined; throw h; }));
      if (bitti()) return;
      if (k.sonIslem && !this.sonIslem) { yeni = new SonIslem(this.cizici); this.sonIslemBoyutla(yeni); }
      if (yeni || !!k.sonIslem !== !!this.sonIslem || k.yuzeyAyrintisi !== this.ayrintili) await this.isit(k.yuzeyAyrintisi, (k.sonIslem && (yeni ?? this.sonIslem)?.hedef) || null, bitti);
      if (bitti()) return;
      this.ayrintili = k.yuzeyAyrintisi;
      if (!k.sonIslem) { this.sonIslem?.birak(); this.sonIslem = undefined; }
      else if (yeni) { this.sonIslem = yeni; yeni = undefined; }
      this.boyutla();
    } catch (h) {
      // Bağlantı koparsa oyun sade yüzeylerle sürer.
      console.warn('Ayrıntılı yüzeyler hazırlanamadı', h);
    } finally {
      yeni?.birak();
      if (!bitti()) { this.gecisSuruyor = false; this.oto.isin(); }
    }
  }

  private isinan = new WeakSet<object>();
  /** Gölgelendiricileri arka planda derletir, dokuları ve programları kareler arasına yayarak ekran kartına gönderir. */
  private async isit(ayrintili: boolean, hedef: THREE.WebGLRenderTarget | null, iptal: () => boolean, ilerleme: (oran: number) => void = () => {}, kok: THREE.Object3D = this.sahne): Promise<void> {
    const c = this.cizici, dokular = new Set<THREE.Texture>();
    let t = performance.now(), bitenResim = 0;
    const nefes = async () => { if (performance.now() - t > 7) { await ara(); t = performance.now(); } };
    /** Sahne, yalnızca 'is' sürerken istenen görünüşe bürünür. */
    const gorunusle = (is: () => void) => { if (!ayrintili) this.yuzeyler.degistir(kok, true); try { is(); } finally { this.yuzeyler.geriAl(); } };
    gorunusle(() => kok.traverse((o) => { const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined; if (m) for (const ad of DOKULAR) if (m[ad]?.image && !this.isinan.has(m[ad].source)) dokular.add(m[ad]); }));
    // Önce dokular gider; derleme başlayınca ekran kartı yeni veri almakta gecikir ve sayfa donar.
    for (const d of dokular) { c.initTexture(d); this.isinan.add(d.source); ilerleme((0.2 * ++bitenResim) / dokular.size); await nefes(); if (iptal()) return; }
    type Program = { isReady(): boolean; getUniforms(): unknown; getAttributes(): unknown };
    gorunusle(() => { const onceki = c.getRenderTarget(); c.setRenderTarget(hedef); try { c.compile(kok, this.kamera, this.sahne); } finally { c.setRenderTarget(onceki); } });
    const hepsi = c.info.programs as unknown as Program[], yeni = hepsi.filter((p) => !this.isinan.has(p)), top = yeni.length || 1;
    for (;;) {
      const kalan = yeni.filter((p) => hepsi.includes(p) && !p.isReady()).length;
      ilerleme(0.2 + (0.65 * (yeni.length - kalan)) / top);
      if (!kalan) break;
      await new Promise((r) => setTimeout(r, 25));
      if (iptal()) return;
    }
    for (const [i, p] of yeni.entries()) {
      if (hepsi.includes(p)) { p.getUniforms(); p.getAttributes(); }
      this.isinan.add(p);
      ilerleme(0.85 + (0.15 * (i + 1)) / top);
      await nefes();
      if (iptal()) return;
    }
  }

  private sonIslemBoyutla(s: SonIslem | undefined): void {
    const b = this.cizici.getDrawingBufferSize(new THREE.Vector2());
    s?.boyutla(b.x, b.y);
  }

  boyutla(): void {
    const g = innerWidth, y = innerHeight;
    this.cizici.setPixelRatio(Math.min(devicePixelRatio, 2) * Math.min(1, this.kalite.pikselOrani) * this.oto.olcek * (devicePixelRatio < 1.3 && this.kalite.pikselOrani > 1 ? 1.15 : 1));
    this.cizici.setSize(g, y, false);
    this.kamera.aspect = g / Math.max(1, y);
    this.kamera.updateProjectionMatrix();
    this.sonIslemBoyutla(this.sonIslem);
  }

  /** Gölge haritasını oyuncunun çevresinde tutar; piksele yuvarlamak gölgenin titremesini önler. */
  gunesiTasi(merkez: THREE.Vector3): void {
    const adim = (this.kalite.golgeMesafesi * 2) / this.kalite.golgeBoyu * 8;
    const x = Math.round(merkez.x / adim) * adim, y = Math.round(merkez.y / adim) * adim, z = Math.round(merkez.z / adim) * adim;
    this.gunes.target.position.set(x, y, z);
    // Işık ufka çok yaklaşınca gölgeler sonsuza uzar; en az 9 derece yüksekten gelir.
    this.gunes.position.copy(this.gunesYonu);
    this.gunes.position.y = Math.max(0.16, this.gunes.position.y);
    this.gunes.position.setLength(75).add(this.gunes.target.position);
  }

  /** Otomatik kalite yalnızca oyun sürerken ölçüm yapar. */
  otoOlc(dt: number): void {
    if (this.secim === 'oto' && !this.gecisSuruyor && this.oto.olc(dt, this.kareSinirli)) {
      if (this.oto.kalite !== this.kaliteAdi) { this.kaliteUygula(this.oto.kalite); this.otoDegisti?.(this.oto.kalite); }
      else this.boyutla();
    }
  }

  ciz(dt: number): void {
    this.cizici.info.reset();
    // Düşük kalitede gölge haritası iki karede bir yenilenir.
    this.cizici.shadowMap.autoUpdate = false;
    this.cizici.shadowMap.needsUpdate = this.kareNo++ % this.kalite.golgeAraligi === 0;
    // Menüde şehir gizlenir; avludan başkası çizilmez.
    const gizli = this.vitrin ? this.sahne.children.filter((o) => o.visible && !(o as THREE.Light).isLight && o !== this.gunes.target && !this.vitrin!.includes(o)) : [];
    for (const o of gizli) o.visible = false;
    if (this.sonIslem) this.sonIslem.ciz(this.sahne, this.kamera, dt);
    else this.cizici.render(this.sahne, this.kamera);
    for (const o of gizli) o.visible = true;
  }
}
