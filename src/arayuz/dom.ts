/** Sınıfı ve yazısı olan bir HTML öğesi üretir. */
export const el = <K extends keyof HTMLElementTagNameMap>(ad: K, sinif = '', yazi = ''): HTMLElementTagNameMap[K] => {
  const e = document.createElement(ad);
  if (sinif) e.className = sinif;
  if (yazi) e.textContent = yazi;
  return e;
};

export const dugme = (yazi: string, is: () => void, sinif = ''): HTMLButtonElement => {
  const d = el('button', sinif, yazi);
  d.type = 'button';
  d.addEventListener('click', is);
  return d;
};

/** 83.4 → 1:23.4 */
export const sureYaz = (sn: number, ondalik = 1): string => {
  const k = 10 ** ondalik, t = Math.floor(Math.max(0, sn) * k + 1e-6) / k, d = Math.floor(t / 60);
  return `${d}:${(t - d * 60).toFixed(ondalik).padStart(ondalik ? 3 + ondalik : 2, '0')}`;
};
export const paraYaz = (m: number): string => `${Math.round(m).toLocaleString('tr-TR')} ₺`;
export const yolYaz = (m: number): string => (m < 995 ? `${Math.max(0, Math.round(m / 5) * 5)} m` : `${(m / 1000).toFixed(1).replace('.', ',')} km`);
