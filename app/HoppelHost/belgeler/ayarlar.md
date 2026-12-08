# ayarlar.cpp — ayarlar

[← genel bakış](README.md)

Kullanıcının ayarlarını tutar ve `%APPDATA%\Hoppel\ayarlar.json` dosyasına kaydeder. Bu dosya bir sonraki
açılışta tekrar okunur.

## `ayarlar` sınıfı ve varsayılanlar

| Alan (C++) | JSON adı | Varsayılan | Anlamı |
|---|---|---|---|
| `dil` | `dil` | `"tr"` | `"tr"` ya da `"en"` |
| `ses` | `ses` | `true` | efekt sesleri açık mı |
| `muzik` | `muzik` | `true` | arka plan müziği açık mı |
| `muzik_ses` | `muzikSes` | `60` | müzik sesi, 0–100 |
| `efekt_ses` | `efektSes` | `70` | efekt sesi, 0–100 |
| `hareket_azalt` | `hareketAzalt` | `false` | animasyonları azalt |
| `tam_ekran` | `tamEkran` | `true` | tam ekran |
| `font` | `font` | `"uygulama"` | `"uygulama"`, `"opendyslexic"` ya da `"sistem"` |
| `adim` | `adim` | `20` | kazanmak için doğru sayısı: 5, 10, 15, 20, 25 ya da 30 |
| `tuslar` | `tuslar` | 1–6 tuşları | 6 düğmenin her biri için klavye tuş kodları |
| `konular` | `seciliKonular` | `{1,2,3,4,5,6}` | seçili konular |

`tuslar` içindeki değerler tarayıcının tuş adları: `"Digit1"` üstteki 1 tuşu, `"Numpad1"` sayı
tuş takımındaki 1. Varsayılan: 1. düğme = 1 tuşu, ..., 6. düğme = 6 tuşu.

`konular_yok`: dosyada `"seciliKonular": null` yazıyorsa `true` olur ve geri yazarken de `null` yazılır.
Arayüz bu durumda resmi olan bütün konuları seçer.

Globaller: `ayar` (şu anki ayarlar), `ayar_yolu` (dosyanın yolu, `main.cpp` başta doldurur),
`adimlar` (izin verilen adım değerleri).

## JSON'dan okuma: küçük kontrol fonksiyonları

JSON'da bir değerin tipi yanlış olabilir (ör. sayı yerine metin). Bu fonksiyonlar değeri okumaya çalışır,
olmazsa `false` döner:

| Fonksiyon | Kabul ettiği |
|---|---|
| `int_mi` | `int` sınırları içinde tam sayı (`20`, `-5`). `20.5` gibi ondalıklı sayıyı kabul etmez. |
| `sayi_mi` | `int_mi`'nin kabul ettikleri + metin olarak yazılmış tam sayı (`"20"`, `"-5"`, `"+7"`). C# sürümü de bunu kabul ediyordu. |
| `yazi_mi` | metin; `null` gelirse boş metin |
| `mantik_mi` | `true` / `false` |

`sayi_mi` içinde `2147483648` sınırı `2³¹`, yani `INT_MIN`'in mutlak değeri. Basamaklar okunurken
sayı bunu geçerse hemen durulur; hem `-2147483648` kabul edilir hem de çok uzun metinlerde taşma olmaz.

### `ayar_oku(js& j, ayarlar& s)`

JSON nesnesindeki her anahtarı dolaşır. Anahtar adı büyük/küçük harf fark etmeden eşleşir (`"Adim"` =
`"adim"`). Herhangi bir değerin tipi yanlışsa `false` döner. Bilinmeyen anahtarlar yok sayılır.

### `ayar_json(ayarlar& s)`

Tersini yapar: ayarları JSON nesnesine çevirir. Anahtarlar her zaman yukarıdaki tablodaki gibi
(`muzikSes`, `seciliKonular`, ...) yazılır.

## Dosya işlemleri

### `ayar_yukle()` — açılışta

1. Önce `ayar`'ı varsayılanlara döndürür.
2. Dosya yoksa, okunamıyorsa, JSON bozuksa ya da bir değerin tipi yanlışsa: **varsayılanlarla devam eder**,
   hata göstermez.
3. Dosyanın başında Not Defteri'nin eklediği BOM (`EF BB BF`) varsa atlar.
4. Değerleri düzeltir: bilinmeyen dil → `"tr"`, bilinmeyen font → `"uygulama"`, izin verilmeyen adım → `20`,
   sesler 0–100 arasına kırpılır, `tuslar` 6 elemanlı değilse varsayılan tuşlar.

### `ayar_kaydet()`

Klasörü yoksa oluşturur ve JSON'u 2 boşluk girintili yazar. Yazamazsa sessizce vazgeçer.

### `ayar_uygula(js& a)` — arayüz ayarları değiştirince

Arayüz ayarlar ekranında bir şey değiştirince bütün ayarları yollar. Bu fonksiyon:

- Gelen nesneyi okur; tipi yanlışsa hiçbir şeyi değiştirmez.
- **Gelmeyen anahtar varsayılan olur, eski değer olarak kalmaz.** C# sürümü de böyle çalışıyordu.
- Aynı düzeltmeleri yapar. Tek fark: `tuslar` 6 elemanlı değilse **eski tuşlar korunur**.
- Dosyaya kaydeder.
- Tam ekran değiştiyse `tam_ekran_ayarla` çağırır. Bu fonksiyon `main.cpp` içinde, çünkü pencereye
  dokunması gerekiyor.
