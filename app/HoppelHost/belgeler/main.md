# main.cpp — pencere ve WebView2

[← genel bakış](README.md)

Programın Windows'a özel kısmı: pencereyi açar, içine WebView2'yi (gömülü Edge tarayıcısı) koyar, arayüzü
yükler ve mesajları `kopru.cpp`'ye iletir. Oyun kuralı içermez.

## Başlangıç: `wWinMain`

Windows GUI programlarında `main` yerine `wWinMain` var (`w` = argümanlar UTF-16). Sırası:

1. **COM'u başlatır** (`CoInitializeEx`). WebView2, Windows'un COM sistemiyle çalışır; bu satır olmadan
   hiçbir WebView2 fonksiyonu çalışmaz.
2. Yolları ayarlar:
   - `ayar_yolu` = `%APPDATA%\Hoppel\ayarlar.json`
   - `veri_dizin` = `%LOCALAPPDATA%\Hoppel\WebView2`. Tarayıcının kendi verileri (önbellek vb.) buraya yazılır.
3. `ayar_yukle()` ile ayarları okur.
4. Pencere sınıfını kaydeder: simge (`hoppel.rc` içinden), gökyüzü mavisi arka plan `#A6E5FC`.
5. 1280×760 boyutunda, ekranın ortasında pencereyi oluşturur. Ayar tam ekransa `tam_ekran_ayarla(true)`,
   değilse ekranı kaplayacak şekilde büyütülmüş (maximized) açar.
6. `web_baslat()` çağırır.
7. **Mesaj döngüsü**: `GetMessageW` → `TranslateMessage` → `DispatchMessageW`. Windows, pencere
   olaylarını (tıklama, boyut değişimi, kapatma) bu döngüyle `wnd_proc`'a yollar. WebView2'nin callback'leri
   de bu döngü içinde çalışır. Pencere kapanınca döngü biter, program kapanır.

## WebView2'yi başlatmak (3 adım, hepsi callback ile)

WebView2 hazır olmak için zaman ister. Bu yüzden fonksiyonları sonucu hemen döndürmez; "hazır olunca şu
fonksiyonu çağır" diye bir **callback** (lambda) alır. Callback'ler mesaj döngüsü sırasında çağrılır:

```
web_baslat()  ─▶  CreateCoreWebView2EnvironmentWithOptions(..., callback)
                        │ hazır olunca
                        ▼
                  ortam_hazir()  ─▶  CreateCoreWebView2Controller(pencere, callback)
                                          │ hazır olunca
                                          ▼
                                    kontrol_hazir()  ─▶  ayarlar, sanal adresler, Navigate(...)
```

`Callback<...>(lambda)` (WRL kütüphanesinden) bir C++ lambda'sını WebView2'nin beklediği COM nesnesine çevirir.

### `web_baslat()`

1. `taban_bul` (`paket.cpp`) ile `ui\` ve `icerik\` klasörlerinin yerini bulur: exe'nin yanı ya da
   tek-dosya sürümde `%TEMP%\Hoppel\...`.
2. `icerik\sorular` ya da `ui\index.html` yoksa Türkçe bir hata kutusu gösterir ve kapanır.
3. `konulari_yukle` ile resimleri tarar.
4. Tarayıcıyı `--autoplay-policy=no-user-gesture-required` seçeneğiyle başlatır. Tarayıcılar normalde
   kullanıcı bir tuşa basmadan ses çalmaz; bu seçenek olmadan müzik açılışta başlamazdı.

### `ortam_hazir(hr, ortam)`

Hata yoksa ortamı saklar ve pencerenin içine yerleşecek **controller**'ı ister.

### `kontrol_hazir(hr, kontrol)`

Asıl kurulum burada:

- Tarayıcının arka planını da gökyüzü mavisi yapar (sayfa yüklenirken beyaz yanıp sönmesin).
- Tarayıcıyı pencerenin içini kaplayacak şekilde konumlar (`put_Bounds`).
- **Sanal adresleri** tanıtır: `https://hoppel.arayuz/` → `ui\`, `https://hoppel.icerik/` → `icerik\`.
- Tarayıcı özelliklerini kapatır: yakınlaştırma, iki parmakla yakınlaştırma, kaydırarak geri gitme, durum
  çubuğu. Release derlemede sağ tık menüsü, geliştirici araçları (F12) ve tarayıcı kısayolları (Ctrl+R gibi)
  da kapalı. Debug derlemede (`HOPPEL_DEBUG`) bunlar açık kalır, böylece arayüz incelenebilir.
- **Mesaj alıcısını** bağlar: sayfa `postMessage` yapınca WebView2 bu lambda'yı çağırır, lambda da metni
  `dar` ile UTF-8'e çevirip `mesaj_al`'a verir.
- `https://hoppel.arayuz/index.html` adresine gider ve klavye odağını tarayıcıya verir.

WebView2 Runtime yoksa ya da çok eskiyse anlaşılır bir hata mesajı gösterir (`web_hatasi`).

## `kopru.cpp` ve `ayarlar.cpp`'nin kullandığı fonksiyonlar

| Fonksiyon | Ne yapar |
|---|---|
| `yolla(string s)` | Metni UTF-16'ya çevirip `PostWebMessageAsJson` ile sayfaya yollar |
| `pencere_kapat()` | Pencereye `WM_CLOSE` yollar (normal kapatma) |
| `tam_ekran_ayarla(bool ac)` | Tam ekranı açar ya da kapatır |

### Tam ekran nasıl yapılıyor?

- **Açarken**: pencerenin şu anki yerini ve boyutunu saklar (`GetWindowPlacement`). Kenarlığı ve başlık
  çubuğunu kaldırır (`WS_OVERLAPPEDWINDOW` yerine `WS_POPUP`). Pencereyi monitörün tamamına yayar
  (görev çubuğunun üstü dahil).
- **Kapatırken**: kenarlıkları geri koyar, saklanan yere döner ama her zaman büyütülmüş (maximized) olarak.

## `wnd_proc` — pencere olayları

Windows her olayda bu fonksiyonu çağırır, `switch` ile ayrılır:

| Olay | Ne yapılır |
|---|---|
| `WM_SIZE` | Pencere boyutu değişti → tarayıcıyı da yeniden boyutlandır |
| `WM_MOVE`, `WM_MOVING` | Pencere taşındı → WebView2'ye haber ver (açılır menüler doğru yerde çıksın) |
| `WM_SETFOCUS` | Pencere odak aldı → odağı tarayıcıya geçir (tuşlar arayüze gitsin) |
| `WM_GETMINMAXINFO` | En küçük pencere boyutu: 960×600 |
| `WM_DPICHANGED` | Pencere farklı ölçekli bir monitöre taşındı → Windows'un önerdiği boyutu uygula |
| `WM_DESTROY` | Mesaj alıcısını kaldır, WebView2'yi kapat, COM nesnelerini bırak, döngüyü bitir |

## Diğer dosyalar

- `hoppel.rc`: simgeyi (`hoppel.ico`) ve manifesti exe'nin içine gömer.
- `hoppel.manifest`: Windows'a programın yüksek DPI'yı kendisinin yönettiğini söyler (PerMonitorV2).
  Böylece %150 ölçekli ekranlarda görüntü bulanık olmaz.
- `wil::com_ptr_nothrow<...>`: COM nesneleri için akıllı işaretçi (`unique_ptr` gibi). Kapsamdan çıkınca
  `Release()` kendiliğinden çağrılır, bellek sızmaz.
