import { aramaCiz, haritaCiz, simgeCiz, YAPILAR, type HaritaDurumu, type Pencere } from './haritaCizimi';
import { karistir, sinirla, yumusat } from '../cekirdek/matematik';
import { t } from '../cekirdek/metin';

/** Ön çizimin ölçüsü (piksel/metre) ve çizilen karenin boyu (metre). Her karede yalnızca bu resim döndürülür; oyuncu kenara yaklaşınca çevresi yeniden çizilir. */
const OLCU = 2.3, KARE = 600, KAYMA = 90, EN = 188, BOY = 188, KENAR = 9, YENILEME = 1 / 30;

/** Sol alttaki kemer biçimli küçük harita. */
export class KucukHarita {
  readonly kok = document.createElement('div');
  private resim: HTMLCanvasElement;
  private tuval = document.createElement('canvas');
  private g: CanvasRenderingContext2D;
  private oran = 1;
  private yaricap = 62;
  private bekle = 0;
  donsun = true;

  private pencere: Pencere = { x0: 1e6, z0: 1e6, x1: 1e6, z1: 1e6 };

  constructor(private izler: Float32Array, private uzakEvler: Float32Array) {
    this.resim = document.createElement('canvas');
    this.resim.width = this.resim.height = KARE * OLCU;
    this.kok.className = 'kharita';
    this.kok.setAttribute('role', 'img');
    this.kok.setAttribute('aria-label', t('harita.kucuk'));
    this.g = this.tuval.getContext('2d')!;
    this.kok.append(this.tuval);
    this.boyutla();
    addEventListener('resize', () => this.boyutla());
  }

  private boyutla(): void {
    this.oran = Math.min(2, devicePixelRatio || 1);
    this.tuval.width = EN * this.oran;
    this.tuval.height = BOY * this.oran;
    this.bekle = 0;
  }

  /** Haritanın oyuncunun çevresindeki parçasını yeniden çizer. */
  private resimle(x: number, z: number): void {
    const p = (this.pencere = { x0: x - KARE / 2, z0: z - KARE / 2, x1: x + KARE / 2, z1: z + KARE / 2 }), g = this.resim.getContext('2d')!;
    g.setTransform(OLCU, 0, 0, OLCU, -p.x0 * OLCU, -p.z0 * OLCU);
    haritaCiz(g, this.izler, this.uzakEvler, p);
  }

  /** Kemer: altta düz, üstte yarım daire. */
  private kemer(pay: number): void {
    const g = this.g, r = EN / 2 - pay;
    g.beginPath();
    g.moveTo(pay, BOY - pay);
    g.lineTo(pay, EN / 2);
    g.arc(EN / 2, EN / 2, r, Math.PI, 0);
    g.lineTo(EN - pay, BOY - pay);
    g.closePath();
  }

