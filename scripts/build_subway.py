"""Build a compact subway routing graph + line geometry for Dec 20-22, 2026
from the MTA supplemented static GTFS (includes planned service changes)."""
import json, collections, datetime, math, statistics, sys
import os
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
WORK = os.path.join(ROOT, 'scripts', '.work') + '/'
DATA = os.path.join(ROOT, 'public', 'data') + '/'


SRC = WORK + 'gtfs_json/subway_supplemented/'
OUT = DATA + 'subway.json'
DATES = os.environ.get('TRIP_DATES', '20261220,20261221,20261222').split(',')  # the three trip days
BUCKETS = [(6*60, 12*60), (12*60, 19*60), (19*60, 24*60+30)]  # minutes

cal = json.load(open(SRC + 'calendar.json'))
cdates = json.load(open(SRC + 'calendar_dates.json'))
days = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday']

def active(date):
    d = datetime.date(int(date[:4]), int(date[4:6]), int(date[6:]))
    s = {c['service_id'] for c in cal if c['start_date'] <= date <= c['end_date'] and c[days[d.weekday()]] == '1'}
    for x in cdates:
        if x['date'] == date:
            (s.add if x['exception_type'] == '1' else s.discard)(x['service_id'])
    return s

act = {d: active(d) for d in DATES}
print(act)

routes = {r['route_id']: r for r in json.load(open(SRC + 'routes.json'))}
stops = json.load(open(SRC + 'stops.json'))
parent = {}
stations = {}
for s in stops:
    if s['location_type'] == '1':
        stations[s['stop_id']] = s
    parent[s['stop_id']] = s['parent_station'] or s['stop_id']

trips = json.load(open(SRC + 'trips.json'))
tripinfo = {t['trip_id']: t for t in trips}

def tmin(t):
    h, m, s = t.split(':')
    return int(h)*60 + int(m) + int(s)/60

# stream stop_times (one JSON object per line)
cur = None; seq = []
# edge stats: (date, bucket, route, from, to) -> list of ride minutes
ride = collections.defaultdict(list)
deps = collections.Counter()   # (date,bucket,route,dir,station) -> departures
shapecount = collections.Counter()  # (date,route,dir,shape) -> trips

def flush(tid, seq):
    t = tripinfo.get(tid)
    if not t: return
    seq.sort(key=lambda x: x[0])
    for date in DATES:
        if t['service_id'] not in act[date]: continue
        shapecount[(date, t['route_id'], t['direction_id'], t['shape_id'])] += 1
        for i in range(len(seq) - 1):
            _, a, ta = seq[i]; _, b, tb = seq[i+1]
            for bi, (lo, hi) in enumerate(BUCKETS):
                if lo <= ta < hi:
                    ride[(date, bi, t['route_id'], a, b)].append(tb - ta)
                    deps[(date, bi, t['route_id'], t['direction_id'], a)] += 1

with open(SRC + 'stop_times.json') as f:
    for n, line in enumerate(f):
        line = line.strip().rstrip(',')
        if not line.startswith('{'): continue
        o = json.loads(line)
        tid = o['trip_id']
        if tid != cur:
            if cur: flush(cur, seq)
            cur = tid; seq = []
        seq.append((int(o['stop_sequence']), parent[o['stop_id']], tmin(o['departure_time'])))
        if n % 2000000 == 0: print(n, file=sys.stderr)
    flush(cur, seq)

# compact output
used = set()
graph = {}
for date in DATES:
    edges = []
    for (d, bi, r, a, b), v in ride.items():
        if d != date or len(v) < 2: continue
        edges.append([bi, r, a, b, round(statistics.median(v), 1)])
        used.update([a, b])
    hw = {}
    for (d, bi, r, di, a), c in deps.items():
        if d != date: continue
        lo, hi = BUCKETS[bi]
        hw['%d|%s|%s' % (bi, r, a)] = min(hw.get('%d|%s|%s' % (bi, r, a), 99), round((hi - lo) / c, 1))
    graph[date] = {'edges': edges, 'headway': hw}

# shapes: keep the most used shape per route/direction (any date), simplified
shp_pts = collections.defaultdict(list)
with open(SRC + 'shapes.json') as f:
    for line in f:
        line = line.strip().rstrip(',')
        if not line.startswith('{'): continue
        o = json.loads(line)
        shp_pts[o['shape_id']].append((int(o['shape_pt_sequence']), float(o['shape_pt_lon']), float(o['shape_pt_lat'])))

best = {}
for (d, r, di, sh), c in shapecount.items():
    k = (r, di)
    if sh in shp_pts and (k not in best or c > best[k][1]): best[k] = (sh, c)
# also keep every shape used by >=10% of a route's trips so branches (A Lefferts/Rockaway) draw
keep = set(v[0] for v in best.values())
tot = collections.Counter()
for (d, r, di, sh), c in shapecount.items(): tot[(r, di)] += c
for (d, r, di, sh), c in shapecount.items():
    if sh in shp_pts and c > 0.1 * tot[(r, di)]: keep.add(sh)

def dp(pts, eps):
    if len(pts) < 3: return pts
    (x1, y1), (x2, y2) = pts[0], pts[-1]
    kx = math.cos(math.radians(40.7)) * 111320; ky = 110540
    dx, dy = (x2-x1)*kx, (y2-y1)*ky; L = math.hypot(dx, dy) or 1e-9
    imax, dmax = 0, 0
    for i in range(1, len(pts)-1):
        px, py = (pts[i][0]-x1)*kx, (pts[i][1]-y1)*ky
        dd = abs(px*dy - py*dx) / L
        if dd > dmax: imax, dmax = i, dd
    if dmax > eps:
        return dp(pts[:imax+1], eps)[:-1] + dp(pts[imax:], eps)
    return [pts[0], pts[-1]]

shapes = {}
shape_route = {}
for sh in keep:
    pts = [(x, y) for _, x, y in sorted(shp_pts[sh])]
    pts = dp(pts, 4)
    shapes[sh] = [[round(x, 5), round(y, 5)] for x, y in pts]
for (d, r, di, sh), c in shapecount.items():
    if sh in keep: shape_route[sh] = r

st = {k: [v['stop_name'], round(float(v['stop_lon']), 5), round(float(v['stop_lat']), 5)] for k, v in stations.items() if k in used}
tr = []
for t in json.load(open(SRC + 'transfers.json')):
    a, b = t['from_stop_id'], t['to_stop_id']
    if a != b and a in st and b in st:
        tr.append([a, b, round(int(t['min_transfer_time'] or 180) / 60, 1)])

out = {
    'source': 'MTA NYCT supplemented static GTFS, feed ' + json.load(open(SRC + 'feed_info.json'))[0]['feed_version'] + ', exported ' + datetime.date.today().isoformat(),
    'buckets': BUCKETS,
    'routes': {k: {'color': '#' + (v.get('route_color') or '808183'), 'text': '#' + (v.get('route_text_color') or 'FFFFFF'), 'name': v['route_long_name']} for k, v in routes.items()},
    'stations': st, 'transfers': tr, 'graph': graph,
    'shapes': shapes, 'shapeRoute': shape_route,
}
json.dump(out, open(OUT, 'w'), separators=(',', ':'))
print('stations', len(st), 'shapes', len(shapes), 'edges', {d: len(g['edges']) for d, g in graph.items()})
import os; print(os.path.getsize(OUT) / 1e6, 'MB')
