import { ALAN, aramaCiz, haritaCiz, SIMGE_RENGI, simgeCiz, YAPILAR, type HaritaDurumu, type Simge } from './haritaCizimi';
import { el } from './dom';
import { sinirla } from '../cekirdek/matematik';
import { t, type MetinAnahtari } from '../cekirdek/metin';
import type { Girdi } from '../girdi/girdi';

/** Yer adları: konum, yazı ve gösterilmeye başladığı yakınlık (piksel/metre). Son sayı: 1 su, 2 semt. */
const ADLAR: [number, number, MetinAnahtari, number, number?][] = [
  [-20, -246, 'bolge.carsi', 0, 2], [2, 24, 'bolge.mahalle', 0.9, 2], [70, -150, 'bolge.merkez', 0.9, 2], [178, -226, 'bolge.kale', 0.75, 2], [560, -262, 'bolge.banehane', 0, 2], [316, -52, 'bolge.bircaPark', 0.75, 2], [386, -160, 'bolge.kopru', 1.4], [372, -258, 'harita.dicle', 0, 1], [168, -640, 'harita.dicle', 0, 1],
  [-372, -60, 'bolge.yeniMahalle', 0, 2], [-90, -420, 'bolge.kuzeyMahalle', 0, 2], [-40, 128, 'bolge.surIci', 0, 2], [-70, 330, 'bolge.guneyMahalle', 0, 2], [8, 520, 'bolge.sanayi', 0, 2], [560, -430, 'bolge.kir', 0, 2], [640, -610, 'bolge.dagYolu', 0, 2], [888, -648, 'bolge.seyir', 0.9],
  [-106, -28, 'bolge.medresePark', 1.6], [-286, 134, 'bolge.bulvarPark', 1.2], [-365, 512, 'bolge.guneyPark', 0.9], [106, 158, 'bolge.kucukPark', 1.4], [248, -88, 'bolge.otopark', 1.4], [250, -36, 'bolge.haliSaha', 1.9], [316, 120, 'bolge.stad', 0.9],
  [68, 268, 'bolge.uluCami', 0.75], [-89, 30, 'bolge.medrese', 0.9], [-90, 100, 'bolge.nuh', 1.2], [-160, 268, 'bolge.memuZin', 0.75], [240, -606, 'bolge.tarihiKopru', 0.75], [168, -472, 'bolge.kuzeyKopru', 1.2],
  [70, -88, 'yol.cevreCadde', 1.9], [22, -196, 'yol.kemerSokak', 1.9], [175, -98, 'yol.araCadde', 1.9], [112, -290, 'yol.bahceSokak', 1.9], [-4, -92, 'bolge.tarla', 1.9], [-2, -252, 'yol.buyukCarsi', 3.2], [-34, -258, 'yol.ortuluCarsi', 3.2], [280, -238, 'harita.iskele', 1.5],
  [-262, -180, 'yol.bulvar', 0.9], [-172, 300, 'yol.bulvar', 1.4], [-150, -372, 'yol.kuzeyCadde', 1.4], [-30, -500, 'yol.kuzeyYolu', 1.2], [-400, 14, 'yol.yeniCadde', 1.6], [-122, 140, 'yol.surYolu', 1.6], [-52, 6, 'yol.medreseYolu', 2.4], [112, 100, 'yol.uluCamiYolu', 1.6], [-24, 224, 'yol.guneyYolu', 1.6], [42, 590, 'yol.sanayiCadde', 1.4],
];
const ACIKLAMA: [Simge, MetinAnahtari][] = [['oyuncu', 'harita.sen'], ['arac', 'harita.arac'], ['gorev', 'harita.gorev'], ['yaris', 'harita.yaris'], ['garaj', 'harita.garaj'], ['is', 'harita.is'], ['giyim', 'harita.giyim'], ['silah', 'harita.silah'], ['alet', 'harita.alet'], ['isaret', 'harita.isaret'], ['cesme', 'harita.cesme'], ['yapi', 'harita.yapi']];

/** Tam ekran harita: sürükleyip yakınlaştırılır, dokunulan yere işaret konur. */
export class BuyukHarita {
  readonly kok = el('div', 'bharita');
  private tuval = el('canvas');
  private g = this.tuval.getContext('2d')!;
  private izler: Float32Array = new Float32Array();
  private uzakEvler: Float32Array = new Float32Array();
  private durum: HaritaDurumu | null = null;
  private merkez = { x: 0, z: -150 };
  private olcek = 2;
  private kirli = true;
  private parmaklar = new Map<number, { x: number; y: number }>();
  private oynadi = 0;
  /** Klavye ve gamepad ile gezerken ortada artı işareti durur. */
  private arti = false;

