import { banklariBul } from '../yaya/koltuklar';
import { HaritaKurucu, type ParcaBilgisi, type ParcaSonucu } from './parcaKur';
import { uzakEvleriBul } from './uzakEvler';

/** Harita parçalarını arka planda kurar; oyun bu sırada takılmaz. */
export type IsciIstegi = { tur: 'basla'; yaprakOrani: number } | { tur: 'kur'; id: number; yakin: boolean };
export type IsciYaniti = { tur: 'hazir'; parcalar: ParcaBilgisi[]; /** Binaların taban izleri; haritada çizilir. */ izler: Float32Array; /** Bankların yeri ve yönü (x, z, yön) */ banklar: Float32Array; /** Yanına gidilemeyen sade evler */ uzakEvler: Float32Array } | { tur: 'parca'; sonuc: ParcaSonucu } | { tur: 'hata'; ileti: string };

let kurucu: HaritaKurucu | undefined;
const yolla = (y: IsciYaniti, d: Transferable[] = []) => (self as unknown as { postMessage(m: unknown, d: Transferable[]): void }).postMessage(y, d);

self.onmessage = (o: MessageEvent<IsciIstegi>) => {
  try {
    const i = o.data;
    if (i.tur === 'basla') { kurucu = new HaritaKurucu(i.yaprakOrani); const Y = kurucu.yerlesim; yolla({ tur: 'hazir', parcalar: kurucu.parcalar, izler: new Float32Array(Y.lotlar.flatMap((l) => [l.x, l.z, l.cx, l.cz, l.hx, l.hz])), banklar: banklariBul(Y.esyalar), uzakEvler: uzakEvleriBul(Y) }); return; }
    const s = kurucu!.kur(i.id, i.yakin), d: Transferable[] = [s.engeller.buffer, s.konaklar.buffer, s.isiklar.buffer, ...s.modeller.map((m) => m[1].buffer)];
    for (const k of [...(s.yakin ?? []), ...(s.uzak ? [s.uzak] : [])]) { d.push(k.kon.buffer, k.nor.buffer, k.renk.buffer, k.idx.buffer); if (k.uv) d.push(k.uv.buffer); }
    yolla({ tur: 'parca', sonuc: s }, d as Transferable[]);
  } catch (h) { yolla({ tur: 'hata', ileti: String((h as Error)?.stack ?? h) }); }
};
