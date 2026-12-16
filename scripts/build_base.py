"""Base map: land, parks, street lines (from MTA bus shapes) and a stylised
3D Manhattan built on the real street grid (fitted to subway station positions)."""
import json, math, random, numpy as np
from shapely.geometry import shape, mapping, Polygon, LineString, MultiLineString, Point, box
from shapely.ops import unary_union, transform
from shapely import affinity
import subprocess, os
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
WORK = os.path.join(ROOT, 'scripts', '.work') + '/'

random.seed(7)
OUT = os.path.join(ROOT, 'public', 'data') + '/'
sub = json.load(open(OUT + 'subway.json'))
st = sub['stations']

# ---------- grid fit: (x feet west of 5th Av centre, street number) -> lon/lat
AV = {'1': -3240, '2': -2490, '3': -1740, 'lex': -1390, 'park': -1020, 'mad': -520, '5': 0, '6': 1020,
      '7': 2040, '8': 2940, '9': 3840, '10': 4740, '11': 5640, '12': 6450, 'york': -3900}
cal = [('629', 'lex', 59.5), ('628', 'lex', 68.5), ('627', 'lex', 77.5), ('626', 'lex', 86.5), ('625', 'lex', 96.5),
       ('630', 'lex', 51), ('632', 'park', 33), ('633', 'park', 28.5), ('634', 'park', 23),
       ('A31', '8', 14.5), ('A30', '8', 23), ('A28', '8', 33), ('A27', '8', 41.5), ('A25', '8', 50), ('A24', '8', 59.5),
       ('A22', '8', 72), ('A21', '8', 81), ('A20', '8', 86), ('A19', '8', 96),
       ('D18', '6', 23), ('D16', '6', 42), ('D15', '6', 48.5),
       ('131', '7', 18), ('130', '7', 23), ('129', '7', 28), ('128', '7', 33)]
X = np.array([[1, AV[a], s] for _, a, s in cal], float)
lon = np.array([st[k][1] for k, _, _ in cal]); lat = np.array([st[k][2] for k, _, _ in cal])
cx, *_ = np.linalg.lstsq(X, lon, rcond=None); cy, *_ = np.linalg.lstsq(X, lat, rcond=None)
for it in range(6):
    M_ = np.array([[cx[1], cx[2]], [cy[1], cy[2]]]); Mi = np.linalg.inv(M_)
    fitted = {}
    for (k, a, s), lo_, la_ in zip(cal, lon, lat):
        x_, s_ = Mi @ np.array([lo_ - cx[0], la_ - cy[0]]); fitted.setdefault(a, []).append(x_)
    for a, v in fitted.items():
        if a != '5': AV[a] = float(np.mean(v))
    X = np.array([[1, AV[a], s] for _, a, s in cal], float)
    cx, *_ = np.linalg.lstsq(X, lon, rcond=None); cy, *_ = np.linalg.lstsq(X, lat, rcond=None)
print({k: round(v) for k, v in AV.items()})
res = np.hypot((X @ cx - lon) * 84300, (X @ cy - lat) * 111000)
for (k,a,s),r in zip(cal,res): print(k,a,s,round(r))
print('grid fit residual m: mean %.0f max %.0f' % (res.mean(), res.max()))
# NB: 33 St(6) is at Park Ave South; fine for fitting.

def g2ll(x, s):
    return (cx[0] + cx[1]*x + cx[2]*s, cy[0] + cy[1]*x + cy[2]*s)
M = np.array([[cx[1], cx[2]], [cy[1], cy[2]]]); Minv = np.linalg.inv(M)
def ll2g(lo, la):
    x, s = Minv @ np.array([lo - cx[0], la - cy[0]]); return x, s

# ---------- land
bor = json.load(open(WORK + 'boroughs.geojson'))
nyc = unary_union([shape(f['geometry']) for f in bor['features']]).buffer(0)
nyc_s = nyc.simplify(0.00008, preserve_topology=True)
manh = [shape(f['geometry']) for f in bor['features'] if 'Manhattan' in json.dumps(f['properties'])]
manh = unary_union(manh).buffer(0)

