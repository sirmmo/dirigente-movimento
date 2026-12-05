# Store art and text

What Dirigente Movimento's store pages use, on Wavedash and on itch.io. None of it is part of the
game's builds (`tools/wavedash.sh` and `tools/itch.sh` copy only the game's own folders). Made by
`tools/store/art.mjs` and `tools/store/video.mjs` (Playwright against a local server of the game).

| File | Size | What it shows |
|---|---|---|
| `cover.png` | 1920 × 1080 (16:9) | The title over Milano Centrale at night in the station view: the train shed and its platforms lit, high-speed trains in the throat with their headlights, the city around. |
| `itch-cover.png` | 630 × 500 | The same, closer. |
| `itch-banner.png` | 1920 × 600 (960 × 300 at 2×) | The title over the station view. `itch-banner-960.png` is the same at 960 × 300. |
| `preview.webm` | 1280 × 720, about 35 s, VP8, no sound | The title (the bot running San Ruffillo behind the logo), a route set by hand at Bologna Centrale (tap the home signal, tap the platform's signal), the station at speed with the autopilot, the old map view (recorded before the station view; not refreshed), the departures board, the end of the shift with its stars and the code for Binario XVI. |
| `screenshot-1-title.png` | 1920 × 1080 | The title. |
| `screenshot-2-bologna.png` | 1920 × 1080 | Bologna Centrale: the station view above (the surface station, the underground high-speed platforms in their cutaway band) and the whole panel below, the train list, the announcer's subtitle. |
| `screenshot-3-station-board.png` | 1920 × 1080 | Milano Centrale's platforms close up in the station view at dusk: trains of their real length, passengers, signals, the departures board. |
| `screenshot-4-penn.png` | 1920 × 1080 | New York Penn Station in the station view on the LIRR's real timetable, the arrivals board. |
| `screenshot-5-phone.png` | 1920 × 1080 | Three phone screens (390 × 844 at 2×, touch): San Ruffillo's panel, Bologna's platforms in the station view with the announcer, Bologna's board. |
| `listing.md` | | The store text in Italian and English: title, tagline, short and long description, credits and licences, and the classification for each store. |

## Where each goes

**Wavedash** (Developer Portal, the game's page): cover art `cover.png`; preview video
`preview.webm`; screenshots `screenshot-1-title.png` to `screenshot-5-phone.png`, in that order;
description, genre and tags from `listing.md`. The game id goes in `wavedash.toml` (empty now) or
the repository variable `WAVEDASH_GAME_ID_DIRIGENTE_MOVIMENTO`.

**itch.io** (Edit game): cover image `itch-cover.png`; banner `itch-banner.png`; the five
screenshots; the trailer only as a YouTube or Vimeo link; the long description and the credits;
the classification from `listing.md`; the HTML5 build pushed by `tools/itch.sh`
(`sirmmo/dirigente-movimento:html5`), marked "This file will be played in the browser", viewport
1280 × 720 with fullscreen and mobile friendly.