  guncelle(d: HaritaDurumu, dt: number): void {
    this.bekle -= dt;
    this.yaricap += (karistir(d.aracta ? 82 : 58, 135, sinirla(d.hiz / 28, 0, 1)) - this.yaricap) * yumusat(1.6, dt);
    if (this.bekle > 0) return;
    this.bekle = YENILEME;
    const g = this.g, olcek = (EN / 2 - KENAR) / this.yaricap, mx = EN / 2, my = this.donsun ? BOY * 0.6 : BOY * 0.52, aci = this.donsun ? d.bakis + Math.PI : 0, c = Math.cos(aci), s = Math.sin(aci), o = d.oyuncu, P = this.pencere;
    if (Math.max(Math.abs(o.x - (P.x0 + P.x1) / 2), Math.abs(o.z - (P.z0 + P.z1) / 2)) > KAYMA) this.resimle(o.x, o.z);
    g.setTransform(this.oran, 0, 0, this.oran, 0, 0);
    g.clearRect(0, 0, EN, BOY);
    g.save();
    this.kemer(KENAR - 1);
    g.clip();
    // Bakılan yön yukarı gelecek biçimde harita oyuncunun çevresinde döner.
    g.translate(mx, my);
    g.rotate(aci);
    g.scale(olcek, olcek);
    g.translate(-o.x, -o.z);
    g.fillStyle = '#39332d';
    g.fillRect(o.x - 400, o.z - 400, 800, 800);
    g.drawImage(this.resim, this.pencere.x0, this.pencere.z0, KARE, KARE);
    if (d.arama) aramaCiz(g, d.arama, 1 / olcek);
    if (d.rota.length > 1) {
      g.lineJoin = g.lineCap = 'round';
      g.beginPath();
      d.rota.forEach(([x, z], i) => (i ? g.lineTo(x, z) : g.moveTo(x, z)));
      g.strokeStyle = '#1b1917'; g.lineWidth = 7 / olcek; g.stroke();
      g.strokeStyle = d.hedef?.tur === 'isaret' ? '#f3ead4' : d.hedef ? '#f2b632' : '#4fc3a1'; g.lineWidth = 4 / olcek; g.stroke();
    }
    g.restore();

    const ekran = (x: number, z: number, kenarda: boolean): [number, number] | null => {
      const dx = (x - o.x) * olcek, dz = (z - o.z) * olcek, px = dx * c - dz * s, py = dx * s + dz * c, pay = KENAR + 9;
      // Kemerin dışında kalan hedef, bulunduğu yöndeki kenarda gösterilir.
      const icinde = (k: number): boolean => { const X = mx + px * k, Y = my + py * k; return Y < BOY - pay && X > pay && X < EN - pay && (Y > EN / 2 || Math.hypot(X - EN / 2, Y - EN / 2) < EN / 2 - pay); };
      if (icinde(1)) return [mx + px, my + py];
      if (!kenarda) return null;
      let a = 0, b = 1;
      for (let i = 0; i < 9; i++) { const m = (a + b) / 2; if (icinde(m)) a = m; else b = m; }
      return [mx + px * a, my + py * a];
    };
    const koy = (tur: Parameters<typeof simgeCiz>[1], x: number, z: number, r: number, kenarda = false, yon = 0) => { const p = ekran(x, z, kenarda); if (p) simgeCiz(g, tur, p[0], p[1], r, yon); };
    for (const y of YAPILAR) koy('yapi', y.x, y.z, 7);
    for (const i of d.simgeler) koy(i.tur, i.x, i.z, 7);
    if (!d.aracta) koy('arac', d.arac.x, d.arac.z, 6.5, true, aci + Math.PI - d.arac.yon);
    for (const r of d.rakipler) { const p = ekran(r.x, r.z, true); if (p) { g.beginPath(); g.arc(p[0], p[1], 4.6, 0, 7); g.fillStyle = r.renk; g.strokeStyle = '#1b1917'; g.lineWidth = 2; g.stroke(); g.fill(); } }
    if (d.hedef) koy(d.hedef.tur, d.hedef.x, d.hedef.z, 8, true);
    simgeCiz(g, 'oyuncu', mx, my, 8, aci + Math.PI - o.yon);

    // Almaşık taş çerçeve
    g.lineWidth = KENAR - 1;
    this.kemer(KENAR / 2);
    g.strokeStyle = '#1b1917'; g.stroke();
    g.lineWidth = KENAR - 3.5;
    g.strokeStyle = '#4a443e'; g.stroke();
    g.setLineDash([13, 15]);
    g.strokeStyle = '#e8d7b4'; g.stroke();
    g.setLineDash([]);
    const kr = EN / 2 - KENAR / 2, kx = EN / 2 + Math.sin(aci) * kr, ky = EN / 2 - Math.cos(aci) * kr;
    // Kuzey işareti çerçevede dolaşır; alt düz kenara gelince gizlenir.
    if (ky < EN / 2 + 4) { g.beginPath(); g.arc(kx, Math.max(KENAR, ky), 8, 0, 7); g.fillStyle = '#1b1917'; g.fill(); g.fillStyle = '#e8d7b4'; g.font = '700 11px "Segoe UI", system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t('harita.kuzey'), kx, Math.max(KENAR, ky) + 0.5); }
  }
}
