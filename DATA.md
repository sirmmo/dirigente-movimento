# Data and licences

Dirigente Movimento plays real stations with real (or realistic) timetables. This file says where
every piece of data comes from, under which terms, and how it is made.

## Stations: OpenStreetMap (ODbL 1.0)

Every station's tracks, switches, signals, platforms and lines come from
[OpenStreetMap](https://www.openstreetmap.org/), **© OpenStreetMap contributors**, available under
the [Open Database Licence (ODbL 1.0)](https://opendatacommons.org/licenses/odbl/1-0/).

- `stations/<id>.json` (the bundled stations) are **derived databases** of OpenStreetMap, built
  by `tools/build-stations.mjs` with the importer of OpenSignalbox: the tracks within reach of
  the station's platforms, split into a graph, with inferred signals, line names and a panel
  diagram. As the ODbL requires, they are under the **ODbL 1.0** too (share-alike): you may use,
  share and adapt them, crediting "© OpenStreetMap contributors" and keeping them under the ODbL.
  The code that makes them is in this repository and in OpenSignalbox, so anyone can rebuild them
  from OpenStreetMap (`node tools/build-stations.mjs --fetch`).
- Each bundle carries a **scene** for the station view: the platforms' areas, the station
  buildings, the buildings, canopies, shelters and train sheds around (`building`,
  `building:part`, `roof:shape`, `building:levels`, `man_made=canopy`, `amenity=shelter`), the
  roads and squares in front (`highway`, `area:highway`, `place=square`), and the levels below
  ground (`layer`, `level`, `tunnel`, `covered`), clipped to the station and simplified (20 to 80 KB
  a station). They come from a second Overpass query per station (the surroundings, 700 m around
  it), cached in `data/osm/<id>.around.json`; the track answer is kept apart, so redrawing a
  station never changes the network its shifts run on.
- `stations/stations.toml` says what was asked for each station (one Overpass query per station,
  around its node) and how its lines are named; `stations/index.json` lists the bundles with the
  date of the OSM data and a report on its quality.
- The raw Overpass answers are cached in `data/osm/` and kept out of git (they are rebuilt from
  OSM with `--fetch`).
- Stations imported live in the sandbox are asked of the [Overpass API](https://overpass-api.de/)
  by the player's browser (one query to find the station, one for its tracks and surroundings),
  built in the browser and kept in its local storage only.
- The game credits OpenStreetMap on its title screen, in the credits, on the station view and here.

### The stations and their data

| Station | Platforms | Points | Signals (from OSM) | Lines | Grade | Notes |
|---|---|---|---|---|---|---|
| Pianoro | 4 | 10 | 14 (4) | 2 | A | four real main signals in OSM |
| Bologna San Ruffillo | 4 | 11 | 17 (0) | 4 | A | track refs on the platform tracks |
| Milano Rogoredo | 13 | 76 | 67 (0) | 6 | A | |
| Roma Tiburtina | 17 | 64 | 73 (0) | 4 | A | |
| Bologna Centrale | 24 | 170 | 99 (22) | 11 | A | the underground high-speed platforms 16-19 in a band of their own; 2 Ovest, 3 Ovest, 6 Ovest, 7 Ovest share tracks or were cut by the importer |
| Milano Centrale | 25 | 203 | 84 (2) | 6 | A | one platform without a ref, numbered by the importer |
| New York Penn Station | 23 | 150 | 58 (0) | 4 | A | tracks numbered by their `railway:track_ref` |
| Grand Central | 67 | 135 | 111 (0) | 2 | A | upper and lower levels and Grand Central Madison, each a band |
| Monterotondo-Mentana | 4 | 10 | 15 (0) | 2 | A | the historic line Roma-Orte; the freight yard's dead-end tracks are left out |
| Fara Sabina-Montelibretti | 4 | 4 | 12 (0) | 2 | A | OSM maps no crossover between the two main tracks here (two switch nodes 900 m north have no track between them), so tracks 1-2 and 3-4 are two separate pairs |
| Casalecchio di Reno | 1 | 1 | 5 (0) | 2 | D | an example of thin data (not in the career) |

The grade (A to D) is the importer's rough measure of how playable the data is (platforms found
with refs, points, lines, few notes). Real Italian signals are rarely in OSM: most signals are
inferred (exits at platform ends, homes where lines come in, protection before switches).

## Timetables

### New York: GTFS from the MTA and NJ TRANSIT

`data/gtfs/lirr-penn/`, `data/gtfs/njt-penn/` and `data/gtfs/mnr-gct/` are extracts of the
operators' open GTFS feeds for Wednesday 9 December 2026, made by `tools/build-gtfs.py`:

| Extract | Feed | Terms |
|---|---|---|
| `lirr-penn` | MTA Long Island Rail Road, `https://rrgtfsfeeds.s3.amazonaws.com/gtfslirr.zip` | [MTA data feeds terms](https://www.mta.info/developers/terms-and-conditions) |
| `mnr-gct` | MTA Metro-North Railroad, `https://rrgtfsfeeds.s3.amazonaws.com/gtfsmnr.zip` | same |
| `njt-penn` | NJ TRANSIT rail, `https://www.njtransit.com/rail_data.zip` | [NJ TRANSIT developer terms](https://developer.njtransit.com/terms/): **not shipped yet**; it returns once the terms are accepted with a developer account (`tools/build-gtfs.py`, then the feed block in `game/game.toml`) |

Both sets of terms allow an app to host the data on its own server and to use some but not all
of it, and forbid modifying it: the extracts are **subsets of rows copied unchanged** (the trips
calling at the station that day, their stop times at the station, at the stops before and after
it and at both ends, and the stops, routes, agency and calendar rows they refer to). The game
converts them into its trains at run time.

*Data obtained from the MTA and from NJ TRANSIT. It is not guaranteed to be accurate, complete or
timely. Dirigente Movimento is not endorsed, licensed or sponsored by the MTA, the Long Island
Rail Road, Metro-North or NJ TRANSIT.* The operators' names appear as plain text only, to say
which railroad runs a train; no logos, liveries or symbols are used.

Amtrak publishes a GTFS feed but no terms for it, so Amtrak's trains are not in the game.

### Italy: generated

No open GTFS with clear terms covers all the trains at the Italian stations: Trenord's regional
timetable (Regione Lombardia open data, CC BY 4.0) covers only Trenord's trains at Milano Centrale
and Rogoredo; the national access point's Trenitalia and Italo NeTEx data carries no licence; the
regional feeds of Liguria and Tuscany cover only a few trains here. So the Italian timetables are
**generated** by the game from each station's service plan (`game/plans/*.toml`): the lines a
service comes from and goes to, its frequency, its dwell, its platforms, its train numbers, with
delays drawn from each category's distribution. They follow the typical pattern of each line but
are **not the real timetables**, and the game says so on each briefing. The trains carry fictional
brands (Saetta Rossa, Saetta Argento, Lampo Blu, Regionale...), never real ones.

The plans say where their pattern comes from. For the FL1 north of Rome (`monterotondo-mentana.toml`,
`fara-sabina-montelibretti.toml`) it is public descriptions of the service, consulted in December
2026: Wikipedia's pages on [Monterotondo-Mentana](https://it.wikipedia.org/wiki/Stazione_di_Monterotondo-Mentana)
and [Fara Sabina-Montelibretti](https://it.wikipedia.org/wiki/Stazione_di_Fara_Sabina-Montelibretti)
stations, on the [FL1](https://en.wikipedia.org/wiki/FL1_(Lazio_regional_railways)) and on the
[Florence-Rome railway](https://it.wikipedia.org/wiki/Ferrovia_Firenze-Roma) (CC BY-SA; facts only,
no text copied): on weekdays an FL1 every 15 minutes between Fiumicino Aeroporto and Fara Sabina,
every 30 on to Poggio Mirteto, every 60 on to Orte; at Fara Sabina the trains to Rome leave from
tracks 1 and 3 and those going north from track 2; the high-speed and intercity trains run on the
Direttissima, outside both stations' areas. The fast regional trains and the freight trains on the
historic line, and every train's minute, are the game's own.

The sandbox generates a timetable the same way for any station, from the lines it finds.

## Other data

- World and career maps: [Natural Earth](https://www.naturalearthdata.com/) 1:110m and 1:50m
  admin-0 countries, public domain, simplified (`data/world/`).
- Typefaces: Barlow Condensed (© The Barlow Project Authors) and VT323 (© The VT323 Project
  Authors), SIL Open Font License 1.1 (`fonts/`).
- The dot-matrix board's 5×7 font and drawing code come from
  [Binario XVI](https://github.com/sirmmo/binario-xvi), by the same author (GPL-3.0-or-later).
- Icons, the panel's art and the station view (buildings, tracks, trains, people) are drawn in
  code (`tools/build-icons.mjs`, the engine's renderers); no map tiles or images of other parties.
- The announcement chime and the announcer (`js/xvi-sound.js`) come from Binario XVI (GPL-3.0-or-later),
  made with WebAudio and the browser's speech synthesis: no recordings.

## No affiliation

Dirigente Movimento is a game. It is not affiliated with, endorsed or sponsored by Rete
Ferroviaria Italiana, Ferrovie dello Stato, Trenitalia, Italo, Trenord, Amtrak, the MTA, NJ
TRANSIT or any other infrastructure manager or railway company. Signal names, track layouts and
the interlocking's rules are simplified and partly invented; nothing here describes how any real
station is operated.
