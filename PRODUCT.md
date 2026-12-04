# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

The front end is Dart (`package:web`, compiled to JavaScript) with GSAP 3.15.1 for animation. GSAP comes from a local file copied from `Projects\Website\libs\gsap`; no CDN.

It runs inside a C# .NET 9 WinForms host (`HoppelHost`) through WebView2. The host holds a C# copy of the game rules and talks to the front end with JSON web messages. The contract is in `app/ENTEGRASYON.md`, written in Turkish.

The original game (`game/Game.exe`, a compiled C# WinForms app by another author, no source) is left untouched.

## Users

Turkish‑speaking high‑school students, aged 14–18, who are beginners in German as a foreign language.

They play:
- solo, or
- two players racing on a split screen, each with their own questions;

and they play either:
- in a classroom on a projector or TV, where classmates watch from about 2–6 m away, or
- on a laptop or desktop.

## Product Purpose

Learn German nouns with their articles (der/die/das) by matching a picture to its word.

Success means students:
- want to play another round;
- recognize the word and its article faster.

## Positioning

A picture‑quiz game for German vocabulary, played with two sets of 3 physical round Bluetooth buttons (blue, green, yellow), one set per player. This makes it a shared, physical classroom game rather than a solo phone app.

## Operating Context

- **Input:** two sets of 3 physical round buttons (one per player). In a match each button is answer 1–3; in menus 1 = previous, 2 = select, 3 = next, and every menu has a Back item. Which keys the buttons send is not decided yet, so the mapping must be configurable (default keys 1–3 for blue, 4–6 for red). Mouse and touch also work.
- **Modes:**
  - **Solo.**
  - **Versus (race):** split screen, blue on the left and red on the right. Each player has their own questions and answers on their own set, independently of the other. First to reach the carrot wins.
- **Rules:**
  - one stone forward per correct answer (+5), one stone back per wrong answer (−5, never below 0; the user changed this from the original −2), first to reach the carrot wins;
  - a 750 ms lock on each new question.
- **Menu language:** a TR/EN toggle.

## Capabilities and Constraints

- **Content:** 74 picture questions in the topics Clothes, Foods, Jobs, Animals and Colors. Six topics have no content yet: Items, Dates, Numbers, Vehicles, Furniture and Adjectives.
- **Question format:** the file name is the answer, article included. Wrong answers come from `a.txt`.
- **Progress display:** progress is shown as a bunny hopping toward a carrot.
- **Readability:** text must be legible on a projector from far away and on a laptop up close.

## Brand Commitments

- **Name:** "Hoppel" (working name).
- **Mascot:** a bunny and a carrot.
- **Answer buttons:** round, colored blue, green and yellow, matching the physical buttons (red stays as the second player's color).
- **Tone:** fun and not crowded, easy to read and learn. Suited to high‑school students: playful but not childish.

## Evidence on Hand

- Question images: `game/sorular/de/{1,2,3,5,6}/`.
- Wrong‑answer list: `game/sorular/de/a.txt`.
- Sounds: `game/sesler/`.
- There are no testimonials, scores or usage data. Do not invent them.

## Product Principles

- One task per screen: a picture, three answers, nothing else competing.
- Mistakes teach rather than punish: always show the right answer.
- Everything is readable from the back of a classroom.
- Fun comes from motion and the mascot, not from clutter.

## Accessibility & Inclusion

- Never use color as the only cue: each answer also has its number 1–3, and results get a ✓/✗ icon.
- Text contrast meets WCAG AA.
- Respect reduced motion, through the system setting and an in‑app toggle.
- The Turkish UI must render ç, ğ, ı, İ, ö, ş, ü correctly, and German text must render ä, ö, ü, ß correctly.
