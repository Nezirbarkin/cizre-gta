import { GOREV_TURLERI, type GorevTuru } from '../cekirdek/ayarlar';
import { t, type MetinAnahtari } from '../cekirdek/metin';
import type { AcikGorevler } from '../gorev/acikGorevler';
import { GOREV_ADLARI, gorevAdi, gorevVerisi, TEFECI_GOREVLERI, TEFECI_KAPISI } from '../gorev/gorev';
import { kisiAdi, type KisiAdi } from '../gorev/kisiler';
import { IS_ADLARI, ISLER, type IsAdi } from '../isler/isler';
import type { GorevAdi, Kayit, YarisAdi } from '../kayit/kayit';
import { YARIS_ADLARI, YARISLAR } from '../yaris/parkur';
import { ALETLER } from './aletAvi';

export type GorevDurumu = 'suruyor' | 'sirada' | 'bitti' | 'kilitli' | 'yakinda';
export interface GorevOgesi {
  ad: string; ozet: string; durum: GorevDurumu;
  /** Adın altındaki durum yazısı ve bölüm başlığı. */
  alt: string; bolum: string;
  /** Yalnız oyunun içinde: yeniden oynat ya da yol göster. */
  eylem: { yazi: string; yap: () => void } | null;
}
export interface TurOzeti {
  tur: GorevTuru; ad: string; biten: number; toplam: number;
  /** yakinda: yönetimden kapalı; kilitli: önce başka görev bitmeli. İkisi de seçilemez. */
  durum: 'acik' | 'kilitli' | 'yakinda';
  alt: string; ogeler: GorevOgesi[];
}
export interface GorevBilgisi { secili: GorevTuru; turler: TurOzeti[] }

/** Görevlerin ilerlemesi; oyunun içinden ya da son kayıttan gelir. */
export interface Ilerleme { biten: ReadonlySet<GorevAdi>; isler: Kayit['isler']; yarislar: Kayit['yarislar']; aletler: ReadonlySet<number>; suren: GorevAdi | null }
export const kayitIlerlemesi = (k: Kayit | null): Ilerleme => ({ biten: new Set(k?.bitenGorevler), isler: k?.isler ?? {}, yarislar: k?.yarislar ?? {}, aletler: new Set(k?.aletler), suren: k?.etkinGorev?.ad ?? null });

/** Yarış kazanılmış sayılır: birinci bitirilmiş ya da madalya alınmış. */
export const yarisKazanildi = (k: Kayit['yarislar'][YarisAdi]): boolean => k?.enIyiSira === 1;
const tefeciKilidi = (biten: ReadonlySet<GorevAdi>, acik: AcikGorevler): boolean => !biten.has(TEFECI_KAPISI) && acik.acik('hikaye', TEFECI_KAPISI);

const turDurumu = (tur: GorevTuru, biten: ReadonlySet<GorevAdi>, acik: AcikGorevler): TurOzeti['durum'] => (!acik.turAcik(tur) ? 'yakinda' : tur === 'tefeci' && tefeciKilidi(biten, acik) ? 'kilitli' : 'acik');
/** İstenen tür kapalıysa ya da kilitliyse oynanabilen ilk tür. */
export const gecerliTur = (istenen: GorevTuru, biten: ReadonlySet<GorevAdi>, acik: AcikGorevler): GorevTuru => [istenen, ...GOREV_TURLERI].find((tur) => turDurumu(tur, biten, acik) === 'acik') ?? istenen;

/** Görevler ekranında yazanların hepsi. eylem: oyunun içindeyken görevin yanındaki düğme. */
export function gorevPanosu(i: Ilerleme, acik: AcikGorevler, istenen: GorevTuru, eylem: (tur: GorevTuru, ad: string) => GorevOgesi['eylem'] = () => null): GorevBilgisi {
  const hikaye = (tur: 'hikaye' | 'tefeci', l: readonly GorevAdi[], kilit: boolean): GorevOgesi[] => {
    const sirada = kilit ? undefined : l.find((ad) => !i.biten.has(ad) && acik.acik(tur, ad));
    return l.map((ad) => {
      const V = gorevVerisi(ad), durum: GorevDurumu = i.suren === ad ? 'suruyor' : i.biten.has(ad) ? 'bitti' : !acik.acik(tur, ad) ? 'yakinda' : ad === sirada ? 'sirada' : 'kilitli';
      return { ad: t(gorevAdi(ad)), ozet: durum === 'kilitli' || durum === 'yakinda' ? '' : t(V.ozet as MetinAnahtari), durum, alt: durum === 'sirada' ? t('gunluk.sirada', { kisi: t(kisiAdi(V.veren as KisiAdi)) }) : t(`gunluk.${durum}`), bolum: tur === 'hikaye' ? t(`gorev.bolum${V.bolum}` as MetinAnahtari) : '', eylem: durum === 'bitti' && acik.acik(tur, ad) ? eylem(tur, ad) : null };
    });
  };
  const serbest = (tur: 'isler' | 'yarislar', ad: string, baslik: string, ozet: string, bitti: boolean, alt: string): GorevOgesi => { const a = acik.acik(tur, ad); return { ad: baslik, ozet: a ? ozet : '', durum: !a ? 'yakinda' : bitti ? 'bitti' : 'sirada', alt: a ? alt : t('gunluk.yakinda'), bolum: '', eylem: a ? eylem(tur, ad) : null }; };
  const kilit = tefeciKilidi(i.biten, acik), ogeler: Record<GorevTuru, GorevOgesi[]> = {
    hikaye: hikaye('hikaye', GOREV_ADLARI, false),
    tefeci: hikaye('tefeci', TEFECI_GOREVLERI, kilit),
    isler: IS_ADLARI.map((ad: IsAdi) => { const n = i.isler[ad]?.yapilan ?? 0; return serbest('isler', ad, t(ISLER[ad].ad as MetinAnahtari), t(ISLER[ad].ozet as MetinAnahtari), n > 0, n ? t('gunluk.isSayisi', { no: n }) : t('gunluk.isYok')); }),
    yarislar: YARIS_ADLARI.map((ad) => { const k = i.yarislar[ad], y = yarisKazanildi(k); return serbest('yarislar', ad, t(YARISLAR[ad].ad), '', y, y ? t('gunluk.kazanildi') : k?.kosulan ? t('gunluk.kosuldu', { no: k.kosulan }) : t('gunluk.kosulmadi')); }),
    aletler: ALETLER.map((a, no) => { const b = i.aletler.has(no), kapali = !acik.turAcik('aletler'); return { ad: b ? t(a.ad as MetinAnahtari) : t('gunluk.aletYok', { no: no + 1 }), ozet: '', durum: b ? 'bitti' : kapali ? 'yakinda' : 'sirada', alt: '', bolum: '', eylem: null }; }),
  };
  return {
    secili: gecerliTur(istenen, i.biten, acik),
    turler: GOREV_TURLERI.map((tur) => {
      const l = ogeler[tur], durum = turDurumu(tur, i.biten, acik), biten = l.filter((o) => o.durum === 'bitti').length;
      return { tur, ad: t(`gorevTuru.${tur}`), biten, toplam: l.length, durum, alt: durum === 'yakinda' ? t('gunluk.yakinda') : durum === 'kilitli' ? t('gorevTuru.once', { ad: t(gorevAdi(TEFECI_KAPISI)) }) : `${biten}/${l.length}`, ogeler: l };
    }),
  };
}
