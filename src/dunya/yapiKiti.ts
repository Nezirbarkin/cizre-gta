import { PARLAK } from '../cevre/lambaTurleri';
import * as THREE from 'three';
import type { MalzemeAdi, Secenek, V3, Yigin } from './yigin';
import { sinirla } from '../cekirdek/matematik';
import { tabelaUv } from './tabelaDuzeni';
import { kaldirma } from './yukseklik';
import type { DukkanAdi } from './yerlesim';

const KARE = new THREE.PlaneGeometry(1, 1);
const TOP = new THREE.IcosahedronGeometry(1, 1);

export type ModelAdi = 'klima' | 'sandalye' | 'elektrik_kutusu' | 'cop_kovasi' | 'lastik';

/**
 * Cizre sokağının yapı parçaları. Yerel eksen: x cephe boyunca, y yukarı, z sokaktan içeri.
 * Cephe düzlemi z = 0'dır; sokağa taşan parçalar eksi z'dedir.
 */
export class YapiKiti {
  readonly modeller = new Map<ModelAdi, THREE.Matrix4[]>();
  /** Güvercinlerin konabileceği dam kenarları (dünya koordinatı). */
  readonly konaklar: THREE.Vector3[] = [];

  constructor(readonly y: Yigin, private r: () => number, readonly yaprakOrani: number) {}

  model(ad: ModelAdi, k: V3, donusY = 0, olcek = 1): void {
    const m = this.y.cerceve.clone().multiply(this.y.yerel(k, [0, donusY, 0])).scale(new THREE.Vector3(olcek, olcek, olcek));
    m.elements[13] += this.y.yukselt(...k);
    this.modeller.set(ad, [...(this.modeller.get(ad) ?? []), m]);
  }

  /** Dükkân tabelası; yazılar tek bir ortak dokudan okunur. */
  tabela(k: V3, en: number, boy: number, ad: DukkanAdi, zemin: string): void {
    const [x, y, z] = k, h = boy / 2, w = en / 2;
    this.y.kutu('metal', [x, y, z + 0.06], [en + 0.08, boy + 0.08, 0.1], { renk: 0x3a3733, seviye: 'orta' });
    this.y.dortgen('tabela', [[x + w, y - h, z], [x - w, y - h, z], [x - w, y + h, z], [x + w, y + h, z]], { uv: tabelaUv(ad) });
    this.y.kutu('plastik', [x, y, z + 0.04], [en, boy, 0.1], { renk: zemin, seviye: 'uzak' });
  }

  /** Pencerenin gece yanıp yanmayacağını belirleyen, yere göre hep aynı kalan sayı. */
  pencereIsigi(x: number, y: number): number {
    const p = this.y.dunyaNoktasi(x, y, 0), s = Math.sin(p.x * 12.99 + p.y * 4.1 + p.z * 78.23) * 43758.55;
    return PARLAK.pencere + (s - Math.floor(s)) * 0.98;
  }

  pencere(x: number, y: number, en: number, boy: number, s: { demir?: boolean; dograma?: number; denizlik?: number } = {}): void {
    const Y = this.y, d = s.dograma ?? 0xe9e4da, k = 0.07;
    const camlar = [0x1c2830, 0x26323a, 0x6d675c, 0x35302b];
    Y.kutu('cam', [x, y, -0.005], [en, boy, 0.03], { renk: camlar[Math.floor(this.r() * camlar.length)], parlak: this.pencereIsigi(x, y) });
    for (const i of [-1, 1]) {
      Y.kutu('plastik', [x + (i * en) / 2, y, -0.03], [k, boy + k, 0.07], { renk: d });
      Y.kutu('plastik', [x, y + (i * boy) / 2, -0.03], [en + k, k, 0.07], { renk: d });
    }
    Y.kutu('plastik', [x, y, -0.03], [k * 0.8, boy, 0.06], { renk: d });
    Y.kutu('beton', [x, y - boy / 2 - 0.08, -0.09], [en + 0.3, 0.07, 0.22], { renk: s.denizlik ?? 0xd8cfbf });
    if (s.demir) {
      const n = Math.max(4, Math.round(en / 0.16));
      for (let i = 0; i <= n; i++) Y.kutu('metal', [x - en / 2 + (i * en) / n, y, -0.15], [0.016, boy + 0.1, 0.016], { renk: 0x25221f });
      for (const h of [-0.42, 0, 0.42]) Y.kutu('metal', [x, y + h * boy, -0.15], [en + 0.06, 0.02, 0.022], { renk: 0x25221f });
      for (const i of [-1, 1]) for (const h of [-0.42, 0.42]) Y.kutu('metal', [x + (i * en) / 2, y + h * boy, -0.07], [0.018, 0.018, 0.17], { renk: 0x25221f });
    }
  }