  constructor(private isaret: (yer: { x: number; z: number } | null) => void) {
    this.kok.append(this.tuval);
    const T = this.tuval;
    T.addEventListener('pointerdown', (e) => { try { T.setPointerCapture(e.pointerId); } catch { /* parmak bu arada kalkmış olabilir */ } if (!this.parmaklar.size) this.oynadi = 0; else this.oynadi = 99; this.parmaklar.set(e.pointerId, { x: e.clientX, y: e.clientY }); this.arti = false; this.kirli = true; });
    T.addEventListener('pointermove', (e) => this.kaydir(e));
    T.addEventListener('pointerup', (e) => { const tek = this.parmaklar.size === 1; this.parmaklar.delete(e.pointerId); if (tek && this.oynadi < 7) this.isaretKoy(e.clientX, e.clientY); });
    for (const o of ['pointercancel', 'lostpointercapture'] as const) T.addEventListener(o, (e) => this.parmaklar.delete(e.pointerId));
    T.addEventListener('wheel', (e) => { e.preventDefault(); this.yakinlas(Math.exp(-e.deltaY * 0.0014), e.clientX, e.clientY); }, { passive: false });
    addEventListener('resize', () => (this.kirli = true));
  }

  izleriVer(izler: Float32Array, uzakEvler: Float32Array): void {
    this.izler = izler;
    this.uzakEvler = uzakEvler;
  }

  /** Oyuncuyu ortalayarak açar. */
  ac(d: HaritaDurumu): void {
    this.durum = d;
    // Çevredeki semtler okunacak yakınlıkta başlar; bütün harita uzaklaşınca görünür.
    this.olcek = Math.max(this.enUzak * 1.3, 1.25);
    this.merkez = { x: d.oyuncu.x, z: d.oyuncu.z };
    this.parmaklar.clear();
    this.arti = false;
    this.sinirla();
  }

  aciklama(): HTMLElement {
    const u = el('ul', 'aciklama'), d = this.durum;
    const satir = (ad: MetinAnahtari, ciz: (g: CanvasRenderingContext2D) => void) => {
      const l = el('li'), c = el('canvas'), r = Math.min(2, devicePixelRatio || 1);
      c.width = c.height = 26 * r;
      const g = c.getContext('2d')!;
      g.scale(r, r);
      ciz(g);
      l.append(c, el('span', '', t(ad)));
      u.append(l);
    };
    for (const [s, ad] of ACIKLAMA) satir(ad, (g) => simgeCiz(g, s, 13, s === 'isaret' ? 16 : 13, 8.5));
    // Kaçarken güvenlik ekibi, yarışta rakipler de haritadadır.
    if (d?.rakipler.length) satir(d.arama ? 'harita.ekip' : 'harita.rakip', (g) => this.nokta(g, 13, 13, d.rakipler[0].renk));
    return u;
  }

  private nokta(g: CanvasRenderingContext2D, x: number, y: number, renk: string): void {
    g.beginPath(); g.arc(x, y, 6, 0, 7); g.fillStyle = renk; g.strokeStyle = '#1b1917'; g.lineWidth = 2; g.stroke(); g.fill();
  }

  private get enUzak(): number { return Math.max(0.24, Math.min(innerWidth / (ALAN.x1 - ALAN.x0), innerHeight / (ALAN.z1 - ALAN.z0))); }

  private sinirla(): void {
    this.olcek = sinirla(this.olcek, this.enUzak, 7);
    this.merkez.x = sinirla(this.merkez.x, ALAN.x0, ALAN.x1);
    this.merkez.z = sinirla(this.merkez.z, ALAN.z0, ALAN.z1);
    this.kirli = true;
  }

  private dunya(x: number, y: number): { x: number; z: number } {
    return { x: this.merkez.x + (x - innerWidth / 2) / this.olcek, z: this.merkez.z + (y - innerHeight / 2) / this.olcek };
  }

  private yakinlas(k: number, x = innerWidth / 2, y = innerHeight / 2): void {
    const a = this.dunya(x, y);
    this.olcek = sinirla(this.olcek * k, this.enUzak, 7);
    const b = this.dunya(x, y);
    this.merkez.x += a.x - b.x;
    this.merkez.z += a.z - b.z;
    this.sinirla();
  }

  private kaydir(e: PointerEvent): void {
    const p = this.parmaklar.get(e.pointerId);
    if (!p) return;
    const dx = e.clientX - p.x, dy = e.clientY - p.y;
    this.oynadi += Math.abs(dx) + Math.abs(dy);
    if (this.parmaklar.size === 2) {
      const [o] = [...this.parmaklar].filter(([k]) => k !== e.pointerId).map(([, v]) => v), once = Math.hypot(p.x - o.x, p.y - o.y), son = Math.hypot(e.clientX - o.x, e.clientY - o.y);
      if (once > 10) this.yakinlas(son / once, (e.clientX + o.x) / 2, (e.clientY + o.y) / 2);
    }
    if (this.oynadi >= 7) { const n = this.parmaklar.size; this.merkez.x -= dx / this.olcek / n; this.merkez.z -= dy / this.olcek / n; this.sinirla(); }
    p.x = e.clientX;
    p.y = e.clientY;
  }

