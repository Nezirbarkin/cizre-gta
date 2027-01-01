import * as THREE from 'three';
import { t } from '../cekirdek/metin';
import type { GorevAdi } from '../kayit/kayit';
import { aletModeli, Kurucu, kurulu, nesneModeli } from './nesneler';
import { ALETLER } from '../oyun/aletAvi';

/** Tamirhanenin cephesi: yerleşimdeki dükkânın önü. +z sokağa, +x bakana göre sağa. */
const YER = { x: -9.4306, z: -28.0601, yon: 1.492 }, GORUNME = 130, SUTUN = 10;
const YAZI = { en: 1024, boy: 152 };

/** Hikâye ilerledikçe ve aletler bulundukça dolan tamirhane. */
export class Tamirhane {
  readonly kok = new THREE.Group();
  private aletler: THREE.Mesh[] = [];
  private parcalar: { gorev: GorevAdi; o: THREE.Object3D }[] = [];

  constructor(sahne: THREE.Object3D) {
    const k = this.kok, koy = (gorev: GorevAdi, o: THREE.Object3D, x: number, y: number, z: number) => { o.position.set(x, y, z); o.visible = false; this.parcalar.push({ gorev, o }); k.add(o); };
    k.position.set(YER.x, 0, YER.z);
    k.rotation.y = YER.yon;
    // Alet panosu: bulunan her alet kendi yerine asılır, boş yerlerin çivisi durur.
    const pano = new Kurucu().kutu('#7a5a3a', [-2.4, 1.5, -0.8], [3.56, 1.5, 0.03]).kutu('#5a3f28', [-2.4, 2.27, -0.785], [3.66, 0.06, 0.06]).kutu('#5a3f28', [-2.4, 0.73, -0.785], [3.66, 0.06, 0.06]);
    ALETLER.forEach((a, i) => {
      const x = -2.4 + ((i % SUTUN) - (SUTUN - 1) / 2) * 0.35, y = 1.97 - Math.floor(i / SUTUN) * 0.48, m = aletModeli(a.bicim);
      pano.kutu('#c9b48c', [x, y + 0.13, -0.775], [0.014, 0.014, 0.03]);
      m.position.set(x, y, -0.75);
      m.scale.setScalar(0.82);
      m.visible = false;
      this.aletler.push(m);
      k.add(m);
    });
    k.add(kurulu('tamir-pano', () => pano.bitir()));
    const defter = nesneModeli('kitap');
    defter.rotation.set(-Math.PI / 2, 0, 0.35);
    koy('dedeninDefteri', defter, 0.05, 0.87, 0.42);
    koy('camGibi', kurulu('tamir-ayna', () => new Kurucu().kutu('#6b4427', [0, 0, 0], [1.24, 1.5, 0.05]).kutu('#b9d3da', [0, 0, 0.022], [1.08, 1.34, 0.02]).kutu('#dcebee', [-0.2, 0.16, 0.034], [0.1, 0.9, 0.002], [0, 0, -0.5]).kutu('#dcebee', [0.02, 0.1, 0.034], [0.04, 0.9, 0.002], [0, 0, -0.5]).bitir()), 2.6, 1.5, -0.78);
    koy('kayipTakim', nesneModeli('sandik'), 1.25, 0.19, 0.42);
    koy('buyukAcilis', this.acilis(), 0, 0, 0);
    sahne.add(k);
  }

  /** Açılışın tabelası, bayrakları ve çiçekleri. */
  private acilis(): THREE.Group {
    const g = new THREE.Group(), tuval = document.createElement('canvas'), c = tuval.getContext('2d')!;
    tuval.width = YAZI.en; tuval.height = YAZI.boy;
    c.fillStyle = '#1f4a52'; c.fillRect(0, 0, YAZI.en, YAZI.boy);
    c.strokeStyle = '#ecd9ae'; c.lineWidth = 5; c.strokeRect(11, 11, YAZI.en - 22, YAZI.boy - 22);
    c.fillStyle = '#ecd9ae'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.font = '700 74px "Palatino Linotype", Palatino, Georgia, serif';
    c.fillText(t('gorev.acilis.tabela'), YAZI.en / 2, YAZI.boy / 2 + 4, YAZI.en - 110);
    const doku = new THREE.CanvasTexture(tuval);
    doku.colorSpace = THREE.SRGBColorSpace;
    doku.anisotropy = 4;
    const tabela = new THREE.Mesh(new THREE.BoxGeometry(5.4, 0.8, 0.06), [0, 1, 2, 3, 4, 5].map((i) => new THREE.MeshStandardMaterial(i === 4 ? { map: doku, roughness: 0.6 } : { color: 0x16343a, roughness: 0.7 })));
    tabela.position.set(0, 3.02, 0.3);
    const s = new Kurucu(), RENK = ['#c8452f', '#e0b04a', '#2f7f74', '#f0e4c8'];
    for (let i = 0; i < 26; i++) {
      const u = i / 25, x = -5 + u * 10, y = 2.72 - Math.sin(u * Math.PI) * 0.34;
      s.kutu(RENK[i % 4], [x, y - 0.13, 1.05], [0.2, 0.2, 0.006], [0, 0, Math.PI / 4]).kutu('#4a443e', [x, y, 1.05], [0.41, 0.012, 0.012], [0, 0, -Math.cos(u * Math.PI) * 0.106]);
    }
    for (const x of [-3.35, 3.5]) {
      s.boru('#a4512f', [x, 0.2, 0.55], 0.16, 0.4, [0, 0, 0], 0.22).kure('#3f7a3c', [x, 0.58, 0.55], 0.27, [1, 0.85, 1]);
      for (let i = 0; i < 16; i++) { const a = i * 2.4, e = 0.05 + (i % 5) * 0.26; s.kure(RENK[i % 3 ? 0 : 3], [x + Math.cos(e) * Math.cos(a) * 0.27, 0.58 + Math.sin(e) * 0.23, 0.55 + Math.cos(e) * Math.sin(a) * 0.27], 0.05); }
    }
    g.add(tabela, kurulu('tamir-acilis', () => s.bitir()));
    return g;
  }

  guncelle(k: { x: number; z: number }, biten: ReadonlySet<string>, aletler: ReadonlySet<number>): void {
    this.kok.visible = Math.hypot(k.x - YER.x, k.z - YER.z) < GORUNME;
    if (!this.kok.visible) return;
    for (const p of this.parcalar) p.o.visible = biten.has(p.gorev);
    this.aletler.forEach((m, i) => { m.visible = aletler.has(i); });
  }
}
