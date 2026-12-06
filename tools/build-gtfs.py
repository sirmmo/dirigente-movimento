#!/usr/bin/env python3
"""Extracts, from an operator's open GTFS feed, the rows a station's day needs, unchanged.

    python3 tools/build-gtfs.py            # every extract in EXTRACTS below
    python3 tools/build-gtfs.py lirr-penn  # one

For each extract: the feed's zip (downloaded once into data/gtfs-cache/, not in git), the trips
running on DATE that call at the station's stops, and of those only: their trips rows, their
stop_times rows at the station, at the stops just before and after it, and at the first and last
stop; the stops, routes, agency, calendar and calendar_dates rows they refer to; feed_info and
attributions. Every row is copied exactly as it is in the feed: the MTA's and NJ TRANSIT's terms
allow an app to use some but not all of the data, and not to modify it; the European feeds
(CC BY 4.0, ODbL) would allow more, but are treated the same way. An extract may keep only some
routes (`route_types`: rail, not the coaches that stand in for trains; `skip_agencies`: the RER,
whose tunnels are not in the stations' areas), still rows unchanged. Written to data/gtfs/<extract>/.

The feeds (DATA.md has their licences):
  MTA LIRR and Metro-North, NJ TRANSIT           New York, rows unchanged (their terms)
  gtfs.de long-distance and regional (DELFI e.V.) Berlin Hauptbahnhof, CC BY 4.0
  SNCF Voyageurs TGV/Intercités/TER, Transilien  the Paris termini, ODbL (transport.data.gouv.fr)
"""
import csv, io, os, sys, urllib.request, zipfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATE = '20261209'   # a Wednesday (New York)
EU_DATE = '20261216'  # a Wednesday after the European timetable change of 13 December 2026: Berlin and Paris
EXTRACTS = {
    'lirr-penn': {'url': 'https://rrgtfsfeeds.s3.amazonaws.com/gtfslirr.zip', 'stops': ['237'], 'operator': 'MTA Long Island Rail Road'},
    'njt-penn': {'url': 'https://www.njtransit.com/rail_data.zip', 'stops': ['105'], 'operator': 'NJ TRANSIT'},
    'mnr-gct': {'url': 'https://rrgtfsfeeds.s3.amazonaws.com/gtfsmnr.zip', 'stops': ['1'], 'operator': 'MTA Metro-North Railroad'},
}
DE_FV = 'https://download.gtfs.de/germany/fv_free/latest.zip'
DE_RV = 'https://download.gtfs.de/germany/rv_free/latest.zip'
SNCF = 'https://eu.ftp.opendatasoft.com/sncf/plandata/Export_OpenData_SNCF_GTFS_NewTripId.zip'
TRANSILIEN = 'https://eu.ftp.opendatasoft.com/sncf/gtfs/transilien-gtfs.zip'
EXTRACTS.update({
    # Berlin Hauptbahnhof: both levels; long-distance trains, then regional trains and the S-Bahn.
    'de-fv-berlin-hbf': {'url': DE_FV, 'zip': 'de-fv', 'stops': ['auly'], 'operator': 'gtfs.de (DELFI e.V.)', 'date': EU_DATE},
    'de-rv-berlin-hbf': {'url': DE_RV, 'zip': 'de-rv', 'stops': ['auly'], 'operator': 'gtfs.de (DELFI e.V.)', 'date': EU_DATE},
})
PARIS = {
    'paris-nord': (['StopArea:OCE87271007'], ['IDFM:71410']),
    'paris-est': (['StopArea:OCE87113001'], ['IDFM:71359']),
    'paris-lyon': (['StopArea:OCE87686006'], ['IDFM:73626']),
    'paris-austerlitz': (['StopArea:OCE87547000'], ['IDFM:71135']),
    'paris-montparnasse': (['StopArea:OCE87391003', 'StopArea:OCE87391102'], ['IDFM:71139']),
    'paris-saint-lazare': (['StopArea:OCE87384008'], ['IDFM:71370']),
}
for sid, (sncf, idfm) in PARIS.items():
    # The SNCF's trains (TGV INOUI, OUIGO, Intercités, TER), not its coaches; and the Transilien,
    # not the RER (agency IDFM:71), whose platforms under the termini are not in their areas.
    EXTRACTS[f'sncf-{sid}'] = {'url': SNCF, 'zip': 'sncf', 'stops': sncf, 'operator': 'SNCF Voyageurs', 'route_types': ['2'], 'date': EU_DATE}
    EXTRACTS[f'transilien-{sid}'] = {'url': TRANSILIEN, 'zip': 'transilien', 'stops': idfm, 'operator': 'SNCF Transilien', 'route_types': ['2'], 'skip_agencies': ['IDFM:71'], 'date': EU_DATE}
DAYS = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday']


def rows(z, name):
    if name not in z.namelist():
        return None, []
    text = z.read(name).decode('utf-8-sig')
    lines = text.splitlines()
    head = next(csv.reader([lines[0]]))
    out = []
    for line in lines[1:]:
        if not line.strip():
            continue
        vals = next(csv.reader([line]))
        out.append((dict(zip(head, vals)), line))
    return lines[0], out