  /** Kapı önü basamağı. Bina, önündeki kaldırımdan yüksekte kalıyorsa kaldırıma kadar basamak iner. */
  esik(x: number, en: number, der: number, h: number, mal: MalzemeAdi, renk: number): void {
    const Y = this.y, k = Y.kaldir, p = Y.dunyaNoktasi(x, 0, -der), bosluk = typeof k === 'object' ? Math.max(0, k.bina - kaldirma(p.x, p.z)) : 0;
    if (typeof k === 'object') Y.kaldir = k.bina;
    const dip = bosluk ? bosluk + 0.1 : 0;
    for (let i = 0; i === 0 || (i < 8 && h - i * 0.17 > 0.06 - bosluk); i++) Y.kutu(mal, [x, (h - i * 0.17 - dip) / 2, i ? -der - (i - 0.5) * 0.3 : -der / 2], [en, h - i * 0.17 + dip, i ? 0.3 : der], { renk, engel: true });
    Y.kaldir = k;
  }

  /** Kabartmalı demir avlu kapısı kanadı. Menteşe (x, 0, z) noktasındadır. */
  kapiKanadi(x: number, z: number, en: number, boy: number, aci: number, renk: number, yon: 1 | -1): void {
    const Y = this.y, eski = Y.cerceve.clone();
    Y.cerceve.multiply(Y.yerel([x, 0, z], [0, aci, 0]));
    const m = (yon * en) / 2;
    Y.kutu('metal', [m, boy / 2 + 0.05, 0], [en, boy, 0.045], { renk, engel: true });
    const acik = new THREE.Color(renk).multiplyScalar(1.35).getHex();
    for (const [h, b] of [[0.27, 0.36], [0.72, 0.42]] as const) {
      for (const yz of [-0.03, 0.03]) {
        Y.kutu('metal', [m, boy * h + 0.05, yz], [en * 0.74, boy * b, 0.02], { renk: acik });
        Y.kutu('metal', [m, boy * h + 0.05, yz * 1.4], [en * 0.32, en * 0.32, 0.02], { renk, donus: [0, 0, Math.PI / 4] });
      }
    }
    Y.kutu('metal', [yon * (en - 0.09), boy * 0.5, -0.06], [0.03, 0.2, 0.05], { renk: 0xb9a06a });
    Y.cerceve.copy(eski);
  }

  balkon(x: number, y: number, en: number, derin: number, renk: number, dolu = false): void {
    const Y = this.y;
    Y.kutu('siva', [x, y - 0.08, -derin / 2], [en, 0.16, derin], { renk, engel: true });
    if (dolu) {
      Y.kutu('siva', [x, y + 0.42, -derin + 0.06], [en, 0.84, 0.12], { renk });
      for (const s of [-1, 1]) Y.kutu('siva', [x + s * (en / 2 - 0.06), y + 0.42, -derin / 2 + 0.05], [0.12, 0.84, derin - 0.1], { renk });
      Y.kutu('beton', [x, y + 0.87, -derin + 0.06], [en + 0.06, 0.07, 0.2], { renk: 0xd8cfbf });
    }
    const n = dolu ? -1 : Math.round(en / 0.13);
    for (let i = 0; i <= n; i++) Y.kutu('metal', [x - en / 2 + 0.03 + (i * (en - 0.06)) / n, y + 0.47, -derin + 0.04], [0.018, 0.94, 0.018], { renk: 0x393530 });
    const m = dolu ? 0 : Math.round(derin / 0.13);
    for (const s of [-1, 1]) {
      for (let i = 0; i < m; i++) Y.kutu('metal', [x + s * (en / 2 - 0.03), y + 0.47, -derin + 0.04 + (i * derin) / m], [0.018, 0.94, 0.018], { renk: 0x393530 });
      if (!dolu) Y.kutu('metal', [x + s * (en / 2 - 0.03), y + 0.96, -derin / 2], [0.045, 0.035, derin], { renk: 0x393530, seviye: 'orta' });
      Y.engel([x + s * (en / 2 - 0.03), y + 0.48, -derin / 2], [0.06, 0.98, derin]);
    }
    if (!dolu) Y.kutu('metal', [x, y + 0.96, -derin + 0.04], [en, 0.035, 0.045], { renk: 0x393530, seviye: 'orta' });
    Y.engel([x, y + 0.48, -derin + 0.04], [en, 0.98, 0.06]);
    // Balkon kapısı
    this.pencere(x, y + 1.07, 1.3, 2.08);
  }

