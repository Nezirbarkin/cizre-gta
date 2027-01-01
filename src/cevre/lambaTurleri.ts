import veri from '../veri/cevre.json';

/** Lamba türleri; harita işçisi yalnızca bu küçük dosyayı yükler. */
export type LambaTuru = keyof typeof veri.lambalar;
export const LAMBA_TURLERI = Object.keys(veri.lambalar) as LambaTuru[];
/** Köşe renginin saydamlık kanalında saklanan ışık türleri; 1 ışıksız yüzeydir. */
export const PARLAK = { lamba: 2, pencere: 3, dukkan: 5, ampul: 6 } as const;