def services_on(z, date):
    import datetime
    d = datetime.date(int(date[:4]), int(date[4:6]), int(date[6:]))
    dow = DAYS[d.weekday()]
    on = set()
    _, cal = rows(z, 'calendar.txt')
    for r, _ in cal:
        if r.get(dow) == '1' and r['start_date'] <= date <= r['end_date']:
            on.add(r['service_id'])
    _, cd = rows(z, 'calendar_dates.txt')
    for r, _ in cd:
        if r['date'] == date:
            (on.add if r['exception_type'] == '1' else on.discard)(r['service_id'])
    return on


def extract(name, cfg):
    cache = os.path.join(ROOT, 'data', 'gtfs-cache', f"{cfg.get('zip', name)}.zip")
    os.makedirs(os.path.dirname(cache), exist_ok=True)
    if not os.path.exists(cache):
        req = urllib.request.Request(cfg['url'], headers={'User-Agent': 'OpenSignalbox/0.1 (timetable extract)'})
        with urllib.request.urlopen(req, timeout=120) as r, open(cache, 'wb') as f:
            f.write(r.read())
    z = zipfile.ZipFile(cache)
    date = cfg.get('date', DATE)
    on = services_on(z, date)
    stops = set(cfg['stops'])
    sh, srows = rows(z, 'stops.txt')
    for r, _ in srows:
        if r.get('parent_station') in stops:
            stops.add(r['stop_id'])
    rh, rrows = rows(z, 'routes.txt')
    keep_routes = {r['route_id'] for r, _ in rrows
                   if ('route_types' not in cfg or r.get('route_type') in cfg['route_types'])
                   and r.get('agency_id') not in cfg.get('skip_agencies', [])}
    th, trows = rows(z, 'trips.txt')
    trips = {r['trip_id']: (r, l) for r, l in trows if r['service_id'] in on and r['route_id'] in keep_routes}
    sth, strows = rows(z, 'stop_times.txt')
    by_trip = {}
    for r, l in strows:
        if r['trip_id'] in trips:
            by_trip.setdefault(r['trip_id'], []).append((r, l))
    keep_trips, keep_st, keep_stops = [], [], set()
    for tid, sts in by_trip.items():
        sts.sort(key=lambda x: int(x[0]['stop_sequence']))
        ks = [i for i, (r, _) in enumerate(sts) if r['stop_id'] in stops]
        if not ks:
            continue
        k = ks[0]
        idx = sorted({0, len(sts) - 1, k, max(0, k - 1), min(len(sts) - 1, k + 1)})
        keep_trips.append(tid)
        for i in idx:
            keep_st.append(sts[i][1])
            keep_stops.add(sts[i][0]['stop_id'])
    out = os.path.join(ROOT, 'data', 'gtfs', name)
    os.makedirs(out, exist_ok=True)
    tset = set(keep_trips)
    routes = {trips[t][0]['route_id'] for t in tset}
    services = {trips[t][0]['service_id'] for t in tset}

    def write(fname, head, lines):
        with open(os.path.join(out, fname), 'w', newline='') as f:
            f.write(head + '\n' + ''.join(l + '\n' for l in lines))

    write('trips.txt', th, [trips[t][1] for t in keep_trips])
    write('stop_times.txt', sth, keep_st)
    write('stops.txt', sh, [l for r, l in srows if r['stop_id'] in keep_stops or r['stop_id'] in stops])
    write('routes.txt', rh, [l for r, l in rrows if r['route_id'] in routes])
    agencies = {r.get('agency_id', '') for r, _ in rrows if r['route_id'] in routes}
    ah, arows = rows(z, 'agency.txt')
    write('agency.txt', ah, [l for r, l in arows if r.get('agency_id', '') in agencies or len(arows) == 1])
    ch, crows = rows(z, 'calendar.txt')
    if ch:
        write('calendar.txt', ch, [l for r, l in crows if r['service_id'] in services])
    cdh, cdrows = rows(z, 'calendar_dates.txt')
    if cdh:
        write('calendar_dates.txt', cdh, [l for r, l in cdrows if r['service_id'] in services and r['date'] == date])
    fh, frows = rows(z, 'feed_info.txt')
    if fh:
        write('feed_info.txt', fh, [l for _, l in frows])
    # Who made the data (gtfs.de's attributions; the Transilien's operator rows for the routes kept).
    ah2, atrows = rows(z, 'attributions.txt')
    if ah2:
        write('attributions.txt', ah2, [l for r, l in atrows if not r.get('route_id') or r['route_id'] in routes])
    print(f'{name}: {len(keep_trips)} trips at {sorted(cfg["stops"])} on {date}, {len(keep_st)} stop times, {len(keep_stops)} stops')


if __name__ == '__main__':
    want = sys.argv[1:] or list(EXTRACTS)
    for n in want:
        extract(n, EXTRACTS[n])
