# Hoppel

A picture quiz for learning German nouns with their articles (der / die / das), made for Turkish high‑school students.
A picture flies in on a plane, four answers appear, and players pick one with four round colored buttons. Every right answer makes the bunny hop one stone closer to its carrot.

- **Solo** or **two players** (blue and red take turns on the same four buttons)
- Before each match, choose how many steps to the carrot: 5, 10, 15, 20, 25 or 30
- Menus in **Turkish and English**; the German words stay German
- Designed for a classroom projector and for laptops: big text, high contrast, a **reduce motion** option and an **OpenDyslexic** font option
- Works with four Bluetooth buttons (blue, green, yellow, red), the keyboard (1–4) or the mouse

This is a new front end for the original Windows quiz game in `game/`.

> **Private repository.** It contains the original game, its pictures and sounds. Keep it private and share it only between the owners.

## How it works

| Part | Folder | What it is |
|---|---|---|
| Front end | `app/frontend` | Dart (`package:web`) compiled to JavaScript, with GSAP for animation |
| Host | `app/HoppelHost` | A .NET 9 WinForms window that shows the front end in WebView2 and runs the game rules (a C# copy of the original game's rules) |
| Style guide | `style-guide` | The approved visual design: colors, type, mascot, components, screen mockups |

The front end and the C# host talk through JSON messages. The full contract is in [`app/ENTEGRASYON.md`](app/ENTEGRASYON.md), written in Turkish.

## Game content

The original game lives in `game/` and is not changed by Hoppel. Hoppel reads its pictures, words and sounds from there:

```
game/
  Game.exe             the original game
  sorular/de/1 … 11/   pictures; each file name is the answer, e.g. "die Zwiebel.png"
  sorular/de/a.txt     extra words
  sesler/              correct.wav, wrong.wav, background.wav
```

To add questions, drop pictures into a topic folder, named with the answer and its article. The build copies them into the app. Topics without pictures show as "Yakında" (coming soon).

## Requirements

- Windows 10 or 11
- [.NET 9 SDK](https://dotnet.microsoft.com/download)
- [Dart SDK](https://dart.dev/get-dart) (`winget install Google.DartSDK`)
- Microsoft Edge WebView2 Runtime (already installed on most Windows 10/11 PCs)

## Run it

```bat
app\Hoppel'i Başlat.bat
```

The first time, this builds the front end and the host; after that it does a quick incremental build and opens the window.

To rebuild only the front end:

```bat
app\frontend\build.bat
```

### Preview in a browser (no C#)

Add `?mock` to the address to use a small fake C# side that follows the same rules. From the project folder:

```bat
python -m http.server 5178 --bind 127.0.0.1
```

Then open <http://localhost:5178/app/frontend/build/?mock>. The preview reads pictures from `game/`, so the game content must be in place.

## Make a single Hoppel.exe

```bat
app\exe-olustur.bat
```

This packs everything (.NET, the front end, pictures and sounds) into `app/dist/Hoppel.exe`, about 116 MB. The target PC only needs the WebView2 Runtime. The first launch takes a few seconds while the files unpack.

> **Note:** `Hoppel.exe` is not in the repository: it is a build output, and at about 116 MB it is over GitHub's 100 MB file limit. To share a ready‑made exe, attach it to a GitHub Release (up to 2 GB per file) or send it directly. It contains the game's pictures and sounds, so share it only privately as well.

## Controls

| Button | Key | In a match | In menus |
|---|---|---|---|
| Blue | 1 | Answer 1 | Varies by screen; shown at the bottom |
| Green | 2 | Answer 2 | |
| Yellow | 3 | Answer 3 | |
| Red | 4 | Answer 4 | |
| | Esc | Back to the menu | Back |
| | F11 | Full screen | Full screen |

To use Bluetooth buttons that send other keys, open **Ayarlar → Düğmeleri tanıt** and press blue, green, yellow and red when asked.

## Rules

- A right answer gives +5 points (one stone). A wrong answer takes −2 points, but never below 0.
- The first player to reach *steps × 5* points wins (20 steps = 100 points, as in the original game).
- Each new question is locked for 750 ms so nobody can answer before seeing it.

Settings are saved in `%APPDATA%\Hoppel\ayarlar.json`.

## Third‑party components

| Component | License |
|---|---|
| [GSAP](https://gsap.com) 3 (`app/frontend/web/vendor/gsap.min.js`) | GreenSock Standard "No Charge" License |
| [Fredoka](https://fonts.google.com/specimen/Fredoka) and [Lexend](https://fonts.google.com/specimen/Lexend) | SIL Open Font License 1.1 |
| [OpenDyslexic](https://opendyslexic.org) | SIL Open Font License 1.1 (`app/frontend/web/fonts/OFL.txt`) |
| [Microsoft.Web.WebView2](https://www.nuget.org/packages/Microsoft.Web.WebView2) | Microsoft WebView2 SDK license |
| .NET | MIT |

The original game (`game/`), its pictures, words and sounds belong to its author.