  kepenk(x: number, en: number, boy: number, acik: number, renk: number, karanlik = true): void {
    const Y = this.y, alt = boy * acik, n = Math.max(1, Math.round((boy - alt) / 0.16));
    for (let i = 0; i < n; i++) Y.kutu('metal', [x, alt + (i + 0.5) * ((boy - alt) / n), -0.02 - (i % 2) * 0.012], [en, (boy - alt) / n, 0.04], { renk, seviye: 'orta' });
    if (acik < 0.5) Y.kutu('metal', [x, (boy + alt) / 2, -0.03], [en, boy - alt, 0.04], { renk, seviye: 'uzak' });
    Y.kutu('metal', [x, boy + 0.14, -0.12], [en + 0.2, 0.28, 0.26], { renk: 0x6e6860 });
    for (const s of [-1, 1]) Y.kutu('metal', [x + s * (en / 2 + 0.05), boy / 2, -0.04], [0.09, boy, 0.1], { renk: 0x5c564f });
    if (acik > 0 && karanlik) Y.kutu('ahsap', [x, alt / 2, 0.0], [en, alt, 0.02], { renk: 0x14100d });
  }

  tente(x: number, y: number, en: number, derin: number, r1: number, r2: number): void {
    const n = Math.round(en / 0.42), aci = 0.36;
    for (let i = 0; i < n; i++) {
      const X = x - en / 2 + ((i + 0.5) * en) / n, renk = i % 2 ? r1 : r2;
      this.y.kutu('kumas', [X, y - Math.sin(aci) * derin * 0.5, -Math.cos(aci) * derin * 0.5], [en / n, 0.02, derin], { renk, donus: [-aci, 0, 0] });
      this.y.kutu('kumas', [X, y - Math.sin(aci) * derin - 0.1, -Math.cos(aci) * derin], [en / n, 0.2, 0.015], { renk });
    }
    for (const s of [-1, 1]) this.y.cubuk('metal', [x + (s * en) / 2, y - 0.75, 0], [x + (s * en) / 2, y - Math.sin(aci) * derin, -Math.cos(aci) * derin], 0.014, { renk: 0x8a857c });
  }

  /** Düz dam: döşeme, korkuluk duvarı ve damların tipik eşyaları. */
  dam(x0: number, x1: number, z0: number, z1: number, y: number, renk: number, s: { bosluk?: [number, number]; korkuluk?: number; taht?: boolean; mal?: MalzemeAdi } = {}): void {
    const Y = this.y, en = x1 - x0, der = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, h = s.korkuluk ?? 0.8, mal = s.mal ?? 'siva';
    Y.kutu('beton', [cx, y - 0.04, cz], [en - 0.1, 0.1, der - 0.1], { renk: 0xcfc6b6 });
    const parca = (a: number, b: number) => {
      if (b - a < 0.05) return;
      Y.kutu(mal, [(a + b) / 2, y + h / 2, z0 + 0.09], [b - a, h, 0.18], { renk, engel: true });
      Y.kutu('beton', [(a + b) / 2, y + h + 0.03, z0 + 0.09], [b - a + 0.04, 0.07, 0.26], { renk: 0xd9d0c0 });
    };
    if (s.bosluk) { parca(x0, s.bosluk[0]); parca(s.bosluk[1], x1); } else parca(x0, x1);
    Y.kutu(mal, [cx, y + h / 2, z1 - 0.09], [en, h, 0.18], { renk, engel: true });
    for (const X of [x0 + 0.09, x1 - 0.09]) {
      Y.kutu(mal, [X, y + h / 2, cz], [0.18, h, der - 0.36], { renk, engel: true });
      Y.kutu('beton', [X, y + h + 0.03, cz], [0.26, 0.07, der - 0.3], { renk: 0xd9d0c0 });
    }
    Y.kutu('beton', [cx, y + h + 0.03, z1 - 0.09], [en + 0.04, 0.07, 0.26], { renk: 0xd9d0c0 });
    for (let i = 0; i < 3; i++) this.konaklar.push(Y.araziNoktasi(x0 + 0.4 + this.r() * (en - 0.8), y + h + 0.065, i % 2 ? z0 + 0.09 : z1 - 0.09));
    this.gunesEnerjisi(x0 + 1.6, y, z1 - 1.5);
    if (this.r() > 0.45) this.suDeposu(x1 - 1.1, y, z1 - 1.1);
    if (this.r() > 0.35) this.canak(x1 - 0.5, y + h, z0 + 0.5);
    if (s.taht) this.taht(cx + 0.4, y, z0 + der * 0.42);
    if (en > 6 && this.r() > 0.4) this.camasir([x0 + 0.5, y, z0 + der * 0.72], [x1 - 0.5, y, z0 + der * 0.72]);
  }

