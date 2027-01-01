import type { RenkDuzeni } from './ayarlar';

/** Haritadaki simgelerin ve dünyadaki işaretlerin rengi. */
const NORMAL = {
  oyuncu: '#ffffff', arac: '#e0593f', gorev: '#f2b632', yaris: '#4fc3a1', garaj: '#f08a3c', isaret: '#f3ead4', cesme: '#6fc3d6', kapi: '#4fc3a1', yapi: '#e8b9d0', is: '#a78bea', giyim: '#ec86a8', silah: '#e0594a', alet: '#ffe27a',
};
export type RenkAdi = keyof typeof NORMAL;
/** Renk körü düzenleri: yan yana gelen işaretler hem renkle hem parlaklıkla ayrılır. */
const DUZENLER: Record<RenkDuzeni, { renk: typeof NORMAL; css: Record<string, string> }> = {
  normal: { renk: NORMAL, css: {} },
  kirmiziYesil: {
    renk: { ...NORMAL, arac: '#d55e00', gorev: '#ffd400', yaris: '#3f9bff', kapi: '#3f9bff', garaj: '#c4560a', isaret: '#ffffff', cesme: '#8fd0ff', yapi: '#cfc8e8', is: '#1f63c4', giyim: '#d6a9e8', silah: '#7a3b00', alet: '#fff3a8' },
    css: { '--kiremit': '#c4560a', '--dicle': '#4a9fe8' },
  },
  maviSari: {
    renk: { ...NORMAL, arac: '#d8392b', gorev: '#ff6f5e', yaris: '#25c9bd', kapi: '#25c9bd', garaj: '#a8321f', isaret: '#ffffff', cesme: '#8fe6dd', yapi: '#f3c9cf', is: '#ffb3c4', giyim: '#c2255c', silah: '#6b1f2c', alet: '#ffe9e4' },
    css: { '--kiremit': '#d8392b', '--dicle': '#2fb8ae', '--toz': '#f0a79c' },
  },
};

export const RENKLER: Record<RenkAdi, string> = { ...NORMAL };
/** Renkler değiştikçe artar; dünyadaki işaretler boyasını buna bakarak yeniler. */
export const RENK_SURUMU = { no: 0 };

export function renkDuzeniSec(ad: RenkDuzeni, kok?: HTMLElement): void {
  const d = DUZENLER[ad];
  Object.assign(RENKLER, d.renk);
  RENK_SURUMU.no++;
  for (const k of ['--kiremit', '--dicle', '--toz']) if (d.css[k]) kok?.style.setProperty(k, d.css[k]); else kok?.style.removeProperty(k);
}
