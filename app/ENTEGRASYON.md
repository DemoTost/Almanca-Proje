# Hoppel — Entegrasyon Rehberi

Bu belge, orijinal oyunun (`game\Game.exe`) sahibi için yazıldı. Amaç: **kendi C# kodunuzu bu arayüze bağlamanız.**
Arayüz (Dart + GSAP) sadece görüntü ve düğme/tuş girişini yapar; kurallar ve içerik C# tarafındadır.
`game\` klasörüne hiçbir şey yazılmaz, sadece okunur.

## 1. Mimari ve klasörler

```
Almanca Proje\
  game\                    orijinal oyun (salt okunur)
  app\
    frontend\              arayüz (Dart + GSAP)
      web\                 index.html, styles.css, main.dart, fonts\, vendor\gsap.min.js
      lib\src\             app.dart, bridge.dart, input.dart, sound.dart, screens\*.dart ...
      build.ps1 / build.bat  -> build\ klasörünü üretir
    HoppelHost\            C# (.NET 9 WinForms + WebView2) — arayüzü barındırır, kuralları taşır
      Content.cs           konular ve resimler
      GameEngine.cs        kurallar (tek + sıralı iki oyuncu)
      Settings.cs          %APPDATA%\Hoppel\ayarlar.json
      Bridge.cs            mesajlaşma (bu belgenin konusu)
      MainForm.cs          WebView2, sanal adresler, tam ekran
    ENTEGRASYON.md         bu belge
    Hoppel'i Başlat.bat
```

Çıktı klasörü (`HoppelHost\bin\Debug\net9.0-windows\`):

```
Hoppel.exe
ui\        <- frontend\build\ kopyası (index.html, main.dart.js, styles.css, fonts\, vendor\)
icerik\
  sorular\de\{1..11}\*.png   <- game\sorular\de kopyası
  sesler\                    <- game\sesler kopyası (correct.wav, wrong.wav, background.wav)
```

### WebView2 ve iki sanal adres

Arayüz dosya olarak (`file://`) değil, WebView2'nin sanal adresleriyle açılır (`MainForm.cs`):

| Adres | Klasör | Erişim |
|---|---|---|
| `https://hoppel.arayuz/` | `<exe>\ui` | `DenyCors` |
| `https://hoppel.icerik/` | `<exe>\icerik` | `Allow` (resim ve sesler farklı kökenden okunur) |

```csharp
core.SetVirtualHostNameToFolderMapping(Bridge.UiHost, uiRoot, CoreWebView2HostResourceAccessKind.DenyCors);
core.SetVirtualHostNameToFolderMapping(Bridge.ContentHost, contentRoot, CoreWebView2HostResourceAccessKind.Allow);
core.Navigate($"https://{Bridge.UiHost}/index.html");
```

Müzik ve sesler kullanıcı dokunmadan çalabilsin diye WebView2 ortamı şu argümanla oluşturulur:

```csharp
var options = new CoreWebView2EnvironmentOptions("--autoplay-policy=no-user-gesture-required");
var env = await CoreWebView2Environment.CreateAsync(null, userData, options);
await _web.EnsureCoreWebView2Async(env);
```

