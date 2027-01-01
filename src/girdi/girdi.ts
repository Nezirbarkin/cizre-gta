import { TUS_VARSAYILAN, TUS_LISTESI, type TusAdi, type TusDuzeni } from './tuslar';

export type Eylem = 'zipla' | 'egil' | 'etkilesim' | 'bin' | 'kamera' | 'menu' | 'panel' | 'harita' | 'duzelt' | 'far' | 'it' | 'radyo' | 'gunluk' | 'silah' | 'doldur' | 'yukari' | 'asagi' | 'sol' | 'sag';
export type GirdiTuru = 'klavye' | 'gamepad' | 'dokunma';

/** Basıldığı anda bir kez okunan işler; ötekiler basılı tutulur. */
const TEK_BASIS: readonly TusAdi[] = ['zipla', 'egil', 'etkilesim', 'bin', 'it', 'radyo', 'far', 'duzelt', 'kamera', 'harita', 'gunluk', 'silah', 'doldur'];
const PAD: Record<number, Eylem> = { 0: 'zipla', 1: 'egil', 2: 'etkilesim', 3: 'bin', 4: 'radyo', 5: 'it', 8: 'kamera', 9: 'menu', 12: 'yukari', 13: 'asagi', 14: 'sol', 15: 'sag' };

/** Klavye, fare, gamepad ve dokunmatiği tek bir ortak duruma çevirir. */
export class Girdi {
  readonly hareket = { x: 0, y: 0 };
  readonly bakis = { x: 0, y: 0 };
  /** Büyük haritayı kaydıran yön ve yakınlaştırma (-1..1); menüdeyken de okunur. */
  readonly gezinme = { x: 0, y: 0, yakin: 0 };
  kos = false;
  /** Araç kumandası: gaz ve fren 0..1, direksiyon -1 (sol) .. 1 (sağ). */
  readonly surus = { gaz: 0, fren: 0, direksiyon: 0, elFreni: false };
  tur: GirdiTuru = 'klavye';
  /** Oyun sürerken true; menüdeyken hareket girdisi yok sayılır. */
  etkin = false;
  hassasiyet = 1;
  tersY = false;
  /** Dokunmatik katmanının yazdığı ham değerler. */
  readonly dokunma = { x: 0, y: 0, kos: false, ates: false, nisan: false };
  /** Direksiyon 0..1 arası güçle, ötekiler basılı ya da değil. */
  readonly dokunmaSurus = { gaz: false, fren: false, sol: 0, sag: 0, elFreni: false, korna: false };
  korna = false;
  /** Elinde silah var: tetikler ateş ve nişan olur. Oyun akışı yazar. */
  silahli = false;
  ates = false;
  nisan = false;
  /** Klavye düzeni; ayarlardan değişir. */
  tuslar: TusDuzeni = TUS_VARSAYILAN;
  /** Verilirse sıradaki tuş oyuna gitmez, buraya bildirilir (tuş atama ekranı). */
  tusYakala: ((kod: string) => void) | null = null;

  private basili = new Set<string>();
  private bekleyen = new Set<Eylem>();
  private padOnceki = new Set<number>();
  private fare = { x: 0, y: 0 };
  private surukle = false;
  private tik = { sol: false, sag: false };

  constructor(private tuval: HTMLElement) {
    addEventListener('keydown', (e) => {
      if (this.tusYakala) { e.preventDefault(); if (!e.repeat) { const y = this.tusYakala; this.tusYakala = null; y(e.code); } return; }
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) { if (e.code !== 'Escape' && e.code !== 'F3') return; }
      const eylemler: Eylem[] = e.code === 'Escape' ? ['menu'] : e.code === 'F3' ? ['panel'] : (TEK_BASIS.filter((a) => this.tuslar[a] === e.code) as Eylem[]);
      if (e.code === 'F3' || (this.etkin && (e.code.startsWith('Arrow') || TUS_LISTESI.some((t) => this.tuslar[t.ad] === e.code)))) e.preventDefault();
      if (e.repeat) return;
      if (this.etkin) this.tur = 'klavye';
      this.basili.add(e.code);
      eylemler.forEach((a) => this.bekleyen.add(a));
    });
    addEventListener('keyup', (e) => this.basili.delete(e.code));
    addEventListener('blur', () => this.birak());
    tuval.addEventListener('mousedown', (e) => {
      if (!this.etkin) return;
      // Fareyi oyuna kilitleyen ilk tık ateş etmez.
      if (e.button === 0 && this.kilitli) this.tik.sol = true;
      if (e.button === 2) this.tik.sag = true;
      this.surukle = true;
      this.kilitle();
    });
    addEventListener('mouseup', (e) => { this.surukle = false; if (e.button === 0) this.tik.sol = false; if (e.button === 2) this.tik.sag = false; });
    addEventListener('mousemove', (e) => {
      if (!this.etkin || !(this.kilitli || this.surukle)) return;
      // Bazı tarayıcılar kilit anında tek seferlik dev sıçrama gönderir.
      if (Math.abs(e.movementX) > 400 || Math.abs(e.movementY) > 400) return;
      this.fare.x += e.movementX;
      this.fare.y += e.movementY;
    });
    tuval.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  get kilitli(): boolean {
    return document.pointerLockElement === this.tuval;
  }

  kilitle(): void {
    if (this.kilitli || this.tur === 'dokunma') return;
    try {
      const s = this.tuval.requestPointerLock() as unknown as Promise<void> | undefined;
      s?.catch?.(() => { /* kilit verilmezse sürükleyerek bakılır */ });
    } catch { /* kilit desteklenmiyorsa sürükleyerek bakılır */ }
  }

