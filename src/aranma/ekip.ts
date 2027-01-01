import type { Arac, SurusKomutu } from '../arac/arac';
import { aciFarki, sinirla } from '../cekirdek/matematik';
import type { N2 } from '../dunya/geo2';
import { yoldaki } from '../dunya/harita';
import { rotaBul } from '../dunya/rota';
import { ADIM } from '../dunya/fizik';

const FREN = 5, YAN = 6.2;
export interface Kacak { x: number; z: number; vx: number; vz: number }

/** Bir güvenlik aracını süren bilgisayar: yolları izleyerek yaklaşır, görünce peşine takılır, sıkışırsa geri çıkar. */
export class Ekip {
  /** Oyuncuyu görüyor mu? Görüş denetimi dışarıda yapılır. */
  goruyor = false;
  /** Çevrede sıkışıp kaldığı süre. */
  takili = 0;
  /** Aramada gideceği yer. */
  hedef: { x: number; z: number } | null = null;
  /** İz kaybolunca önce son görülen yere bakılır, sonra çevresi aranır. */
  sonaBak = true;
  /** Araçtaki görevli sayısı; inenler dönünce artar. dursun: görevlileri dışarıdayken araç bekler. */
  icinde = 2;
  dursun = false;
  /** Mermiyle bozulma: 100'den 0'a iner. bozuk: durup kaldıktan sonra geçen süre, sağlamsa 0. */
  can = 100;
  bozuk = 0;
  private yol: N2[] = [];
  private yolZ = 0;
  private geri = 0;
  private durgun = 0;
  private yanTercih = Math.random() < 0.5 ? 1 : -1;

  constructor(readonly arac: Arac) {}

  sifirla(): void {
    this.goruyor = false;
    this.takili = this.yolZ = this.geri = this.durgun = 0;
    this.hedef = null;
    this.yol = [];
  }

  /** Yolun sağından gidilecek biçimde rota; ortası yeşillik olan bulvarda sağ taraftaki yol kullanılır. */
  private yolBul(x: number, z: number): void {
    const a = this.arac.konum, { noktalar } = rotaBul([a.x, a.z], [x, z], true);
    this.yol = noktalar.map((p, i): N2 => {
      if (!i || i === noktalar.length - 1) return p;
      const o = noktalar[i - 1], s = noktalar[i + 1], l = Math.hypot(s[0] - o[0], s[1] - o[1]) || 1, y = yoldaki(p[0], p[1], 0), kay = !y ? 0 : y.refuj ? (y.refuj + y.yari) / 2 : Math.min(1.3, y.yari * 0.32);
      return [p[0] - ((s[1] - o[1]) / l) * kay, p[1] + ((s[0] - o[0]) / l) * kay];
    });
  }

