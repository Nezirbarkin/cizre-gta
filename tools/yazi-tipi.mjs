/*
 * Yazı tipini oyunda geçen harflere indirip woff2 yapar; telefonda yüzlerce kilobayt yerine 10-20 KB iner.
 * Harflerin çizimi değişmez, yalnız kullanılmayan harfler (ör. Hint alfabesi) çıkarılır. Lisans: SIL OFL 1.1, bkz. public/LISANSLAR.txt.
 * Çalıştırma: node tools/yazi-tipi.mjs <kaynak.ttf> src/arayuz/yazi/<ad>.woff2
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { brotliCompressSync, constants } from 'node:zlib';

const [, , kaynak, cikti] = process.argv, b = readFileSync(kaynak);
/** Latin, Türkçe, Kürtçe harfler ve oyundaki işaretler. */
const ARALIK = [[0x20, 0x7e], [0xa0, 0x17f], [0x218, 0x21b], [0x2010, 0x2027], [0x2030, 0x2030], [0x2039, 0x203a], [0x20ac, 0x20ac], [0x20ba, 0x20ba], [0x2212, 0x2212]];
const tablo = new Map();
for (let i = 0, n = b.readUInt16BE(4); i < n; i++) { const o = 12 + i * 16; tablo.set(b.toString('latin1', o, o + 4), b.subarray(b.readUInt32BE(o + 8), b.readUInt32BE(o + 8) + b.readUInt32BE(o + 12))); }
if (!tablo.has('glyf')) throw new Error('Yalnız TrueType (glyf) yazı tipleri işlenir.');

// Harf kodu → çizim numarası
const cmap = tablo.get('cmap'), harita = new Map();
for (let i = 0, n = cmap.readUInt16BE(2); i < n; i++) {
  const o = cmap.readUInt32BE(4 + i * 8 + 4), bicim = cmap.readUInt16BE(o);
  if (bicim !== 4) continue;
  const s = cmap.readUInt16BE(o + 6) / 2, son = o + 14, ilk = son + s * 2 + 2, fark = ilk + s * 2, kay = fark + s * 2;
  for (let k = 0; k < s; k++) for (let c = cmap.readUInt16BE(ilk + k * 2), u = cmap.readUInt16BE(son + k * 2); c <= u && c < 0xffff; c++) {
    const r = cmap.readUInt16BE(kay + k * 2), g = r ? cmap.readUInt16BE(kay + k * 2 + r + (c - cmap.readUInt16BE(ilk + k * 2)) * 2) : c, no = g ? (g + cmap.readInt16BE(fark + k * 2)) & 0xffff : 0;
    if (no) harita.set(c, no);
  }
}
const kodlar = [...harita.keys()].filter((c) => ARALIK.some(([x, y]) => c >= x && c <= y)).sort((x, y) => x - y);
for (const c of 'ğĞşŞıİçÇöÖüÜêîûÊÎÛ₺…') if (!harita.has(c.codePointAt(0))) console.warn('Eksik harf:', c);

// Kalan çizimler; birleşik harflerin parçaları da kalır
const head = Buffer.from(tablo.get('head')), uzun = head.readInt16BE(50) === 1, adet = tablo.get('maxp').readUInt16BE(4), loca = tablo.get('loca'), glyf = tablo.get('glyf');
const yer = (g) => (uzun ? loca.readUInt32BE(g * 4) : loca.readUInt16BE(g * 2) * 2), kalan = new Set([0]), sira = kodlar.map((c) => harita.get(c));
while (sira.length) {
  const g = sira.pop();
  if (kalan.has(g)) continue;
  kalan.add(g);
  const o = yer(g);
  if (yer(g + 1) === o || glyf.readInt16BE(o) >= 0) continue;
  for (let p = o + 10; ;) { const f = glyf.readUInt16BE(p); sira.push(glyf.readUInt16BE(p + 2)); p += 4 + (f & 1 ? 4 : 2) + (f & 8 ? 2 : f & 64 ? 4 : f & 128 ? 8 : 0); if (!(f & 32)) break; }
}
const yeniLoca = Buffer.alloc((adet + 1) * 4), parcalar = [];
let boy = 0;
for (let g = 0; g < adet; g++) { yeniLoca.writeUInt32BE(boy, g * 4); if (!kalan.has(g)) continue; const d = glyf.subarray(yer(g), yer(g + 1)), dolgu = Buffer.alloc((4 - (d.length % 4)) % 4); parcalar.push(d, dolgu); boy += d.length + dolgu.length; }
yeniLoca.writeUInt32BE(boy, adet * 4);
head.writeInt16BE(1, 50);

