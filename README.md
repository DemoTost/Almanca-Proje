# Hoppel

A picture quiz for learning German nouns with their articles (der / die / das), made for Turkish high‑school students.
A picture flies in on a plane, three answers appear, and players pick one with three round colored buttons. Every right answer makes the bunny hop one stone closer to its carrot.

- **Solo** or a **two-player race** on a split screen: blue plays the left half, red the right half, each with their own questions and their own set of three buttons
- Before each match, choose how many steps to the carrot: 5, 10, 15, 20, 25 or 30
- Menus in **Turkish and English**; the German words stay German
- Designed for a classroom projector and for laptops: big text, high contrast, a **reduce motion** option and an **OpenDyslexic** font option
- The download site has an animations on/off button in its top bar; animations are always on when the site opens (whatever the computer's reduce-motion setting) and the choice to turn them off is remembered
- Works with two sets of three Bluetooth buttons (blue, green, yellow), the keyboard (1–3 and 4–6) or the mouse
- A short logo animation plays when the app opens (any button skips it; it is off when motion is reduced)

This is a new front end for the original Windows quiz game in `game/`.

> **`game/` is not in the repository.** The original game, its pictures and sounds belong to its author and are listed in `.gitignore`. Copy the `game/` folder into the project folder by hand before you build or preview.

## How it works

| Part | Folder | What it is |
|---|---|---|
| Front end | `app/frontend` | Dart (`package:web`) compiled to JavaScript, with GSAP for animation |
| Host | `app/HoppelHost` | A native C++ Win32 window that shows the front end in WebView2 and runs the game rules (a C++ copy of the original game's rules) |
| Style guide | `style-guide` | The approved visual design: colors, type, mascot, components, screen mockups |

The front end and the C++ host talk through JSON messages. The full contract is in [`app/ENTEGRASYON.md`](app/ENTEGRASYON.md), written in Turkish.

## Game content

The original game lives in `game/` (a local copy, not in git) and is not changed by Hoppel. Hoppel reads its pictures, words and sounds from there:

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
- [Visual Studio 2022](https://visualstudio.microsoft.com/downloads/) (or Build Tools) with the "Desktop development with C++" workload
- [CMake](https://cmake.org/download/) 3.21 or newer (`winget install Kitware.CMake`)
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

### Preview in a browser (no host)

Add `?mock` to the address to use a small fake host that follows the same rules. From the project folder:

```bat
python -m http.server 5178 --bind 127.0.0.1
```

Then open <http://localhost:5178/app/frontend/build/?mock>. The preview reads pictures from `game/`, so the game content must be in place.

## Make a single Hoppel.exe

```bat
app\exe-olustur.bat
```

This builds the host in Release mode and packs everything (the program, the front end, pictures and sounds) into one `app/dist/Hoppel.exe`, about 70 MB. The target PC only needs the WebView2 Runtime. The first launch takes a few seconds while the content unpacks into `%TEMP%\Hoppel\`.

> **Note:** `Hoppel.exe` is not in the repository: it is a build output and contains the original game's pictures and sounds. To share a ready‑made exe, attach it to a GitHub Release (up to 2 GB per file) or send it directly. It contains the game's pictures and sounds.

## Download page

`site/` is a small static page (Turkish and English) whose button downloads `Hoppel.exe` from the latest GitHub Release (`releases/latest/download/Hoppel.exe`). To publish it on Vercel, import the repository and set **Root Directory** to `site`, with no build command. The release asset must be named exactly `Hoppel.exe`.

## Controls

There are **two sets of three round buttons**: one set for the blue player and one for the red player. Each set has a blue (1), a green (2) and a yellow (3) button.

| Button | Blue set key | Red set key | In a match | In menus |
|---|---|---|---|---|
| Blue | 1 | 4 | Answer 1 | ◀ Previous |
| Green | 2 | 5 | Answer 2 | ✓ Select |
| Yellow | 3 | 6 | Answer 3 | ▶ Next |
| | Esc | | Back to the menu | Back |
| | F11 | | Full screen | Full screen |

- In menus every screen has a **Back** item (the last topic tile, the last settings row, the first pill on the steps screen), so nothing needs a fourth button.
- **Solo:** either set answers. **Two players:** the blue set answers the left half, the red set the right half. A mouse click on a card answers for the half that card is on.

### Connecting the Bluetooth buttons

Hoppel has no "connect" button of its own: the buttons connect to **Windows**, not to the app.

1. Pair each button set once in Windows: **Settings → Bluetooth & devices → Add device → Bluetooth**. They show up as a keyboard.
2. Open Hoppel. Every press arrives as a key press straight away; there is nothing to connect inside the app.
3. If the buttons send keys other than 1–6, open **Ayarlar → Düğmeleri tanıt** and press the blue set's 1, 2, 3, then the red set's 1, 2, 3 when asked. The new keys work at once, without a restart, and are saved.

The Hoppel window must be the active window, as with any keyboard. Buttons that work as game controllers or use their own Bluetooth app (not a keyboard) are not supported yet.

## Rules

- A right answer moves the bunny one stone forward (+5 points). A wrong answer moves it one stone back (−5 points), but never behind the start.
- The first player to reach *steps × 5* points wins (20 steps = 100 points, as in the original game).
- Each new question is locked for 750 ms so nobody can answer before seeing it.
- **Two-player race:** the screen is split in two. Each player gets their own questions and plays at their own speed; nobody waits for the other. The first bunny to reach its carrot wins.

Music and sound-effect volume: hover the music icon (start screen or one-player game) and drag the slider for each, or use the sliders in the "Müzik" and "Ses efektleri" rows in Settings (button 2 steps Off → 20% → … → 100% → Off).

Settings are saved in `%APPDATA%\Hoppel\ayarlar.json`.

## Third‑party components

| Component | License |
|---|---|
| [GSAP](https://gsap.com) 3 (`app/frontend/web/vendor/gsap.min.js`) | GreenSock Standard "No Charge" License |
| [Fredoka](https://fonts.google.com/specimen/Fredoka) and [Lexend](https://fonts.google.com/specimen/Lexend) | SIL Open Font License 1.1 |
| [OpenDyslexic](https://opendyslexic.org) | SIL Open Font License 1.1 (`app/frontend/web/fonts/OFL.txt`) |
| [Microsoft.Web.WebView2](https://www.nuget.org/packages/Microsoft.Web.WebView2) | Microsoft WebView2 SDK license |
| [WIL](https://github.com/microsoft/wil) (Windows Implementation Library) | MIT |
| [nlohmann/json](https://github.com/nlohmann/json) | MIT |

The original game (`game/`), its pictures, words and sounds belong to its author.
