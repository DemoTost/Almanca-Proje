# HoppelHost — genel bakış

Bu klasör, `app/HoppelHost` içindeki her `.cpp` dosyasının ne yaptığını anlatır. Önce bu sayfayı oku,
sonra ilgilendiğin dosyanın sayfasına geç.

| Dosya | Sayfa | Kısaca |
|---|---|---|
| `main.cpp` | [main.md](main.md) | Pencere, WebView2 (gömülü tarayıcı), tam ekran, programın başlangıcı |
| `kopru.cpp` | [kopru.md](kopru.md) | Arayüzle mesajlaşma: gelen mesajı okur, cevabı yollar |
| `oyun.cpp` | [oyun.md](oyun.md) | Oyunun kuralları: konular, sorular, seçenekler, puan |
| `ayarlar.cpp` | [ayarlar.md](ayarlar.md) | Ayarları okuma, düzeltme, `ayarlar.json`'a kaydetme |
| `ortak.cpp` | [ortak.md](ortak.md) | UTF-8 ⇄ UTF-16 çevirisi ve URL kodlama |
| `paket.cpp` | [paket.md](paket.md) | Her şeyi tek `Hoppel.exe` içine koyma ve açılışta geri çıkarma |
| `paketle.cpp` | [paketle.md](paketle.md) | Paketleme işini yapan küçük komut satırı programı |

## Program iki parçadan oluşuyor

```
┌──────────────────────── Hoppel.exe (C++) ────────────────────────┐
│                                                                  │
│   Win32 penceresi                                                │
│   └── WebView2 (içine gömülü bir Edge tarayıcısı)                │
│        └── arayüz: ui\index.html + main.dart.js                  │
│             ekranlar, animasyonlar, sesler, tuşlar               │
│                                                                  │
│   C++ tarafı: oyun kuralları, puan, ayarlar, dosyalar            │
└──────────────────────────────────────────────────────────────────┘
```

- **Arayüz (görünen kısım)** `app/frontend` içinde **Dart** diliyle yazılmıştır. Dart derleyicisi bunu
  **JavaScript**'e çevirir (`main.dart.js`). JavaScript, tarayıcıların çalıştırdığı dildir. Yani arayüz,
  aslında küçük bir web sayfası.
- **Host (C++ kısmı)** bir Windows penceresi açar ve içine **WebView2** koyar. WebView2, Microsoft'un
  "programının içine Edge tarayıcısı göm" kütüphanesidir. Sayfa bu gömülü tarayıcıda çalışır.

### JavaScript bilmeden düşünmenin yolu

Arayüzü **ayrı çalışan bir program** gibi düşün. C++ kodu hiçbir zaman arayüzün bir fonksiyonunu doğrudan
çağırmaz, arayüz de C++ fonksiyonu çağırmaz. İkisi sadece **metin mesajı** gönderir. Bu, iki programın bir
boru (pipe) üzerinden satır satır konuşmasına benzer:

```
arayüz  ──  {"tip":"cevap","secim":2,"oyuncu":"mavi"}  ──▶  C++   (mesaj_al)
arayüz  ◀── {"tip":"sonuc","dogru":true, ...}          ──   C++   (gonder → yolla)
```

Bu metinlerin biçimi **JSON**. JSON, bir struct'ı metin olarak yazmanın standart yolu:

```cpp
// C++'ta şöyle bir şey olsaydı:
class cevap{ public: string tip = "cevap"; int secim = 2; string oyuncu = "mavi"; };
// JSON hâli:
// {"tip":"cevap","secim":2,"oyuncu":"mavi"}
```

C++ tarafında JSON'u **nlohmann/json** kütüphanesi okuyor ve yazıyor. Kodda kısaca `js` diye geçiyor
(`ortak.h` içinde `#define js nlohmann::ordered_json`). Bir `js` nesnesini `map<string, herhangi_bir_değer>`
gibi kullanabilirsin:

```cpp
js m = js::parse(metin);          // metni nesneye çevir
string tip = m["tip"].get<string>();
js cevap;
cevap["tip"] = "sonuc";           // map'e eleman ekler gibi
cevap["dogru"] = true;
string giden = cevap.dump();      // nesneyi metne çevir: {"tip":"sonuc","dogru":true}
```

