import { calgila, type ParcaAdi } from './muzik';
import { efektler } from './uret';

/** Sesleri oyunu takmadan, ayrı bir iş parçacığında üretir. */
export type SesIstegi = { tur: 'efekt' } | { tur: 'muzik'; ad: ParcaAdi };
export type SesYaniti = { tur: 'efekt'; ad: string; ses: Float32Array<ArrayBuffer> } | { tur: 'muzik'; ad: ParcaAdi; ses: Float32Array<ArrayBuffer> } | { tur: 'hazir' };
const gonder = (y: SesYaniti) => (self as unknown as { postMessage: (y: SesYaniti, t: Transferable[]) => void }).postMessage(y, 'ses' in y ? [y.ses.buffer] : []);

self.onmessage = (e: MessageEvent<SesIstegi>) => {
  const d = e.data;
  if (d.tur === 'muzik') { gonder({ tur: 'muzik', ad: d.ad, ses: calgila(d.ad) as Float32Array<ArrayBuffer> }); return; }
  for (const [ad, ses] of efektler()) gonder({ tur: 'efekt', ad, ses: ses as Float32Array<ArrayBuffer> });
  gonder({ tur: 'hazir' });
};
