# ortak.cpp — metin yardımcıları

[← genel bakış](README.md)

Başka her dosyanın kullandığı küçük yardımcılar. `ortak.h` ayrıca herkesin kullandığı şeyleri tanımlıyor:
`#include <bits/stdc++.h>`, nlohmann/json, `using namespace std;` ve makrolar (`vi`, `js`, `fs`, ...).

## Neden gerekli?

Programdaki bütün `string`'ler **UTF-8**: Türkçe ve Almanca harfler (`ü`, `ş`, `ß`) birden fazla bayt tutar.
Örneğin `"ü"` iki bayttır: `C3 BC`.

Windows API'leri ve WebView2 ise **UTF-16** ister (`wchar_t`, `wstring`, `L"..."`). UTF-16'da çoğu harf
2 bayt, emoji gibi bazı karakterler 4 bayt (iki `char16_t`, "surrogate pair").

Dosya adlarında Almanca harfler olduğu için bu çeviriyi doğru yapmak şart; yoksa `der Gürtel.png`
bulunamaz.

## Fonksiyonlar

### `u16string utf16(string s)` — UTF-8 → UTF-16

Baytları tek tek okur:

1. İlk bayta bakıp karakterin kaç bayt olduğunu anlar: `0xxxxxxx` → 1, `110xxxxx` → 2, `1110xxxx` → 3,
   `11110xxx` → 4.
2. Devam baytlarının `10xxxxxx` biçiminde olduğunu kontrol eder ve her birinin son 6 bitini sayıya ekler
   (`cp = (cp << 6) | (d & 0x3F)`).
3. Geçersiz bir dizi (yarım karakter, fazla uzun yazım, surrogate aralığı) görürse yerine `U+FFFD` (�)
   koyar ve bir bayt ilerler. Program çökmez.
4. Sonuç `0x10000`'den büyükse iki parçaya böler (`0xD800 + üst 10 bit`, `0xDC00 + alt 10 bit`).

### `string utf8(u16string s)` — UTF-16 → UTF-8

Tersini yapar: iki parçalı karakterleri birleştirir, yalnız kalan yarım parçayı `U+FFFD` yapar, sonra sayının
büyüklüğüne göre 1–4 bayt yazar.

`main.cpp` bunları `wstring` için `genis` (dar → geniş) ve `dar` (geniş → dar) diye sarıyor. Windows'ta
`wchar_t` 2 bayt olduğu için `u16string` ile `wstring` aynı veriyi tutar.

### `string url_kodla(string s)` — URL için kodlama

Web adreslerinde boşluk ve ASCII dışı karakter olamaz. Bu fonksiyon:

- `A–Z a–z 0–9 - . _ ~` karakterlerini olduğu gibi bırakır,
- diğer her baytı `%` + iki büyük harf onaltılık rakam yapar (`u >> 4` üst yarım bayt, `u & 15` alt yarım).

```
die Zwiebel.png  →  die%20Zwiebel.png
Gürtel           →  G%C3%BCrtel
Weiß             →  Wei%C3%9F
```

`/` işaretini de kodlar, bu yüzden tüm yolu değil, yolun **her parçasını ayrı** kodlamak gerekir.
Bunu `kopru.cpp` içindeki `icerik_url` yapıyor.
