/* Trip router: walking on the Manhattan grid, MTA subway (scheduled GTFS for
   Dec 20-22 2026), Staten Island Ferry, and taxi estimates. No network calls. */
(function (root) {
  const WALK = 76;            // metres per minute, holiday crowds
  const DATES = ['20261220', '20261221', '20261222'];
  const R = 6371000, rad = Math.PI / 180;
  const hav = (a, b) => {
    const dLat = (b[1] - a[1]) * rad, dLng = (b[0] - a[0]) * rad;
    const s = Math.sin(dLat / 2) ** 2 + Math.cos(a[1] * rad) * Math.cos(b[1] * rad) * Math.sin(dLng / 2) ** 2;
    return 2 * R * Math.asin(Math.sqrt(s));
  };

  class Heap {
    constructor() { this.a = []; }
    push(k, v) { const a = this.a; a.push([k, v]); let i = a.length - 1;
      while (i) { const p = (i - 1) >> 1; if (a[p][0] <= a[i][0]) break; [a[p], a[i]] = [a[i], a[p]]; i = p; } }
    pop() { const a = this.a, top = a[0], last = a.pop();
      if (a.length) { a[0] = last; let i = 0; for (;;) { const l = 2 * i + 1, r = l + 1; let m = i;
        if (l < a.length && a[l][0] < a[m][0]) m = l; if (r < a.length && a[r][0] < a[m][0]) m = r;
        if (m === i) break; [a[m], a[i]] = [a[i], a[m]]; i = m; } }
      return top; }
    get size() { return this.a.length; }
  }

  function Router(sub, base) {
    this.sub = sub; this.base = base;
    const g = base.grid; this.g = g;
    const det = g.cx[1] * g.cy[2] - g.cx[2] * g.cy[1];
    this.inv = [g.cy[2] / det, -g.cx[2] / det, -g.cy[1] / det, g.cx[1] / det];
    this.avs = Object.values(g.av).sort((a, b) => a - b);
    this.manh = base.manhattan;
    // stations incl. ferry terminals
    this.st = Object.assign({}, sub.stations, {
      SIF_W: ['Whitehall Terminal', -74.01300, 40.70130], SIF_S: ['St. George Terminal', -74.07360, 40.64370] });
    this.stIds = Object.keys(this.st);
    this.routes = Object.assign({}, sub.routes, { SIF: { color: '#ff8a3d', text: '#111111', name: 'Staten Island Ferry' } });
    // transfers (symmetric)
    this.tr = {};
    for (const [a, b, t] of sub.transfers) { (this.tr[a] = this.tr[a] || []).push([b, t]); (this.tr[b] = this.tr[b] || []).push([a, t]); }
    // per-date, per-bucket adjacency
    this.adj = {};
    for (const d of DATES) {
      const gr = sub.graph[d]; const A = [{}, {}, {}];
      for (const [bi, r, a, b, t] of gr.edges) { const m = A[bi]; (m[r + '|' + a] = m[r + '|' + a] || []).push([r + '|' + b, t]); }
      for (const m of A) { m['SIF|SIF_W'] = [['SIF|SIF_S', 25]]; m['SIF|SIF_S'] = [['SIF|SIF_W', 25]]; }
      const hw = Object.assign({}, gr.headway);
      for (let bi = 0; bi < 3; bi++) { hw[bi + '|SIF|SIF_W'] = 30; hw[bi + '|SIF|SIF_S'] = 30; }
      // routes serving each station per bucket
      const serve = [{}, {}, {}];
      for (const k in hw) { const [bi, r, s] = k.split('|'); (serve[+bi][s] = serve[+bi][s] || []).push(r); }
      this.adj[d] = { A, hw, serve };
    }
    this.shapesByRoute = {};
    for (const [id, pts] of Object.entries(sub.shapes)) { const r = sub.shapeRoute[id]; (this.shapesByRoute[r] = this.shapesByRoute[r] || []).push(pts); }
    this.shapesByRoute.SIF = [[[-74.0130, 40.7013], [-74.0215, 40.6930], [-74.0450, 40.6740], [-74.0640, 40.6540], [-74.0736, 40.6437]]];
    this.cache = new Map();
  }

  // ---- grid helpers
  Router.prototype.toGrid = function (p) {
    const g = this.g, dx = p[0] - g.cx[0], dy = p[1] - g.cy[0], i = this.inv;
    return [i[0] * dx + i[1] * dy, i[2] * dx + i[3] * dy];
  };
  Router.prototype.fromGrid = function (x, s) {
    const g = this.g; return [g.cx[0] + g.cx[1] * x + g.cx[2] * s, g.cy[0] + g.cy[1] * x + g.cy[2] * s];
  };
  function inPoly(pt, poly) {
    const rings = poly.type === 'Polygon' ? [poly.coordinates] : poly.coordinates;
    for (const p of rings) { let c = false; const r = p[0];
      for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
        if ((r[i][1] > pt[1]) !== (r[j][1] > pt[1]) && pt[0] < (r[j][0] - r[i][0]) * (pt[1] - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) c = !c; }
      if (c) return true; }
    return false;
  }
  Router.prototype.onGrid = function (p) {
    const [x, s] = this.toGrid(p);
    return s > 13.6 && s < 110 && x < this.g.av['12'] + 300 && x > this.g.av.york - 600 && inPoly(p, this.manh);
  };

  // walking path + distance
  Router.prototype.walk = function (a, b) {
    if (this.onGrid(a) && this.onGrid(b)) {
      const [x0, s0] = this.toGrid(a), [x1, s1] = this.toGrid(b);
      if (Math.abs(s1 - s0) < 0.6 || Math.abs(x1 - x0) < 250) {
        const d = hav(a, b) * 1.05; return { d, path: [a, b] };
      }
      const r0 = Math.round(s0), r1 = Math.round(s1);
      // avenue between, nearest to the destination column
      let av = this.avs.reduce((m, v) => Math.abs(v - x1) < Math.abs(m - x1) ? v : m, this.avs[0]);
      if (r0 < 59 || r1 < 59) { /* York Ave only exists from 59th */ if (av === this.g.av.york) av = this.g.av['1']; }
      const pts = [a, this.fromGrid(x0, r0), this.fromGrid(av, r0), this.fromGrid(av, r1), this.fromGrid(x1, r1), b];
      const path = pts.filter((p, i) => !i || hav(p, pts[i - 1]) > 3);
      let d = 0; for (let i = 1; i < path.length; i++) d += hav(path[i - 1], path[i]);
      return { d, path };
    }
    const d = hav(a, b);
    return { d: d * 1.28, path: [a, b] };
  };

  // ---- shape slicing for a ride between two stations
  function proj(p, line) {
    let best = [Infinity, 0, 0];
    for (let i = 0; i < line.length - 1; i++) {
      const a = line[i], b = line[i + 1], kx = Math.cos(p[1] * rad);
      const ax = (b[0] - a[0]) * kx, ay = b[1] - a[1], px = (p[0] - a[0]) * kx, py = p[1] - a[1];
      const L = ax * ax + ay * ay; let t = L ? (px * ax + py * ay) / L : 0; t = Math.max(0, Math.min(1, t));
      const dx = px - ax * t, dy = py - ay * t, d = dx * dx + dy * dy;
      if (d < best[0]) best = [d, i, t];
    }
    return best;
  }
  Router.prototype.ridePath = function (route, stations) {
    const pa = this.st[stations[0]].slice(1), pb = this.st[stations[stations.length - 1]].slice(1);
    let best = null;
    for (const line of this.shapesByRoute[route] || []) {
      const A = proj(pa, line), B = proj(pb, line); const err = A[0] + B[0];
      if (!best || err < best.err) best = { err, line, A, B };
    }
    if (!best || best.err > 2e-7) return stations.map(s => this.st[s].slice(1));
    let { line, A, B } = best; const pt = (pr) => { const a = line[pr[1]], b = line[pr[1] + 1]; return [a[0] + (b[0] - a[0]) * pr[2], a[1] + (b[1] - a[1]) * pr[2]]; };
    const fwd = A[1] + A[2] <= B[1] + B[2];
    const out = [pt(A)];
    if (fwd) for (let i = A[1] + 1; i <= B[1]; i++) out.push(line[i]);
    else for (let i = A[1]; i > B[1]; i--) out.push(line[i]);
    out.push(pt(B));
    return out;
  };

  const bucketOf = (min) => min < 12 * 60 ? 0 : min < 19 * 60 ? 1 : 2;

  // ---- subway/ferry routing
  Router.prototype.transit = function (a, b, day, t0) {
    const date = DATES[day] || DATES[0], bi = bucketOf(t0);
    const { A, hw, serve } = this.adj[date];
    const adj = A[bi], srv = serve[bi];
    const dist = new Map(), prev = new Map(), H = new Heap();
    const near = (p, max) => {
      const out = [];
      for (const id of this.stIds) { const s = this.st[id]; const d0 = hav(p, [s[1], s[2]]); if (d0 < max) out.push([id, d0]); }
      return out.sort((x, y) => x[1] - y[1]).slice(0, 14);
    };
    const origins = near(a, 1300), dests = new Map(near(b, 1300).map(([id, d0]) => [id, this.walk([this.st[id][1], this.st[id][2]], b)]));
    for (const [id] of origins) {
      const w = this.walk(a, [this.st[id][1], this.st[id][2]]); const t = w.d / WALK + 1;
      if (t < (dist.get(id) ?? Infinity)) { dist.set(id, t); prev.set(id, ['walkin', null, w]); H.push(t, id); }
    }
    let best = null;
    while (H.size) {
      const [t, n] = H.pop();
      if (t > (dist.get(n) ?? Infinity)) continue;
      if (best && t > best.t) break;
      const bar = n.indexOf('|');
      if (bar < 0) { // station node
        if (dests.has(n)) { const w = dests.get(n); const tt = t + w.d / WALK + 1; if (!best || tt < best.t) best = { t: tt, n, w }; }
        for (const r of srv[n] || []) {
          const k = r + '|' + n; const wait = (hw[bi + '|' + k] || 10) / 2 + 1;
          const nt = t + wait; if (nt < (dist.get(k) ?? Infinity)) { dist.set(k, nt); prev.set(k, ['board', n, wait]); H.push(nt, k); }
        }
        for (const [m, tt] of this.tr[n] || []) {
          const nt = t + tt; if (nt < (dist.get(m) ?? Infinity)) { dist.set(m, nt); prev.set(m, ['xfer', n, tt]); H.push(nt, m); }
        }
      } else {
        const s = n.slice(bar + 1);
        const alight = t + 0.5; if (alight < (dist.get(s) ?? Infinity)) { dist.set(s, alight); prev.set(s, ['alight', n]); H.push(alight, s); }
        for (const [m, rt] of adj[n] || []) {
          const nt = t + rt; if (nt < (dist.get(m) ?? Infinity)) { dist.set(m, nt); prev.set(m, ['ride', n, rt]); H.push(nt, m); }
        }
      }
    }
    if (!best) return null;
    // rebuild
    const chain = []; let n = best.n;
    while (n) { const p = prev.get(n); chain.push([n, p]); n = p[1]; }
    chain.reverse();
    const legs = [];
    let ride = null;
    for (const [node, p] of chain) {
      const [kind, from, val] = p;
      if (kind === 'walkin') { legs.push({ mode: 'walk', min: val.d / WALK, m: val.d, path: [a, ...val.path.slice(1)], to: this.st[node][0] }); }
      else if (kind === 'board') { const r = node.split('|')[0]; ride = { mode: r === 'SIF' ? 'ferry' : 'subway', route: r, stations: [from], wait: val, min: 0 }; }
      else if (kind === 'ride') { ride.stations.push(node.split('|')[1]); ride.min += val; }
      else if (kind === 'alight') { ride.from = this.st[ride.stations[0]][0]; ride.to = this.st[ride.stations[ride.stations.length - 1]][0];
        ride.stops = ride.stations.length - 1; ride.path = this.ridePath(ride.route, ride.stations); legs.push(ride); ride = null; }
      else if (kind === 'xfer') { legs.push({ mode: 'transfer', min: val, from: this.st[from][0], to: this.st[node][0], path: [[this.st[from][1], this.st[from][2]], [this.st[node][1], this.st[node][2]]] }); }
    }
    legs.push({ mode: 'walk', min: best.w.d / WALK, m: best.w.d, path: [...best.w.path.slice(0, -1), b], to: 'destination' });
    return { legs: legs.filter(l => l.mode !== 'walk' || l.m > 15 || legs.length === 1) };
  };

  // simulate a leg list from time t0 (exact ferry waits), return total minutes
  Router.prototype.timeLegs = function (legs, t0) {
    let t = t0;
    for (const l of legs) {
      if (l.mode === 'ferry') { const w = (30 - (Math.ceil(t) % 30)) % 30; l.wait = w; l.dep = t + w; t = t + w + l.min; }
      else if (l.mode === 'subway') { l.dep = t + l.wait; t += l.wait + l.min; }
      else { l.dep = t; t += l.min + (l.mode === 'walk' ? 0 : 0); }
      l.arr = t;
    }
    return t - t0;
  };

  Router.prototype.route = function (a, b, day, t0, mode) {
    a = [+a[0], +a[1]]; b = [+b[0], +b[1]];
    const key = [a, b, day, bucketOf(t0), mode].join(',');
    let res = this.cache.get(key);
    if (!res) {
      const w = this.walk(a, b);
      const walk = { legs: [{ mode: 'walk', min: w.d / WALK, m: w.d, path: w.path }] };
      if (w.d < 20) res = { legs: [] };
      else if (mode === 'walk') res = walk;
      else if (mode === 'taxi') { const d = hav(a, b) * 1.35; res = { legs: [{ mode: 'taxi', min: 6 + d / 1000 / 16 * 60, m: d, path: [a, b] }] }; }
      else {
        const tr = mode === 'walk' ? null : this.transit(a, b, day, t0);
        if (tr) this.timeLegs(tr.legs, t0);
        const tTr = tr ? tr.legs.reduce((s, l) => s + (l.wait || 0) + l.min, 0) : Infinity;
        const tW = walk.legs[0].min;
        const hasRide = tr && tr.legs.some(l => l.mode === 'subway' || l.mode === 'ferry');
        if (mode === 'transit' && hasRide) res = tr;
        else res = (hasRide && (tTr < tW - 4) && tW > 13) || (hasRide && tW > 60) ? tr : walk;
      }
      this.cache.set(key, res);
    }
    // deep copy legs and re-time from t0
    const legs = res.legs.map(l => Object.assign({}, l));
    const total = this.timeLegs(legs, t0);
    return { legs, min: total, dist: legs.reduce((s, l) => s + (l.m || pathLen(l.path)), 0) };
  };
  function pathLen(p) { let d = 0; for (let i = 1; i < (p || []).length; i++) d += hav(p[i - 1], p[i]); return d; }
  Router.prototype.pathLen = pathLen;
  Router.prototype.hav = hav;
  root.TripRouter = Router;
})(typeof window !== 'undefined' ? window : globalThis);
