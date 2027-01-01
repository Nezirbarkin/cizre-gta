import { ARACLAR, type AracAdi } from './arac';
import { CATAL_EGIM, GIDON_EL, motosikletUret, traktorUret } from './ikiTekerVeTraktor';
import { kaportaUret, plakaY, TARIFLER, type AracParcalari, type KaportaAdi, type KaportaTarifi } from './kaporta';
import type { V3 } from './montaj';

/** Bir aracın bütün parçalarını üretir. icsiz: kalabalıkta çizilen, içi boş ve sürücülü sürüm. */
export function aracUret(ad: AracAdi, boya: number, icsiz = false): AracParcalari {
  if (ad === 'motosiklet') return motosikletUret(boya, icsiz);
  if (ad === 'traktor') return traktorUret(boya, icsiz);
  return kaportaUret(TARIFLER[ad], boya, icsiz, ARACLAR[ad].koltuk);
}

/** Modelin üstündeki önemli noktalar; ışıklar, plakalar, direksiyon ve binişteki el-ayak yerleri. */
export interface AracNoktalari {
  /** Bir yandaki farın ve stop lambasının ortası; tek lambada x sıfırdır. */
  far: V3; stop: V3;
  plakalar: { yer: V3; donus: number; en: number }[];
  /** Direksiyonun eğimi, hangi eksende döndüğü ve tekere göre dönme oranı */
  egim: number; eksen: 'y' | 'z'; oran: number;
  /** Direksiyon yarıçapı ya da gidonda elin yeri (direksiyona göre) */
  simitR: number; gidon: V3 | null;
  /** Kapının menteşesi, kolu ve eşiği (sol taraf); kapısız araçta eşik üstünden geçilen yerdir. */
  mentese: V3 | null; kol: V3; esik: V3;
  /** Sürerken ayakların yeri: sol ve sağ. */
  ayak: [V3, V3];
  /** Kaput kamerasının yeri. */
  kaput: V3;
}

export function aracNoktalari(ad: AracAdi): AracNoktalari {
  const V = ARACLAR[ad], [kx, ky, kz] = V.koltuk;
  if (ad === 'motosiklet') return {
    far: [0, 0.91, 0.55], stop: [0, 0.75, -1.01], plakalar: [{ yer: [0, 0.62, -1.0], donus: Math.PI, en: 0.24 }], egim: CATAL_EGIM, eksen: 'y', oran: 1, simitR: 0, gidon: GIDON_EL,
    mentese: null, kol: [0.36, 1.09, 0.22], esik: [0.36, 1.12, kz], ayak: [[0.21, 0.4, -0.12], [-0.21, 0.4, -0.12]], kaput: [0, 1.32, 0.2],
  };
  if (ad === 'traktor') return {
    far: [0.38, 1.22, 1.49], stop: [0.77, 1.2, -1.51], plakalar: [{ yer: [0, 0.99, -1.47], donus: Math.PI, en: 0.4 }], egim: 0.95, eksen: 'z', oran: 3, simitR: 0.2, gidon: null,
    mentese: null, kol: [0.5, 1.45, 0.1], esik: [0.62, 1.42, kz + 0.3], ayak: [[0.34, 0.86, -0.02], [-0.34, 0.86, -0.02]], kaput: [0, 1.95, -0.2],
  };
  const T: KaportaTarifi = TARIFLER[ad as KaportaAdi], h = T.en - 0.04;
  return {
    far: [T.en - 0.24, T.farY, T.zOn + 0.03], stop: [T.en - 0.16, T.stop === 'yatay' ? T.farY + 0.05 : T.bel - 0.12, T.zArka - 0.03],
    plakalar: [{ yer: [T.stepne ? -0.52 : 0, plakaY(T), T.zArka - 0.04], donus: Math.PI, en: T.stepne ? 0.42 : 0.5 }, { yer: [0, T.tamponY, T.zOn + 0.094], donus: 0, en: 0.5 }],
    egim: ad === 'dolmus' ? 0.75 : 0.42, eksen: 'z', oran: 3.2, simitR: 0.185, gidon: null,
    mentese: [h, 0, T.kapiOn], kol: [T.en + 0.03, T.bel - 0.11, T.kapiArka + 0.12], esik: [T.en - 0.09, ky + 0.09, kz + 0.05],
    ayak: [[kx + 0.12, ky - 0.05, kz + 0.65], [kx - 0.1, ky - 0.05, kz + 0.67]], kaput: [0, T.bel + 0.26, T.camOn + 0.12],
  };
}
