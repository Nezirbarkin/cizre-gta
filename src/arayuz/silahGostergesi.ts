import type { SilahAdi } from '../silah/silahlar';
import { t } from '../cekirdek/metin';
import { el } from './dom';
import { dugmeResmi } from './tusSeridi';

export interface SilahHud { ad: SilahAdi; sarjor: number; yedek: number; /** 0: dolmuyor, 0–1: şarjör değiştirmenin neresinde */ doluyor: number; durbun: boolean; hedefte: boolean; /** Merminin sapabileceği alan (piksel) */ aciklik: number; nisanda: boolean }

/** Silahın ekrandaki göstergeleri: nişangâh, isabet işareti, mermi, dürbün ve vurulunca yönü gösteren kızarma. */
export class SilahGostergesi {
  readonly kok = el('div', 'silah-hud');
  private nisan = el('div', 'nisangah');
  private isabetK = el('div', 'isabet');
  private durbun = el('div', 'durbun');
  private mermi = el('div', 'mermi');
  private sarjor = el('strong');
  private yedek = el('span');
  private ad = el('small');
  private dolum = el('i');
  private yonler: { e: HTMLElement; z: number }[] = [];
  private kizar = el('div', 'kizar');
  private kizarZ = 0;
  private isabetZ = 0;
  private sonAd = '';
  private bosluk = -1;

  constructor() {
    for (let i = 0; i < 4; i++) this.nisan.append(el('i'));
    this.nisan.append(el('b'));
    for (let i = 0; i < 4; i++) this.isabetK.append(el('i'));
    const cubuk = el('b', 'dolum');
    cubuk.append(this.dolum);
    this.mermi.append(this.sarjor, this.yedek, this.ad, cubuk);
    for (let i = 0; i < 4; i++) { const e = el('div', 'vurus-yonu'); e.hidden = true; this.yonler.push({ e, z: 0 }); }
    this.kok.append(this.durbun, this.kizar, this.nisan, this.isabetK, ...this.yonler.map((y) => y.e), this.mermi);
    this.nisan.hidden = this.durbun.hidden = this.mermi.hidden = this.isabetK.hidden = true;
    this.kizar.style.opacity = '0';
  }

  /** Mermi bir hasıma değdi. */
  isabet(kafa: boolean): void { this.isabetZ = 0.16; this.isabetK.className = `isabet${kafa ? ' kafa' : ''}`; }
  /** Hasım saf dışı kaldı: işaret kalınlaşıp biraz daha kalır. */
  dustu(): void { this.isabetZ = 0.4; this.isabetK.className = 'isabet dustu'; }
  /** Oyuncuya değdi. aci: bakılan yöne göre ateş edenin yönü (radyan, sol artı). */
  vuruldu(aci: number): void {
    const y = this.yonler.reduce((a, b) => (b.z < a.z ? b : a));
    y.z = 0.9;
    y.e.style.rotate = `${-aci}rad`;
    this.kizarZ = Math.min(1, this.kizarZ + 0.35);
  }

  guncelle(dt: number, d: SilahHud | null): void {
    for (const y of this.yonler) { y.z = Math.max(0, y.z - dt); y.e.hidden = y.z <= 0; if (y.z > 0) y.e.style.opacity = String(Math.min(1, y.z * 1.8)); }
    if (this.kizarZ > 0) { this.kizarZ = Math.max(0, this.kizarZ - dt * 0.9); this.kizar.style.opacity = this.kizarZ.toFixed(2); }
    this.isabetZ = Math.max(0, this.isabetZ - dt);
    this.isabetK.hidden = this.isabetZ <= 0;
    this.mermi.hidden = !d;
    this.durbun.hidden = !d?.durbun;
    this.nisan.hidden = !d?.nisanda || !!d.durbun;
    if (!d) return;
    if (!this.nisan.hidden) {
      const b = Math.round(Math.min(70, 5 + d.aciklik));
      if (b !== this.bosluk) { this.bosluk = b; this.nisan.style.setProperty('--bosluk', `${b}px`); }
      this.nisan.classList.toggle('hedefte', d.hedefte);
    }
    const yaz = (e: HTMLElement, y: string) => { if (e.textContent !== y) e.textContent = y; };
    yaz(this.sarjor, String(d.sarjor));
    yaz(this.yedek, `/ ${d.yedek}`);
    this.mermi.classList.toggle('az', d.sarjor === 0);
    this.mermi.classList.toggle('doluyor', d.doluyor > 0);
    if (d.doluyor > 0) this.dolum.style.transform = `scaleX(${d.doluyor.toFixed(3)})`;
    if (d.ad !== this.sonAd) { this.sonAd = d.ad; this.ad.textContent = t(`silah.${d.ad}`); this.mermi.querySelector('img')?.remove(); this.mermi.prepend(dugmeResmi(`silah-${d.ad}`)); }
  }
}