  /** Var olan işaretin üstüne basınca işaret kalkar. */
  private isaretKoy(x: number, y: number): void {
    const p = this.dunya(x, y), h = this.durum?.hedef;
    const ustunde = h?.tur === 'isaret' && Math.hypot(h.x - p.x, h.z - p.z) * this.olcek < 22;
    this.isaret(ustunde ? null : { x: sinirla(p.x, ALAN.x0 + 25, ALAN.x1 - 25), z: sinirla(p.z, ALAN.z0 + 25, ALAN.z1 - 25) });
    this.kirli = true;
  }

  guncelle(d: HaritaDurumu, girdi: Girdi, dt: number): void {
    const g = girdi.gezinme;
    if (g.x || g.y || g.yakin) {
      this.arti = true;
      this.merkez.x += (g.x * 420 * dt) / this.olcek;
      this.merkez.z -= (g.y * 420 * dt) / this.olcek;
      if (g.yakin) this.yakinlas(Math.exp(g.yakin * 1.6 * dt)); else this.sinirla();
    }
    if (this.arti && (girdi.al('zipla') || girdi.al('etkilesim'))) this.isaretKoy(innerWidth / 2, innerHeight / 2);
    this.durum = d;
    if (this.kirli) this.ciz(d);
  }

  yenile(): void { this.kirli = true; }

  private ciz(d: HaritaDurumu): void {
    this.kirli = false;
    const W = innerWidth, H = innerHeight, r = Math.min(2, devicePixelRatio || 1), g = this.g, k = this.olcek, T = this.tuval;
    if (T.width !== Math.round(W * r) || T.height !== Math.round(H * r)) { T.width = Math.round(W * r); T.height = Math.round(H * r); }
    g.setTransform(r * k, 0, 0, r * k, r * (W / 2 - this.merkez.x * k), r * (H / 2 - this.merkez.z * k));
    haritaCiz(g, this.izler, this.uzakEvler, { x0: this.merkez.x - W / 2 / k, z0: this.merkez.z - H / 2 / k, x1: this.merkez.x + W / 2 / k, z1: this.merkez.z + H / 2 / k });
    if (d.arama) aramaCiz(g, d.arama, 1 / k);
    if (d.rota.length > 1) {
      g.lineCap = g.lineJoin = 'round';
      g.beginPath();
      d.rota.forEach(([x, z], i) => (i ? g.lineTo(x, z) : g.moveTo(x, z)));
      g.strokeStyle = '#1b1917'; g.lineWidth = 7 / k; g.stroke();
      g.strokeStyle = SIMGE_RENGI[d.hedef?.tur ?? 'yaris']; g.lineWidth = 4 / k; g.stroke();
    }
    g.setTransform(r, 0, 0, r, 0, 0);
    const X = (x: number) => W / 2 + (x - this.merkez.x) * k, Y = (z: number) => H / 2 + (z - this.merkez.z) * k;
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
    for (const y of YAPILAR) simgeCiz(g, 'yapi', X(y.x), Y(y.z), 9);
    // Uzaktan bakınca yazılar küçülür ki üst üste binmesin.
    const buyuk = Math.round(13 + 8 * Math.min(1, k));
    for (const [x, z, ad, enAz, tur] of ADLAR) {
      if (k < enAz) continue;
      const su = tur === 1;
      g.font = tur ? `${su ? 'italic ' : ''}700 ${su ? buyuk + 3 : buyuk}px "Palatino Linotype", Palatino, Georgia, serif` : '600 13px "Segoe UI", system-ui, sans-serif';
      g.strokeStyle = '#1b1917d9'; g.lineWidth = 4; g.strokeText(t(ad), X(x), Y(z));
      g.fillStyle = su ? '#bfe3e6' : tur ? '#f6e8c9' : '#e8d7b4'; g.fillText(t(ad), X(x), Y(z));
    }
    for (const s of d.simgeler) simgeCiz(g, s.tur, X(s.x), Y(s.z), 10);
    if (!d.aracta) simgeCiz(g, 'arac', X(d.arac.x), Y(d.arac.z), 9.5, Math.PI - d.arac.yon);
    for (const q of d.rakipler) this.nokta(g, X(q.x), Y(q.z), q.renk);
    if (d.hedef) simgeCiz(g, d.hedef.tur, X(d.hedef.x), Y(d.hedef.z), 12);
    simgeCiz(g, 'oyuncu', X(d.oyuncu.x), Y(d.oyuncu.z), 11, Math.PI - d.oyuncu.yon);
    if (this.arti) { g.strokeStyle = '#1b1917'; for (const [w, c] of [[5, '#1b1917'], [2, '#f6e8c9']] as const) { g.lineWidth = w; g.strokeStyle = c; g.beginPath(); g.moveTo(W / 2 - 13, H / 2); g.lineTo(W / 2 + 13, H / 2); g.moveTo(W / 2, H / 2 - 13); g.lineTo(W / 2, H / 2 + 13); g.stroke(); } }
  }
}