Her mesajın bir `"tip"` alanı var. Hangi tiplerin olduğu ve alanları `app/ENTEGRASYON.md` içinde, C++ tarafında
ne yapıldığı [kopru.md](kopru.md) içinde anlatılıyor.

### Mesajlar nasıl taşınıyor?

| Yön | Arayüz tarafı (JavaScript) | C++ tarafı |
|---|---|---|
| Arayüz → C++ | `window.chrome.webview.postMessage({...})` | WebView2 bir olay tetikler, `main.cpp` içindeki lambda `mesaj_al(metin)` çağırır |
| C++ → Arayüz | sayfa bir `"message"` olayı alır | `yolla(metin)` → `web->PostWebMessageAsJson(...)` |

"Olay" (event), C++'taki callback ile aynı şey: "şu olunca bu fonksiyonu çağır" diye önceden bir fonksiyon
verirsin, zamanı gelince çağrılır.

### Dosyalar sayfaya nasıl veriliyor?

Sayfa normal bir web sitesi gibi `https://...` adreslerinden dosya ister. WebView2'ye iki **sahte alan adı**
tanıtıyoruz; bu adreslere gelen istekler internete gitmez, diskteki klasörden okunur:

| Adres | Klasör | İçinde |
|---|---|---|
| `https://hoppel.arayuz/` | `ui\` | `index.html`, `main.dart.js`, `styles.css`, fontlar |
| `https://hoppel.icerik/` | `icerik\` | `sorular\de\<konu>\*.png` resimleri, `sesler\*.wav` |

Bu yüzden C++ arayüze resim yollamaz; sadece resmin **adresini** yollar
(ör. `https://hoppel.icerik/sorular/de/2/die%20Zwiebel.png`), tarayıcı da dosyayı kendisi okur.

## Bir oyunun baştan sona akışı

1. `wWinMain` (`main.cpp`) ayarları yükler, pencereyi açar, WebView2'yi başlatır, `index.html`'e gider.
2. Sayfa yüklenince arayüz `{"tip":"hazir"}` yollar. C++ `baslangic` mesajıyla konuları, ayarları, ses
   adreslerini ve kuralları gönderir.
3. Oyuncu konu seçip başlatınca arayüz `oyunuBaslat` yollar. C++ oyunu kurar (`oyun.cpp` → `baslat`) ve
   her oyuncuya bir `soru` yollar.
4. Oyuncu bir seçeneğe basınca `cevap` gelir. C++ kontrol eder (`cevapla`), puanı günceller, `sonuc` yollar.
5. Arayüz doğru/yanlış animasyonunu bitirince `devam` yollar, C++ o oyuncuya yeni soru yollar.
6. Biri kazanınca bir sonraki `devam`'da C++ `oyunBitti` yollar, sonuç ekranı açılır.

## Dosyaların birbirini kullanması

```
ortak  ◀── oyun ◀── kopru ◀── main
  ▲          ▲        │
  └─ ayarlar ◀────────┘
  ▲
  └─ paket ◀── main, paketle
```

Her `.h` dosyasında sınıflar, sabitler, `extern` globaller ve fonksiyon bildirimleri var. Fonksiyonların
gövdeleri ve globallerin kendisi aynı adlı `.cpp` içinde. Her `.cpp`, kullandığı başlıkların hepsini kendisi
include ediyor.

Üç fonksiyon başlıklarda bildirilip `main.cpp` içinde tanımlanıyor, çünkü pencereye ve WebView2'ye
dokunmaları gerekiyor: `yolla`, `pencere_kapat`, `tam_ekran_ayarla`. Testlerde bunların yerine sahte
versiyonlar yazılıyor; böylece oyun kuralları Windows olmadan da denenebiliyor.

## Derleme

`CMakeLists.txt` her şeyi derler. Ayrıntılar `app/ENTEGRASYON.md` içinde; kısaca:

```bat
cmake -S app\HoppelHost -B app\HoppelHost\build -A x64
cmake --build app\HoppelHost\build --config Debug
```

İlk derlemede WebView2, WIL ve nlohmann/json internetten indirilir.
