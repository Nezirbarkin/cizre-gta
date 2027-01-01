import * as THREE from 'three';
import { Arac, ARACLAR } from '../arac/arac';
import { Ekip } from '../aranma/ekip';
import type { AracModeli } from '../arac/aracModeli';
import { t } from '../cekirdek/metin';
import { yoldaYer } from '../dunya/baslangic';
import { yuzeyBul } from '../dunya/yuzey';
import type { Adim, Basarisizlik, KasaAdi } from './adim';
import { AdimIsi, type SahaOrtami } from './adimIsi';
import { AraIsi, CekIsi, FotoIsi, GitIsi, ItIsi, KacIsi, TakipIsi, TeslimIsi, ToplaIsi, YarisIsi, YolcuIsi } from './adimIsleri';
import { CatismaIsi } from '../silah/catismaIsi';
import { kasaModeli } from './nesneler';

const ISLER = { git: GitIsi, topla: ToplaIsi, cek: CekIsi, foto: FotoIsi, takip: TakipIsi, it: ItIsi, kac: KacIsi, yaris: YarisIsi, yolcu: YolcuIsi, ara: AraIsi, teslim: TeslimIsi, catisma: CatismaIsi } as const;
const KONVOY_RENGI = ['#1f3f66', '#8a1f1c', '#e4e0d6'];

/** Süren adımın dünyadaki hâli: yapılacak iş, aracın yükü ve peşinden gelen konvoy. */
export class Saha {
  is: AdimIsi | null = null;
  private adim: Adim | null = null;
  private kasa: { ad: KasaAdi; m: THREE.Object3D } | null = null;
  private konvoy: { ekip: Ekip; renk: string }[] = [];
  private sarsintiBas = 0;
  /** Çekilip getirilen araç, oyuncu uzaklaşana kadar yerinde kalır. */
  private kalan: AdimIsi[] = [];

  constructor(private o: SahaOrtami, private aracModeli: AracModeli) {}

  /** Yeni adımı kurar; yük ve konvoy adımlar arasında sürer. */
  basla(a: Adim | null): void {
    this.isiKapat();
    this.adim = a;
    this.sarsintiBas = this.o.arac.sarsinti;
    if (!a) { this.temizle(); return; }
    const Is = ISLER[a.tur as keyof typeof ISLER];
    if (Is) this.is = new Is(a, this.o);
    this.kasaKur(a.kasa ?? null);
    const n = a.konvoy ?? 0;
    while (this.konvoy.length > n) this.o.fizik.dunya.removeRigidBody(this.konvoy.pop()!.ekip.arac.govde);
    for (let i = this.konvoy.length; i < n; i++) {
      const y = yoldaYer(this.o.arac.konum.x, this.o.arac.konum.z, -11 - i * 9);
      this.konvoy.push({ ekip: new Ekip(new Arac(this.o.fizik, i % 2 ? 'hatchback' : 'sedan', y)), renk: KONVOY_RENGI[i % KONVOY_RENGI.length] });
    }
  }

  /** Oyuncu görevdeki bir çatışmanın içinde mi? */
  get catismada(): boolean { return this.is instanceof CatismaIsi && this.is.surer; }

  private isiKapat(): void {
    const is = this.is;
    this.is = null;
    if (!is) return;
    if (is instanceof CekIsi && is.bitti) this.kalan.push(is); else is.temizle();
  }

  temizle(): void {
    this.isiKapat();
    this.adim = null;
    this.kasaKur(null);
    for (const k of this.konvoy) this.o.fizik.dunya.removeRigidBody(k.ekip.arac.govde);
    this.konvoy = [];
  }
  /** Geride kalan araçları da kaldırır (menüye dönerken). */
  hepsiniTemizle(): void {
    this.temizle();
    for (const k of this.kalan) k.temizle();
    this.kalan = [];
  }

  private kasaKur(ad: KasaAdi | null): void {
    if (this.kasa?.ad === ad) return;
    this.kasa?.m.removeFromParent();
    this.kasa = ad ? { ad, m: kasaModeli(ad) } : null;
    if (this.kasa) this.o.sahne.add(this.kasa.m);
  }

