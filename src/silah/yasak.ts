import { Hat } from '../dunya/geo2';
import { KALE_ALANI, kalede, simgede, SIMGELER } from '../dunya/harita';
import { CATISMA } from './silahlar';

const ALANLAR = [KALE_ALANI, ...SIMGELER.map((s) => s.alan)].map((a) => new Hat([...a, a[0]]));

/** Dinî ve tarihî yapıların içinde ve çevresinde silah işlemez: ne oyuncu ne de başkası ateş eder. */
export const silahYasak = (x: number, z: number, pay = CATISMA.yasakPayi): boolean => !!simgede(x, z) || kalede(x, z) || ALANLAR.some((h) => h.yakin(x, z, pay));
