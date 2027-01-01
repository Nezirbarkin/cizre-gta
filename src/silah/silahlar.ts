import veri from '../veri/silahlar.json';

export type SilahAdi = keyof typeof veri.silahlar;
export interface SilahVerisi {
  fiyat: number;
  /** Tek merminin gücü; saniyedeki atış; bir atışta çıkan saçma sayısı. */
  hasar: number; atim: number; sacma: number;
  /** Basılı tutunca sürekli atar. */
  otomatik: boolean;
  sarjor: number; /** sn */ doldurma: number; /** m */ menzil: number;
  /** Merminin sapabileceği açı (derece) ve geri tepme (derece). */
  sacilma: number; tepme: number;
  /** Nişan alınca kameranın görüş açısı; durbun: ekranda dürbün halkası görünür. */
  yakin: number; durbun?: boolean;
  /** Satılan mermi kutusu ve taşınabilen en çok yedek mermi. */
  paket: number; paketFiyati: number; enCok: number;
}

/** Oyundaki bütün silahlar kurgudur; adları ve biçimleri gerçek bir modele ait değildir. */
export const SILAHLAR: Readonly<Record<SilahAdi, SilahVerisi>> = veri.silahlar;
/** Elden ele geçme ve dükkândaki sıra. */
export const SILAH_ADLARI = Object.keys(veri.silahlar) as SilahAdi[];
export const SILAH_DUKKANLARI = veri.dukkanlar as unknown as readonly (readonly [number, number])[];
export const silahMi = (ad: unknown): ad is SilahAdi => typeof ad === 'string' && Object.hasOwn(veri.silahlar, ad);

export type HasimTuru = keyof typeof veri.hasimlar;
export const HASIMLAR = veri.hasimlar;
export const CATISMA = { ayniAnda: veri.ayniAnda, kafaCarpani: veri.kafaCarpani, araca: veri.araca, yasakPayi: veri.yasakPayi, duyulma: veri.duyulma };
