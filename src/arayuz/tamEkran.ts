interface EskiBelge extends Document { webkitFullscreenElement?: Element | null; webkitExitFullscreen?: () => void }
interface EskiOge extends HTMLElement { webkitRequestFullscreen?: () => Promise<void> | void }
type YonKilidi = ScreenOrientation & { lock?: (yon: string) => Promise<void> };
/** Android'de tarayıcının “uygulamayı yükle” önerisi. */
interface KurulumOnerisi extends Event { prompt(): Promise<void> }
type TusKilidi = Navigator & { keyboard?: { lock?: (tuslar: string[]) => Promise<void> } };

/**
 * Tam ekran. Tarayıcılar buna yalnızca kullanıcının bir dokunuşu ya da tuşu sırasında izin verir;
 * bu yüzden sayfaya ilk dokunuşta ve oyuna her dönüşte istenir. Telefonda ekranı yatay da tutar.
 */
export class TamEkran {
  /** Ayarlardan kapatılabilir. */
  istenir = true;
  /** Oyun ana ekrana eklenebilir olunca ya da eklenince çağrılır. */
  kurulumDegisti: (() => void) | null = null;
  private oneri: KurulumOnerisi | null = null;
  private bekliyor = false;
  private belge = document as EskiBelge;
  private kok = document.documentElement as EskiOge;

  constructor() {
    const ilk = (e: Event) => {
      if (e instanceof KeyboardEvent && e.code === 'Escape') return;
      for (const o of ['pointerup', 'keydown'] as const) removeEventListener(o, ilk, true);
      this.iste();
    };
    for (const o of ['pointerup', 'keydown'] as const) addEventListener(o, ilk, true);
    addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); this.oneri = e as KurulumOnerisi; this.kurulumDegisti?.(); });
    addEventListener('appinstalled', () => { this.oneri = null; this.kurulumDegisti?.(); });
  }

  get kurulabilir(): boolean { return !!this.oneri && !this.uygulama; }
  /** Dokunuşun içinden çağrılır; öneri bir kez kullanılabilir. */
  kur(): void {
    const o = this.oneri;
    this.oneri = null;
    void o?.prompt().catch(() => {});
    this.kurulumDegisti?.();
  }

  /** iPhone'daki Safari sayfaları tam ekran yapamaz; orada oyun "Ana Ekrana Ekle" ile tam ekran açılır. */
  get destek(): boolean { return !!(this.kok.requestFullscreen ?? this.kok.webkitRequestFullscreen); }
  /** Oyun ana ekrandaki simgesinden mi açıldı? */
  get uygulama(): boolean { return matchMedia('(display-mode: fullscreen), (display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true; }
  get acik(): boolean { return !!(this.belge.fullscreenElement ?? this.belge.webkitFullscreenElement); }

  /** Dokunuş ya da tuş olayının içinden çağrılır. */
  iste(): void {
    if (!this.istenir || this.acik || this.bekliyor || !this.destek) return;
    this.bekliyor = true;
    const s = this.kok.requestFullscreen ? this.kok.requestFullscreen({ navigationUI: 'hide' }) : this.kok.webkitRequestFullscreen!();
    void Promise.resolve(s).then(() => {
      // Kilitler her tarayıcıda yoktur; olmazsa oyun yine çalışır.
      if (matchMedia('(pointer: coarse)').matches) (screen.orientation as YonKilidi | undefined)?.lock?.('landscape').catch(() => {});
      // Esc tuşu tam ekrandan çıkarmak yerine oyunun menüsünü açsın.
      (navigator as TusKilidi).keyboard?.lock?.(['Escape']).catch(() => {});
    }).catch(() => { /* tarayıcı izin vermedi; sonraki dokunuşta yeniden istenir */ }).finally(() => { this.bekliyor = false; });
  }

  cik(): void {
    if (this.acik) void Promise.resolve((this.belge.exitFullscreen ?? this.belge.webkitExitFullscreen)?.call(document)).catch(() => {});
  }
}
