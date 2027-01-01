import type { AyarDeposu, KonusmaDili } from '../cekirdek/ayarlar';
import { soz, type MetinAnahtari } from '../cekirdek/metin';
import turkce from '../veri/turkceSesler.json';
import type { OyunSesi } from './oyunSesi';

/** Konuşanın sesi. perde ve hiz 1 olunca cihazın kendi sesidir. */
export interface SesKimligi { kadin: boolean; perde: number; hiz: number }
type Aday = Pick<SpeechSynthesisVoice, 'lang' | 'name'>;

const ERKEK = /ahmet|tolga|cem\b|erkek|\bmale/i, KADIN = /emel|yelda|filiz|seda|kad[ıi]n|female|google/i, DOGAL = /natural|online|enhanced|premium|neural/i;

/** Cihazdaki Türkçe seslerden konuşana en uygun olanı; Türkçe ses yoksa null. Başka dilin sesi sözü bozuk okuyacağı için kullanılmaz. */
export function sesSec<T extends Aday>(liste: readonly T[], kadin: boolean): { ses: T; uyar: boolean } | null {
  let en: T | null = null, puan = -1, uyar = false;
  for (const s of liste) {
    if (!/^tr\b/i.test(s.lang.replace('_', '-'))) continue;
    const e = ERKEK.test(s.name) && !/female/i.test(s.name), k = !e && KADIN.test(s.name), dogru = kadin ? k : e, p = (dogru ? 4 : e || k ? 0 : 1) + (DOGAL.test(s.name) ? 2 : 0);
    if (p > puan) { puan = p; en = s; uyar = dogru; }
  }
  return en && { ses: en, uyar };
}

const sesler = (): SpeechSynthesisVoice[] => { try { return window.speechSynthesis?.getVoices() ?? []; } catch { return []; } };
/** Sözün ses dosyası. Sokaktaki sözler hem erkek hem kadın sesiyle hazırdır. */
export const sozDosyasi = (anahtar: string, kadin: boolean, dil: KonusmaDili = 'ku'): string => `konusma/${dil}/${anahtar.replaceAll('.', '-')}${anahtar.startsWith('sokak.') ? (kadin ? '-k' : '-e') : ''}.mp3`;
/** Oyunla gelen Türkçe ses dosyaları; listede olmayan sözü cihazın sesi okur. Kürtçenin bütün sözleri hazırdır. */
const TURKCE: ReadonlySet<string> = new Set(turkce as string[]);
export const turkceHazir = TURKCE.size > 0;
const dosya = (anahtar: string, kadin: boolean, dil: KonusmaDili): string | null => { const y = sozDosyasi(anahtar, kadin, dil); return dil === 'ku' || TURKCE.has(y.slice('konusma/tr/'.length, -4)) ? y : null; };
/** Bu cihazda sözler duyulur mu? */
export const sesVar = (dil: KonusmaDili): boolean => dil === 'ku' || turkceHazir || !!sesSec(sesler(), true);

/** Sesli okunacak yazı: tırnaklar ve üç nokta okunmaz, ad boş bırakıldıysa yerinde kalan noktalama toplanır. */
export const okunacak = (yazi: string): string => yazi.replace(/[“”]/g, '').replace(/…/g, ', ').replace(/\s+([,.!?;:])/g, '$1').replace(/^[\s,]+/, '').replace(/\s{2,}/g, ' ').trim();

/** Kişilerin sözleri: söz oyunun kendi dosyasından çalınır; dosyası olmayan Türkçe sözü cihazın sesi okur. Ses çıkmazsa söz yazıyla kalır. */
export class Konusma {
  private soylenen: SpeechSynthesisUtterance | null = null;
  /** Çalan ses dosyasını susturan. */
  private kayit: (() => void) | null = null;
  private z = 0;
  /** Söz başlayıp bitince haber verir; öteki sesler bu sırada kısılır. */
  kis: (kisik: boolean) => void = () => {};