  gunesEnerjisi(x: number, y: number, z: number): void {
    const Y = this.y, a = 0.72;
    for (const s of [-0.55, 0.55]) {
      Y.kutu('cam', [x + s, y + 0.72, z - 0.35], [1.02, 0.07, 1.75], { renk: 0x16243a, donus: [-a, 0, 0] });
      Y.kutu('metal', [x + s, y + 0.69, z - 0.33], [1.08, 0.06, 1.81], { renk: 0xa7a39b, donus: [-a, 0, 0] });
    }
    Y.silindir('metal', [x, y + 1.62, z + 0.42], 0.27, 2.1, { renk: 0xdedbd3, donus: [0, 0, Math.PI / 2], kenar: 16 });
    for (const s of [-0.85, 0.85]) {
      Y.cubuk('metal', [x + s, y, z + 0.42], [x + s, y + 1.5, z + 0.42], 0.022, { renk: 0x8d8981 });
      Y.cubuk('metal', [x + s, y, z - 1.0], [x + s, y + 1.35, z + 0.4], 0.02, { renk: 0x8d8981 });
    }
    Y.engel([x, y + 0.9, z], [2.3, 1.8, 1.2]);
  }

  suDeposu(x: number, y: number, z: number): void {
    const renk = this.r() > 0.5 ? 0x2f5f8f : 0xe4e2dc;
    this.y.silindir('plastik', [x, y + 0.75, z], 0.52, 1.2, { renk, kenar: 18, engel: true });
    this.y.silindir('plastik', [x, y + 1.42, z], 0.5, 0.16, { renk, ust: 0.2, kenar: 18 });
    this.y.kutu('briket', [x, y + 0.08, z], [1.1, 0.16, 1.1]);
  }

  canak(x: number, y: number, z: number): void {
    const g = new THREE.SphereGeometry(0.62, 16, 6, 0, Math.PI * 2, 0, 0.72);
    this.y.geo('plastik', g, this.y.yerel([x, y + 0.35, z], [2.2, 0.5, 0]), { renk: 0xd6d3cc });
    this.y.cubuk('metal', [x, y - 0.3, z], [x, y + 0.45, z], 0.025, { renk: 0x77726a });
  }

  /** Yaz geceleri damda uyunan demir taht. */
  taht(x: number, y: number, z: number, en = 2.6, der = 2): void {
    const Y = this.y, h = 0.5;
    for (const i of [-1, 1]) for (const j of [-1, 1]) Y.kutu('metal', [x + (i * en) / 2, y + 0.45, z + (j * der) / 2], [0.05, 0.9, 0.05], { renk: 0x3f6a78 });
    for (const j of [-1, 1]) for (const k of [0.55, 0.88]) Y.kutu('metal', [x, y + k, z + (j * der) / 2], [en, 0.03, 0.03], { renk: 0x3f6a78 });
    for (const k of [0.55, 0.88]) Y.kutu('metal', [x + en / 2, y + k, z], [0.03, 0.03, der], { renk: 0x3f6a78 });
    Y.kutu('ahsap', [x, y + h - 0.06, z], [en, 0.06, der], { renk: 0x7a5a3a });
    Y.kutu('kilim', [x, y + h, z], [en * 0.96, 0.07, der * 0.94], { tekDoku: true });
    Y.kutu('kumas', [x + en * 0.38, y + h + 0.15, z - der * 0.24], [0.4, 0.26, 0.72], { renk: 0x8d2f2a, donus: [0, 0, 0.35] });
    Y.kutu('kumas', [x + en * 0.38, y + h + 0.15, z + der * 0.24], [0.4, 0.26, 0.72], { renk: 0xc79a4b, donus: [0, 0, 0.35] });
    Y.engel([x, y + h / 2, z], [en, h + 0.07, der]);
  }

