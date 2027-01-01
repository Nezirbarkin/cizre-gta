import type { HavaAdi } from '../cevre/hava';
import { saatYaz } from '../cevre/zaman';
import { t } from '../cekirdek/metin';
import { el } from './dom';

const BULUT = 'M7 17.5h9.6a3.6 3.6 0 0 0 .5-7.2A5.4 5.4 0 0 0 6.7 9.7 4 4 0 0 0 7 17.5z';
const SIMGE: Record<HavaAdi | 'gece', string> = {
  acik: '<circle cx="12" cy="12" r="4.4"/><path d="M12 2.8v2.4M12 18.8v2.4M2.8 12h2.4M18.8 12h2.4M5.5 5.5l1.7 1.7M16.8 16.8l1.7 1.7M5.5 18.5l1.7-1.7M16.8 7.2l1.7-1.7"/>',
  gece: '<path d="M19.5 14.2A8 8 0 0 1 9.8 4.5a8 8 0 1 0 9.7 9.7z"/>',
  bulutlu: `<path d="${BULUT}"/>`,
  yagmurlu: `<path d="${BULUT}" transform="translate(0 -3)"/><path d="M8.5 17l-1 3.4M12.4 17l-1 3.4M16.3 17l-1 3.4"/>`,
  tozlu: '<path d="M3 8.5h11.5a2.6 2.6 0 1 0-2.4-3.6M3 12.5h16a2.4 2.4 0 1 1-2.2 3.4M3 16.5h8.5a2.2 2.2 0 1 1-2 3.1"/>',
};

/** Ekrandaki saat ve hava simgesi. */
export class SaatGostergesi {
  readonly kok = el('div', 'saat');
  private yazi = el('time');
  private simge = el('i');
  private sonYazi = '';
  private sonSimge = '';

  constructor() {
    this.kok.append(this.simge, this.yazi);
  }

  guncelle(saat: number, hava: HavaAdi, gece: boolean): void {
    // Saniyede bir oyun dakikası geçer; yazı beşer dakika atlar, göz yormaz.
    const y = saatYaz(Math.floor(saat * 12 + 1e-6) / 12), s = hava === 'acik' && gece ? 'gece' : hava;
    if (y !== this.sonYazi) this.yazi.textContent = this.sonYazi = y;
    if (s !== this.sonSimge) {
      this.sonSimge = s;
      this.simge.innerHTML = `<svg viewBox="0 0 24 24">${SIMGE[s]}</svg>`;
      this.kok.setAttribute('aria-label', t(`hava.${hava}`));
    }
  }
}