  constructor(private ayar: AyarDeposu, private ses: OyunSesi) {
    // Sesler listeye geç gelir; ilk soruş yüklemeyi başlatır.
    sesler();
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.sus(); });
    addEventListener('pagehide', () => this.sus());
    // iPhone, konuşmaya ancak bir dokunuşun içinde başlanırsa izin verir; ilk dokunuşta sessiz bir sözle izin alınır.
    addEventListener('click', () => { try { const u = new SpeechSynthesisUtterance(' '); u.volume = 0; speechSynthesis.speak(u); } catch { /* Konuşma desteklenmiyor. */ } }, { once: true, capture: true });
  }

  get konusuyor(): boolean { return !!this.soylenen || !!this.kayit; }

  /** Sıradaki sözün dosyasını önceden indirir ki beklemeden başlasın. */
  hazirla(anahtar: MetinAnahtari, kadin: boolean): void { const y = dosya(anahtar, kadin, this.ayar.deger.konusmaDili); if (y) void this.ses.sozAl(y); }

  /** yakinlik: 0 uzak, 1 yanında. Ses çıkmayacaksa false döner. */
  soyle(anahtar: MetinAnahtari, degerler: Record<string, string>, kim: SesKimligi, yakinlik = 1): boolean {
    this.sus();
    const a = this.ayar.deger, dil = a.konusmaDili, guc = (a.sesAna * a.sesKonusma) ** 1.2 * yakinlik;
    if (guc < 0.02) return false;
    const yol = dosya(anahtar, kim.kadin, dil);
    if (yol) {
      // Kişilerin sesi dosyada ayarlıdır; sokaktakilerin perdesi burada biraz değişir.
      const k = this.ses.sozCal(yol, guc * 1.5, anahtar.startsWith('sokak.') ? Math.min(1.08, Math.max(0.92, kim.perde)) : 1, () => { if (this.kayit === k) this.bitti(); });
      this.kayit = k;
      if (k) this.kis(true);
      return !!k;
    }
    const secim = sesSec(sesler(), kim.kadin);
    if (!secim) return false;
    // Bazı sesler yazıyı internetteki bir hizmete okutur; oyuncunun yazdığı ad oraya gönderilmez, ses o adı atlar.
    const u = new SpeechSynthesisUtterance(okunacak(soz(anahtar, secim.ses.localService || !a.isim ? degerler : { ...degerler, ad: '' }, dil)));
    u.voice = secim.ses; u.lang = secim.ses.lang; u.volume = Math.min(1, guc * 1.5); u.rate = kim.hiz;
    // Doğal sesler az değiştirilir ki bozulmasın. Cihazda erkek sesi yoksa kadın sesi kalınlaştırılır (ya da tersi).
    const perde = DOGAL.test(secim.ses.name) ? 1 + (kim.perde - 1) * 0.5 : kim.perde;
    u.pitch = Math.min(1.6, Math.max(0.4, perde * (secim.uyar ? 1 : kim.kadin ? 1.15 : 0.62)));
    u.onend = u.onerror = () => { if (this.soylenen === u) this.bitti(); };
    this.soylenen = u;
    this.kis(true);
    // Chrome, susturmanın hemen ardından gelen sözü yutabiliyor.
    this.z = window.setTimeout(() => {
      speechSynthesis.speak(u);
      // Bitti haberi hiç gelmezse öteki sesler kısık kalmasın.
      this.z = window.setTimeout(() => { if (this.soylenen === u) this.sus(); }, 4000 + u.text.length * 130);
    }, 50);
    return true;
  }

  sus(): void {
    const k = this.kayit, s = this.soylenen;
    if (k || s) this.bitti();
    k?.();
    if (s) speechSynthesis.cancel();
  }

  private bitti(): void { clearTimeout(this.z); this.soylenen = this.kayit = null; this.kis(false); }
}
