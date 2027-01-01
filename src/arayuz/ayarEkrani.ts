import { t, type MetinAnahtari } from '../cekirdek/metin';
import { KALITELER, KONUSMA_DILLERI, RENK_DUZENLERI, SES_KANALLARI, type AyarDeposu, type Ayarlar } from '../cekirdek/ayarlar';
import { sesVar, turkceHazir } from '../ses/konusma';
import type { Girdi } from '../girdi/girdi';
import { TUS_LISTESI, TUS_VARSAYILAN, tusAta, tusUygun, tusYaz, type TusAdi } from '../girdi/tuslar';
import { dugme, el } from './dom';
import type { TamEkran } from './tamEkran';

type Anahtar<T> = { [K in keyof Ayarlar]: Ayarlar[K] extends T ? K : never }[keyof Ayarlar];

function satir(p: HTMLElement, ad: MetinAnahtari, ...ogeler: HTMLElement[]): void {
  const l = el('label', 'satir');
  l.append(el('span', '', t(ad)), ...ogeler);
  p.append(l);
}
function secenek(p: HTMLElement, ad: MetinAnahtari, liste: [string, MetinAnahtari][], deger: string, is: (d: string) => void): void {
  const s = el('select');
  for (const [d, y] of liste) { const o = el('option', '', t(y)); o.value = d; s.append(o); }
  s.value = deger;
  s.addEventListener('change', () => is(s.value));
  satir(p, ad, s);
}

/** Görüntü, ses ve oynanış ayarları. Her değişiklik o anda uygulanır ve saklanır. */
export function ayarEkrani(p: HTMLElement, ayar: AyarDeposu, tam: TamEkran, dokunma: boolean, tuslar: () => void): void {
  const a = ayar.deger;
  const kutu = (ad: MetinAnahtari, k: Anahtar<boolean>, is?: (acik: boolean) => void) => {
    const c = el('input');
    c.type = 'checkbox';
    c.checked = ayar.deger[k] as boolean;
    c.addEventListener('change', () => { ayar.degistir({ [k]: c.checked }); is?.(c.checked); });
    satir(p, ad, c);
  };
  const aralik = (ad: MetinAnahtari, k: Anahtar<number>, enAz: number, enCok: number, adim: number, yaz: (d: number) => string) => {
    const h = el('input'), o = el('output', '', yaz(ayar.deger[k] as number)), kap = el('span', 'aralik');
    Object.assign(h, { type: 'range', min: String(enAz), max: String(enCok), step: String(adim), value: String(ayar.deger[k]) });
    h.addEventListener('input', () => { o.textContent = yaz(Number(h.value)); ayar.degistir({ [k]: Number(h.value) }); });
    kap.append(h, o);
    satir(p, ad, kap);
  };
  const bakis = () => {
    aralik('ayar.hassasiyet', 'hassasiyet', 0.2, 3, 0.1, (d) => d.toFixed(1).replace('.', ','));
    kutu('ayar.ters', 'tersY');
  };
  p.append(el('h2', '', t('menu.ayarlar')));
  if (dokunma) {
    p.append(el('h3', '', t('ayar.dokunma')));
    secenek(p, 'ayar.dugmeBoyu', [['0.85', 'ayar.dugmeKucuk'], ['1', 'ayar.yaziNormal'], ['1.2', 'ayar.yaziBuyuk']], String(a.dugmeBoyu), (d) => ayar.degistir({ dugmeBoyu: Number(d) }));
    bakis();
    kutu('ayar.kameraIzlesin', 'kameraIzlesin');
    if ('vibrate' in navigator) kutu('ayar.titresim', 'titresim', (acik) => { if (acik) navigator.vibrate(25); });
    const r = dugme(t('ayar.rehber'), () => { ayar.degistir({ rehber: 0 }); r.textContent = t('ayar.rehberOldu'); });
    p.append(r);
  }
  p.append(el('h3', '', t('ayar.goruntu')));
  if (dokunma) kutu('ayar.pil', 'pilTasarrufu');
  if (tam.destek) kutu('ayar.tamEkran', 'tamEkran', (acik) => (acik ? tam.iste() : tam.cik()));
  else if (!tam.uygulama) p.append(el('p', 'not', t('ayar.tamEkranYok')));
  secenek(p, 'ayar.kalite', KALITELER.map((k) => [k, `ayar.${k}`]), a.kalite, (d) => ayar.degistir({ kalite: d as Ayarlar['kalite'] }));
  secenek(p, 'ayar.yazi', [['1', 'ayar.yaziNormal'], ['1.2', 'ayar.yaziBuyuk'], ['1.4', 'ayar.yaziCok']], String(a.yaziBoyu), (d) => ayar.degistir({ yaziBoyu: Number(d) }));
  secenek(p, 'ayar.renk', RENK_DUZENLERI.map((k) => [k, `ayar.renk.${k}`]), a.renk, (d) => ayar.degistir({ renk: d as Ayarlar['renk'] }));
  p.append(el('h3', '', t('ayar.ses')));
  for (const k of SES_KANALLARI) aralik(`ayar.${k}`, k, 0, 1, 0.05, (d) => `%${Math.round(d * 100)}`);
  // Cihazda Türkçe ses yoksa oyuncu bunu burada görür; sesler listeye geç gelebilir.
  const not = el('p', 'not'), nota = () => { not.textContent = t(!sesVar(ayar.deger.konusmaDili) ? 'ayar.konusmaYok' : ayar.deger.konusmaDili === 'ku' ? 'ayar.konusmaKu' : turkceHazir ? 'ayar.konusmaTr' : 'ayar.konusmaNot'); };
  secenek(p, 'ayar.konusmaDili', KONUSMA_DILLERI.map((k) => [k, `ayar.konusma.${k}`]), a.konusmaDili, (d) => { ayar.degistir({ konusmaDili: d as Ayarlar['konusmaDili'] }); nota(); });
  p.append(not);
  nota();
  setTimeout(nota, 800);
  p.append(el('h3', '', t('ayar.oynanis')));
  if (!dokunma) bakis();
  kutu('ayar.haritaDonsun', 'haritaDonsun');
  if (!dokunma) { kutu('ayar.tusSeridi', 'tusSeridi'); p.append(dugme(t('menu.tuslar'), tuslar)); }
}

