import * as THREE from 'three';
import fotolar from '../veri/fotolar.json';
import { el } from '../arayuz/dom';
import { sinirla, yumusat } from '../cekirdek/matematik';
import { t, type MetinAnahtari } from '../cekirdek/metin';
import type { Girdi } from '../girdi/girdi';
import { tusYaz } from '../girdi/tuslar';
import type { OmuzKamerasi } from '../oyuncu/kamera';
import type { Oyuncu } from '../oyuncu/oyuncu';

type Konu = keyof typeof fotolar;
interface Ortam { kamera: THREE.PerspectiveCamera; omuz: OmuzKamerasi; oyuncu: Oyuncu; girdi: Girdi; tuval: HTMLCanvasElement; hud: HTMLElement; deklansor: () => void; kapandi: () => void }
const EN_DAR = 18, EN_GENIS = 62;

/** Karenin puanı: 0 yapı karede değil, 1–3 yıldız. sapma: ortadan uzaklık (0 tam orta, 1 kenar). doluluk: yapının kareyi doldurma oranı. */
export function kareyiPuanla(sapma: number, doluluk: number): 0 | 1 | 2 | 3 {
  if (sapma > 0.85 || doluluk < 0.16) return 0;
  return sapma < 0.32 && doluluk > 0.42 && doluluk < 1.15 ? 3 : sapma < 0.6 && doluluk > 0.28 && doluluk < 1.6 ? 2 : 1;
}

/** Fotoğraf makinesi: bakış kameraya geçer, vizörde yapı ortalanır, deklanşöre basınca kare saklanır ve yıldız alır. */
export class FotoMakinesi {
  acik = false;
  private kok = el('div', 'foto');
  private ipucu = el('p');
  private tuslar = el('small');
  private yildizlar = el('div', 'foto-yildiz');
  private kart = el('div', 'foto-kart');
  private konu!: Konu;
  private bitince: (yildiz: number) => void = () => {};
  private cekilecek = 0;
  private kartZ = 0;
  private v = new THREE.Vector3();
  private don = new THREE.Euler(0, 0, 0, 'YXZ');

  constructor(private o: Ortam) {
    const cerceve = el('div', 'foto-cerceve');
    cerceve.append(el('i'), el('i'), el('i'), el('i'));
    this.kok.append(cerceve, this.yildizlar, this.ipucu, this.tuslar);
    this.kok.hidden = this.kart.hidden = true;
    o.hud.append(this.kok, this.kart);
  }

  ac(konu: Konu, bitince: (yildiz: number) => void): void {
    this.konu = konu;
    this.bitince = bitince;
    this.acik = true;
    this.kok.hidden = false;
    document.body.classList.add('foto-acik');
    // Vizör açılırken yapıya doğru bakılır.
    const F = fotolar[konu], k = this.o.oyuncu.konum;
    this.o.omuz.yatay = Math.atan2(k.x - F.x, k.z - F.z);
    this.o.omuz.dikey = Math.max(0.04, Math.atan2(F.y - 1.6, Math.hypot(k.x - F.x, k.z - F.z)) * 0.8);
    this.o.kamera.fov = 46;
    const g = this.o.girdi, T = g.tuslar;
    this.tuslar.textContent = g.tur === 'dokunma' ? t('foto.dokunma') : g.tur === 'gamepad' ? t('foto.tus', { cek: 'A', ileri: 'L', geri: '', cik: 'B' }).replace('L/', 'L') : t('foto.tus', { cek: tusYaz(T.etkilesim), ileri: tusYaz(T.ileri), geri: tusYaz(T.geri), cik: tusYaz(T.bin) });
  }

  kapat(): void {
    if (!this.acik) return;
    this.acik = false;
    this.cekilecek = 0;
    this.kok.hidden = true;
    document.body.classList.remove('foto-acik');
    this.o.kapandi();
  }

