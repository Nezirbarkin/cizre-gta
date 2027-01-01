import { t } from '../cekirdek/metin';

/** İlk oyunda bir kez gösterilen dokunma ipuçları; yapılan iş bir daha anlatılmaz. */
export const REHBER_ADIMLARI = ['yuru', 'bak', 'is', 'gaz'] as const;
export type RehberAdimi = (typeof REHBER_ADIMLARI)[number];

const bit = (a: RehberAdimi): number => 1 << REHBER_ADIMLARI.indexOf(a);

/** Sıradaki ipucu. Yeşil düğme çıktıysa önce o anlatılır; araçta yalnız gaz anlatılır. */
export function siradakiIpucu(biten: number, aracta: boolean, isVar: boolean): RehberAdimi | null {
  const sira: RehberAdimi[] = aracta ? ['gaz'] : isVar ? ['is', 'yuru', 'bak'] : ['yuru', 'bak'];
  return sira.find((a) => !(biten & bit(a))) ?? null;
}

const EL = '<svg viewBox="0 0 24 24"><path d="M9 11.500V5a1.600 1.600 0 0 1 3.200 0v5.500M12.200 10a1.500 1.500 0 0 1 3 0v1M15.200 11a1.400 1.400 0 0 1 2.800 0v4.500A5.500 5.500 0 0 1 12.500 21h-.8a5 5 0 0 1-4-2L4.800 15a1.500 1.500 0 0 1 2.300-1.900L9 15"/></svg>';

export class Rehber {
  readonly kok = document.createElement('div');
  private yazi = document.createElement('span');
  private acik: RehberAdimi | null = null;
  private sayac: Record<RehberAdimi, number> = { yuru: 0, bak: 0, is: 0, gaz: 0 };

  constructor(private biten: number, private sakla: (biten: number) => void) {
    this.kok.className = 'rehber';
    this.kok.hidden = true;
    this.kok.setAttribute('role', 'status');
    this.kok.innerHTML = EL;
    this.kok.append(this.yazi);
  }

  /** Ayarlardan “ipuçlarını yeniden göster” denince. */
  yenile(biten: number): void { this.biten = biten; }

  /** Oyuncu işi yaptıkça artar; yeterince yapınca ipucu biter. */
  yapildi(a: RehberAdimi, miktar: number): void {
    if (this.biten & bit(a) || (this.sayac[a] += miktar) < 1) return;
    this.sayac[a] = 0;
    this.biten |= bit(a);
    this.sakla(this.biten);
  }

  guncelle(aracta: boolean, isVar: boolean): void {
    const a = siradakiIpucu(this.biten, aracta, isVar);
    if (a === this.acik) return;
    this.acik = a;
    this.kok.hidden = !a;
    if (!a) return;
    this.kok.dataset.yer = a;
    this.yazi.textContent = t(`rehber.${a}`);
  }
}