  kilidiAc(): void {
    if (this.kilitli) document.exitPointerLock();
  }

  /** Dokunmatik düğmeleri de aynı eylem kuyruğunu kullanır. */
  eylemEkle(e: Eylem): void {
    this.bekleyen.add(e);
  }

  bakisEkle(x: number, y: number): void {
    this.fare.x += x;
    this.fare.y += y;
  }

  birak(): void {
    this.basili.clear();
    this.surukle = this.tik.sol = this.tik.sag = this.ates = this.nisan = false;
    Object.assign(this.dokunma, { x: 0, y: 0, ates: false, nisan: false });
    Object.assign(this.dokunmaSurus, { gaz: false, fren: false, sol: 0, sag: 0, elFreni: false, korna: false });
  }

  /** Eylemi bir kez okur ve kuyruktan siler. */
  al(e: Eylem): boolean {
    return this.bekleyen.delete(e);
  }

  /** Kullanılmayan oyun eylemlerini kare sonunda temizler. */
  temizle(): void {
    this.bekleyen.clear();
  }

  guncelle(dt: number): void {
    const b = (k: string) => (this.basili.has(k) ? 1 : 0), T = this.tuslar;
    let x = Math.max(b(T.sag), b('ArrowRight')) - Math.max(b(T.sol), b('ArrowLeft'));
    let y = Math.max(b(T.ileri), b('ArrowUp')) - Math.max(b(T.geri), b('ArrowDown'));
    let gaz = Math.max(b(T.ileri), b('ArrowUp')), fren = Math.max(b(T.geri), b('ArrowDown')), yon = x, el = b(T.elFreni) > 0, korna = b(T.korna) > 0;
    this.kos = b(T.kos) > 0 || (T.kos === 'ShiftLeft' && b('ShiftRight') > 0);
    let ates = this.tik.sol, nisan = this.tik.sag;
    let bx = this.fare.x * 0.0023, by = this.fare.y * 0.0023;
    this.fare.x = this.fare.y = 0;

    const pad = navigator.getGamepads?.().find((p) => p?.connected && p.mapping === 'standard');
    if (pad) {
      const olu = (v: number) => (Math.abs(v) < 0.16 ? 0 : (v - Math.sign(v) * 0.16) / 0.84);
      const [sx, sy, rx, ry] = [0, 1, 2, 3].map((i) => olu(pad.axes[i] ?? 0));
      if (sx || sy || rx || ry || pad.buttons.some((d) => d.pressed)) this.tur = 'gamepad';
      x += sx; y -= sy;
      bx += rx * Math.abs(rx) * 3.4 * dt;
      by += ry * Math.abs(ry) * 2.4 * dt;
      gaz = Math.max(gaz, pad.buttons[7]?.value ?? 0);
      fren = Math.max(fren, pad.buttons[6]?.value ?? 0);
      yon += sx;
      el ||= pad.buttons[0]?.pressed || pad.buttons[5]?.pressed || false;
      // Silah eldeyken sağ tetik ateş, sol tetik nişandır; sol çubuğa basınca koşulur.
      this.kos ||= (!this.silahli && pad.buttons[7]?.pressed) || pad.buttons[10]?.pressed || false;
      ates ||= pad.buttons[7]?.pressed || false;
      nisan ||= pad.buttons[6]?.pressed || false;
      korna ||= pad.buttons[11]?.pressed || false;
      pad.buttons.forEach((d, i) => {
        // Yön tuşunun yukarısı ve aşağısı menüde gezdirir, oyunda haritayı açar ve aracı düzeltir; solu farları yakar.
        const e = this.etkin && i === 12 ? 'harita' : this.etkin && i === 13 ? 'duzelt' : this.etkin && i === 14 ? 'far' : PAD[i];
        if (d.pressed && !this.padOnceki.has(i) && e) { this.bekleyen.add(e); if (i === 4) this.bekleyen.add('silah'); if (e === 'duzelt') this.bekleyen.add('doldur'); }
        if (d.pressed) this.padOnceki.add(i); else this.padOnceki.delete(i);
      });
    }
    Object.assign(this.gezinme, { x: Math.max(-1, Math.min(1, x)), y: Math.max(-1, Math.min(1, y)), yakin: (pad?.buttons[7]?.value ?? 0) - (pad?.buttons[6]?.value ?? 0) + b('Equal') + b('NumpadAdd') - b('Minus') - b('NumpadSubtract') });
    const D = this.dokunmaSurus;
    if (this.tur === 'dokunma') { gaz = Math.max(gaz, +D.gaz); fren = Math.max(fren, +D.fren); yon += D.sag - D.sol; el ||= D.elFreni; korna ||= D.korna; x += this.dokunma.x; y += this.dokunma.y; this.kos ||= this.dokunma.kos; ates ||= this.dokunma.ates; nisan ||= this.dokunma.nisan; }
    const l = Math.hypot(x, y);
    if (l > 1) { x /= l; y /= l; }
    Object.assign(this.surus, this.etkin ? { gaz, fren, direksiyon: Math.max(-1, Math.min(1, yon)), elFreni: el } : { gaz: 0, fren: 0, direksiyon: 0, elFreni: false });
    this.korna = this.etkin && korna;
    this.ates = this.etkin && this.silahli && ates;
    this.nisan = this.etkin && this.silahli && nisan;
    this.hareket.x = this.etkin ? x : 0;
    this.hareket.y = this.etkin ? y : 0;
    this.bakis.x = this.etkin ? bx * this.hassasiyet : 0;
    this.bakis.y = this.etkin ? by * this.hassasiyet * (this.tersY ? -1 : 1) : 0;
  }
}