  get araclar(): { arac: Arac; renk: string }[] {
    return [...(this.is?.araclar ?? []), ...this.kalan.flatMap((k) => k.araclar), ...this.konvoy.map((k) => ({ arac: k.ekip.arac, renk: k.renk }))];
  }
  get konvoyAraclari(): Arac[] { return this.konvoy.map((k) => k.ekip.arac); }

  /** Yükün ya da yolcunun dayanma payı, 0–1; ölçülmüyorsa null. */
  get dayanim(): number | null { const y = this.adim?.yuk; return y ? Math.max(0, 1 - (this.o.arac.sarsinti - this.sarsintiBas) / y) : null; }

  /** Neyin sarsıldığı: çekme halatı, kasadaki yük ya da yolcular. */
  private get yukTuru(): 'halat' | 'yuk' | 'yolcu' { const a = this.adim!; return a.tur === 'cek' ? 'halat' : a.kasa && a.kasa !== 'cicek' ? 'yuk' : 'yolcu'; }

  /** Sabit adım. Adım bittiyse 'bitti', olmadıysa nedeni döner. */
  adimla(): 'bitti' | Basarisizlik | null {
    this.konvoyuSur();
    const is = this.is;
    if (this.dayanim === 0) return this.yukTuru;
    if (!is) return null;
    is.adimla();
    return is.neden ?? (is.bitti ? 'bitti' : null);
  }

  /** Konvoy, oyuncunun aracını yoldan izler; çok geride kalan yola yeniden konur. */
  private konvoyuSur(): void {
    const p = this.o.arac.konum, g = this.o.arac.govde.linvel();
    this.konvoy.forEach(({ ekip }, i) => {
      const a = ekip.arac, k = a.konum, uz = Math.hypot(k.x - p.x, k.z - p.z), engel = [...this.o.yasam().trafik.araclar, p, ...this.konvoy.filter((_, j) => j !== i).map((q) => q.ekip.arac.konum)].filter((q) => Math.abs(q.x - k.x) + Math.abs(q.z - k.z) < 30);
      if (uz > 95) { const y = yoldaYer(p.x, p.z, -30 - i * 10); if (Math.hypot(y.konum.x - p.x, y.konum.z - p.z) > 22) { a.isinla(y.konum, y.yon); ekip.sifirla(); } }
      a.adimla(ekip.komut({ x: p.x, z: p.z, vx: g.x, vz: g.z }, uz < 24, 15, 9 + i * 8.5, engel), yuzeyBul);
    });
  }

  kare(dt: number, ara: number): void {
    this.is?.kare(dt, ara);
    for (const { ekip } of this.konvoy) ekip.arac.araDeger(ara);
    const o = this.o.oyuncu.konum;
    for (const k of this.kalan.slice()) { const c = k.araclar[0].arac.konum; k.kare(dt, 1); if (Math.hypot(c.x - o.x, c.z - o.z) > 90) { k.temizle(); this.kalan.splice(this.kalan.indexOf(k), 1); } }
    this.kasaYerlestir();
  }

  private kasaYerlestir(): void {
    const K = this.kasa;
    if (!K) return;
    const a = this.o.arac, O = ARACLAR[a.ad].olcu;
    // Pikapta kasanın tabanı, motosiklette sele arkası, süslü araçta kaput.
    const [y, z] = K.ad === 'cicek' ? [this.aracModeli.kaputY, O.on - 0.85] : a.ad === 'pikap' ? [0.72, O.arka + 0.95] : a.ad === 'motosiklet' ? [0.86, O.arka + 0.34] : [O.boy + 0.02, -0.2];
    a.nokta(0, y, z, K.m.position);
    K.m.quaternion.copy(a.donus);
  }

  bilgi(): string {
    const d = this.dayanim, b = this.is?.bilgi() ?? '';
    return d === null ? b : [b, t(`is.${this.yukTuru}`, { oran: Math.ceil(d * 100) })].filter(Boolean).join('  ·  ');
  }
  get kotu(): boolean { return (this.dayanim ?? 1) < 0.35 || !!this.is?.kotu; }
}