# neighbours (NJ etc.) from us-atlas, coarse, kept away from NYC shoreline
topo = subprocess.run(['node', '-e', '''
const t=require(process.env.WORK+"usatlas/package/counties-10m.json");const tc0=0;const tc=require(process.env.WORK+"node_modules/topojson-client");
const f=tc.feature(t,t.objects.counties).features.filter(x=>["34017","34003","34013","34039","34023","34031","36119","36059","34025"].includes(x.id));
process.stdout.write(JSON.stringify(f));'''], capture_output=True, text=True, cwd=WORK, env={**os.environ, 'WORK': WORK}).stdout
nb = unary_union([shape(f['geometry']) for f in json.loads(topo)]).buffer(0)
nb = nb.difference(nyc.buffer(0.004)).intersection(box(-74.35, 40.45, -73.6, 41.0)).simplify(0.0003)

# ---------- parks (grid rectangles + a few real-world ones)
def grect(x1, x2, s1, s2):
    return Polygon([g2ll(x1, s1), g2ll(x2, s1), g2ll(x2, s2), g2ll(x1, s2)])
parks = {
    'Central Park': grect(AV['5'] + 50, AV['8'] - 50, 59.35, 109.65),
    'Bryant Park': grect(AV['5'] + 420, AV['6'] - 50, 40.15, 41.85),
    'Madison Square Park': grect(AV['mad'] + 50, AV['5'] - 50, 23.15, 25.85),
    'Union Square': grect(-1000, -560, 14.2, 16.9),
}
parks = {k: v.intersection(manh) for k, v in parks.items()}

# ---------- street lines from bus shapes
def load_shapes(path, bbox=None):
    pts = {}
    with open(path) as f:
        for line in f:
            line = line.strip().rstrip(',')
            if not line.startswith('{'): continue
            o = json.loads(line)
            pts.setdefault(o['shape_id'], []).append((int(o['shape_pt_sequence']), float(o['shape_pt_lon']), float(o['shape_pt_lat'])))
    lines = []
    for k, v in pts.items():
        v.sort(); c = [(x, y) for _, x, y in v]
        if len(c) > 1: lines.append(LineString(c))
    return lines
streets = load_shapes(WORK + 'gtfs_json/bus_m/shapes.json') + \
    [l for l in load_shapes(WORK + 'gtfs_json/bus_bk/shapes.json') if l.intersects(box(-74.04, 40.60, -73.94, 40.71))]
su = unary_union(streets).simplify(0.00006)
# grid streets inside the modelled area (every street) so walking routes sit on real streets
gl = []
for s in range(14, 111):
    gl.append(LineString([g2ll(AV['12'] + 400, s), g2ll(AV['york'] - 900, s)]))
for a in ['york', '1', '2', '3', 'lex', 'park', 'mad', '5', '6', '7', '8', '9', '10', '11', '12']:
    lo = 59 if a == 'york' else 14
    gl.append(LineString([g2ll(AV[a], lo), g2ll(AV[a], 110)]))
grid_lines = unary_union(gl).intersection(manh.buffer(-0.0002)).difference(unary_union(list(parks.values())).buffer(-0.0001))

# ---------- Broadway (R south of 42nd + 1 north of 42nd) to cut the grid
def route_shape(r):
    for k, v in sub['shapes'].items():
        if sub['shapeRoute'][k] == r and '..N' in k: return LineString(v)
R = route_shape('R'); ONE = route_shape('1')
cut42 = ll2g(*st['R16'][1:])[1]
bway = []
for ln, keep in ((R, lambda s: 14 <= s <= 42.3), (ONE, lambda s: 42 <= s <= 111)):
    seg = [c for c in ln.coords if keep(ll2g(*c)[1])]
    if len(seg) > 1: bway.append(LineString(seg))