  /** Yapının karedeki yeri ve büyüklüğü. */
  private olc(): { sapma: number; doluluk: number } {
    const F = fotolar[this.konu], c = this.o.kamera, uz = this.v.set(F.x, F.y, F.z).distanceTo(c.position), yari = THREE.MathUtils.degToRad(c.fov) / 2;
    const p = this.v.applyMatrix4(c.matrixWorldInverse), on = -p.z;
    if (on <= 0.5) return { sapma: 9, doluluk: 0 };
    const sapma = Math.hypot(p.x / on / Math.tan(yari) / Math.max(1, c.aspect * 0.75), p.y / on / Math.tan(yari));
    return { sapma, doluluk: Math.atan(F.yaricap / uz) / yari / Math.max(1, c.aspect * 0.62) };
  }

  /** Oyun karesi: bakış, yakınlaştırma ve deklanşör. */
  kare(dt: number): void {
    const { kamera: c, omuz: O, oyuncu: o, girdi: g } = this.o, k = c.fov / 60;
    O.yatay = (O.yatay - g.bakis.x * k) % (Math.PI * 2);
    O.dikey = sinirla(O.dikey - g.bakis.y * k, -0.9, 1.2);
    o.yon = O.yatay + Math.PI;
    c.fov = sinirla(c.fov * (1 - g.hareket.y * yumusat(1.4, dt)), EN_DAR, EN_GENIS);
    c.position.set(o.konum.x + Math.sin(o.yon) * 0.16, o.konum.y + 1.64, o.konum.z + Math.cos(o.yon) * 0.16);
    c.quaternion.setFromEuler(this.don.set(O.dikey, O.yatay, 0));
    c.updateProjectionMatrix();
    c.updateMatrixWorld();
    const m = this.olc(), y = kareyiPuanla(m.sapma, m.doluluk);
    this.yildizlar.textContent = '★'.repeat(y) + '☆'.repeat(3 - y);
    this.ipucu.textContent = t(y === 3 ? 'foto.guzel' : m.sapma > (y ? 0.32 : 0.85) ? 'foto.ortala' : m.doluluk < 0.42 ? 'foto.yaklas' : 'foto.uzaklas', { ad: t(fotolar[this.konu].ad as MetinAnahtari) });
    if (g.al('menu') || g.al('egil') || g.al('bin')) { this.kapat(); return; }
    if (g.al('etkilesim') || g.al('zipla') || g.al('it')) this.cek(y);
  }

  /** Farenin sol tuşu ya da ekrandaki düğme de deklanşördür. */
  bas(): void { if (this.acik) this.o.girdi.eylemEkle('etkilesim'); }

  private cek(y: number): void {
    this.o.deklansor();
    this.cekilecek = y || -1;
  }

  /** Sahne çizildikten hemen sonra: basıldıysa kareyi küçük karta kopyalar. */
  cizildi(dt: number): void {
    if (this.kartZ > 0 && (this.kartZ -= dt) <= 0) this.kart.hidden = true;
    if (!this.cekilecek) return;
    const y = this.cekilecek, T = this.o.tuval, tuval = el('canvas'), g = tuval.getContext('2d')!, kes = Math.min(T.width, T.height * 1.35);
    this.cekilecek = 0;
    tuval.width = 324; tuval.height = 240;
    g.drawImage(T, (T.width - kes) / 2, (T.height - kes / 1.35) / 2, kes, kes / 1.35, 0, 0, 324, 240);
    this.kart.replaceChildren(tuval, el('span', '', y > 0 ? t(fotolar[this.konu].ad as MetinAnahtari) : t('foto.bos')), el('b', '', y > 0 ? '★'.repeat(y) + '☆'.repeat(3 - y) : ''));
    this.kart.hidden = false;
    this.kart.classList.remove('yeni');
    void this.kart.offsetWidth;
    this.kart.classList.add('yeni');
    this.kartZ = 3.4;
    if (y < 1) return;
    const b = this.bitince;
    this.kapat();
    b(y);
  }
}
