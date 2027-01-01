# Cadde yükseklikleri

`tools/yukseklik-uret.ts` yazdı; elle değiştirme. Rakımlar denizden metredir.

- Kaynak: AWS Terrain Tiles (Mapzen), Cizre'de NASA SRTM uydu ölçümü. Nokta aralığı yaklaşık 30 m.
- SRTM çatıları ve ağaçları da ölçer; bu yüzden cadde boyunca çevresiyle ortalaması alındı. Bu, yerinde yapılmış bir ölçüm değildir: tek bir noktada birkaç metre yanılabilir, caddelerin birbirine göre yüksekliği ve yokuşların yönü doğrudur.
- Oyun 0,6 ölçektedir. Yükseklikler de 0,6 ile küçültüldü, eğimler gerçekteki gibi kaldı.
- Dicle'nin kıyısı, köprü başları, kale ve simge yapıların avluları düz kuruldu; yol eğimleri araç sürülebilsin diye sınırlandı. Ölçülen ile oyundaki yol yüksekliği arasındaki fark ortalama 0,5 m, en çok 12,4 m (gerçek ölçekte); en büyük farklar kıyıda ve köprü başlarında.

| Yol | Boy (m) | En alçak | En yüksek | Oyundaki karşılığı | En dik yer |
|---|---|---|---|---|---|
| Çevre caddesi (çarşı ve merkez turu) | 1680 | 371,5 | 378,2 | 372,6 – 378,0 | %7,8 |
| Kemerli sokak | 235 | 373,9 | 374,7 | 374,0 – 374,8 | %0,8 |
| Ara cadde | 199 | 376,1 | 378,1 | 376,1 – 378,0 | %1,8 |
| Bahçe sokağı | 170 | 372,8 | 374,1 | 372,1 – 374,1 | %6,7 |
| Büyük çarşı | 176 | 374,5 | 375,3 | 374,6 – 375,1 | %3,4 |
| Örtülü çarşı | 120 | 375,1 | 375,3 | 375,1 – 375,1 | %0,1 |
| Eski mahalle sokağı | 188 | 377,4 | 380,0 | 377,3 – 380,1 | %2,5 |
| Tarla yolu (eski mahalle) | 110 | 375,4 | 377,4 | 375,4 – 377,3 | %2,4 |
| Bulvar | 1823 | 372,5 | 380,1 | 372,6 – 380,1 | %2,0 |
| Kuzey caddesi | 412 | 375,5 | 380,2 | 375,4 – 380,1 | %2,0 |
| Köprüye giden kuzey yolu | 561 | 372,1 | 380,7 | 368,6 – 380,6 | %7,4 |
| Köprü ve şehir dışı yolu | 1103 | 369,6 | 388,6 | 368,6 – 387,9 | %8,9 |
| Dağ yolu | 1892 | 385,7 | 399,9 | 383,2 – 399,4 | %12,1 |
| Yeni mahalle caddesi | 815 | 372,7 | 377,7 | 372,8 – 377,5 | %2,9 |
| Hayyam Sokağı | 205 | 374,8 | 377,0 | 374,8 – 376,8 | %1,7 |
| Sur yolu | 467 | 373,2 | 376,4 | 373,2 – 377,1 | %6,1 |
| Medrese yolu | 486 | 375,5 | 381,5 | 374,6 – 381,4 | %7,0 |
| Ulu Cami yolu | 584 | 377,4 | 380,3 | 377,5 – 380,3 | %5,3 |
| Güney yolu | 1154 | 371,7 | 378,3 | 371,7 – 378,1 | %3,4 |
| Sanayi caddesi | 457 | 371,4 | 384,4 | 371,7 – 382,1 | %8,1 |
| Sanayi sokağı | 239 | 371,5 | 373,4 | 371,8 – 373,4 | %1,5 |
| Kapı sokağı | 36 | 380,0 | 380,8 | 380,1 – 380,6 | %1,6 |
| Banehane yolu | 1115 | 365,5 | 381,9 | 368,9 – 378,3 | %6,7 |
| Tarla yolu (doğu) | 614 | 371,6 | 388,2 | 371,9 – 385,8 | %8,9 |
| Tepe yolu | 387 | 379,2 | 391,6 | 379,4 – 391,5 | %6,7 |
| Sahil sokağı | 370 | 371,8 | 373,6 | 368,7 – 372,2 | %6,0 |
| Dere Caddesi | 392 | 373,1 | 375,0 | 373,2 – 375,2 | %1,2 |
| İmam Hatip Caddesi | 384 | 371,4 | 372,6 | 372,3 – 372,8 | %1,0 |
| Park Caddesi | 452 | 371,9 | 373,6 | 372,0 – 373,1 | %1,8 |
| Denizli Sokağı | 127 | 370,7 | 373,4 | 368,9 – 372,8 | %6,7 |
| Nehir Caddesi | 452 | 372,5 | 380,1 | 372,7 – 380,0 | %3,9 |
| Bulvar parkı sokağı | 270 | 372,4 | 374,4 | 372,6 – 374,4 | %2,7 |
| Beyazıt Sokağı | 341 | 371,4 | 373,1 | 371,6 – 373,0 | %2,5 |
| Sur Sokağı | 926 | 369,4 | 380,7 | 370,1 – 378,3 | %8,0 |
| Kanal Sokağı | 367 | 369,5 | 373,1 | 370,1 – 373,0 | %2,7 |
