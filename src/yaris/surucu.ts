import type { Arac, SurusKomutu } from '../arac/arac';
import { sinirla } from '../cekirdek/matematik';
import type { HizProfili, YarisHatti } from './yarisHatti';

/** Bir aracı yarış çizgisinde süren bilgisayar. Oyuncuyla aynı fiziği ve aynı kumandayı kullanır. */
export class Surucu {
  /** Yarış çizgisinden sağa istenen kayma; sollarken ve kalkışta kullanılır. */
  kay = 0;

  /** beceri: 1 yarış çizgisinin sınırında sürer, küçüldükçe daha temkinlidir. */
  constructor(private hat: YarisHatti, private profil: HizProfili, public beceri: number) {}

  /** s: yoldaki yer; hizCarpani: yarışın çekişmeli kalması için küçük ayar; enHiz: verilirse üst sınır. */
  komut(a: Arac, s: number, digerleri: readonly Arac[], hizCarpani = 1, enHiz = Infinity): SurusKomutu {
    const v = Math.max(0, a.ileriHiz), H = this.hat, ix = Math.sin(a.yon), iz = Math.cos(a.yon), yari = a.veri.olcu.yari;
    // Açık parkurun sonunda yavaşça durur.
    if (!H.kapali) enHiz = Math.min(enHiz, Math.sqrt(Math.max(0, 7 * (H.boy - 7 - s))));
    let istenen = Math.min(enHiz, Math.min(H.hiz(this.profil, s), H.hiz(this.profil, s + v * 0.25)) * this.beceri * hizCarpani), hedefKay = 0;
    let enYakin = Infinity;
    for (const o of digerleri) {
      if (o === a) continue;
      const dx = o.konum.x - a.konum.x, dz = o.konum.z - a.konum.z, on = dx * ix + dz * iz, sag = -dx * iz + dz * ix, en = yari + o.veri.olcu.yari;
      if (on < 1 || on > 7 + v * 0.7 || on > enYakin || Math.abs(dx) + Math.abs(dz) > 60) continue;
      const g = o.govde.linvel(), oHiz = g.x * ix + g.z * iz;
      if (Math.abs(sag) > en + 0.64 || oHiz > v + 1.5) continue;
      enYakin = on;
      // Öndekinin yanında nerede daha çok yer varsa oradan geçer.
      const p = H.nokta(s + on, 0), oKay = (o.konum.x - p.x) * -Math.cos(p.yon) + (o.konum.z - p.z) * Math.sin(p.yon);
      hedefKay = (oKay > 0 ? oKay - en - 1.04 : oKay + en + 1.04) - H.kayma(s + on);
      const ara = on - a.veri.olcu.on + o.veri.olcu.arka;
      if (ara < 2.2 && Math.abs(sag) < en + 0.04) istenen = Math.min(istenen, Math.max(2, oHiz + (ara - 0.7) * 0.8));
    }
    this.kay += sinirla(hedefKay - this.kay, -0.045, 0.045);

    const ileri = 5 + v * 0.42, enCokKay = Math.max(0.2, H.yari(s + ileri) - yari - 0.52), h = H.nokta(s + ileri, sinirla(H.kayma(s + ileri) + this.kay, -enCokKay, enCokKay));
    const dx = h.x - a.konum.x, dz = h.z - a.konum.z, uz = Math.max(3, Math.hypot(dx, dz));
    const aci = Math.atan2(dx * iz - dz * ix, dx * ix + dz * iz), T = a.veri.teker, dingil = T.on - T.arka;
    const teker = Math.atan((2 * dingil * Math.sin(aci)) / uz), enCok = Math.min(a.veri.direksiyon.enCok, Math.atan((dingil * 12) / Math.max(v * v, 1)) + 0.075);
    // Geriye bakıyorsa yavaşça ve tam kırarak döner.
    const ters = Math.abs(aci) > 1.6;
    if (ters) istenen = Math.min(istenen, 4);
    if (istenen < 0.6) return { direksiyon: 0, gaz: 0, fren: v > 0.6 ? 1 : 0, elFreni: v < 0.8 };
    return {
      direksiyon: ters ? -Math.sign(aci) : sinirla(-teker / enCok, -1, 1),
      gaz: v < istenen ? sinirla((istenen - v) * 0.7, 0.12, 1) : 0,
      fren: v > istenen + 0.8 ? sinirla((v - istenen) * 0.35, 0, 1) : 0,
      elFreni: false,
    };
  }
}
