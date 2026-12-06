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
| Berlin Hauptbahnhof | 14 | 51 | 67 (49) | 6 | A | the Stadtbahn on its viaduct (11-14, and the S-Bahn's 15-16, mapped as light rail and taken in) and the north-south tunnel (1-8, a band of its own); the S21 tunnel (platform 22) and the U-Bahn left out |
| Paris Gare du Nord | 28 | 145 | 66 (52) | 5 | A | 1-21 and the suburban 30-36; the RER B and D's voies 41-44 below and their tunnels left out, and Gare de l'Est's tracks where they join the throat; lines named from the throat's track refs (D… out, R… in) |
| Paris Gare de l'Est | 26 | 109 | 68 (54) | 3 | A | 5-30 (OSM maps no platform at 1-4); two crossovers alongside platforms (J0000M, J0000N) are not platforms |
| Paris Gare de Lyon | 22 | 136 | 84 (44) | 3 | A | Hall 1's A-N (no B or F in OSM) and Hall 2's odd-numbered 5-23; the RER A and D below and the links to Paris-Bercy left out; M and N, mapped a level down under the deck, are the ground's |
| Paris Austerlitz | 14 | 70 | 30 (15) | 2 | A | 1-7 under the new slab (mapped a level down: the ground's) and 14-21; 8-13 and 16 have no platforms in OSM (the station is being rebuilt); the RER C's quais A and B left out |
| Paris Montparnasse | 28 | 212 | 49 (8) | 2 | A | 1-28 under the Jardin Atlantique's deck (the ground's); Vaugirard's 25-28 included |
| Paris Saint-Lazare | 21 | 131 | 34 (0) | 6 | A | 1-27 less 5, 7, 10, 11, 25, 26 (an island's second track not found); its five groups of lines named from the tracks' refs (1gr2…) |
| London King's Cross | 11 | 24 | 32 (6) | 2 | A | 0-10 (11 not found) |
| London St Pancras International | 15 | 46 | 52 (25) | 7 | A | the high-level 1-13 and Thameslink's A and B below (a band of their own, the mainline's); three stubs of a metre or two at High Speed 1's signals touch on the panel |
| London Euston | 17 | 44 | 28 (16) | 1 | A | 1-16 (17-18 not found) and a "20" OSM maps on a siding; the HS2 works' sidings left out |
| London Paddington | 13 | 47 | 35 (25) | 2 | A | 1-12 and 14; the Elizabeth line's A and B and the Underground left out; every other platform is mapped a level down (the ground's) |
| London Waterloo | 24 | 92 | 44 (8) | 2 | A | 1-24 on the viaduct (the ground's); Waterloo East, next door, is another station |
| London Liverpool Street | 17 | 65 | 28 (0) | 3 | A | 1-17 below the streets (the ground's); the Elizabeth line's deep platforms left out |
| London Victoria | 18 | 64 | 32 (8) | 2 | A | the Chatham side's 1-8 and the Brighton side's 9-19 (4 shares a track with 3 in OSM) |

The European stations' OSM data was fetched on 6 December 2026 (the bundles carry the exact time).
London Bridge was imported too and left out: a through station on the viaduct beside a terminus,
with the Thameslink dive-unders, needs trains told which entry track to take, which the generated
plans cannot say yet; it is a follow-up. In Britain the tracks' refs name lines ("Up Fast"), so
the platforms' own refs number them there (`track_refs = false` in `stations/stations.toml`).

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

### Berlin: gtfs.de (DELFI e.V.), CC BY 4.0

`data/gtfs/de-fv-berlin-hbf/` and `data/gtfs/de-rv-berlin-hbf/` are extracts of
[gtfs.de](https://gtfs.de/en/feeds/)'s free long-distance (`fv_free`) and regional (`rv_free`,
with the S-Bahn) feeds for Wednesday 16 December 2026, the first full week of the new timetable,
made by `tools/build-gtfs.py`. The feeds are published under the
[Creative Commons Attribution 4.0](https://creativecommons.org/licenses/by/4.0/) licence, from
DELFI e.V.'s NeTEx data: *Timetable data: gtfs.de, from DELFI e.V., CC BY 4.0; changes: only the
trips calling at Berlin Hauptbahnhof that day, and their stops around it.* The licence would
allow changing them; the extracts are still rows copied unchanged, like New York's.

The game reads the platforms from the feed (`platform_code`); the trains have no numbers there,
so a train is called by its line and its time ("RE3 0812"). Brands as the feed names the
services: ICE, IC, EC, RE, RB, FEX, S-Bahn, FlixTrain, Nightjet. The S3 and S9 (and the S15 in
the new tunnel, not in the area) are left out of the shifts: the panel's long blocks take an
S-Bahn every four minutes each way, not every two and a half; the S5 and S7 run. A train whose
platform none of its lines reaches (the feed puts a few RE1 at the S-Bahn's 15 and 16) takes
another.

### Paris: SNCF Voyageurs and the Transilien, ODbL

`data/gtfs/sncf-paris-*/` and `data/gtfs/transilien-paris-*/` are extracts of SNCF Voyageurs'
open timetables on the national access point, [transport.data.gouv.fr](https://transport.data.gouv.fr/):
*Réseau SNCF TGV, Intercités et TER* (`Export_OpenData_SNCF_GTFS_NewTripId.zip`) and *SNCF
Transilien* (`transilien-gtfs.zip`), for Wednesday 16 December 2026, one extract per terminus and
feed. Both are under the [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/) with the
access point's particular conditions: *Timetable data: SNCF Voyageurs (TGV, Intercités, TER) and
SNCF Transilien / Île-de-France Mobilités, via transport.data.gouv.fr, ODbL 1.0.* The extracts
keep only rail trips (not the coaches standing in for trains) and not the RER (agency IDFM:71),
whose stations under the termini are not in their areas; rows unchanged. Like the OSM bundles,
they are shared under the ODbL. Under the access point's conditions, the share-alike clause covers
databases of the same nature, granularity, period and area; a single station's single day is
neither, so nothing need be republished there; they are in this repository anyway.

No platforms in these feeds: the platforms each kind of train uses are the game's reading of the
station (in `game/game.toml`). The Eurostar's trains are in neither feed, so Gare du Nord's 3-6
are quieter than they are. The TER rows also present in the Transilien feed are taken from the
SNCF feed only.

### London: generated (an account needed)

Britain's timetable (the Rail Delivery Group's CIF/GTFS through the National Rail Data Portal, or
Network Rail's SCHEDULE feed) is open data, but it is downloaded only with an account on those
services and under their terms, which the author has not accepted. So the London termini's
timetables are **generated** from service plans (`game/plans/london-*.toml`) written on each
station's general pattern of service (the routes it serves, frequencies rounded to the hour's
pattern): not the real timetable, and the briefings say so. Registering with the Rail Data
Marketplace / National Rail Data Portal and accepting the terms would let `tools/build-gtfs.py`
extract the real day, as for Paris and Berlin.

### Brands and liveries in Europe

Paris and Berlin: the services' names as their open data names them, in plain text (TGV INOUI,
OUIGO, Lyria, ICE, Intercités, TER, Transilien H; IC, RE, RB, S-Bahn...); the licences (CC BY 4.0, ODbL)
allow it, and nothing claims endorsement. London: generic descriptions only ("Intercity East
Coast", "Suburban South West", "Airport Express", "International", "High Speed"), since no data
licence covers the operators' names there. The station view paints them in general colours (ICE
white with a red band, TGV INOUI blue-grey, OUIGO light blue and pink, the Transilien silver with its
line's colour, the S-Bahn red and ochre, an East Coast intercity white and red, a West Coast one
dark green, the International train white, yellow and dark blue...): no logos, lettering or
markings (`js/liveries.js`).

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
TRANSIT, SNCF, SNCF Réseau, Île-de-France Mobilités, Deutsche Bahn, S-Bahn Berlin, DELFI, gtfs.de,
Network Rail, Eurostar, the Rail Delivery Group or any other infrastructure manager or railway
company. Signal names, track layouts and
the interlocking's rules are simplified and partly invented; nothing here describes how any real
station is operated.
