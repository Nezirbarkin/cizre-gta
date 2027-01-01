# Emeği Geçenler

Bu liste oyundaki "Emeği geçenler" ekranıyla aynıdır. Kaynağı [src/veri/emek.json](src/veri/emek.json) dosyasıdır; biri değişince öteki de güncellenmeli.
Lisans metinlerinin tamamı: [public/LISANSLAR.txt](public/LISANSLAR.txt)

| Ad | Yapımcı | Lisans | Kullanım |
|---|---|---|---|
| [OpenStreetMap](https://www.openstreetmap.org/copyright) | © OpenStreetMap contributors | ODbL 1.0 | Harita verisi: Cizre'nin caddeleri ve mahalle yolları, Dicle'nin kıyıları, parkların sınırları, yolları ve oyun alanları, köprüler, Birca Belek, Ulu Cami, Kırmızı Medrese ve türbelerin yeri. Ölçek küçültüldü, kimi yerler oyun için değiştirildi. |
| [Rocketbox Avatar Library](https://github.com/microsoft/Microsoft-Rocketbox) | Copyright (c) 2020 Microsoft | MIT | Erkek, kadın ve ceketli karakter, yayalar ve piknikçiler; durma, yürüme, koşma ve eğilme animasyonları. GLB'ye çevrildi, kısaltıldı, sıkıştırıldı. |
| [Sandstone Blocks 05](https://polyhaven.com/a/sandstone_blocks_05) | Rob Tuytel, Poly Haven | CC0 | Kumtaşı (kapı, pencere kemeri, duvar üstü) |
| [White Sandstone Bricks](https://polyhaven.com/a/white_sandstone_bricks) | Rob Tuytel, Poly Haven | CC0 | Koyulaştırılarak bazalt duvar yapıldı |
| [Painted Plaster Wall](https://polyhaven.com/a/painted_plaster_wall) | Amal Kumar, Poly Haven | CC0 | Sıvalı duvarlar. Rengi açıldı. |
| [Concrete Floor 02](https://polyhaven.com/a/concrete_floor_02) | Rob Tuytel, Poly Haven | CC0 | Beton zemin, dam ve pervazlar. Rengi açıldı. |
| [Dry Ground 01](https://polyhaven.com/a/dry_ground_01) | Rob Tuytel, Poly Haven | CC0 | Kuru toprak |
| [Kloofendal 48d Partly Cloudy (Pure Sky)](https://polyhaven.com/a/kloofendal_48d_partly_cloudy_puresky) | Greg Zaal, Jarod Guest, Poly Haven | CC0 | Ortam ışığı ve yansımalar. Fotoğraf küçültülüp `public/gokyuzu/yansima.bin` dosyasına çevrildi. |
| [Plastic Monobloc Chair 01](https://polyhaven.com/a/plastic_monobloc_chair_01) | Kuutti Siitonen, Poly Haven | CC0 | Plastik sandalye |
| [Exterior Aircon Unit](https://polyhaven.com/a/exterior_aircon_unit) | Monsta3D, Poly Haven | CC0 | Klima dış ünitesi |
| [Utility Box 01](https://polyhaven.com/a/utility_box_01) | James Ray Cock, Poly Haven | CC0 | Elektrik kutusu |
| [Metal Trash Can](https://polyhaven.com/a/metal_trash_can) | GurJas Studios, Poly Haven | CC0 | Çöp kovası |
| [Old Tyre](https://polyhaven.com/a/old_tyre) | MP, Poly Haven | CC0 | Eski lastik |
| [Three.js](https://threejs.org) | three.js authors | MIT | 3B çizim |
| [Rapier](https://rapier.rs) | Dimforge | Apache 2.0 | Fizik |
| [meshoptimizer](https://meshoptimizer.org) | Arseny Kapoulkine | MIT | Model sıkıştırma ve sadeleştirme |
| [Kurmancî TTS (Piper)](https://huggingface.co/atenax/kurmanci-tts-piper) | atenax | MIT | Kürtçe konuşmaların yapay sesi; sözler bu modelle seslendirildi |

## Dosyalar nereden geldi

- `sandstone_blocks_05` ve `white_sandstone_bricks` dokuları ile eğilme ve kadın koşma animasyonları 30 Aralık 2026'da, onaydan sonra kendi sayfalarından indirildi.
- Diğer dokular, gökyüzü, sokak eşyaları, iki karakter ve onların durma/yürüme animasyonları `cizre-hosting.zip` içindeki eski oyundan alındı. Oradaki doku ve gökyüzü dosyaları Poly Haven'ın özgün dosyalarıyla birebir aynı çıktı.
- Poly Haven yapımcı adları 30 Aralık 2026'da Poly Haven'ın kendi kayıtlarından alındı.

- Ceketli karakter (Rocketbox `Male_Adult_07`, MIT) 2 Ocak 2027'de, onaydan sonra [Microsoft-Rocketbox](https://github.com/microsoft/Microsoft-Rocketbox) deposundan indirildi ve [tools/karakter-ekle.mjs](tools/karakter-ekle.mjs) ile çevrildi. Animasyonları erkek karakterinkilerdir.
- OpenStreetMap verisi yerel bir kopyadan küçültülerek [src/veri/harita.json](src/veri/harita.json) dosyasına çevrildi ([tools/harita-uret.mjs](tools/harita-uret.mjs)). Parklar aynı yolla [src/veri/parklar.json](src/veri/parklar.json) dosyasına çevrildi. Dosyalarda yalnızca yol, kıyı, köprü ve park çizgileri var; işletme ya da kişi adı yok. Bu iki dosya da ODbL 1.0 lisansıyla paylaşılır.
- 4., 5., 6., 7. ve 8. aşamada yeni dosya indirilmedi. 8. aşamanın dokuz aracı bu proje için kodla üretildi (`src/arac`, `tools/araclari-pisir.ts`); gerçek bir markanın ya da modelin kopyası değildir. Trafikteki araçlar ve yayalar oyundaki kendi aracımızdan ve iki Rocketbox karakterinden yapıldı.

## Bu proje için üretilenler

Kilitli parke, briket, asma yaprağı, kilim, asfalt, çarşı döşemesi, çimen, ot, su dalgası, kırmızı tuğla ve çini dokuları ([tools/doku-uret.mjs](tools/doku-uret.mjs)). Dükkân tabelaları (uydurma, genel adlar), çarşı tezgâhları, çeşme, park, çardaklar, mangallar, iskele, kayıklar, Asma Köprü, Birca Belek, Ulu Cami, Kırmızı Medrese, Hz. Nuh Türbesi, Mem û Zîn Türbesi, tarihî köprü kalıntısı, Kuzey Köprüsü, sanayi yapıları ve park eşyaları. Evler, dükkânlar, kapılar, merdivenler, tahtlar, su depoları, asmalar, ağaçlar, güvercinler, Kasrik 1600 aracı (kurgusal) ve arayüz kodla çizildi.

Silahlar, helikopter, gözlük, saat ve başlıklar ile 1.3.0 sürümünün dört yeni aracı da bu proje için kodla yapıldı; gerçek bir markanın ya da modelin kopyası değildir, yeni dosya indirilmedi.

Bütün sesler ve radyo müziği de bu proje için üretildi (9. aşama): motor, lastik, korna, adım, çarşı, nehir, rüzgâr, yağmur ve öteki efektler `src/ses/uret.ts` dosyasında hesapla kurulur; radyodaki altı enstrümantal ezgi (`src/ses/muzik.ts`) bu oyun için yazıldı, bilinen bir türkünün ya da kaydın kopyası değildir. Gaz, fren, el freni, direksiyon, korna ve kapı resimleri (`public/dugmeler`), uygulama simgeleri ve görev eşyaları da kodla hazırlandı. 9. aşamada hiçbir dosya indirilmedi.

Türkçe konuşmaları oyuncunun cihazındaki ses okur (tarayıcının konuşma özelliği). Kurmancî sözler bu proje için yapay zekâyla çevrildi; `public/konusma/ku` içindeki 140 ses dosyası 1 Ocak 2027'de, kullanıcının onayıyla indirilen Kurmancî TTS modeliyle üretildi. Ses yapaydır, gerçek bir kişinin kaydı değildir. Modelin eğitim verisi: [atenax/kmr_tts](https://huggingface.co/datasets/atenax/kmr_tts) (CC0, Mozilla Common Voice 24). Modelin kendisi ve onu çalıştıran araçlar (piper-tts GPL-3.0, onnxruntime MIT, numpy BSD-3, flatbuffers Apache 2.0, protobuf BSD-3, pathvalidate MIT, packaging Apache 2.0/BSD-2) oyunun içinde yoktur.

Google Haritalar ve Street View görüntüleri doku ya da model olarak kullanılmadı, üstünden çizim yapılmadı. Genel havayı ve köprü, kale, park gibi yerlerin neye benzediğini anlamak için bakıldı. Aynı amaçla haber sitelerindeki ve Wikimedia Commons'taki fotoğraflara da bakıldı; hiçbiri oyunda yok.
