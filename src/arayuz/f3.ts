import { ekranKartiBellegi } from '../grafik/bellekOlcer';
import type { Grafik } from '../grafik/grafik';
import { t } from '../cekirdek/metin';

/** F3 ile açılan performans paneli. */
export class F3Paneli {
  private e = document.createElement('div');
  private kare = 0;
  private sure = 0;
  private enKotu = 0;
  private bellekKalan = 0;
  private kart = '';

  constructor(ust: HTMLElement) {
    this.e.className = 'f3';
    this.e.hidden = true;
    ust.append(this.e);
  }

  degistir(): void {
    this.e.hidden = !this.e.hidden;
    this.kare = this.sure = this.enKotu = 0;
    this.e.textContent = t('f3.baslik');
  }

  guncelle(dt: number, islemMs: number, g: Grafik, ek: string): void {
    if (this.e.hidden) return;
    this.kare++;
    this.sure += dt;
    this.enKotu = Math.max(this.enKotu, dt);
    if (this.sure < 0.5) return;
    const i = g.cizici.info, bellek = (performance as unknown as { memory?: { usedJSHeapSize: number } }).memory;
    const c = g.tuval;
    // Bütün sahneyi dolaştığı için seyrek hesaplanır.
    if (--this.bellekKalan < 0) {
      this.bellekKalan = 6;
      const b = ekranKartiBellegi(g);
      this.kart = `Ekran kartı  ~${(b.geometri + b.doku + b.hedef).toFixed(0)} MB (şekil ${b.geometri.toFixed(0)}, doku ${b.doku.toFixed(0)}, ekran ${b.hedef.toFixed(0)})`;
    }
    this.e.textContent = [
      t('f3.baslik'),
      `FPS          ${(this.kare / this.sure).toFixed(0)}  (en kötü kare ${(this.enKotu * 1000).toFixed(0)} ms)`,
      `İşlemci      ${islemMs.toFixed(1)} ms`,
      `Çizim çağrısı ${i.render.calls}`,
      `Üçgen        ${(i.render.triangles / 1000).toFixed(0)} bin`,
      `Arkada kalan ${g.ortme.atlanan} (çizilmedi)`,
      `Geometri     ${i.memory.geometries}   Doku ${i.memory.textures}`,
      `Bellek (JS)  ${bellek ? (bellek.usedJSHeapSize / 1048576).toFixed(0) + ' MB' : 'bu tarayıcı vermiyor'}`,
      this.kart,
      `Kalite       ${t(`ayar.${g.kaliteAdi}`)}   ${c.width}×${c.height}`,
      ek,
    ].join('\n');
    this.kare = this.sure = this.enKotu = 0;
  }
}
