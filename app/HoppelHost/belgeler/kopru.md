# kopru.cpp — arayüzle mesajlaşma

[← genel bakış](README.md)

Arayüzden gelen mesajı okur, doğru fonksiyonu çağırır ve cevabı yollar. "Köprü" adı buradan:
C++ ile JavaScript arasındaki tek bağlantı bu dosya.

Arayüzü ayrı bir program gibi düşün ([genel bakış](README.md)). Bu dosya o programla konuşan
"sunucu" tarafı: gelen her satır bir JSON mesajı, `mesaj_al` onu işler.

## Giriş noktası: `mesaj_al(string metin)`

`main.cpp`, WebView2'den bir mesaj gelince bu fonksiyonu çağırır. Fonksiyon önce metni JSON'a çevirir.
Metin bozuksa, nesne değilse ya da `"tip"` alanı yoksa **hiçbir şey yapmaz**: hata yollamaz, çökmez.
Sonra `tip`'e göre dallanır:

| Gelen `tip` | Ne zaman | Ne yapılır | Giden cevap |
|---|---|---|---|
| `hazir` | sayfa yüklenince | `baslangic_yolla()` | `baslangic` |
| `oyunuBaslat` | konular seçilip başlatılınca | `oyunu_baslat(m)` | her oyuncuya `soru`, ya da `hata` |
| `cevap` | seçeneğe basılınca | `cevapla(...)` | kabul edilirse `sonuc` |
| `devam` | sonuç animasyonu bitince | biri kazandıysa `oyun_bitti_yolla()`, yoksa yeni soru | `oyunBitti` ya da `soru` |
| `ayarlar` | ayarlar değişince | `ayar_uygula(...)` | yok |
| `anaMenu` | ana menüye dönülünce | `durdur()` | yok |
| `tamEkran` | F11'e basılınca | tam ekranı aç/kapa, kaydet | `ayarlar` |
| `cikis` | çıkış düğmesine basılınca | `pencere_kapat()` | yok |

Bir alanın tipi yanlışsa (ör. `"secim":"iki"`) mesaj yok sayılır. Kurala uymayan cevaplar da
(kilitli, aralık dışı, oyun bitmiş) **sessizce** yok sayılır; arayüz zaten bunları beklemiyor.

Mesajlar geldikleri sırayla, birer birer işlenir. Bu önemli: arayüz yeni adım sayısını `ayarlar` ile yollar
ve hemen arkasından `oyunuBaslat` gelir. İkincisi işlenirken yeni ayar zaten yerinde.

## Mesaj yollayan fonksiyonlar

Hepsi bir `js` nesnesi kurup `gonder` ile yollar. `gonder` nesneyi metne çevirip `yolla`'yı çağırır
(`yolla`, `main.cpp` içinde WebView2'ye iletir).

### `baslangic_yolla()`

Arayüzün açılışta ihtiyaç duyduğu her şey:

```json
{
  "tip": "baslangic",
  "konular": [ { "id": 1, "ad": { "tr": "Giysiler", "en": "Clothes" }, "soruSayisi": 19 }, ... ],
  "ayarlar": { ...ayar_json(ayar)... },
  "sesler": { "dogru": "https://hoppel.icerik/sesler/correct.wav", "yanlis": "...", "muzik": "..." },
  "kurallar": { "dogruPuan": 5, "yanlisPuan": 5, "kazanmaPuani": 100, "kilitMs": 750 }
}
```

### `soru_yolla(soru& q)`

```json
{ "tip": "soru", "no": 3, "konu": 2, "resim": "https://hoppel.icerik/sorular/de/2/die%20Zwiebel.png",
  "secenekler": ["der Apfel", "die Zwiebel", "das Brot"], "oyuncu": "mavi", "hedefPuan": 100, "kilitMs": 750 }
```

Doğru seçeneğin hangisi olduğu **yollanmaz**. Arayüz bunu ancak cevaptan sonra `sonuc` ile öğrenir.

### `sonuc_yolla(sonuc& r)`

Seçilen seçenek, doğru seçenek (1–3), doğru mu, kimin cevabı, bütün oyuncuların puanları, seri ve oyunun bitip
bitmediği.

### `oyun_bitti_yolla()`

Kazanan ve her oyuncunun istatistiği (puan, doğru, yanlış, en uzun seri). `oyun_bitti_gitti` bayrağı
sayesinde bir oyunda **sadece bir kez** yollanır. Biri kazandıktan sonra hangi oyuncunun `devam`'ı önce
gelirse o tetikler.

## Diğerleri

### `oyunu_baslat(js& m)`

`mod` (`"iki"` ise iki kişilik) ve `konular` (konu numaraları listesi) alanlarını okur. Seçilen konular
arasında resmi olan yoksa `{"tip":"hata","kod":"konuYok"}` yollar ve durur. Varsa `baslat(...)` ile oyunu
kurar ve her oyuncuya ilk sorusunu yollar.

### `icerik_url(string yol)`

`"sorular/de/2/die Zwiebel.png"` gibi bir yolu `/` işaretlerinden böler, her parçayı `url_kodla` ile kodlar
ve başına `https://hoppel.icerik/` ekler.

### `yazi_al`, `sayi_al`

Mesajdan isteğe bağlı bir alanı okur. Alan yoksa boş değerle devam eder, tipi yanlışsa `false` döner.

## Sabitler (`kopru.h`)

`UI_HOST = "hoppel.arayuz"` ve `ICERIK_HOST = "hoppel.icerik"`: sahte alan adları. `main.cpp` bunları
WebView2'ye klasör olarak tanıtır.