  camasir(a: V3, b: V3): void {
    const Y = this.y, h = 1.85, n = 7, renkler = [0xf0ece2, 0x9db4c4, 0xc46a4a, 0xe6d3a0, 0x5d7f6a, 0xd9a0a0];
    for (const p of [a, b]) Y.cubuk('metal', p, [p[0], p[1] + h, p[2]], 0.02, { renk: 0x7b766e });
    Y.cubuk('metal', [a[0], a[1] + h, a[2]], [b[0], b[1] + h, b[2]], 0.005, { renk: 0xcccccc });
    for (let i = 0; i < n; i++) {
      if (this.r() < 0.2) continue;
      const t = (i + 0.7) / (n + 0.4), w = 0.4 + this.r() * 0.35, l = 0.6 + this.r() * 0.6;
      Y.kutu('kumas', [a[0] + (b[0] - a[0]) * t, a[1] + h - l / 2, a[2] + (b[2] - a[2]) * t], [w, l, 0.015], { renk: renkler[Math.floor(this.r() * renkler.length)], donus: [(this.r() - 0.5) * 0.16, 0, 0] });
    }
  }

  yaprakKumesi(x: number, y: number, z: number, boy: number, yatay = true, s: Secenek = {}): void {
    const r = this.r;
    const d: V3 = yatay ? [-Math.PI / 2 + (r() - 0.5) * 1.1, (r() - 0.5) * 1.1, r() * 6.28] : [(r() - 0.5) * 0.8, r() * 6.28, r() * 6.28];
    const t = 0.72 + r() * 0.5;
    this.y.geo('yaprak', KARE, this.y.yerel([x, y, z], d).scale(new THREE.Vector3(boy, boy, 1)), { renk: new THREE.Color(t, t, t * 0.9), tekDoku: true, ...s });
  }

  /** Asma gölgeliği: demir direkler, kirişler ve üstünü örten yapraklar. */
  asma(x0: number, x1: number, z0: number, z1: number, h: number): void {
    const Y = this.y, renk = 0x5b6b5c;
    for (const X of [x0, x1]) for (const Z of [z0, z1]) { Y.cubuk('metal', [X, 0, Z], [X, h, Z], 0.035, { renk }); Y.engel([X, h / 2, Z], [0.1, h, 0.1]); }
    for (const Z of [z0, z1]) Y.cubuk('metal', [x0, h, Z], [x1, h, Z], 0.025, { renk });
    const n = Math.round((x1 - x0) / 0.6);
    for (let i = 0; i <= n; i++) { const X = x0 + ((x1 - x0) * i) / n; Y.cubuk('metal', [X, h, z0], [X, h, z1], 0.014, { renk }); }
    let px = x0 + 0.15, pz = z1 - 0.1, py = 0;
    for (let i = 0; i < 7; i++) { const a: V3 = [px, py, pz]; px += (this.r() - 0.5) * 0.16; pz += (this.r() - 0.5) * 0.12; py += h / 7; Y.cubuk('ahsap', a, [px, py, pz], 0.045 - i * 0.003, { renk: 0x5a4632 }); }
    const adet = Math.round((x1 - x0) * (z1 - z0) * 6.5 * this.yaprakOrani), ust = { merkez: [(x0 + x1) / 2, h - 5, (z0 + z1) / 2] as V3 };
    Y.kutu('yaprak', [(x0 + x1) / 2, h + 0.1, (z0 + z1) / 2], [x1 - x0, 0.2, z1 - z0], { seviye: 'uzak' });
    for (let i = 0; i < adet; i++) this.yaprakKumesi(x0 - 0.2 + this.r() * (x1 - x0 + 0.4), h + 0.02 + this.r() * 0.22, z0 - 0.2 + this.r() * (z1 - z0 + 0.4), 0.7 + this.r() * 0.45, true, { ...ust, seviye: i % 3 ? 'orta' : 'ince' });
    for (let i = 0; i < adet * 0.22; i++) this.yaprakKumesi(x0 + this.r() * (x1 - x0), h - 0.1 - this.r() * 0.25, this.r() > 0.5 ? z0 : z1, 0.5, false);
  }

