import { Hat, icinde } from './geo2';
import { ISKELE } from './yerlesim';
import type { Zemin } from '../ses/uret';
import { acikAlanda, KOPRU, parkta, simgede, SU_Y, TARLA, yoldaki, zeminY } from './harita';

/** Lastik tutuşunu ve kalkan tozu belirleyen zemin türü. */
export interface Yuzey { tutus: number; direnc: number; toz: number }

const ASFALT: Yuzey = { tutus: 1.04, direnc: 1, toz: 0.15 };
const PARKE: Yuzey = { tutus: 1, direnc: 1, toz: 0.35 };
const TOPRAK: Yuzey = { tutus: 0.66, direnc: 2.6, toz: 1 };
const CIM: Yuzey = { tutus: 0.6, direnc: 4.5, toz: 0.3 };
const SU: Yuzey = { tutus: 0.35, direnc: 26, toz: 0 };

/** Yağmurla değişen zemin durumu; ıslak yolda fren ve dönüş uzar, toz kalkmaz. */
export const ZEMIN_DURUMU = { islak: 0 };
const ISLAK_KAYIP = new Map<Yuzey, number>([[ASFALT, 0.2], [PARKE, 0.27], [TOPRAK, 0.22], [CIM, 0.2], [SU, 0]]);
const ISLAK: Yuzey = { tutus: 0, direnc: 0, toz: 0 };

export function yuzeyBul(x: number, z: number): Yuzey {
  const y = kuruYuzey(x, z), i = ZEMIN_DURUMU.islak;
  if (i < 0.02) return y;
  ISLAK.tutus = y.tutus * (1 - i * ISLAK_KAYIP.get(y)!);
  // Islak toprak çamura döner.
  ISLAK.direnc = y.direnc * (y === TOPRAK ? 1 + i * 0.5 : 1);
  ISLAK.toz = y.toz * (1 - Math.min(1, i * 1.6));
  return ISLAK;
}

/** Yere konan işaretlerin yüksekliği: kaldırımda taşın, suda yüzeyin üstü. */
export const ustY = (x: number, z: number): number => Math.max(zeminY(x, z), SU_Y) + (!yoldaki(x, z) && yoldaki(x, z, 2.6) ? 0.15 : 0);

/** Ayak sesinin zemini. */
export function adimZemini(x: number, z: number): Zemin {
  if (KOPRU.hat.yakin(x, z, KOPRU.yari) || iskele.yakin(x, z, 1.5)) return 'ahsap';
  const y = kuruYuzey(x, z);
  return y === SU ? 'su' : y === CIM ? 'cimen' : y === TOPRAK ? 'toprak' : 'tas';
}
const iskele = new Hat([[ISKELE.x, ISKELE.z], [ISKELE.x + Math.sin(ISKELE.yon) * ISKELE.boy, ISKELE.z + Math.cos(ISKELE.yon) * ISKELE.boy]]);

function kuruYuzey(x: number, z: number): Yuzey {
  const y = yoldaki(x, z, 0.2);
  if (y) return y.yuzey === 'asfalt' ? ASFALT : y.yuzey === 'toprak' ? TOPRAK : PARKE;
  if (icinde(x, z, TARLA)) return TOPRAK;
  if (x > 88 && zeminY(x, z) < SU_Y - 0.1) return SU;
  const acik = acikAlanda(x, z);
  if (acik?.ad === 'otopark') return ASFALT;
  if (acik?.ad === 'haliSaha') return PARKE;
  if (acik || parkta(x, z)) return CIM;
  const s = simgede(x, z);
  if (s) return s === 'memuZin' ? CIM : s === 'tarihiKopru' ? TOPRAK : PARKE;
  // Kaldırım ve avlular parke, geri kalan toprak
  return yoldaki(x, z, 2.6) ? PARKE : TOPRAK;
}
