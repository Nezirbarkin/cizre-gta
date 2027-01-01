import type { MalzemeAdi, Secenek, V3, Yigin } from './yigin';

/** Sivri kemer eğrisi: sol üzengiden tepeye, oradan sağ üzengiye. sivri: yay yarıçapının açıklığa oranı (0,5 yuvarlak kemerdir). */
export function kemerEgrisi(en: number, duz: number, sivri = 0.66, dilim = 6): [number, number][] {
  const R = en * sivri, m = R - en / 2, a1 = Math.acos(m / R), l: [number, number][] = [];
  for (let i = 0; i <= dilim; i++) { const a = Math.PI - (a1 * i) / dilim; l.push([m + R * Math.cos(a), duz + R * Math.sin(a)]); }
  return [...l, ...l.slice(0, -1).reverse().map(([x, y]): [number, number] => [-x, y])];
}
export const kemerTepesi = (en: number, duz: number, sivri = 0.66): number => duz + Math.sqrt((en * sivri) ** 2 - (en * sivri - en / 2) ** 2);

export interface KemerAcikligi { x: number; en: number; duz: number; sivri?: number }
interface KemerDuvari {
  x0: number; x1: number; h: number;
  /** Duvarın kalınlığı; ön yüz z = 0'da, arka yüz z = kalin'dadır. */ kalin: number;
  aciklik: readonly KemerAcikligi[];
  mal: MalzemeAdi; renk?: Secenek['renk'];
  /** Kemerin ön yüzünü çevreleyen taş sırası */ cerceve?: { mal: MalzemeAdi; renk?: Secenek['renk']; en?: number };
  /** Yalnızca kabartma mı? Öyleyse içi boş bırakılır, fizik kutusu konmaz. */ fiziksiz?: boolean;
  taban?: number;
}

/** İçinden geçilebilen kemerli duvar; yerel x boyunca uzanır. Ayaklar ve kemer üstleri fizikte de katıdır. */
export function kemerliDuvar(Y: Yigin, d: KemerDuvari): void {
  const { mal, renk, h, kalin: t, taban = 0 } = d, s = { renk, seviye: 'hep' as const };
  let x = d.x0;
  const ayak = (a: number, b: number) => { if (b - a > 0.02) Y.kutu(mal, [(a + b) / 2, (h + taban) / 2, t / 2], [b - a, h - taban, t], { ...s, engel: !d.fiziksiz }); };
  for (const k of d.aciklik) {
    const sol = k.x - k.en / 2, e = kemerEgrisi(k.en, k.duz + taban, k.sivri);
    ayak(x, sol);
    x = k.x + k.en / 2;
    for (let i = 0; i + 1 < e.length; i++) {
      const [a, ya] = [k.x + e[i][0], e[i][1]], [b, yb] = [k.x + e[i + 1][0], e[i + 1][1]];
      Y.dortgen(mal, [[b, yb, 0], [a, ya, 0], [a, h, 0], [b, h, 0]], s);
      Y.dortgen(mal, [[a, ya, t], [b, yb, t], [b, h, t], [a, h, t]], s);
      Y.dortgen(mal, [[a, ya, 0], [b, yb, 0], [b, yb, t], [a, ya, t]], s);
    }
    Y.dortgen(mal, [[sol, h, 0], [sol, h, t], [x, h, t], [x, h, 0]], s);
    // Kemerin üstü: iki yanda alçak, ortada yüksek kutular
    if (!d.fiziksiz) {
      const orta = e[(e.length - 1) >> 1][1], cey = k.en * 0.27;
      for (const [m, w, y] of [[0, k.en - 2 * cey, orta - 0.02], [-1, cey, e[2][1]], [1, cey, e[2][1]]] as const) Y.engel([k.x + (m * (k.en - cey)) / 2, (y + h) / 2, t / 2], [w, h - y, t]);
    }
    if (d.cerceve) kemerTaslari(Y, k, taban, d.cerceve.mal, d.cerceve.renk, d.cerceve.en ?? 0.22);
  }
  ayak(x, d.x1);
}

/** Kemer yayını izleyen taş dizisi; duvarın ön yüzünden hafif taşar. */
export function kemerTaslari(Y: Yigin, k: KemerAcikligi, taban: number, mal: MalzemeAdi, renk: Secenek['renk'], en: number): void {
  const e = kemerEgrisi(k.en, k.duz + taban, k.sivri, 5);
  for (let i = 0; i + 1 < e.length; i++) {
    const [ax, ay] = e[i], [bx, by] = e[i + 1], l = Math.hypot(bx - ax, by - ay), nx = -(by - ay) / l, ny = (bx - ax) / l;
    Y.kutu(mal, [k.x + (ax + bx) / 2 + (nx * en) / 2, (ay + by) / 2 + (ny * en) / 2, -0.02], [l + 0.05, en, 0.1], { renk, donus: [0, 0, Math.atan2(by - ay, bx - ax)], seviye: 'orta' });
  }
}

/** Kapalı sivri kemerli niş ya da pencere: dolgu yüzeyi duvarın hemen önündedir. */
export function kemerDolgu(Y: Yigin, x: number, taban: number, en: number, duz: number, mal: MalzemeAdi, s: Secenek & { sivri?: number; z?: number } = {}): void {
  const e = kemerEgrisi(en, duz + taban, s.sivri ?? 0.66, 4), z = s.z ?? -0.015;
  const P = (a: number, b: number): V3 => [x + a, b, z];
  Y.dortgen(mal, [P(en / 2, taban), P(-en / 2, taban), P(-en / 2, taban + duz), P(en / 2, taban + duz)], s);
  for (let i = 0, n = e.length - 1; i < n / 2; i++) Y.dortgen(mal, [P(e[n - i][0], e[n - i][1]), P(e[i][0], e[i][1]), P(e[i + 1][0], e[i + 1][1]), P(e[n - i - 1][0], e[n - i - 1][1])], s);
}