  /** Geniş taçlı ağaç (çınar, dut). */
  agac(x: number, z: number, h = 5.6, y = 0, ton = 1): void {
    const Y = this.y, r = this.r, R = h * 0.27;
    Y.silindir('ahsap', [x, y + h * 0.2, z], h * 0.036, h * 0.4, { ust: h * 0.026, renk: 0x7d6a55, kenar: 7, seviye: 'hep' });
    Y.engel([x, y + h * 0.25, z], [h * 0.06, h * 0.5, h * 0.06]);
    const uc: V3[] = [], merkez: V3 = [x, y + h * 0.66, z];
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * 6.28 + r(), l = R * (0.62 + r() * 0.4), p: V3 = [x + Math.cos(a) * l, y + h * (0.6 + r() * 0.16), z + Math.sin(a) * l];
      Y.cubuk('ahsap', [x, y + h * 0.36, z], p, h * 0.012, { renk: 0x7d6a55, seviye: 'orta' });
      uc.push(p);
    }
    uc.push([x, y + h * 0.8, z]);
    const renk = (t: number) => new THREE.Color(t * ton, t * ton, t * 0.85 * ton);
    const adet = Math.round(170 * this.yaprakOrani);
    for (let i = 0; i < adet; i++) {
      const p = uc[i % uc.length], a = r() * 6.28, e = Math.acos(2 * r() - 1), d = (0.55 + 0.45 * Math.cbrt(r())) * R * 0.86, yy = p[1] + Math.cos(e) * d * 0.8;
      // Tacın altı ve içi koyu, üstü aydınlık olur.
      const t = 0.62 + 0.55 * sinirla((yy - y - h * 0.45) / (h * 0.55), 0, 1) + (r() - 0.5) * 0.16;
      this.yaprakKumesi(p[0] + Math.cos(a) * Math.sin(e) * d, yy, p[2] + Math.sin(a) * Math.sin(e) * d, h * (0.15 + r() * 0.08), false, { merkez, renk: renk(t), seviye: i % 5 < 3 ? 'orta' : 'ince' });
    }
    for (const [dx, dy, dz, b] of [[0, 0.7, 0, 1.1], [0.5, 0.62, 0.3, 0.8], [-0.4, 0.64, -0.45, 0.85]] as const) Y.geo('yaprak', TOP, Y.yerel([x + dx * R, y + h * dy, z + dz * R]).scale(new THREE.Vector3(R * b, R * b * 0.8, R * b)), { renk: renk(0.85), seviye: 'uzak' });
  }

  /** Selvi ya da çam: dar, koyu, sivri. */
  selvi(x: number, z: number, h: number, y = 0): void {
    const Y = this.y, r = this.r, merkez: V3 = [x, y + h * 0.4, z], genis = h * (0.13 + r() * 0.06);
    Y.silindir('ahsap', [x, y + h * 0.08, z], 0.12, h * 0.16, { renk: 0x5d4b3a, kenar: 6, seviye: 'orta' });
    Y.engel([x, y + 1, z], [0.4, 2, 0.4]);
    const adet = Math.round(105 * this.yaprakOrani);
    for (let i = 0; i < adet; i++) {
      const t = Math.pow(r(), 1.35), a = r() * 6.28, q = genis * (1 - t) * (0.65 + 0.35 * r()) + 0.05, k = 0.34 + r() * 0.2 + t * 0.12;
      this.yaprakKumesi(x + Math.cos(a) * q, y + h * (0.1 + t * 0.88), z + Math.sin(a) * q, h * 0.11 * (1.15 - t * 0.5), false, { merkez, renk: new THREE.Color(k * 0.75, k, k * 0.95), seviye: i % 5 < 3 ? 'orta' : 'ince' });
    }
    Y.geo('yaprak', new THREE.ConeGeometry(genis, h * 0.92, 7), Y.yerel([x, y + h * 0.54, z]), { renk: 0x7d9c86, seviye: 'uzak' });
  }

  palmiye(x: number, z: number, h: number, y = 0): void {
    const Y = this.y, r = this.r;
    let px = x, pz = z;
    const ex = (r() - 0.5) * 0.12, ez = (r() - 0.5) * 0.12, n = 5;
    for (let i = 0; i < n; i++) {
      const a: V3 = [px, y + (h * i) / n, pz];
      px += ex * (i + 1) * 0.5; pz += ez * (i + 1) * 0.5;
      Y.cubuk('ahsap', a, [px, y + (h * (i + 1)) / n, pz], 0.19 - i * 0.012, { renk: i % 2 ? 0x8a745a : 0x786349, kenar: 8, seviye: 'hep' });
    }
    Y.engel([x, y + h / 2, z], [0.4, h, 0.4]);
    const yap = 17;
    for (let f = 0; f < yap; f++) {
      const a = (f / yap) * 6.283 + r() * 0.3, kalk = f % 3 === 0 ? 1.0 : f % 3 === 1 ? 0.45 : -0.15, L = 1.7 + r() * 0.5, dx = Math.cos(a), dz = Math.sin(a), t = 0.75 + r() * 0.35;
      let o: V3 = [px, y + h, pz], egim = kalk;
      for (let k = 0; k < 4; k++) {
        const l = L / 4, p: V3 = [o[0] + dx * Math.cos(egim) * l, o[1] + Math.sin(egim) * l, o[2] + dz * Math.cos(egim) * l], w0 = [0.1, 0.34, 0.36, 0.26][k], w1 = [0.34, 0.36, 0.26, 0.03][k];
        for (const s of [-1, 1]) {
          // Yaprak ortadan hafif katlı durur.
          const A: V3 = [o[0] - dz * w0 * s, o[1] - w0 * 0.4, o[2] + dx * w0 * s], B: V3 = [p[0] - dz * w1 * s, p[1] - w1 * 0.4, p[2] + dx * w1 * s];
          Y.dortgen('kumas', s > 0 ? [o, A, B, p] : [A, o, p, B], { renk: new THREE.Color(0.1 * t, 0.17 * t, 0.045 * t), seviye: k < 3 ? 'hep' : 'orta' });
        }
        o = p; egim -= 0.42;
      }
    }
  }

  /** Kuru ot ya da çalı öbeği. */
  cali(x: number, z: number, boy: number, y = 0, yesil = false): void {
    const t = this.r(), renk = yesil ? new THREE.Color(0.6 + t * 0.3, 0.75 + t * 0.2, 0.55) : new THREE.Color(0.85 + t * 0.5, 0.78 + t * 0.2, 0.5 + t * 0.15), merkez: V3 = [x, y - boy * 0.2, z];
    for (let i = 0; i < 5; i++) this.y.geo('yaprak', KARE, this.y.yerel([x + (this.r() - 0.5) * boy * 0.5, y + boy * 0.3, z + (this.r() - 0.5) * boy * 0.5], [(this.r() - 0.5) * 0.6, this.r() * 6.28, this.r() * 6.28]).scale(new THREE.Vector3(boy, boy, 1)), { renk, tekDoku: true, merkez });
  }

  saksi(x: number, z: number, h = 0.36, y = 0): void {
    this.y.silindir('plastik', [x, y + h / 2, z], h * 0.36, h, { ust: h * 0.5, renk: [0xa8552f, 0xc8bba4, 0x4b6b72][Math.floor(this.r() * 3)] });
    for (let i = 0; i < 5; i++) this.yaprakKumesi(x + (this.r() - 0.5) * 0.2, y + h + 0.1 + this.r() * 0.25, z + (this.r() - 0.5) * 0.2, 0.42, false);
  }

  /** Avludaki toprak tandır. */
  tandir(x: number, z: number): void {
    const Y = this.y;
    Y.silindir('toprak', [x, 0.36, z], 0.62, 0.72, { ust: 0.44, renk: 0xc79468, kenar: 18, engel: true });
    Y.silindir('toprak', [x, 0.73, z], 0.4, 0.07, { ust: 0.36, renk: 0xb07c54, kenar: 18 });
    Y.silindir('ahsap', [x, 0.765, z], 0.29, 0.02, { renk: 0x0d0a08, kenar: 18 });
    Y.kutu('ahsap', [x + 1, 0.2, z], [0.7, 0.4, 0.5], { renk: 0x8a6a45 });
    for (let i = 0; i < 4; i++) Y.silindir('kumas', [x + 0.95 + i * 0.03, 0.42 + i * 0.035, z], 0.2, 0.03, { renk: 0xd9a866, kenar: 14 });
  }

  /** Taş kemer: kilit taşlı sivri kemer çerçevesi ve içi. */
  kemer(x: number, y0: number, en: number, duz: number, ic: { mal: MalzemeAdi; renk: number }, tas = 0xe8d7b4): void {
    const Y = this.y, R = en * 0.82, mx = R - en / 2, tepe = Math.sqrt(R * R - mx * mx), c = 0.24;
    const s = new THREE.Shape();
    s.moveTo(-en / 2, 0); s.lineTo(-en / 2, duz);
    const kavis: [number, number][] = [];
    for (let i = 0; i <= 8; i++) { const a = Math.PI - (Math.acos(mx / R) * i) / 8; kavis.push([mx + R * Math.cos(a), duz + R * Math.sin(a)]); }
    kavis.forEach(([a, b]) => s.lineTo(a, b));
    [...kavis].reverse().forEach(([a, b]) => s.lineTo(-a, b));
    s.lineTo(en / 2, 0);
    const g = new THREE.ShapeGeometry(s);
    this.y.geo(ic.mal, g, Y.yerel([x, y0, -0.012], [0, Math.PI, 0]), { renk: ic.renk, parlak: ic.mal === 'cam' ? this.pencereIsigi(x, y0) : undefined });
    const n = Math.max(2, Math.round(duz / 0.3));
    for (const yon of [-1, 1]) {
      for (let i = 0; i < n; i++) Y.kutu('kumtasi', [x + yon * (en / 2 + c / 2 + (i % 2) * 0.05), y0 + ((i + 0.5) * duz) / n, -0.03], [c + (i % 2) * 0.1, duz / n - 0.012, 0.12], { renk: tas });
      for (let i = 0; i < 6; i++) {
        const a = Math.PI - (Math.acos(mx / R) * (i + 0.5)) / 6, rr = R + c / 2;
        Y.kutu('kumtasi', [x + yon * -(mx + rr * Math.cos(a)), y0 + duz + rr * Math.sin(a), -0.03], [c, (Math.acos(mx / R) * rr) / 6 - 0.012, 0.12], { renk: tas, donus: [0, 0, yon * (Math.PI - a)] });
      }
    }
    Y.kutu('kumtasi', [x, y0 + duz + tepe + c * 0.62, -0.05], [0.2, 0.36, 0.17], { renk: 0xf0e2c4 });
  }

  kasa(x: number, z: number, renk: number, y = 0): void {
    const Y = this.y;
    for (const s of [-1, 1]) { Y.kutu('ahsap', [x + s * 0.27, y + 0.15, z], [0.02, 0.3, 0.38], { renk: 0xa98455 }); Y.kutu('ahsap', [x, y + 0.15, z + s * 0.19], [0.56, 0.3, 0.02], { renk: 0xa98455 }); }
    const g = new THREE.IcosahedronGeometry(0.066, 0);
    for (let i = 0; i < 5; i++) for (let j = 0; j < 3; j++) this.y.geo('plastik', g, Y.yerel([x - 0.21 + i * 0.105, y + 0.27 + this.r() * 0.05, z - 0.12 + j * 0.12]), { renk, seviye: 'ince' });
    Y.kutu('plastik', [x, y + 0.2, z], [0.52, 0.12, 0.34], { renk, seviye: 'orta' });
    Y.engel([x, y + 0.16, z], [0.58, 0.34, 0.4]);
  }

  /** Alçak ahşap kürsü (tabure). */
  kursu(x: number, z: number): void {
    const Y = this.y;
    Y.kutu('ahsap', [x, 0.33, z], [0.34, 0.035, 0.34], { renk: 0x8f6237 });
    for (const i of [-1, 1]) for (const j of [-1, 1]) Y.kutu('ahsap', [x + i * 0.14, 0.16, z + j * 0.14], [0.035, 0.32, 0.035], { renk: 0x75502d });
    Y.engel([x, 0.17, z], [0.34, 0.36, 0.34]);
  }

  /** Alçak sehpa, üstünde ince belli bardakta kaçak çay. */
  cayMasasi(x: number, z: number): void {
    const Y = this.y;
    Y.silindir('metal', [x, 0.47, z], 0.36, 0.03, { renk: 0xb9b3a6, kenar: 20 });
    Y.silindir('metal', [x, 0.24, z], 0.03, 0.46, { renk: 0x6c675f });
    Y.silindir('metal', [x, 0.02, z], 0.2, 0.03, { renk: 0x6c675f });
    for (const [a, b] of [[0.18, 0.05], [-0.14, 0.14], [0, -0.2]] as const) {
      Y.silindir('plastik', [x + a, 0.492, z + b], 0.055, 0.012, { renk: 0xf2efe8, kenar: 14 });
      Y.silindir('plastik', [x + a, 0.535, z + b], 0.021, 0.075, { ust: 0.027, renk: 0x7a1f0b, kenar: 10 });
      Y.silindir('cam', [x + a, 0.58, z + b], 0.027, 0.015, { renk: 0xdfe6e6, kenar: 10 });
    }
    Y.engel([x, 0.24, z], [0.6, 0.48, 0.6]);
  }
}
