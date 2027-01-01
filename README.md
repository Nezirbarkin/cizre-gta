# Taş ve Toz

Cizre'den esinlenen, tarayıcıda çalışan üç boyutlu bir açık dünya oyunu. Şehri yürüyerek veya araçla keşfedebilir, görev yapabilir ve yarışlara katılabilirsiniz.

![Oyunda Cizre sokaklarında sürüş](docs/ekran-goruntuleri/surus.jpg)

## Bilgisayarda çalıştırma

Node.js 24 ve npm kurulu bir bilgisayarda proje klasörünü açıp şu komutları çalıştırın.

```sh
npm ci
npm run dev
```

Oyunu [127.0.0.1:5180](http://127.0.0.1:5180/) adresinden açın.

## Geliştirme

- `npm test` testleri çalıştırır.
- `npm run build` TypeScript denetimini yapar ve oyunu `dist` klasörüne derler.
- `npm run preview` derlenen oyunu [127.0.0.1:5181](http://127.0.0.1:5181/) adresinde açar.

[Oyun tasarımı](docs/TASARIM.md) · [Ekran görüntüleri](docs/ekran-goruntuleri) · [Emeği geçenler](CREDITS.md) · [Lisans metinleri](public/LISANSLAR.txt)

Oyunda kullanılan [Anton](src/arayuz/yazi/OFL-anton.txt) ve [Poppins](src/arayuz/yazi/OFL-poppins.txt) yazı tipleri SIL Open Font License 1.1 ile dağıtılır. Oyunda gereken karakterler için yazı tiplerinin küçültülmüş sürümleri kullanılır.