Release derlemesinde geliştirici araçları, sağ tık menüsü ve tarayıcı kısayolları kapatılır (`#if !DEBUG`).
Bilgisayarda **Microsoft Edge WebView2 Runtime** kurulu olmalıdır (Windows 10/11'de genelde vardır).

## 2. Derleme

```powershell
# 1) Arayüz (Dart SDK gerekir: winget install Google.DartSDK)
app\frontend\build.bat            # dart pub get + dart compile js -O2 -> app\frontend\build\

# 2) C# (build\ klasörünü ui\ olarak kopyalar)
dotnet build app\HoppelHost

# 3) Çalıştır
app\Hoppel'i Başlat.bat           # gerekirse kendisi derler
```

Dağıtım için: `dotnet publish app\HoppelHost -c Release` (önce `build.bat`).
Çıktıda `Hoppel.exe`, `ui\` ve `icerik\` birlikte kalmalıdır.

## 3. Mesajlaşma

Her mesaj bir JSON nesnesidir ve **`tip`** alanı vardır. Alan adları Türkçe ve camelCase'tir.

- **Arayüz → C#:** `window.chrome.webview.postMessage(obje)` — C# tarafında `CoreWebView2.WebMessageReceived`, `e.WebMessageAsJson`.
- **C# → Arayüz:** `CoreWebView2.PostWebMessageAsJson(json)` — arayüzde `window.chrome.webview` "message" olayı.

```csharp
core.WebMessageReceived += (_, e) => _bridge.OnMessage(e.WebMessageAsJson);
void Send(object message) => _web.PostWebMessageAsJson(JsonSerializer.Serialize(message, Settings.Json));
```

### 3.1 Arayüz → C#

| `tip` | Ne zaman | Alanlar |
|---|---|---|
| `hazir` | Arayüz yüklenince, bir kez | — |
| `oyunuBaslat` | Menüden oyun seçilince | `mod`: `"tek"` / `"iki"`, `konular`: id listesi |
| `cevap` | Düğmeye ya da karta basılınca | `secim`: 1..4 |
| `devam` | Arayüz geri bildirimi bitirince | — |
| `ayarlar` | Her ayar değişikliğinde | `ayarlar`: tüm ayar nesnesi |
| `anaMenu` | Oyundan ana menüye dönünce | — |
| `tamEkran` | F11'e basılınca | — |
| `cikis` | Ayarlar > Oyundan çık | — |

```json
{ "tip": "hazir" }
{ "tip": "oyunuBaslat", "mod": "iki", "konular": [1, 2, 5] }
{ "tip": "cevap", "secim": 3 }
{ "tip": "devam" }
{ "tip": "ayarlar", "ayarlar": { "dil": "en", "ses": true, "muzik": false, "hareketAzalt": false, "tamEkran": false, "font": "uygulama", "adim": 20, "adim": 20,
  "tuslar": [["Digit1","Numpad1"],["Digit2","Numpad2"],["Digit3","Numpad3"],["Digit4","Numpad4"]], "seciliKonular": [1,2,3,5,6] } }
{ "tip": "anaMenu" }
{ "tip": "tamEkran" }
{ "tip": "cikis" }
```

C# tarafında (`Bridge.OnMessage`):

```csharp
switch ((string?)msg["tip"])
{
    case "hazir":      SendStart(); break;
    case "oyunuBaslat": StartGame(msg); break;
    case "cevap":
        var result = _engine.Answer((int?)msg["secim"] ?? 0);   // 750 ms kilidi ve geçersiz seçimi null döndürür
        if (result != null) SendResult(result);
        break;
    case "devam":
        if (!_engine.AwaitingNext) break;
        if (_engine.Winner != null) SendGameOver(); else SendQuestion(_engine.NextQuestion());
        break;
    case "ayarlar":    ApplySettings(msg["ayarlar"] as JsonObject); break;
    case "anaMenu":    _engine.Stop(); break;
    case "tamEkran":
        _settings.TamEkran = !_settings.TamEkran;
        _form.SetFullscreen(_settings.TamEkran);
        _settings.Save();
        Send(new { tip = "ayarlar", ayarlar = _settings });
        break;
    case "cikis":      _form.Close(); break;
}
```

**Akış:** `oyunuBaslat` → `soru` → (oyuncu basar) `cevap` → `sonuc` → arayüz animasyonu bitirir → `devam` → `soru` … → son `sonuc`'ta `bitti:true` → arayüz kutlama gösterir → `devam` → `oyunBitti`.
Yani sıradaki soruyu C# kendiliğinden göndermez; **`devam` gelmeden sonraki soru gönderilmez.**

### 3.2 C# → Arayüz

**`baslangic`** — `hazir`'a cevap.

```json
{ "tip": "baslangic",
  "konular": [ { "id": 1, "ad": { "tr": "Giysiler", "en": "Clothes" }, "soruSayisi": 19 }, { "id": 4, "ad": { "tr": "Eşyalar", "en": "Things" }, "soruSayisi": 0 } ],
  "ayarlar": { "dil": "tr", "ses": true, "muzik": true, "hareketAzalt": false, "tamEkran": false, "font": "uygulama",
               "tuslar": [["Digit1","Numpad1"],["Digit2","Numpad2"],["Digit3","Numpad3"],["Digit4","Numpad4"]], "seciliKonular": [1,2,3,5,6] },
  "sesler": { "dogru": "https://hoppel.icerik/sesler/correct.wav", "yanlis": "https://hoppel.icerik/sesler/wrong.wav", "muzik": "https://hoppel.icerik/sesler/background.wav" },
  "kurallar": { "dogruPuan": 5, "yanlisPuan": 2, "kazanmaPuani": 100, "kilitMs": 750 } }
```
```csharp
Send(new { tip = "baslangic",
    konular = _topics.Select(t => new { id = t.Id, ad = new { tr = t.NameTr, en = t.NameEn }, soruSayisi = t.Items.Count }),
    ayarlar = _settings,
    sesler = new { dogru = ContentUrl("sesler/correct.wav"), yanlis = ContentUrl("sesler/wrong.wav"), muzik = ContentUrl("sesler/background.wav") },
    kurallar = new { dogruPuan = GameEngine.CorrectPoints, yanlisPuan = GameEngine.WrongPoints, kazanmaPuani = _settings.Adim * GameEngine.CorrectPoints, kilitMs = 750 } });
```
`soruSayisi: 0` olan konu arayüzde "Yakında" görünür ve seçilemez.

**`soru`**

```json
{ "tip": "soru", "no": 7, "konu": 2, "resim": "https://hoppel.icerik/sorular/de/2/die%20Zwiebel.png",
  "secenekler": ["die Kartoffel", "die Zwiebel", "die Tomate", "der Apfel"], "sira": "tek", "hedefPuan": 100, "kilitMs": 750 }
```
`resim` URL'si `icerik` sanal adresindedir (dosya adındaki boşluk ve özel harfler `Uri.EscapeDataString` ile kodlanır).
`sira`: `"tek"`, `"mavi"` ya da `"kirmizi"` — cevap verecek oyuncu. `secenekler` her zaman 4 eleman; doğru cevap **herhangi bir düğmede** olabilir.
Arayüz resmi uçakla getirir ve **uçak vardıktan `kilitMs` sonra** kartların kilidini açar; bu süre içindeki basışlar yok sayılır.
C# da kendi 750 ms kilidini uygular (`GameEngine.Answer`).

```csharp
Send(new { tip = "soru", no = q.Number, konu = q.Item.TopicId, resim = ContentUrl(q.Item.RelativePath),
           secenekler = q.Options, sira = q.PlayerId, kilitMs = (int)GameEngine.AnswerLock.TotalMilliseconds });
```

**`sonuc`** — her `cevap` için bir tane.

```json
{ "tip": "sonuc", "secim": 3, "dogruSecim": 2, "dogru": false, "oyuncu": "mavi",
  "puanlar": { "mavi": 38, "kirmizi": 45 }, "seri": 0, "bitti": false }
```
`puanlar` tüm oyuncuların güncel puanıdır (+5 doğru, −2 yanlış, 0'ın altına inmez). Arayüz tavşanı `floor(puan/5)` taşına göre yürütür. Taş sayısı ayarlardaki `adim` değeridir (5, 10, 15, 20, 25 veya 30; varsayılan 20). Oyuncu bunu her maçtan önce "Havuca kaç adım?" ekranında seçer; arayüz seçimi önce `ayarlar` mesajıyla kaydettirir, sonra `oyunuBaslat` gönderir. Kazanma puanı `adim × 5` (20 adım = 100 puan, orijinal oyun).
`seri`: o oyuncunun art arda doğru sayısı (3 ve üstünde tavşan daha yüksek zıplar). `bitti`: kazanma puanına (`adim × 5`, `soru` mesajındaki `hedefPuan`) ulaşıldı.
```csharp
Send(new { tip = "sonuc", secim = r.Choice, dogruSecim = r.CorrectChoice, dogru = r.IsCorrect, oyuncu = r.PlayerId,
           puanlar = _engine.Players.ToDictionary(p => p.Id, p => p.Score), seri = r.Streak, bitti = r.Finished });
```

**`oyunBitti`** — son `sonuc`'tan sonra gelen `devam` cevabı.

```json
{ "tip": "oyunBitti", "kazanan": "kirmizi",
  "istatistik": { "mavi": { "puan": 72, "dogru": 20, "yanlis": 9, "enUzunSeri": 6 }, "kirmizi": { "puan": 100, "dogru": 24, "yanlis": 4, "enUzunSeri": 11 } } }
```
```csharp
Send(new { tip = "oyunBitti", kazanan = _engine.Winner!.Id,
    istatistik = _engine.Players.ToDictionary(p => p.Id, p => new { puan = p.Score, dogru = p.Correct, yanlis = p.Wrong, enUzunSeri = p.BestStreak }) });
```

**`hata`** — şu an tek kod: `"konuYok"` (seçili konularda resim yok). Arayüz bildirim gösterir ve ana menüye döner.
```json
{ "tip": "hata", "kod": "konuYok" }
```

**`ayarlar`** — C# ayarları kendisi değiştirince (örn. `tamEkran`: F11) güncel ayarları arayüze yollar.
```json
{ "tip": "ayarlar", "ayarlar": { "dil": "tr", "...": "..." } }
```

## 4. Ayar dosyası

`%APPDATA%\Hoppel\ayarlar.json` (camelCase, `Settings.cs`). Bozuk ya da eksik dosyada varsayılanlarla devam edilir.

| Alan | Tür | Varsayılan | Açıklama |
|---|---|---|---|
| `dil` | `"tr"` / `"en"` | `"tr"` | Menü dili (Almanca kelimeler hiç çevrilmez) |
| `ses` | bool | `true` | Doğru/yanlış sesleri |
| `muzik` | bool | `true` | Arka plan müziği (ses seviyesi 0.3) |
| `hareketAzalt` | bool | `false` | Zıplama/uçuş/konfeti yerine yumuşak geçiş |
| `tamEkran` | bool | `false` | Tam ekran |
| `font` | `"uygulama"` / `"opendyslexic"` / `"sistem"` | `"uygulama"` | Bkz. bölüm 6; bilinmeyen değer `"uygulama"`'ya döner |
| `tuslar` | 4 liste | `Digit1..4`, `Numpad1..4` | Bkz. bölüm 5 |
| `seciliKonular` | int listesi | `[1,2,3,5,6]` | Seçili konu numaraları |

Ana menüdeki ses düğmesi ana sessizdir: `ses` ve `muzik` alanlarını birlikte kapatır/açar.

## 5. Düğme (tuş) eşlemesi

4 fiziksel yuvarlak Bluetooth düğmesi klavye tuşu gönderir: 1 mavi, 2 yeşil, 3 sarı, 4 kırmızı.
Hangi tuşu gönderdikleri `tuslar` ayarında tutulur: her düğme için kabul edilen `KeyboardEvent.code` değerleri.

```json
"tuslar": [["Digit1","Numpad1"], ["Digit2","Numpad2"], ["Digit3","Numpad3"], ["Digit4","Numpad4"]]
```

Düğmeler tuş göndermiyorsa ya da farklıysa: **Ayarlar > Düğmeleri tanıt** açılır; sırayla mavi, yeşil, sarı, kırmızı düğmeye basılır, gelen `code` kaydedilir.
Esc vazgeçer (eski eşleme kalır). Bu sırada F11 ve Esc oyuna sızmaz. Bitince arayüz `ayarlar` mesajını gönderir.
Dosyayı elle de düzenleyebilirsiniz (`code` değerleri: https://developer.mozilla.org/docs/Web/API/KeyboardEvent/code).
Esc her yerde "geri" demektir, F11 tam ekranı açıp kapatır; ikisi de düğme eşlemesinden bağımsızdır.

Mouse ve dokunmatik de her yerde çalışır; hiçbir yerde yerel seçici (`<select>`, kaydırıcı, tarih/renk seçici, işletim sistemi iletişim kutusu) kullanılmaz.

## 6. Yazı tipi seçeneği

Ayarlar'da "Yazı tipi" satırı üç değer arasında döner. Seçim `<html>` üzerinde bir sınıfla uygulanır ve yalnızca `--font-display` ve `--font-body` değişkenlerini değiştirir (`web\styles.css`):

| `font` | Sınıf | Yazı tipi |
|---|---|---|
| `uygulama` | `font-uygulama` | Fredoka (başlıklar) + Lexend (metin). **Geçici**; asıl uygulama yazı tipi sonra seçilecek, sadece bu iki değişken değişecek |
| `opendyslexic` | `font-opendyslexic` | OpenDyslexic (SIL OFL 1.1; `web\fonts\OFL.txt`) |
| `sistem` | `font-sistem` | `system-ui, "Segoe UI", sans-serif` |

OpenDyslexic'te Türkçe (ç ğ ı İ ö ş ü) ve Almanca (ä ö ü ß) harfleri vardır. Geniş yazı tipinde metin boyutları `--fs` çarpanıyla küçülür; uzun Almanca kelimeler karta sığana kadar otomatik küçülür.

## 7. Tarayıcıda önizleme (`?mock`)

C# olmadan arayüzü denemek için sahte C# (`lib\src\mock.dart`, aynı kurallar) vardır. Proje kökünden:

```powershell
python -m http.server 5178 --bind 127.0.0.1
```

Sonra tarayıcıda: **http://localhost:5178/app/frontend/build/?mock**
(Resimler ve sesler `/game/...` yolundan okunur, bu yüzden sunucu proje kökünde çalıştırılmalı.) Ayarlar tarayıcının `localStorage`'ında (`hoppel-mock-ayarlar`) tutulur.
`?mock` olmadan ve WebView2 dışında açılırsa arayüz "C# bağlantısı yok" mesajı gösterir. Not: önizlemede müzik de çalar; denemeden önce Ayarlar'dan sesi kapatın.

## 8. Orijinal oyunda bulunan hatalar (yeni sürümde düzeltildi)

1. **Doğru cevap hiçbir zaman D düğmesinde çıkmıyordu.** Yeni sürümde doğru cevap 4 düğmeden herhangi birinde olabilir.
2. **Yanlış şıklar tüm konulardan geliyordu** (örn. "Meslekler" sorusunda bir renk). Yeni sürümde yanlış şıklar aynı konudan seçilir.
3. **Resimler bitince oyun donuyordu.** Yeni sürümde deste bitince yeniden karıştırılır (art arda aynı resim gelmez).
4. **Ses seviyesi 0'dan başlıyordu.** Yeni sürümde müzik 0.3 seviyesinde çalar.
5. **Ses kapatma düğmeleri işe yaramıyordu.** Yeni sürümde ses efektleri ve müzik ayrı ayrı (Ayarlar) ya da birlikte (ana menü düğmesi) kapanır.

## 9. İçerikte dokunulmayan yazım hataları

Almanca kelimeler dosya adlarından olduğu gibi gösterilir; **hatalar bilerek düzeltilmedi** (dosya adlarını değiştirmek `game\` klasörüne yazmak olur). İsterseniz kendi kopyanızda düzeltin:

- `das Bär.png` → doğrusu **`der Bär`**
- `der Loewe.png` → doğrusu **`der Löwe`**
- `sorular\de\a.txt` içinde: `Zweibel` (doğrusu **Zwiebel**), `Kuschen` (doğrusu **Kuchen**), `Tomote` (doğrusu **Tomate**)

## 10. Boş konular

Konu 4 (Eşyalar) ve 7–11 (Tarihler, Sayılar, Araçlar, Mobilyalar, Sıfatlar) klasörleri boştur. Arayüz bunları "Yakında" gösterir ve seçtirmez.
Yeni resim eklemek için `icerik\sorular\de\{konu}\` içine `{doğru cevap}.png` koymanız yeter (dosya adı = cevap, artikel dahil, örn. `die Zwiebel.png`); proje derlenirken `game\sorular\de` içinden kopyalanır.
Yanlış şıklar aynı konudan seçilir; bir konuda 3'ten az başka cevap varsa şıklar seçili diğer konulardan, o da yetmezse "—" ile tamamlanır (`GameEngine.BuildOptions`). Bu yüzden bir konuda **en az 4 resim** olması önerilir.

## Tek dosya Hoppel.exe

`exe-olustur.bat` arayüzü derler ve her şeyi (.NET, arayüz, resimler, sesler) tek bir `dist\Hoppel.exe` dosyasına paketler (yaklaşık 116 MB).
Hedef bilgisayarda sadece Microsoft Edge WebView2 Runtime gerekir (Windows 10/11'de genelde kurulu). İlk açılışta dosyalar
`%TEMP%\.net\Hoppel\` altına bir kez açılır; bu yüzden ilk açılış birkaç saniye sürer. Ayarlar yine `%APPDATA%\Hoppel\ayarlar.json` dosyasındadır.
