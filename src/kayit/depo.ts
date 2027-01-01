/** IndexedDB üzerinde küçük anahtar-değer deposu. Depo açılamazsa oyun bellekte devam eder. */
const AD = 'tas-ve-toz';
const TABLO = 'veri';
const bellek = new Map<string, unknown>();
let vt: Promise<IDBDatabase | null> | undefined;

function ac(): Promise<IDBDatabase | null> {
  vt ??= new Promise((bitti) => {
    try {
      const istek = indexedDB.open(AD, 1);
      istek.onupgradeneeded = () => istek.result.createObjectStore(TABLO);
      istek.onsuccess = () => bitti(istek.result);
      istek.onerror = () => bitti(null);
      istek.onblocked = () => bitti(null);
    } catch {
      bitti(null);
    }
  });
  return vt;
}

export async function oku(anahtar: string): Promise<unknown> {
  const d = await ac();
  if (!d) return bellek.get(anahtar);
  return new Promise((bitti) => {
    try {
      const istek = d.transaction(TABLO).objectStore(TABLO).get(anahtar);
      istek.onsuccess = () => bitti(istek.result);
      istek.onerror = () => bitti(undefined);
    } catch { bitti(bellek.get(anahtar)); }
  });
}

/** Değerleri tek işlemde yazar: ya hepsi yazılır ya hiçbiri. undefined olan silinir. Diske yazılamadıysa false döner. */
export async function topluYaz(degerler: Record<string, unknown>): Promise<boolean> {
  for (const [k, v] of Object.entries(degerler)) if (v === undefined) bellek.delete(k); else bellek.set(k, v);
  const d = await ac();
  if (!d) return false;
  return new Promise((bitti) => {
    try {
      const islem = d.transaction(TABLO, 'readwrite'), t = islem.objectStore(TABLO);
      for (const [k, v] of Object.entries(degerler)) if (v === undefined) t.delete(k); else t.put(v, k);
      islem.oncomplete = () => bitti(true);
      islem.onerror = islem.onabort = () => bitti(false);
    } catch { bitti(false); }
  });
}

export const yaz = (anahtar: string, deger: unknown): Promise<boolean> => topluYaz({ [anahtar]: deger });