bway = unary_union(bway)
bway_poly = bway.buffer(0.00028)

# ---------- landmarks: (name, x1, x2, s1, s2, height m, colour)
LM = [
    ('Empire State Building', 20, 420, 33.15, 33.85, 381, '#c9c3ff', 62),
    ('Chrysler Building', AV['lex'] - 260, AV['lex'] - 50, 42.2, 42.75, 282, '#d8d8ec', 37),
    ('One Vanderbilt', AV['mad'] + 60, AV['mad'] + 400, 42.15, 42.85, 427, '#a9b4d6', 0),
    ('Central Park Tower', AV['7'] + 120, AV['7'] + 450, 57.2, 57.7, 472, '#8fa0c8', 0),
    ('111 West 57th', AV['6'] + 300, AV['6'] + 480, 57.2, 57.6, 435, '#b5a790', 0),
    ('432 Park Avenue', AV['park'] - 150, AV['park'] + 20 - 60, 56.3, 56.8, 426, '#cfd3e6', 0),
    ('30 Rockefeller Plaza', AV['6'] - 500, AV['6'] - 120, 49.2, 49.8, 259, '#b9bedb', 0),
    ('Bank of America Tower', AV['6'] + 60, AV['6'] + 400, 42.15, 42.85, 366, '#a7b6cf', 0),
    ('Madison Square Garden', AV['7'] + 150, AV['8'] - 150, 31.2, 32.8, 45, '#3b3f63', 0),
    ('30 Hudson Yards', AV['10'] + 300, AV['10'] + 700, 33.2, 33.8, 387, '#99a8c9', 0),
    ('35 Hudson Yards', AV['11'] - 500, AV['11'] - 150, 33.9, 34.5, 308, '#99a8c9', 0),
    ('Macy\'s Herald Square', AV['6'] + 250, AV['7'] - 150, 34.15, 34.85, 70, '#7a2230', 0),
    ('Saks Fifth Avenue', AV['5'] - 450, AV['5'] - 60, 49.2, 49.8, 50, '#5a3f2a', 0),
    ('Virgin Hotels New York City', None, None, 29.15, 29.85, 156, '#e0242b', 0),
]
# hotel: west side of Broadway between 29th & 30th
bx = ll2g(*list(bway.interpolate(bway.project(Point(g2ll(600, 29.5)))).coords)[0])[0]
LM[-1] = ('Virgin Hotels New York City', bx + 25, bx + 300, 29.15, 29.85, 156, '#e0242b', 0)

feats = []
lm_polys = []
for name, x1, x2, s1, s2, h, col, spire in LM:
    p = grect(x1, x2, s1, s2); lm_polys.append(p)
    feats.append({'type': 'Feature', 'properties': {'h': h, 'c': col, 'lm': name},
                  'geometry': mapping(p)})
    if spire:
        sp = p.centroid.buffer(0.00006, 4)
        feats.append({'type': 'Feature', 'properties': {'h': h + spire, 'b': h, 'c': '#f4f1ff', 'lm': name}, 'geometry': mapping(sp)})
lm_union = unary_union(lm_polys).buffer(0.00004)

# ---------- procedural lots
def zone_height(lo, la):
    # tall in Midtown & Billionaires' Row, medium elsewhere
    d_mid = math.hypot((lo + 73.979) * 84.3, (la - 40.756) * 111)  # km
    d_57 = math.hypot((lo + 73.976) * 84.3, (la - 40.765) * 111)
    base = 16 + 105 * math.exp(-(d_mid / 1.0) ** 2) + 80 * math.exp(-(d_57 / 0.55) ** 2)
    return base