/** Tuş atama: satırdaki tuşa basılır, sonra yeni tuşa. Aynı tuşu kullanan iş varsa ikisi yer değiştirir. */
export function tuslarEkrani(p: HTMLElement, ayar: AyarDeposu, girdi: Girdi): void {
  p.append(el('h2', '', t('menu.tuslar')), el('p', 'not', t('tuslar.not')));
  const ileti = el('p', 'ileti'), liste = el('div', 'tus-liste'), dugmeler = new Map<TusAdi, HTMLButtonElement>();
  ileti.setAttribute('role', 'status');
  const yazdir = () => dugmeler.forEach((d, ad) => { d.textContent = tusYaz(ayar.deger.tuslar[ad]); d.classList.remove('bekliyor'); });
  for (const yer of ['her', 'yaya', 'arac'] as const) {
    liste.append(el('h3', '', t(yer === 'her' ? 'tus.herYerde' : yer === 'yaya' ? 'tus.yaya' : 'tus.arac')));
    for (const b of TUS_LISTESI.filter((x) => x.yer === yer)) {
      const d = dugme('', () => {
        yazdir();
        d.textContent = t('tuslar.bas');
        d.classList.add('bekliyor');
        girdi.tusYakala = (kod) => {
          const once = ayar.deger.tuslar, yeni = kod === 'Escape' ? once : tusAta(once, b.ad, kod);
          if (kod !== 'Escape') ileti.textContent = !tusUygun(kod) ? t('tuslar.olmaz') : yeni === once ? t('tuslar.cakisti', { tus: tusYaz(kod) }) : t('tuslar.oldu', { is: t(b.metin), tus: tusYaz(kod) });
          if (yeni !== once) ayar.degistir({ tuslar: yeni });
          yazdir();
        };
      }, 'tus-d');
      d.dataset.tus = b.ad;
      dugmeler.set(b.ad, d);
      const s = el('div', 'satir');
      s.append(el('span', '', t(b.metin)), d);
      liste.append(s);
    }
  }
  yazdir();
  p.append(liste, ileti, dugme(t('tuslar.sifirla'), () => { girdi.tusYakala = null; ayar.degistir({ tuslar: TUS_VARSAYILAN }); yazdir(); ileti.textContent = t('tuslar.sifirlandi'); }));
}

