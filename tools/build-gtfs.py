#!/usr/bin/env python3
"""Extracts, from an operator's open GTFS feed, the rows a station's day needs, unchanged.

    python3 tools/build-gtfs.py            # every extract in EXTRACTS below
    python3 tools/build-gtfs.py lirr-penn  # one

For each extract: the feed's zip (downloaded once into data/gtfs-cache/, not in git), the trips
running on DATE that call at the station's stops, and of those only: their trips rows, their
stop_times rows at the station, at the stops just before and after it, and at the first and last
stop; the stops, routes, agency, calendar and calendar_dates rows they refer to; feed_info. Every
row is copied exactly as it is in the feed: the MTA's and NJ TRANSIT's terms allow an app to use
some but not all of the data, and not to modify it. Written to data/gtfs/<extract>/.
"""
import csv, io, os, sys, urllib.request, zipfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATE = '20261209'   # a Wednesday
EXTRACTS = {
    'lirr-penn': {'url': 'https://rrgtfsfeeds.s3.amazonaws.com/gtfslirr.zip', 'stops': ['237'], 'operator': 'MTA Long Island Rail Road'},
    'njt-penn': {'url': 'https://www.njtransit.com/rail_data.zip', 'stops': ['105'], 'operator': 'NJ TRANSIT'},
    'mnr-gct': {'url': 'https://rrgtfsfeeds.s3.amazonaws.com/gtfsmnr.zip', 'stops': ['1'], 'operator': 'MTA Metro-North Railroad'},
}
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
    cache = os.path.join(ROOT, 'data', 'gtfs-cache', f'{name}.zip')
    os.makedirs(os.path.dirname(cache), exist_ok=True)
    if not os.path.exists(cache):
        req = urllib.request.Request(cfg['url'], headers={'User-Agent': 'OpenSignalbox/0.1 (timetable extract)'})
        with urllib.request.urlopen(req, timeout=120) as r, open(cache, 'wb') as f:
            f.write(r.read())
    z = zipfile.ZipFile(cache)
    on = services_on(z, DATE)
    stops = set(cfg['stops'])
    sh, srows = rows(z, 'stops.txt')
    for r, _ in srows:
        if r.get('parent_station') in stops:
            stops.add(r['stop_id'])
    th, trows = rows(z, 'trips.txt')
    trips = {r['trip_id']: (r, l) for r, l in trows if r['service_id'] in on}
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
    rh, rrows = rows(z, 'routes.txt')
    write('routes.txt', rh, [l for r, l in rrows if r['route_id'] in routes])
    agencies = {r.get('agency_id', '') for r, _ in rrows if r['route_id'] in routes}
    ah, arows = rows(z, 'agency.txt')
    write('agency.txt', ah, [l for r, l in arows if r.get('agency_id', '') in agencies or len(arows) == 1])
    ch, crows = rows(z, 'calendar.txt')
    if ch:
        write('calendar.txt', ch, [l for r, l in crows if r['service_id'] in services])
    cdh, cdrows = rows(z, 'calendar_dates.txt')
    if cdh:
        write('calendar_dates.txt', cdh, [l for r, l in cdrows if r['service_id'] in services and r['date'] == DATE])
    fh, frows = rows(z, 'feed_info.txt')
    if fh:
        write('feed_info.txt', fh, [l for _, l in frows])
    print(f'{name}: {len(keep_trips)} trips at {sorted(cfg["stops"])} on {DATE}, {len(keep_st)} stop times, {len(keep_stops)} stops')


if __name__ == '__main__':
    want = sys.argv[1:] or list(EXTRACTS)
    for n in want:
        extract(n, EXTRACTS[n])
