import { t } from '../cekirdek/metin';

const TAS = 17, EN_COK = 210, NS = 'http://www.w3.org/2000/svg';

/** Hız göstergesi: almaşık taşlı bir kemer. Hız arttıkça kemerin taşları soldan sağa aydınlanır. */
export class HizGostergesi {
  readonly kok = document.createElement('div');
  private taslar: SVGPathElement[] = [];
  private sayi = document.createElement('strong');
  private vites = document.createElement('span');
  private el = document.createElement('em');
  private son = '';

  constructor() {
    this.kok.className = 'hiz';
    this.kok.setAttribute('role', 'meter');
    this.kok.setAttribute('aria-label', t('hud.hiz'));
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', '-100 -100 200 106');
    const zemin = document.createElementNS(NS, 'path');
    zemin.setAttribute('d', 'M-96 6 V0 A96 96 0 0 1 96 0 V6Z');
    zemin.setAttribute('class', 'zemin');
    svg.append(zemin);
    for (let i = 0; i < TAS; i++) {
      const p = document.createElementNS(NS, 'path'), n = (a: number, r: number) => `${(-Math.cos(a) * r).toFixed(2)} ${(-Math.sin(a) * r).toFixed(2)}`;
      const a0 = ((i + 0.05) / TAS) * Math.PI, a1 = ((i + 0.95) / TAS) * Math.PI, dis = i === (TAS - 1) / 2 ? 99 : 94;
      p.setAttribute('d', `M${n(a0, 70)} L${n(a0, dis)} L${n(a1, dis)} L${n(a1, 70)}Z`);
      p.setAttribute('class', i % 2 ? 'koyu' : 'acikT');
      svg.append(p);
      this.taslar.push(p);
    }
    const b = document.createElement('small');
    b.textContent = t('hud.kmsa');
    this.el.textContent = t('hud.elFreni');
    this.kok.append(svg, this.sayi, b, this.vites, this.el);
    this.kok.hidden = true;
  }

  guncelle(aracta: boolean, kmsa: number, vites: number, elFreni: boolean): void {
    if (this.kok.hidden === aracta) this.kok.hidden = !aracta;
    if (!aracta) return;
    const h = Math.round(kmsa), v = vites < 0 ? t('hud.vitesGeri') : vites === 0 ? t('hud.vitesBos') : String(vites), dolu = Math.ceil((Math.min(h, EN_COK) / EN_COK) * TAS), anahtar = `${h}|${v}|${elFreni}`;
    if (anahtar === this.son) return;
    this.son = anahtar;
    this.sayi.textContent = String(h);
    this.vites.textContent = v;
    this.vites.title = t('hud.vites');
    this.el.classList.toggle('acik', elFreni);
    this.kok.setAttribute('aria-valuenow', String(h));
    this.taslar.forEach((p, i) => p.classList.toggle('dolu', i < dolu));
  }
}
