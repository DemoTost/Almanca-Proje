# paket.cpp — tek dosya Hoppel.exe

[← genel bakış](README.md)

Programın çalışması için exe'nin yanında iki klasör gerekiyor: `ui\` (arayüz) ve `icerik\` (resimler,
sesler). İndirme sayfası ise kullanıcıya **tek bir** `Hoppel.exe` vermek istiyor. Bu dosya ikisini birleştiriyor:

- **Paketleme** (derleme sırasında, `paketle.exe` ile): klasörlerdeki dosyaları exe'nin **sonuna ekler**.
- **Açma** (program her açıldığında): exe kendi sonuna bakar, paket varsa geçici bir klasöre çıkarır.

Windows exe'yi çalıştırırken sonuna eklenmiş fazladan baytlara bakmaz, bu yüzden exe bozulmaz.

## Dosya biçimi

```
┌──────────────────┐
│ Hoppel.exe       │  derlenmiş program, olduğu gibi
├──────────────────┤ ← basla
│ kayıt 1          │  ad uzunluğu (4 bayt) │ ad (UTF-8, ör. "ui/index.html") │ boyut (8 bayt) │ veri
│ kayıt 2          │
│ ...              │
├──────────────────┤ ← basla + uzun
│ "HOPPELPK"       │  8 bayt imza
│ uzun             │  8 bayt: kayıtların toplam uzunluğu
│ hash             │  8 bayt: kayıtların FNV-1a özeti
└──────────────────┘  son 24 bayt = PAKET_SON
```

Sayılar küçük-uçlu (little-endian) yazılır: önce en düşük bayt. Sıkıştırma yok, veriler olduğu gibi duruyor.

**FNV-1a** basit bir özet (hash) fonksiyonu: her bayt için `h ^= bayt; h *= 1099511628211;`. İçerik
değişirse özet de değişir. Açılan klasörün adı bu özet olduğu için, yeni sürümün içeriği eski klasörle
karışmaz.

## Fonksiyonlar

### Bayt okuma/yazma

`yaz_u64`, `yaz_sayi`, `oku_sayi`: sayıları belirli sayıda bayt olarak yazar/okur. `yaz_veri`: baytları
yazarken bir yandan da `paket_hash`'i günceller.

### `paketle(exe, cikti, kaynaklar, hata)`

1. Her kaynak klasörü (ör. `ui` = `frontend\build`) alt klasörleriyle birlikte dolaşır, dosyaları
   `"ui/main.dart.js"` gibi adlarla listeler ve sıralar (her seferinde aynı sıra, aynı özet).
2. Çıktıya önce exe'yi kopyalar.
3. Her dosya için bir kayıt yazar. Büyük dosyaları (56 MB'lık müzik) 1 MB'lık parçalar hâlinde kopyalar.
4. Sona imzayı, uzunluğu ve özeti yazar.

Hata olursa `false` döner ve `hata` metnine sebebi yazar.

### `paket_var(exe, basla, uzun, imza)`

Exe'nin son 24 baytını okur. `HOPPELPK` imzası varsa paketin nerede başladığını, uzunluğunu ve özetini
döndürür.

### `guvenli_yol(string rel)`

Paketteki bir dosya adının hedef klasörün **dışına** yazamayacağını kontrol eder: boş parça, `..`, `:`,
`\` ya da `/` ile başlayan adlar reddedilir. Bozuk ya da kötü niyetli bir paket `C:\Windows\...` gibi bir
yere dosya yazamaz.

### `paketi_ac(exe, hedef, hata)`

Kayıtları sırayla okur, her dosyayı `hedef` altına yazar. Kayıt bozuksa ya da ad güvenli değilse durur.

### `taban_bul(exe, gecici, taban, hata)` — açılışta çağrılan

`taban`, içinde `ui\` ve `icerik\` olan klasördür.

- **Paket yoksa** (geliştirirken derlenen exe): `taban` = exe'nin klasörü.
- **Paket varsa**: `%TEMP%\Hoppel\<özet>\`.
  - İçinde `tamam.txt` varsa daha önce açılmış demektir, doğrudan kullanılır (ikinci açılış hızlı).
  - Yoksa önce `<özet>.geciciXXXX` adlı bir klasöre açar, sonuna `tamam.txt` yazar, sonra klasörün adını
    `<özet>` yapar. Böylece yarım kalmış bir açma işlemi hiçbir zaman tamam sanılmaz. Aynı anda iki program
    açılırsa ikisinden biri adlandırmada yenilir, ama ötekinin hazırladığı klasörü kullanır.