/** Tuşların tablosu; klavye sütunu oyuncunun kendi düzenini gösterir. */
export function kontrolEkrani(p: HTMLElement, girdi: Girdi): void {
  p.append(el('h2', '', t('menu.kontroller')));
  const dokunma = girdi.tur === 'dokunma', T = girdi.tuslar, k = (ad: TusAdi) => tusYaz(T[ad]);
  const tablo = el('table'), b = tablo.createTHead().insertRow(), g = tablo.createTBody();
  for (const y of dokunma ? ['', t('tus.dokunma')] : ['', t('tus.klavye'), t('tus.gamepad')]) b.append(el('th', '', y));
  // Eylem, klavye, gamepad, dokunma (boş: dokunmatikte karşılığı yok)
  const tusD = (ad: MetinAnahtari) => t('tus.dugme', { ad: t(ad) });
  type Satir = [MetinAnahtari, string, string, string];
  const bolum = (ad: MetinAnahtari) => { const r = g.insertRow(), h = el('th', 'bolum', t(ad)); h.colSpan = dokunma ? 2 : 3; r.append(h); };
  const satirlar = (liste: Satir[]) => { for (const [ad, kl, pad, dok] of liste) {
    if (dokunma && !dok) continue;
    const r = g.insertRow();
    r.append(el('th', '', t(ad)));
    for (const x of dokunma ? [dok] : [kl, pad]) { const h = r.insertCell(); h.append(el('kbd', '', x)); }
  } };
  const yuru = [k('ileri'), k('sol'), k('geri'), k('sag')].join(' ');
  bolum('tus.yaya');
  satirlar([
    ['tus.hareket', yuru, t('tus.solCubuk'), t('tus.solYari')], ['tus.bak', t('tus.fare'), t('tus.sagCubuk'), t('tus.sagYari')],
    ['tus.kos', k('kos'), 'RT / L3', t('tus.kosDokunma')], ['tus.zipla', k('zipla'), 'A', tusD('dokunma.zipla')], ['tus.egil', k('egil'), 'B', tusD('tus.egil')],
    ['tus.yuz', `${yuru}, ${k('zipla')}`, t('tus.solCubuk') + ', A', t('tus.solYari')],
    ['tus.etkilesim', k('etkilesim'), 'X', t('tus.isDokunma')], ['tus.bin', k('bin'), 'Y', t('tus.binDokunma')], ['tus.it', k('it'), 'RB', tusD('dokunma.it')],
  ]);
  bolum('tus.arac');
  satirlar([
    ['tus.gaz', k('ileri'), 'RT', tusD('dugme.gaz')], ['tus.fren', k('geri'), 'LT', tusD('dugme.fren')], ['tus.direksiyon', `${k('sol')} ${k('sag')}`, t('tus.solCubuk'), t('tus.solOk')],
    ['tus.elFreni', k('elFreni'), 'A / RB', tusD('tus.elFreni')], ['tus.korna', k('korna'), 'R3', tusD('dugme.korna')], ['tus.radyo', k('radyo'), 'LB', tusD('dugme.radyo')],
    ['tus.duzelt', k('duzelt'), t('tus.padAsagi'), tusD('tus.duzelt')], ['tus.far', k('far'), t('tus.padSol'), t('tus.kendiliginden')],
  ]);
  bolum('tus.herYerde');
  satirlar([
    ['tus.harita', k('harita'), t('tus.padYukari'), t('tus.haritaDokunma')], ['tus.gunluk', k('gunluk'), '–', tusD('tus.menu')], ['tus.kamera', k('kamera'), 'Select', tusD('hud.kameraAd')], ['tus.menu', 'Esc', 'Start', tusD('tus.menu')], ['tus.panel', 'F3', '–', ''],
  ]);
  p.append(tablo);
}
