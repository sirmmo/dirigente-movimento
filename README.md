# Dirigente Movimento

*Il treno regionale 17501 è fermo al segnale di protezione lato Bologna. Il binario 2 è libero.*

You are the **dirigente movimento**, the station master who runs a station's train traffic from
the signal box. On a panel lit like a classic Italian relay interlocking (ACEI) you set routes
from signal to signal, give trains their platforms, keep the high-speed trains moving, hold a
regional for a late connection, and get around a failed switch or a signal that will not clear.
Every station is real, taken from OpenStreetMap: Pianoro on the line to Florence, Bologna San
Ruffillo, Monterotondo-Mentana and Fara Sabina-Montelibretti on Rome's FL1, Milano Rogoredo, Roma
Tiburtina, Bologna Centrale with its underground high-speed station, Milano Centrale, and, on an
exchange, New York's Penn Station and Grand Central with their real timetables, then Europe's
capitals: Paris's six termini and Berlin Hauptbahnhof on their real timetables, London's great
termini on generated ones. Or any station in the world, imported live.

Play: https://ingmmo.com/dirigente-movimento/ · Italian by default, English selectable. Desktop
(mouse and keys) and phone (touch). Installable, and playable offline.

Built on [OpenSignalbox](https://github.com/sirmmo/opensignalbox), an engine made for it.

## How to play

- **Tap a signal's button, then a destination.** The panel shows tracks white when free, yellow
  when a route holds them, green when the route's signal is clear, red when a train is on them.
  Tap the round button beside a signal's lamp: the destinations you can reach light up (the next
  signals, the lines' exits, buffer stops; several routes in a row are set together). Tap one: the
  interlocking sets the route, moves the points and clears the signal, or refuses it and says why
  (a conflicting route, an occupied track, points under a train or failed).
- **Trains come from the lines on a timetable.** Bring each into a free platform long enough for
  it (the planned one if you can: a platform change costs a little); when its stop is over, set
  its route out to its line. Through trains and freight pass. Every minute a train stands at a red
  signal, or waits at a platform after its time, is delay the station added: it costs points,
  twice for high-speed trains. A train longer than its platform, one that misses its stop, or one
  sent down the wrong line costs more.
- **Connections.** A departing train can be held (its card, *Trattieni*) for passengers from a
  late train: a connection kept earns points, the minutes cost some.
- **Failures.** Points that fail can be cranked by hand (five minutes); a signal that will not
  clear can be passed with a written order (two minutes to dictate, and a penalty). Cancelling a
  route a train is approaching takes a minute (approach locking).
- **The clock** runs faster than real time (1×, 5×, 15×, 60×) and can be paused. **The autopilot**
  (a decent automatic dispatcher) runs the station for you in quiet stretches.
- **The station view** shows the station itself, from above, as it really is: its tracks with
  their sleepers and rails, the points, the platforms with their numbers, the canopies and the
  train sheds, the station building and the city around it, the roads and the square in front;
  underground stations (Bologna's high-speed platforms 16-19, Grand Central's lower level and
  Grand Central Madison) in cutaway bands beside it. Trains run on it at their real length and in
  their colours (the fictional Italian brands: Saetta Rossa red, Saetta Argento silver, the
  regionals green and white, freight in rust and grey; New York's trains in their operators'
  general colours, without logos), gliding along the real track, doors open at the platforms,
  lights on at night. Passengers gather on the platforms before a departure, pour off an arriving
  train, crowd up when a train is late and stream across when you give a train another platform;
  a guard with the disc sees each train off. Binario XVI's announcer reads the arrivals, the
  departures, the delays and the platform changes in the station's language (in English, plainly,
  in New York and London; in French at Paris, "Le train … à destination de … partira voie …"; in
  German at Berlin, "Gleis 5, Einfahrt …"), with subtitles in the player's language; where the
  browser has no voice for it, the subtitles alone; the ♪ button switches it off. Day and night follow the shift's clock; fog hides the
  far end of the station. Tap a signal and then a destination there too, or a train for its card.
  On wide screens the station view and the panel sit one above the other; on a phone, the button
  switches between them.
- The **departures and arrivals boards** show what passengers see.
- **Keys:** space pause, 1-4 speed, M panel or station, V announcer, A autopilot, B boards,
  T trains, F fit, + − zoom, arrows move, Esc cancels. **Touch:** tap a signal, then a
  destination; drag to move, pinch to zoom.

### The career, the shifts, the sandbox

- **Shifts** are replayable scenarios, an hour or so of a station's day, scored on the delay the
  station added, the connections kept and safety (written orders, short platforms, skipped stops),
  with one to three stars. A shift has a seed: the same seed, the same trains and delays.
- **The career** starts at Pianoro as a trainee and moves up station by station (stars at one open
  the next): San Ruffillo, the FL1 line north of Rome (Monterotondo-Mentana, and Fara
  Sabina-Montelibretti, where half the trains turn back), Rogoredo, Tiburtina, Bologna Centrale,
  Milano Centrale, an exchange in New York, then Europe's capitals: Paris (the Gare de Lyon,
  Saint-Lazare's rush, the Gare du Nord at the evening peak and on a strike day), London (King's
  Cross with failed points, Waterloo's rush, Paddington in fog) and Berlin Hauptbahnhof (a
  morning, a strike). Harder days come along: fog on the plain, a strike, the Ferragosto exodus,
  a broken switch, a home signal that will not clear, a freight train running very late.
- **The sandbox** plays any bundled station, or any station in the world imported live from
  OpenStreetMap by name or by a tap on the map, with a timetable generated for its lines and a
  clear note on how good OSM's data is there.