// Yeni harf haritası (biçim 4)
const dizi = [];
for (const c of kodlar) { const g = harita.get(c), s = dizi.at(-1); if (s && s.son === c - 1 && g - c === s.fark) s.son = c; else dizi.push({ ilk: c, son: c, fark: g - c }); }
dizi.push({ ilk: 0xffff, son: 0xffff, fark: 1 });
const S = dizi.length, alt = Buffer.alloc(16 + S * 8), us = Math.floor(Math.log2(S));
[4, alt.length, 0, S * 2, 2 ** us * 2, us, S * 2 - 2 ** us * 2].forEach((d, i) => alt.writeUInt16BE(d, i * 2));
dizi.forEach((s, i) => { alt.writeUInt16BE(s.son, 14 + i * 2); alt.writeUInt16BE(s.ilk, 16 + S * 2 + i * 2); alt.writeUInt16BE(s.fark & 0xffff, 16 + S * 4 + i * 2); });
const bas = Buffer.from([0, 0, 0, 1, 0, 3, 0, 1, 0, 0, 0, 12]), post = Buffer.from(tablo.get('post').subarray(0, 32));
post.writeUInt32BE(0x00030000, 0);

const yeni = new Map([...tablo].filter(([ad]) => ['OS/2', 'cvt ', 'fpgm', 'hhea', 'hmtx', 'maxp', 'name', 'prep', 'gasp', 'GPOS', 'GDEF'].includes(ad)));
yeni.set('glyf', Buffer.concat(parcalar)).set('loca', yeniLoca).set('head', head).set('cmap', Buffer.concat([bas, alt])).set('post', post);
if (yeni.get('GPOS')?.length > 20000) { yeni.delete('GPOS'); yeni.delete('GDEF'); }

// woff2: tablolar art arda tek parça hâlinde sıkıştırılır (glyf ve loca dönüştürülmeden: sürüm 3)
const BILINEN = ['cmap', 'head', 'hhea', 'hmtx', 'maxp', 'name', 'OS/2', 'post', 'cvt ', 'fpgm', 'glyf', 'loca', 'prep', 'CFF ', 'VORG', 'EBDT', 'EBLC', 'gasp', 'hdmx', 'kern', 'LTSH', 'PCLT', 'VDMX', 'vhea', 'vmtx', 'BASE', 'GDEF', 'GPOS', 'GSUB'];
const sayi = (n) => { const l = [n & 127]; while ((n >>>= 7)) l.unshift((n & 127) | 128); return Buffer.from(l); };
const adlar = [...yeni.keys()].filter((a) => a !== 'loca').sort().flatMap((a) => (a === 'glyf' ? ['glyf', 'loca'] : [a])), dizin = Buffer.concat(adlar.flatMap((a) => [Buffer.from([BILINEN.indexOf(a) | (a === 'glyf' || a === 'loca' ? 0xc0 : 0)]), sayi(yeni.get(a).length)]));
const ham = Buffer.concat(adlar.map((a) => yeni.get(a))), sik = brotliCompressSync(ham, { params: { [constants.BROTLI_PARAM_QUALITY]: 11, [constants.BROTLI_PARAM_MODE]: constants.BROTLI_MODE_FONT, [constants.BROTLI_PARAM_SIZE_HINT]: ham.length } });
const h = Buffer.alloc(48), dolgu = Buffer.alloc((4 - ((48 + dizin.length + sik.length) % 4)) % 4), acik = 12 + adlar.length * 16 + adlar.reduce((t, a) => t + Math.ceil(yeni.get(a).length / 4) * 4, 0);
h.write('wOF2', 0, 'latin1'); h.writeUInt32BE(0x00010000, 4); h.writeUInt32BE(48 + dizin.length + sik.length + dolgu.length, 8); h.writeUInt16BE(adlar.length, 12); h.writeUInt32BE(acik, 16); h.writeUInt32BE(sik.length, 20); h.writeUInt16BE(1, 24);
writeFileSync(cikti, Buffer.concat([h, dizin, sik, dolgu]));
console.log(cikti, kodlar.length, 'harf', ((48 + dizin.length + sik.length) / 1024).toFixed(1), 'KB');
