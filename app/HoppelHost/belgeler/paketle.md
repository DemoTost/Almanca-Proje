# paketle.cpp — paketleme aracı

[← genel bakış](README.md)

Ayrı, küçük bir komut satırı programı (`paketle.exe`). Tek işi `paket.cpp` içindeki `paketle` fonksiyonunu
çağırmak. Oyunun kendisine dahil değil, sadece derleme sırasında kullanılıyor.

## Kullanım

```bat
paketle <Hoppel.exe> <cikti.exe> <ad=klasor> [<ad=klasor> ...]
```

Örnek. `exe-olustur.bat` bunu CMake'in `tek_dosya` hedefi üzerinden kendisi çalıştırır:

```bat
paketle build\bin\Release\Hoppel.exe ..\dist\Hoppel.exe ui=..\frontend\build icerik/sorular/de=..\..\game\sorular\de icerik/sesler=..\..\game\sesler
```

`ad=klasor` çiftleri "bu klasörün içeriğini pakette bu adın altına koy" demek.

| Çıkış kodu | Anlamı |
|---|---|
| `0` | başarılı, `Hazir: ...` yazar |
| `1` | paketleme hatası (klasör yok, dosya okunamadı, ...), sebebini yazar |
| `2` | yanlış kullanım, kullanım satırını yazar |

## Kod

- `calistir(vector<string>& args)`: argümanları kontrol eder, `ad=klasor` çiftlerini `=` işaretinden böler,
  `paketle` fonksiyonunu çağırır.
- `main` iki şekilde yazılmış:
  - **Windows'ta `wmain`**: argümanları UTF-16 (`wchar_t*`) olarak alır ve `utf8` ile çevirir. Normal
    `main` Türkçe karakterli klasör adlarını (`Masaüstü` gibi) bozabilirdi.
  - **Diğer sistemlerde `main`**: sadece Linux'taki testler için.