avs = sorted(AV.items(), key=lambda kv: kv[1])
mshrink = manh.buffer(-0.00018)
park_u = unary_union(list(parks.values())).buffer(0.00005)
tints = ['#1d2038', '#212543', '#252a4a', '#1a1c32', '#262342', '#2a2e52']
n = 0
for s in range(14, 110):
    for (a1, x1), (a2, x2) in zip(avs, avs[1:]):
        if a1 == 'york' and s < 59: continue
        if a2 == 'york' and s < 59: continue
        bx1, bx2 = x1 + 50, x2 - 50
        if bx2 - bx1 < 150: continue
        width = bx2 - bx1
        nlots = max(2, int(width / random.choice([140, 180, 230])))
        edges = sorted([bx1, bx2] + random.sample(range(int(bx1) + 60, int(bx2) - 60), nlots - 1))
        rows = [(s + 0.115, s + 0.5), (s + 0.5, s + 0.885)]
        for r1, r2 in rows:
            for e1, e2 in zip(edges, edges[1:]):
                if e2 - e1 < 50: continue
                p = grect(e1 + 4, e2 - 4, r1 + 0.01, r2 - 0.01)
                c = p.centroid
                if not mshrink.contains(c) or park_u.intersects(p) or bway_poly.intersects(p) or lm_union.intersects(p):
                    continue
                base = zone_height(c.x, c.y)
                h = max(10, random.lognormvariate(math.log(base), 0.5))
                if random.random() < 0.05: h *= 1.7
                feats.append({'type': 'Feature', 'properties': {'h': round(min(h, 250)), 'c': random.choice(tints)},
                              'geometry': {'type': 'Polygon', 'coordinates': [[[round(x, 5), round(y, 5)] for x, y in p.exterior.coords]]}})
                n += 1
# lower Manhattan landmarks (outside the grid model)
for name, lo, la, h, r, col in [('One World Trade Center', -74.01338, 40.71299, 417, 0.00045, '#b7c6e6'),
                                ('3 World Trade Center', -74.01166, 40.71098, 329, 0.0003, '#8d9cc0'),
                                ('4 World Trade Center', -74.01205, 40.71012, 297, 0.0003, '#8d9cc0'),
                                ('Woolworth Building', -74.00826, 40.71241, 241, 0.00022, '#c8c3b0')]:
    p = Point(lo, la).buffer(r, 1)  # square-ish
    p = affinity.rotate(p, 45)
    feats.append({'type': 'Feature', 'properties': {'h': h, 'c': col, 'lm': name}, 'geometry': mapping(p)})
    if name.startswith('One'):
        feats.append({'type': 'Feature', 'properties': {'h': 541, 'b': 417, 'c': '#f4f1ff', 'lm': name}, 'geometry': mapping(Point(lo, la).buffer(0.00005, 4))})
print('lots', n)

def fc(geoms_props):
    return {'type': 'FeatureCollection', 'features': [{'type': 'Feature', 'properties': p, 'geometry': mapping(g)} for g, p in geoms_props]}
def rnd(o):
    if isinstance(o, float): return round(o, 5)
    if isinstance(o, (list, tuple)): return [rnd(x) for x in o]
    if isinstance(o, dict): return {k: rnd(v) for k, v in o.items()}
    return o

core = {
    'parks': rnd(fc([(g, {'name': k}) for k, g in parks.items()])),
    'grid': {'cx': list(cx), 'cy': list(cy), 'av': AV, 'smin': 14, 'smax': 110},
    'broadway': rnd(mapping(bway)),
    'manhattan': rnd(mapping(manh.simplify(0.0002))),
}
city = {
    'land': rnd(fc([(nyc_s, {'k': 'nyc'}), (nb, {'k': 'nb'})])),
    'streets': rnd(fc([(su, {'k': 'bus'}), (grid_lines, {'k': 'grid'})])),
    'buildings': {'type': 'FeatureCollection', 'features': rnd(feats)},
}
json.dump(core, open(OUT + 'base-core.json', 'w'), separators=(',', ':'))
json.dump(city, open(OUT + 'city-model.json', 'w'), separators=(',', ':'))
for f in ('base-core.json', 'city-model.json'): print(f, os.path.getsize(OUT + f) // 1000, 'KB')