### Binario XVI

At the end of a shift at Bologna Centrale you get a code (`XVI-` and ten characters) with the
delays your high-speed trains left with. Enter it in [Binario XVI](https://ingmmo.com/binario-xvi/),
title menu, *Codice del dirigente*: that journey's board starts from your delays (your train
there is still always late).

**Achievements** (14) are listed in `achievements.json`, kept and reported by
[openachievements](https://ingmmo.com/openachievements/) (`vendor/openachievements/`), and sent to
Wavedash when the game runs there. `js/achievements.js` decides what a shift earns from its state;
replays, the simulator and the tests earn nothing.

## The game folder

`game/` is the game on the engine, in OpenSignalbox's GlassBox-style conventions:

| | |
|---|---|
| `game.toml` | the simulation's numbers (`[sim]`), scoring (`[score]`), speeds, the train categories, the stations (bundles, plans, GTFS feeds) |
| `params.toml` | every number, used as `$name` (`--set name=value` in the simulator) |
| `career.toml` | the career: levels (a station, a rank, the stars to open it) and days (hours, flags, star thresholds) |
| `plans/*.toml` | the Italian stations' service plans, from which the timetables are generated |
| `station.gbx` | GlassBox rules: passengers gather on the platforms (the Crowd map) and lengthen dwells |
| `disturbances.sbx`, `career.sbx` | events (`on` / `every` / `at` / `if` / `chance` / `do`): failures, fog, strikes, the summer peak, bonuses |
| `i18n/it.toml`, `i18n/en.toml` | every text |

`stations/` holds the station bundles (built by `tools/build-stations.mjs` from
`stations/stations.toml`), `data/gtfs/` the New York, Berlin and Paris timetable extracts (`tools/build-gtfs.py`),
`data/world/` the maps for the career and the sandbox. See [DATA.md](DATA.md).

## Develop

Node 22, no build step. The engine is copied into `vendor/opensignalbox/` by
`tools/vendor-opensignalbox.sh` (which notes its version and commit); change it there, and copy it
again.

```sh
npm test                                              # stations, career, Binario XVI code, builds
node vendor/opensignalbox/tools/simulate.mjs game --runs 5        # the bot plays every day
node vendor/opensignalbox/tools/simulate.mjs game --days bologna-mattina --set per_minute=2
node tools/build-stations.mjs [id ...] [--fetch]      # rebuild the bundles (Overpass with --fetch: the tracks, then the surroundings)
python3 tools/build-gtfs.py                           # rebuild the GTFS extracts
node tools/build-icons.mjs                            # the icons
sh tools/assemble.sh _site                            # a build of the site
WAVEDASH_DRY_RUN=1 sh tools/wavedash.sh               # the Wavedash build, checked (files, size, links)
ITCH_DRY_RUN=1 sh tools/itch.sh                       # the itch.io build, the same files
```

Tests and fetches that need Docker: `docker run --rm -u $(id -u):$(id -g) -v $PWD:/w -w /w node:22-slim npm test`
(add `--network host` for `--fetch`).

## Publishing

- **The site** (https://ingmmo.com/dirigente-movimento/): `.github/workflows/pages.yml` tests,
  assembles the site with the service worker stamped with the commit, and deploys it to GitHub
  Pages (enable Pages with *GitHub Actions* as the source).
- **Wavedash:** `.github/workflows/wavedash.yml`, by hand; needs the secret `WAVEDASH_TOKEN` and
  the variable `WAVEDASH_GAME_ID_DIRIGENTE_MOVIMENTO` (or `game_id` in `wavedash.toml`, empty for
  now). Publishing a build is a separate step.
- **itch.io:** `.github/workflows/itch.yml`, by hand; needs the secret `BUTLER_API_KEY` and the
  page `sirmmo/dirigente-movimento` (kind HTML) created first.
- **Store art and text:** `store/` (cover, banners, screenshots, a preview video, `listing.md`).

## Credits and licences

- Code: GPL-3.0-or-later (`LICENSE`), like OpenSignalbox, OpenRogue, Binario XVI and Lilienstern.
- Stations: **© OpenStreetMap contributors**, ODbL 1.0; the bundles in `stations/` are a derived
  database under the ODbL 1.0 (see [DATA.md](DATA.md)).
- New York timetables: data obtained from the MTA (Long Island Rail Road, Metro-North) and NJ
  TRANSIT, from their open GTFS feeds, rows unchanged; not guaranteed accurate, complete or
  timely; not endorsed by the MTA or NJ TRANSIT.
- Berlin Hauptbahnhof's timetable: gtfs.de, from DELFI e.V.'s data, CC BY 4.0. The Paris termini's:
  SNCF Voyageurs (TGV, Intercités, TER) and SNCF Transilien open data via transport.data.gouv.fr,
  ODbL 1.0. Rows unchanged, one day; London's timetables are generated (DATA.md).
- Italian timetables: generated by the game; fictional train brands.
- Maps: Natural Earth (public domain). Fonts: Barlow Condensed and VT323 (SIL OFL 1.1, `fonts/`).
  Board font and code, the announcement chime and the announcer's voice (`js/xvi-sound.js`, copied
  with a note): from Binario XVI. Achievements: openachievements (MIT).
- **No affiliation:** not affiliated with or endorsed by RFI, Trenitalia, Italo, Trenord, Amtrak,
  the MTA, NJ TRANSIT, SNCF, Île-de-France Mobilités, Deutsche Bahn, Network Rail, Eurostar or any
  railway. Signal names and operating rules are simplified and partly
  invented.
