import * as THREE from 'three';
import veri from '../veri/cevre.json';
import { karistir, yumusakAdim } from '../cekirdek/matematik';
import type { Fizik } from '../dunya/fizik';
import type { Grafik } from '../grafik/grafik';
import { Gokyuzu } from './gokyuzu';
import { Hava, type HavaAdi } from './hava';
import { IsikHaritasi } from './isikHaritasi';
import { CEVRE } from './ortak';
import { Yagis } from './yagis';
import { bosIsik, gunIsigi, SAAT_HIZI, saatSar } from './zaman';

/** Dağların ve uzak evlerin gece görünüşünü değiştiren ortak değerler. */
/** Ufuktaki dağların ışığı: ufuk rengi, hava pusu, güneşin yönü, doğrudan ışık ve gölgedeki aydınlık. */
export interface ManzaraIsigi { ufuk: { value: THREE.Color }; pus: { value: number }; gunes: { value: THREE.Vector3 }; isik: { value: THREE.Color }; golge: { value: THREE.Color } }

/** Günün saati, hava ve bunlara bağlı bütün ışıklar. */
export class Cevre {
  saat = veri.baslangicSaat;
  readonly hava = new Hava();
  readonly lambalar = new IsikHaritasi();
  readonly manzara: ManzaraIsigi = { ufuk: { value: new THREE.Color() }, pus: { value: 0 }, gunes: { value: new THREE.Vector3(0, 1, 0) }, isik: { value: new THREE.Color() }, golge: { value: new THREE.Color() } };
  private gok = new Gokyuzu();
  private yagis: Yagis;
  private g = bosIsik();
  private renk = new THREE.Color();
  private zaman = 0;

  constructor(private grafik: Grafik, fizik: Fizik) {
    this.yagis = new Yagis(fizik);
    grafik.sahne.add(this.gok.grup, this.lambalar.grup, this.yagis.grup);
    this.uygula(0);
  }

  /** Lambaların yanma oranı (0–1); karanlık yağmurda ve yoğun tozda gündüz de yanarlar. */
  get gece(): number { return Math.min(1, Math.max(this.g.lamba, this.hava.d.yagmur * 0.75 * yumusakAdim(0.5, 1, this.hava.d.yagmur), this.hava.d.toz * 0.5 * yumusakAdim(0.7, 1, this.hava.d.toz))); }
  /** Karanlık oranı (0 gündüz, 1 gece); havadan etkilenmez. */
  get karanlik(): number { return this.g.lamba; }
  get islak(): number { return this.hava.islak; }

  /** Yeni oyun ya da açılan kayıt: saat ve hava beklemeden yerine oturur. */
  bastan(saat = veri.baslangicSaat, hava: HavaAdi = 'acik'): void {
    this.hava.sabit = false;
    this.saatSec(saat);
    this.havaSec(hava);
  }

  saatSec(s: number): void { this.saat = saatSar(s); }
  havaSec(h: HavaAdi, hemen = true): void { this.hava.sec(h, hemen); }

  oranAyarla(o: number): void { this.yagis.oranAyarla(o); }

  /** ilerle: oyun sürüyorsa saat ve hava da ilerler; menüde görüntü canlı kalır ama saat durur. */
  guncelle(dt: number, ilerle: boolean): void {
    if (ilerle) { this.saat = saatSar(this.saat + dt * SAAT_HIZI); this.hava.guncelle(dt); }
    this.uygula(dt);
  }

  private uygula(dt: number): void {
    const g = gunIsigi(this.saat, this.g), h = this.hava.d, { grafik } = this;
    this.zaman = (this.zaman + dt) % 1000;
    this.gok.guncelle(g, h.bulut, h.gri, h.toz, dt);
    const ufuk = this.gok.ufuk;
    g.guc *= h.guc;
    if (h.toz > 0) g.isik.lerp(this.renk.set(0xffa858), h.toz * 0.45);
    // Bulut güneşi örtünce gölgeler kaybolur ama ortam aydınlığı çok düşmez.
    const kapali = h.gri, gun = 1 - g.lamba;
    // Gece zaten karanlıktır; kötü hava ortamı daha da karartıp oyunu görünmez yapmasın.
    const ortam = karistir(h.ortam, 1, g.lamba * 0.75);
    grafik.isikAyarla({
      yon: g.yon, renk: g.isik, guc: g.guc, yUst: g.yUst, yAlt: g.yAlt, yGuc: g.yGuc * (1 + kapali * 0.55 * gun) * karistir(1, ortam, 0.6),
      sis: ufuk, sisYogunluk: veri.sis * h.sis * (1 + 0.35 * g.lamba), pozlama: g.pozlama,
    });
    const o = CEVRE.cevreOrtam.value, L = (g.ortam[0] + g.ortam[1] + g.ortam[2]) / 3;
    for (let i = 0; i < 3; i++) o[i] = karistir(g.ortam[i], L * [0.96, 1, 1.05][i], kapali * 0.8) * ortam;
    if (h.toz > 0) { o[0] *= karistir(1, 1.08, h.toz); o[1] *= karistir(1, 0.88, h.toz); o[2] *= karistir(1, 0.62, h.toz); }
    // Bulutlu havada ve gece, gündüz çekilmiş gökyüzündeki güneş yansımasın.
    o[3] = karistir(60, 1.1, Math.max(kapali, Math.min(1, g.lamba * 1.5), h.toz));
    const d = CEVRE.cevreDurum.value;
    d[0] = this.gece;
    d[1] = this.hava.islak;
    d[2] = Math.max(g.pencere, kapali * 0.12);
    d[3] = this.zaman;
    this.lambalar.guncelle(dt, this.gece, veri.sis * h.sis, grafik.tuval.height, grafik.kamera.fov, grafik.kamera.position);
    const m = this.manzara;
    m.ufuk.value.copy(ufuk);
    m.pus.value = Math.min(1, h.yagmur * 0.82 + h.toz * 0.97 + (h.gri - h.yagmur * 0.9) * 0.3);
    m.gunes.value.copy(g.yon);
    m.isik.value.copy(g.isik).multiplyScalar(g.guc / Math.PI);
    m.golge.value.copy(g.yUst).multiplyScalar((g.yGuc * (1 + kapali * 0.55 * gun)) / Math.PI);
    for (const k of ['r', 'g', 'b'] as const) m.golge.value[k] += o[k === 'r' ? 0 : k === 'g' ? 1 : 2] * 0.12;
    // Yağmur ve toz tanelerinin rengi ortam ışığına uyar.
    const p = 0.12 + 0.88 * (ufuk.r * 0.3 + ufuk.g * 0.55 + ufuk.b * 0.15);
    if (h.toz > h.yagmur) this.renk.setRGB(p * 1.05, p * 0.8, p * 0.5); else this.renk.setRGB(p * 0.95, p, p * 1.08);
    this.yagis.guncelle(dt, h.yagmur, h.toz, this.renk, grafik.kamera, grafik.tuval.height);
  }
}