  /**
   * kacak: oyuncu biliniyorsa yeri; bilinmiyorsa 'hedef' aranır. dogrudan: araçla üstüne gidilebilir (yolda ve görünüyor).
   * bosluk: ne kadar yakınına sokulacağı. engeller: yoldaki öbür araçlar.
   */
  komut(kacak: Kacak | null, dogrudan: boolean, enHiz: number, bosluk: number, engeller: readonly { x: number; z: number }[]): SurusKomutu {
    const a = this.arac, k = a.konum, v = a.ileriHiz, ix = Math.sin(a.yon), iz = Math.cos(a.yon), h = kacak ?? this.hedef;
    if (!h) return { gaz: 0, fren: v > 0.5 ? 0.6 : 0, direksiyon: 0, elFreni: v < 0.6 };
    const uz = Math.hypot(h.x - k.x, h.z - k.z);
    if (this.geri > 0) { this.geri -= ADIM; return { gaz: 0, fren: 1, direksiyon: this.yanTercih, elFreni: false }; }
    let nx: number, nz: number, istenen = enHiz;
    if (kacak && dogrudan && uz < 30) {
      // Önünü kesecek kadar ileriye nişan alır, dibine girince yavaşlar.
      const t = Math.min(0.9, uz / 26);
      nx = kacak.x + kacak.vx * t; nz = kacak.z + kacak.vz * t;
      istenen = Math.min(enHiz, Math.max(0, kacak.vx * ix + kacak.vz * iz) + Math.max(0, uz - bosluk) * 0.85);
      this.yolZ = 0;
    } else {
      if ((this.yolZ -= ADIM) <= 0) { this.yolZ = 1 + Math.random() * 0.5; this.yolBul(h.x, h.z); }
      [nx, nz, istenen] = this.izle(v, enHiz);
      if (kacak) istenen = Math.min(istenen, 3 + Math.max(0, uz - bosluk) * 0.9);
      else if (uz < 9) { this.hedef = null; istenen = 0; }
    }
    // Öndeki araçların yanından geçer.
    for (const e of engeller) {
      const dx = e.x - k.x, dz = e.z - k.z, on = dx * ix + dz * iz, sag = -dx * iz + dz * ix;
      if (on < 1.5 || on > 7 + v * 0.75 || Math.abs(sag) > 2) continue;
      const kay = sag > 0.15 ? -2.7 : 2.7;
      nx += -iz * kay; nz += ix * kay;
      if (on < 7) istenen = Math.min(istenen, 5);
      break;
    }
    const dx = nx - k.x, dz = nz - k.z, aci = aciFarki(Math.atan2(dx, dz), a.yon), ters = Math.abs(aci) > 1.75, T = a.veri.teker, dingil = T.on - T.arka;
    const enCok = Math.min(a.veri.direksiyon.enCok, Math.atan((dingil * 12) / Math.max(v * v, 1)) + 0.075), teker = Math.atan((2 * dingil * Math.sin(aci)) / Math.max(4, Math.hypot(dx, dz)));
    if (ters) istenen = Math.min(istenen, 5);
    else istenen = Math.min(istenen, 6 + 26 * Math.max(0, 1 - Math.abs(aci) / 0.9));
    this.durgun = istenen > 1.5 && Math.abs(v) < 0.6 ? this.durgun + ADIM : Math.max(0, this.durgun - ADIM * 2);
    this.takili = Math.abs(v) < 1.5 && istenen > 1.5 ? this.takili + ADIM : Math.max(0, this.takili - ADIM * 0.5);
    if (this.durgun > 1.1) { this.durgun = 0; this.geri = 1.1; this.yanTercih = aci > 0 ? 1 : -1; }
    if (istenen < 0.5) return { gaz: 0, fren: v > 0.6 ? 1 : 0, direksiyon: 0, elFreni: v < 1 };
    return { direksiyon: ters ? -Math.sign(aci) : sinirla(-teker / enCok, -1, 1), gaz: v < istenen ? sinirla((istenen - v) * 0.6, 0.15, 1) : 0, fren: v > istenen + 1 ? sinirla((v - istenen) * 0.3, 0, 1) : 0, elFreni: false };
  }

  /** Rotayı izler: nişan noktası ve öndeki virajlara göre hız. */
  private izle(v: number, enHiz: number): [number, number, number] {
    const Y = this.yol, k = this.arac.konum;
    if (Y.length < 2) return [k.x + Math.sin(this.arac.yon) * 5, k.z + Math.cos(this.arac.yon) * 5, 3];
    let en = 0, d = Infinity;
    for (let i = 0; i < Math.min(Y.length, 14); i++) { const u = Math.hypot(Y[i][0] - k.x, Y[i][1] - k.z); if (u < d) { d = u; en = i; } }
    const ileri = 5.5 + Math.max(0, v) * 0.45;
    let nis = Y[Y.length - 1], bulundu = false, hiz = enHiz, yol = d;
    for (let i = en; i < Y.length && yol < 60; i++) {
      if (i > en) yol += Math.hypot(Y[i][0] - Y[i - 1][0], Y[i][1] - Y[i - 1][1]);
      if (!bulundu && i > 0 && Math.hypot(Y[i][0] - k.x, Y[i][1] - k.z) > ileri) {
        // İki nokta arasında tam istenen uzaklıktaki yer
        const [ax, az] = i > en ? Y[i - 1] : [k.x, k.z], l = Math.hypot(Y[i][0] - ax, Y[i][1] - az) || 1, t = sinirla((ileri - Math.hypot(ax - k.x, az - k.z)) / l, 0.05, 1);
        nis = [ax + (Y[i][0] - ax) * t, az + (Y[i][1] - az) * t];
        bulundu = true;
      }
      if (i > 0 && i + 1 < Y.length) {
        const ax = Y[i][0] - Y[i - 1][0], az = Y[i][1] - Y[i - 1][1], bx = Y[i + 1][0] - Y[i][0], bz = Y[i + 1][1] - Y[i][1], la = Math.hypot(ax, az), lb = Math.hypot(bx, bz);
        if (la > 0.5 && lb > 0.5) { const e = Math.abs(Math.atan2(ax * bz - az * bx, ax * bx + az * bz)) / Math.max(5, (la + lb) / 2); if (e > 0.004) hiz = Math.min(hiz, Math.sqrt(Math.max(9, YAN / e) + 2 * FREN * Math.max(0, yol - 4))); }
      }
    }
    return [nis[0], nis[1], hiz];
  }
}
