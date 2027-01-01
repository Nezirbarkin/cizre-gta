/** Oynarken telefonun ekranı kendiliğinden kararmasın. Menüde bırakılır ki pil boşuna gitmesin. */
export class UyanikTut {
  private kilit: WakeLockSentinel | null = null;
  private istenen = false;

  tut(acik: boolean): void {
    if (acik === this.istenen) return;
    this.istenen = acik;
    if (!acik) { void this.kilit?.release().catch(() => {}); this.kilit = null; return; }
    // Kilit her tarayıcıda yoktur, pil azken de verilmeyebilir; oyun yine çalışır.
    void navigator.wakeLock?.request('screen').then((k) => { if (this.istenen) this.kilit = k; else void k.release(); }).catch(() => {});
  }
}
