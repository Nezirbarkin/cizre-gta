import { tohumlu } from '../cekirdek/matematik';
import { icinde, kutuCizgiUzakligi, kutuKoseleri, KutuIzgarasi, kutularKesisir, type Kutu2, type N2 } from './geo2';
import { acikAlanda, BANEHANE, haritada, icindeKir, kalede, kiyiUzakligi, parkta, PATIKALAR, simgede, TARLA, YOLLAR } from './harita';
import type { Duvar, Yerlesim } from './yerlesimOrtak';

/** Bir uzak evin dizideki sayıları: x, z, yerel x yönü (2), yarı boylar (2), kat, renk sırası. */
export const EV_BOYU = 8;

/**
 * Cadde evlerinin arkasında kalan adaları ve kasabanın dış mahallelerini dolduran sade evler. Yalnızca görüntüdür, yanlarına gidilemez.
 * Yönlerini ve katlarını en yakın gerçek evden alırlar; sokağa, parka, simge yapılara ve öbür evlere değmezler.
 */
export function uzakEvleriBul(Y: Yerlesim): Float32Array {
  const r = tohumlu(4107), l: number[] = [], lotlar = new KutuIzgarasi(Y.lotlar), evler = new KutuIzgarasi<Kutu2>();
  const duvarlar = new Map<number, Duvar[]>(), goz = (x: number, z: number) => Math.floor(x / 32) * 4096 + Math.floor(z / 32);
  for (const d of Y.duvarlar) { const x = (d.a[0] + d.b[0]) / 2, z = (d.a[1] + d.b[1]) / 2; for (const i of [-32, 0, 32]) for (const j of [-32, 0, 32]) { const k = goz(x + i, z + j), q = duvarlar.get(k); if (q) q.push(d); else duvarlar.set(k, [d]); } }
  const yakinLot = (x: number, z: number) => { let en = 45 * 45, y: Yerlesim['lotlar'][number] | null = null; for (const i of [-32, 0, 32]) for (const j of [-32, 0, 32]) for (const o of lotlar.yakin(x + i, z + j)) { const d = (o.x - x) ** 2 + (o.z - z) ** 2; if (d < en) { en = d; y = o; } } return y; };
  const yasak = (x: number, z: number) => parkta(x, z) || !!acikAlanda(x, z) || !!simgede(x, z) || icindeKir(x, z) || kalede(x, z) || (x > 200 && icinde(x, z, BANEHANE)) || (Math.abs(x) < 45 && z < -58 && icinde(x, z, TARLA));
  const dene = (x: number, z: number, icerde: boolean): void => {
    const o = yakinLot(x, z);
    // Dış mahalleler seyrektir.
    if (!o && r() < 0.35) return;
    const aci = o ? Math.atan2(o.cz, o.cx) : Math.floor(r() * 6) * 0.26, hx = 4.4 + r() * 2.6, hz = 4.4 + r() * 2.2, ev: Kutu2 = { x, z, cx: Math.cos(aci), cz: Math.sin(aci), hx, hz }, R = Math.hypot(hx, hz);
    if (YOLLAR.some((y) => y.hat.yakin(x, z, y.yari + y.kaldirim + R + (icerde ? 1.2 : 6)))) return;
    if (kiyiUzakligi(x, z).d < 30 + R) return;
    const nokta: N2[] = kutuKoseleri({ ...ev, hx: hx + 3, hz: hz + 3 });
    if (yasak(x, z) || nokta.some(([a, b]) => yasak(a, b)) || PATIKALAR.some((p) => p.hat.yakin(x, z, p.en / 2 + R + 2))) return;
    if (lotlar.biri(x, z, R + 1, (q) => kutularKesisir(q, ev, -0.7)) || evler.biri(x, z, R + 1, (q) => kutularKesisir(q, ev, -0.5))) return;
    if (duvarlar.get(goz(x, z))?.some((d) => kutuCizgiUzakligi(ev, [d.a, d.b]) < 0.8)) return;
    evler.ekle(ev);
    const kat = Math.min(7, Math.max(1, (o ? o.kat : 2) + Math.floor(r() * 3) - 1));
    l.push(x, z, ev.cx, ev.cz, hx, hz, kat, Math.floor(r() * 8));
  };
  // İki geçiş: önce iri evler, sonra arada kalan boşluklar
  for (const adim of [15, 11.5]) for (let x = -500; x < 300; x += adim) for (let z = -560; z < 650; z += adim) { const a = x + (r() - 0.5) * 7, b = z + (r() - 0.5) * 7; if (haritada(a, b)) dene(a, b, true); }
  for (let x = -760; x < 1000; x += 25) for (let z = -860; z < 900; z += 25) { const a = x + (r() - 0.5) * 16, b = z + (r() - 0.5) * 16; if (haritada(a, b) || (a > 300 && b < -130) || (a > 60 && b < -545) || r() < 0.3) continue; dene(a, b, false); }
  return new Float32Array(l);
}
