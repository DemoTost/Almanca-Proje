# oyun.cpp — oyun kuralları

[← genel bakış](README.md)

Oyunun beyni. Pencere, WebView2 ya da JSON bilmez; sadece veriyle çalışır. Bu yüzden Linux'ta test
edilebiliyor.

## Veriler (`oyun.h`)

| Sınıf | Ne tutar |
|---|---|
| `item` | Bir resim: hangi konuda (`konu_id`), doğru cevap (`cevap`, ör. `"die Zwiebel"`), dosya yolu (`yol`) |
| `konu` | Bir konu: `id` (1–11), Türkçe ve İngilizce adı, içindeki resimler (`items`) |
| `soru` | Ekrandaki soru: soru numarası, resmin `havuz` içindeki sırası (`ix`), 3 seçenek, doğru seçeneğin yeri (0–2), kimin sorusu |
| `sonuc` | Bir cevabın sonucu: seçilen seçenek, doğru seçenek, doğru mu, seri, oyun bitti mi |
| `oyuncu` | Puan, doğru/yanlış sayısı, seri, en uzun seri, şu anki soru, gösterim zamanı, kendi destesi |

Önemli globaller:

| Global | Anlamı |
|---|---|
| `konular` | Diskte bulunan 11 konunun hepsi |
| `secili` | Bu oyunda seçilen ve resmi olan konular |
| `havuz` | Seçili konuların bütün resimleri tek listede |
| `oyuncular` | Tek kişilikte 1 (`"tek"`), iki kişilikte 2 oyuncu (`"mavi"`, `"kirmizi"`) |
| `kazan_puan` | Kazanmak için gereken puan (`adim × 5`) |
| `kazanan` | Kazananın `oyuncular` içindeki sırası, yoksa `-1` |
| `calisiyor` | Oyun sürüyor mu |
| `rng` | Rastgele sayı üreteci (`mt19937`) |

Sabitler: doğru cevap `+5`, yanlış cevap `-5`, 3 seçenek, soru açıldıktan sonra **750 ms** kilit.

## Fonksiyonlar

### `konulari_yukle(fs::path icerik)`

Program açılırken bir kez çalışır. 1'den 11'e her konu için `icerik\sorular\de\<id>\` klasörüne bakar:

- Klasördeki dosyaları alır, adlarına göre sıralar (C# sürümüyle aynı sıra olsun diye UTF-16 karşılaştırması).
- Uzantısı `.png .jpg .jpeg .gif .webp .bmp` olmayanları atlar (büyük/küçük harf fark etmez).
- **Dosya adı = cevap.** `die Zwiebel.png` → cevap `"die Zwiebel"` (uzantı atılır, baştaki/sondaki
  boşluklar kırpılır).

Klasör yoksa konu boş kalır; arayüz onu "yakında" diye gösterir.

### `baslat(bool iki, vector<konu>& secilen, int puan)`

Yeni oyun kurar: resmi olan konuları `secili`'ye, hepsinin resimlerini `havuz`'a koyar, oyuncuları sıfırdan
oluşturur, `kazanan = -1`, `calisiyor = true`.

### `bul(string id)`

Oyuncu adından sırasını bulur. Tek kişilik oyunda adı ne olursa olsun `0` döner.

### `cek(oyuncu& p)` — sıradaki resim

Her oyuncunun kendi **destesi** var, tıpkı kart destesi gibi:

1. Deste boşsa `0..havuz.size()-1` sayılarını koyar ve karıştırır.
2. Karıştırınca ilk çekilecek resim bir önceki resimle aynıysa iki ucu yer değiştirir. Böylece aynı resim
   arka arkaya gelmez.
3. Sondan bir tane çeker.

Sonuç: her resim bir kez sorulmadan aynı resim ikinci kez sorulmaz.

### `secenekler(int x, int& dogru_ix)` — 3 seçenek

1. Yanlış seçenekleri önce **aynı konudan** seçer (doğru cevaptan farklı, kendi aralarında tekrarsız), karıştırır.
2. Yetmezse diğer seçili konulardan tamamlar.
3. İlk 2 yanlış seçeneği alır, doğru cevabı rastgele bir yere koyar (`dogru_ix`).
4. Hâlâ 3'ten azsa boşlukları `"—"` ile doldurur.

### `yeni_soru(string id)`

Oyuncu için resim çeker, seçenekleri hazırlar, soru numarasını artırır, gösterim zamanını
(`steady_clock::now()`) kaydeder. Oyuncu artık cevap bekleyen durumda.

### `cevapla(int secim, string id, sonuc& r)`

Cevabı **kabul etmezse** `false` döner (arayüze hiçbir şey yollanmaz):

- oyun sürmüyor, oyuncu yok, sorusu yok ya da bu soruyu zaten cevaplamış,
- `secim` 1–3 dışında,
- soru açılalı 750 ms olmamış (kilit: yanlışlıkla çift basmayı önler).

Kabul ederse:

- Doğruysa puan `+5` (ama `kazan_puan`'ı geçmez), doğru sayısı ve seri artar.
- Yanlışsa puan `-5` (ama 0'ın altına inmez), seri sıfırlanır.
- Puan `kazan_puan`'a ulaştıysa `kazanan` ayarlanır ve oyun durur.

Doğru da olsa yanlış da olsa o oyuncunun sorusu biter; yeni soru ancak arayüzden `devam` gelince sorulur.

### `durdur()`

`calisiyor = false`. Ana menüye dönülünce ve oyun bitince çağrılır.

### Küçük yardımcılar

`kucult` (ASCII küçük harf), `kirp` (baş/son boşluk), `uzanti` (`".png"`), `uzantisiz` (`"die Zwiebel"`).
