{
/* ================= state ================= */
const DAYS = [
  { date: 'Sunday, December 20', short: 'Sun 20', title: 'Brooklyn, Midtown, Queens and the big Christmas sights', d: 20 },
  { date: 'Monday, December 21', short: 'Mon 21', title: 'Tram, harbor, downtown, the Village and Dyker Heights', d: 21 },
  { date: 'Tuesday, December 22', short: 'Tue 22', title: 'Central Park, the Bronx, and the Empire State Building at dusk', d: 22 },
];
const S = { stops: [], photos: [], ideas: [], day: 0, sel: null, sched: [[], [], []], mode: 'local', db: null, assets: null, sample: null, titles: DAYS.map(d => d.title) };
let map, R, BASE, SUB;
const $ = (s, el = document) => el.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const hm = s => { if (!s) return null; const [h, m] = String(s).split(':'); return +h * 60 + +m; };
const fmt = m => { m = Math.round(m); let h = Math.floor(m / 60) % 24; const mm = String(m % 60).padStart(2, '0'); const ap = h >= 12 ? 'pm' : 'am'; h = h % 12 || 12; return h + ':' + mm + ap; };
const km = m => (m / 1000).toFixed(1);
const uid = () => Math.random().toString(36).slice(2, 10);
const toast = (t, ms = 2600) => { const el = $('#toast'); el.textContent = t; el.style.display = 'block'; clearTimeout(toast.t); toast.t = setTimeout(() => el.style.display = 'none', ms); };

/* ================= icons ================= */
const P = {
  train: '<rect x="5" y="3" width="14" height="14" rx="3"/><path d="M5 11h14M8 21l2-4M16 21l-2-4"/><circle cx="9" cy="14" r=".8"/><circle cx="15" cy="14" r=".8"/>',
  hotel: '<path d="M3 20V6M3 14h18v6M21 14v-3a3 3 0 0 0-3-3h-7v6"/><circle cx="7" cy="11" r="2"/>',
  market: '<path d="M4 10h16l-1.5-5h-13zM5 10v10h14V10M9 20v-5h6v5"/><path d="M4 10c0 1.5 1.3 2.5 2.7 2.5S9.3 11.5 9.3 10M9.3 10c0 1.5 1.2 2.5 2.7 2.5s2.7-1 2.7-2.5M14.7 10c0 1.5 1.2 2.5 2.6 2.5S20 11.5 20 10"/>',
  tree: '<path d="M12 2l5 7h-3l4 6h-4l3 4H7l3-4H6l4-6H7z"/><path d="M12 19v3"/>',
  landmark: '<path d="M3 21h18M5 21V10M9.5 21V10M14.5 21V10M19 21V10M2 10l10-6 10 6z"/>',
  food: '<path d="M7 2v8a2 2 0 0 0 2 2v10M11 2v8M7 6h4M17 2c-2 0-3 3-3 6s1 4 3 4v10"/>',
  ferry: '<path d="M3 17l2 4h14l2-4zM6 17V9h12v8M9 9V5h6v4"/><path d="M2 21c2 0 2-1 4-1s2 1 4 1 2-1 4-1 2 1 4 1 2-1 4-1"/>',
  lights: '<path d="M2 6c5 4 15 4 20 0"/><path d="M6 8.5v2M12 10v2M18 8.5v2"/><ellipse cx="6" cy="13" rx="1.6" ry="2.4"/><ellipse cx="12" cy="14.5" rx="1.6" ry="2.4"/><ellipse cx="18" cy="13" rx="1.6" ry="2.4"/>',
  park: '<circle cx="12" cy="9" r="6"/><path d="M12 15v7M8 22h8"/>',
  view: '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  rest: '<path d="M20 15A8 8 0 1 1 9 4a7 7 0 0 0 11 11z"/>',
  walk: '<circle cx="13" cy="4" r="2"/><path d="M10 22l2-7-3-3 1-5 4 3 3 1M9 12l-2 3"/>',
  edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/>',
  pin: '<path d="M12 22s7-7 7-12a7 7 0 0 0-14 0c0 5 7 12 7 12z"/><circle cx="12" cy="10" r="2.5"/>',
  taxi: '<path d="M5 17h14v-5l-2-5H7l-2 5zM5 12h14"/><circle cx="8" cy="17" r="1.6"/><circle cx="16" cy="17" r="1.6"/>',
};
const icon = (k, cls = 'ico') => `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${P[k] || P.pin}</svg>`;

const KINDS = ['landmark', 'market', 'tree', 'lights', 'food', 'view', 'park', 'ferry', 'hotel', 'train', 'rest'];

/* ================= loading ================= */
async function getJSON(url, part, of, opts) {
  const res = await fetch(url, opts); if (!res.ok) throw new Error(url + ' ' + res.status);
  const rd = res.body && res.body.getReader ? res.body.getReader() : null;
  if (!rd) return res.json();
  const chunks = []; let n = 0;
  for (;;) { const { done, value } = await rd.read(); if (done) break; chunks.push(value); n += value.length;
    $('#loadMsg').textContent = 'Loading ' + part + ' · ' + (n / 1e6).toFixed(1) + ' MB'; $('#loadBar').style.width = Math.min(100, (of + n / 2.5e6 * .3) * 100) + '%'; }
  const all = new Uint8Array(n); let o = 0; for (const c of chunks) { all.set(c, o); o += c.length; }
  return JSON.parse(new TextDecoder().decode(all));
}

/* ================= storage ================= */
// 'api' = synced through this site's /api (Supabase). 'local' = this browser only.
const LS = 'nycxmas2026.v1', CODE = 'nycxmas2026.code';
const local = {
  read() { try { return JSON.parse(localStorage.getItem(LS) || 'null'); } catch (e) { return null; } },
  write() { if (S.mode === 'api') return; try { localStorage.setItem(LS, JSON.stringify({ stops: S.stops, photos: S.photos.filter(p => p.idb), titles: S.titles })); } catch (e) {} },
};
const idb = {
  db: null,
  open() { return this.db || (this.db = new Promise((ok, no) => { try { const r = indexedDB.open('nycxmas-photos', 1); r.onupgradeneeded = () => r.result.createObjectStore('p'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); } catch (e) { no(e); } })); },
  async put(k, v) { const d = await this.open(); return new Promise((ok, no) => { const t = d.transaction('p', 'readwrite'); t.objectStore('p').put(v, k); t.oncomplete = ok; t.onerror = () => no(t.error); }); },
  async get(k) { const d = await this.open(); return new Promise((ok, no) => { const r = d.transaction('p').objectStore('p').get(k); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); }); },
};
const code = () => { try { return localStorage.getItem(CODE) || ''; } catch (e) { return ''; } };
async function api(method, path, body) {
  for (let attempt = 0; attempt < 2; attempt++) {
    const res = await fetch('/api/' + path, { method, headers: { 'content-type': 'application/json', 'x-trip-code': code() }, body: body ? JSON.stringify(body) : undefined });
    if (res.status === 401 && attempt === 0) { if (!(await askCode())) throw new Error('A passcode is needed to make changes'); continue; }
    const j = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(j.error || res.statusText);
    return j;
  }
}
function askCode() {
  return new Promise(done => {
    const dlg = $('#dMore');
    dlg.innerHTML = `<form method="dialog"><div class="dh"><h3>Trip passcode</h3></div><div class="db"><p>Anyone with the link can look. To change stops or add photos, enter the passcode once on this device.</p><label for="cIn">Passcode</label><input id="cIn" type="password" autocomplete="current-password"><p class="hint" id="cErr"></p></div><div class="df"><button class="btn" value="x">Cancel</button><button class="btn gold" value="ok" id="cOk">Unlock</button></div></form>`;
    $('#cOk', dlg).onclick = async e => { e.preventDefault(); const v = $('#cIn', dlg).value;
      const r = await fetch('/api/meta', { method: 'POST', headers: { 'x-trip-code': v } });
      if (r.ok) { try { localStorage.setItem(CODE, v); } catch (er) {} dlg.close(); done(true); } else $('#cErr', dlg).textContent = 'That passcode did not work.'; };
    dlg.onclose = () => { dlg.onclose = null; if (dlg.returnValue !== 'ok') done(false); };
    dlg.returnValue = ''; dlg.showModal(); setTimeout(() => $('#cIn', dlg).focus(), 50);
  });
}
const pending = { n: 0 };
async function saveStops(list) {
  if (S.mode !== 'api') { local.write(); return true; }
  pending.n++;
  try { await api('PUT', 'stops', { stops: list }); return true; }
  catch (e) { toast('Not saved: ' + e.message, 4000); pull(); return false; }
  finally { pending.n--; }
}
const saveStop = s => saveStops([s]);
async function delStop(id) {
  if (S.mode !== 'api') { local.write(); return; }
  pending.n++; try { await api('DELETE', 'stops', { ids: [id] }); } catch (e) { toast('Not deleted: ' + e.message); pull(); } finally { pending.n--; }
}
async function pull() {
  if (S.mode !== 'api' || pending.n || document.querySelector('dialog[open]')) return;
  try {
    const [st, ph] = await Promise.all([api('GET', 'stops'), api('GET', 'photos')]);
    // an edit may have started while this was in flight; don't replace the objects it holds
    if (pending.n || document.querySelector('dialog[open]')) return;
    const sig = JSON.stringify([st.stops, ph.photos]);
    if (sig === S.sig) return; S.sig = sig;
    S.stops = st.stops; S.photos = ph.photos.concat(S.photos.filter(p => p.idb));
    recompute(); render();
  } catch (e) {}
}
async function connect() {
  // Is this site's API (Supabase) configured? If not, stay in browser-only mode.
  let st;
  try { const r = await fetch('/api/stops'); if (!r.ok) return false; st = await r.json(); } catch (e) { return false; }
  S.mode = 'api';
  const [ph, meta] = await Promise.all([api('GET', 'photos').catch(() => ({ photos: [] })), api('GET', 'meta').catch(() => ({ meta: {} }))]);
  S.photos = ph.photos || [];
  if (Array.isArray(meta.meta && meta.meta.titles)) S.titles = meta.meta.titles;
  if (st.stops.length) S.stops = st.stops; else { S.stops = S.seedPlan.map(x => Object.assign({}, x)); setTimeout(offerSeed, 600); }
  setInterval(() => { if (document.visibilityState === 'visible') pull(); }, 20000);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') pull(); });
  return true;
}
function offerSeed() {
  const dlg = $('#dMore');
  dlg.innerHTML = `<div class="dh"><h3>Start your synced trip</h3></div><div class="db"><p>Nothing is saved for this trip yet. Save the planned 3-day itinerary so it syncs between your phone and laptop?</p></div>
  <div class="df"><button class="btn" data-x>Not now</button><button class="btn gold" data-go>Save the plan</button></div>`;
  dlg.querySelector('[data-x]').onclick = () => dlg.close();
  dlg.querySelector('[data-go]').onclick = async () => { dlg.close(); if (await saveStops(S.stops)) toast('Plan saved and syncing'); };
  dlg.showModal();
}

/* ================= schedule ================= */
const dayStops = d => S.stops.filter(s => +s.day === d).sort((a, b) => a.order - b.order);
function recompute() {
  for (let d = 0; d < 3; d++) {
    const st = dayStops(d); const out = []; let t = null;
    st.forEach((s, i) => {
      let leg = null, arr;
      if (i === 0) { arr = hm(s.fixed) ?? 9 * 60; }
      else { leg = R.route([st[i - 1].lng, st[i - 1].lat], [s.lng, s.lat], d, t, s.mode || 'auto'); arr = t + leg.min; }
      const fx = hm(s.fixed); const start = fx != null ? Math.max(arr, fx) : arr;
      const late = fx != null && i > 0 && arr > fx + 2 ? Math.round(arr - fx) : 0;
      out.push({ s, leg, arr, start, end: start + (+s.dur || 0), late, wait: start - arr });
      t = start + (+s.dur || 0);
    });
    S.sched[d] = out;
  }
}

/* ================= render list ================= */
function bullet(r) {
  const c = R.routes[r] || { color: '#888', text: '#fff' };
  return `<span class="bul" style="background:${c.color};color:${c.text}">${r === 'SIF' ? icon('ferry') : esc(r.replace('X', ''))}</span>`;
}
function legHTML(leg) {
  if (!leg || !leg.legs.length) return '';
  const parts = leg.legs.map(l => {
    if (l.mode === 'walk') return `<span class="chip walk">${icon('walk')}${Math.max(1, Math.round(l.min))} min</span>`;
    if (l.mode === 'taxi') return `<span class="chip walk">${icon('taxi')}taxi ~${Math.round(l.min)} min</span>`;
    if (l.mode === 'transfer') return `<span class="chip walk">transfer</span>`;
    const al = live.alertsFor(l, S.day);
    return `<span class="chip" title="${esc(l.from)} to ${esc(l.to)}">${bullet(l.route)}${esc(l.from)} → ${esc(l.to)} · ${Math.round(l.min)} min</span>` + (al.length ? `<span class="chip alert">${al.length} MTA alert${al.length > 1 ? 's' : ''}</span>` : '') + (l.mode === 'subway' ? live.chip(l) : '');
  }).join('');
  const rides = leg.legs.filter(l => l.mode === 'subway' || l.mode === 'ferry');
  const extra = rides.length ? ` <span>leave ${fmt(rides[0].dep)}</span>` : '';
  return parts + `<span>${Math.round(leg.min)} min total${extra}</span>`;
}
function render() {
  if (!R) return;
  const d = S.day, sc = S.sched[d] || [];
  document.querySelectorAll('#days button').forEach(b => b.setAttribute('aria-pressed', +b.dataset.d === d));
  $('#dTitle').textContent = S.titles[d] || DAYS[d].title;
  $('#dWhen').textContent = DAYS[d].date + (sc.length ? ' · ' + fmt(sc[0].start) + ' to ' + fmt(sc[sc.length - 1].start) : '');
  let walkM = 0, rides = 0, dist = 0;
  for (const x of sc) if (x.leg) { dist += x.leg.dist; for (const l of x.leg.legs) { if (l.mode === 'walk') walkM += l.m || 0; if (l.mode === 'subway' || l.mode === 'ferry') rides++; } }
  $('#stats').innerHTML = [[sc.length, 'stops'], [km(walkM), 'km walked'], [rides, rides === 1 ? 'ride' : 'rides'], [S.photos.filter(p => sc.some(x => x.s.id === p.stopId)).length, 'photos']]
    .map(([v, l]) => `<div><b>${v}</b><span>${l}</span></div>`).join('');
  const list = $('#list');
  if (!sc.length) { list.innerHTML = '<div class="empty">No stops on this day yet. Use Add stop.</div>'; return; }
  list.innerHTML = sc.map((x, i) => {
    const s = x.s, ph = S.photos.filter(p => p.stopId === s.id);
    const time = (+s.dur ? fmt(x.start) + ' – ' + fmt(x.end) : fmt(x.start));
    return (x.leg ? `<div class="leg" data-leg="${i}">${legHTML(x.leg)}</div>` : '') +
      `<div class="stop k-${esc(s.kind)} ${S.sel === s.id ? 'sel' : ''}" data-id="${esc(s.id)}" tabindex="0">
        <div class="num">${i + 1}</div>
        <div><div class="t">${time}${s.fixed ? `<span class="fix">set ${fmt(hm(s.fixed))}</span>` : ''}${x.late ? `<span class="warn">${x.late} min late</span>` : ''}${x.wait > 4 && i ? `<span class="fix">${Math.round(x.wait)} min spare</span>` : ''}</div>
        <div class="nm">${esc(s.name)}</div>${s.sub ? `<div class="sb">${esc(s.sub)}</div>` : ''}
        ${s.tip ? `<div class="gtk"><i>GOOD TO KNOW</i>${esc(s.tip)}</div>` : ''}
        <div class="thumbs">${ph.map(p => `<img src="${esc(photoURL(p))}" alt="" data-ph="${esc(p.id)}">`).join('')}<button data-addph="${esc(s.id)}">+ photos</button></div></div>
        <button class="edit" data-edit="${esc(s.id)}" aria-label="Edit ${esc(s.name)}">${icon('edit')}</button>
      </div>`;
  }).join('') + `<div class="foot">Subway times come from the MTA's published schedule for these exact dates, including planned weekend work. They are not live; check the MTA app on the day.</div>`;
  hydrateThumbs();
  drawDay();
}
const blobURLs = new Map();
function photoURL(p) { if (p.url) return p.url; if (p.asset) return '/_blob/' + p.asset; return blobURLs.get(p.id) || ''; }
async function hydrateThumbs() {
  for (const p of S.photos) if (p.idb && !blobURLs.has(p.id)) {
    try { const b = await idb.get(p.id); if (b) { blobURLs.set(p.id, URL.createObjectURL(b)); document.querySelectorAll(`[data-ph="${p.id}"]`).forEach(i => i.src = blobURLs.get(p.id)); } } catch (e) {}
  }
}

/* ================= themes ================= */
// UI colours live in CSS (index.html, [data-theme]); the map's own colours live here.
const THEMES = {
  classic: { name: 'Classic', sub: 'Night purple and gold', chrome: '#0b0d1b', sw: ['#13162a', '#ffc94d', '#e3262f'],
    map: { bg: '#161a2e', park: '#12271f', water: '#04050c', roads: ['#20243b', '#252a45', '#2b3050', '#323860'], bridge: '#3a4070', bld: ['#1b1e35', '#232848', '#2d3360', '#3d4580'], bldBaked: true, bldOpacity: .94,
      label: '#8b91bd', halo: '#0b0d1b', light: '#c6caff', lightI: .28, other: '#8a8fb8', walk: '#ffc94d', glow: '#ffd36b', trail: '#ffe7a3', glowOp: .45, land: ['#171a30', '#10121f'], streets: '#2a2f4d', snow: 'rgba(255,255,255,.8)' } },
  midnight: { name: 'Midnight', sub: 'Apple Maps at night', chrome: '#000000', sw: ['#1c1c1e', '#0a84ff', '#f5f5f7'],
    map: { bg: '#1c1d21', park: '#1b2620', water: '#0d1624', roads: ['#25272c', '#2b2d33', '#34373e', '#41454e'], bridge: '#484d57', bld: ['#232428', '#2a2c31', '#33353b', '#40434a'], bldOpacity: .94,
      label: '#8e8e93', halo: '#111214', light: '#ffffff', lightI: .22, other: '#5a5a60', walk: '#0a84ff', glow: '#0a84ff', trail: '#7cc0ff', glowOp: .4, land: ['#1c1d21', '#141518'], streets: '#2c2e34', snow: 'rgba(255,255,255,.75)' } },
  daylight: { name: 'Daylight', sub: 'Google Maps, light', chrome: '#ffffff', sw: ['#ffffff', '#1a73e8', '#e8eaed'],
    map: { bg: '#eef0f3', park: '#d4ecd8', water: '#a8cdf0', roads: ['#ffffff', '#ffffff', '#ffffff', '#fde9a6'], bridge: '#ffffff', bld: ['#e4e6ea', '#dcdfe3', '#d3d6db', '#c6cad0'], bldOpacity: .9,
      label: '#5f6368', halo: '#ffffff', light: '#ffffff', lightI: .45, other: '#9aa0a6', walk: '#1a73e8', glow: '#8ab4f8', trail: '#1a73e8', glowOp: .35, land: ['#eef0f3', '#e3e6ea'], streets: '#ffffff', snow: 'rgba(120,140,170,.55)' } },
  tempo: { name: 'Tempo', sub: 'Runner: black and orange', chrome: '#0a0a0a', sw: ['#121212', '#fc4c02', '#fafafa'],
    map: { bg: '#121212', park: '#151a15', water: '#050505', roads: ['#1a1a1a', '#1f1f1f', '#272727', '#313131'], bridge: '#383838', bld: ['#161616', '#1c1c1c', '#242424', '#2e2e2e'], bldOpacity: .94,
      label: '#5c5c5c', halo: '#0a0a0a', light: '#ffffff', lightI: .2, other: '#3d3d3d', walk: '#fc4c02', glow: '#fc4c02', trail: '#ff9a6b', glowOp: .45, land: ['#121212', '#0c0c0c'], streets: '#1f1f1f', snow: 'rgba(255,255,255,.7)' } },
};
const themeName = () => document.documentElement.getAttribute('data-theme') in THEMES ? document.documentElement.getAttribute('data-theme') : 'classic';
const M = () => THEMES[themeName()].map;
async function setTheme(name) {
  if (!(name in THEMES) || name === themeName()) return;
  document.documentElement.setAttribute('data-theme', name);
  try { localStorage.setItem('nycxmas.theme', name); } catch (e) {}
  document.querySelector('meta[name=theme-color]').setAttribute('content', THEMES[name].chrome);
  if (map && !S.switching) { S.style = null; await switchStyle(prefStyle() === 'model' ? 'model' : 'real', true, true); }
}

/* ================= map ================= */
// 'real' = OpenStreetMap buildings and streets from OpenFreeMap (no key).
// 'model' = the bundled stylised city, used offline or if tiles fail.
let CITY = null;
const prefStyle = () => { try { return localStorage.getItem('nycxmas.style') || 'real'; } catch (e) { return 'real'; } };
function realStyle() {
  const P = M();
  const road = (cls, w0, w1, col) => ({ id: 'rd-' + cls.join('-'), type: 'line', source: 'omt', 'source-layer': 'transportation', filter: ['in', ['get', 'class'], ['literal', cls]], layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': col, 'line-width': ['interpolate', ['exponential', 1.6], ['zoom'], 11, w0, 17, w1] } });
  return {
    version: 8,
    glyphs: 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf',
    sources: { omt: { type: 'vector', url: 'https://tiles.openfreemap.org/planet' } },
    layers: [
      { id: 'bg', type: 'background', paint: { 'background-color': P.bg } },
      { id: 'park', type: 'fill', source: 'omt', 'source-layer': 'park', paint: { 'fill-color': P.park } },
      { id: 'grass', type: 'fill', source: 'omt', 'source-layer': 'landcover', filter: ['in', ['get', 'class'], ['literal', ['grass', 'wood']]], paint: { 'fill-color': P.park, 'fill-opacity': .8 } },
      { id: 'water', type: 'fill', source: 'omt', 'source-layer': 'water', paint: { 'fill-color': P.water } },
      road(['service', 'track', 'path'], .2, 1.2, P.roads[0]),
      road(['minor'], .3, 4, P.roads[1]),
      road(['secondary', 'tertiary'], .5, 7, P.roads[2]),
      road(['primary', 'trunk', 'motorway'], .7, 9, P.roads[3]),
      { id: 'bridge', type: 'line', source: 'omt', 'source-layer': 'transportation', filter: ['==', ['get', 'brunnel'], 'bridge'], paint: { 'line-color': P.bridge, 'line-width': ['interpolate', ['linear'], ['zoom'], 11, 1, 17, 8] } },
    ],
  };
}
function addRealTop() {
  const P = M();
  map.addLayer({ id: 'bld', type: 'fill-extrusion', source: 'omt', 'source-layer': 'building', minzoom: 12.5,
    paint: { 'fill-extrusion-color': ['interpolate', ['linear'], ['coalesce', ['get', 'render_height'], 10], 0, P.bld[0], 60, P.bld[1], 180, P.bld[2], 350, P.bld[3]],
      'fill-extrusion-height': ['coalesce', ['get', 'render_height'], 10], 'fill-extrusion-base': ['coalesce', ['get', 'render_min_height'], 0], 'fill-extrusion-opacity': P.bldOpacity, 'fill-extrusion-vertical-gradient': true } });
  map.addLayer({ id: 'hood', type: 'symbol', source: 'omt', 'source-layer': 'place', minzoom: 11, maxzoom: 15.5, filter: ['in', ['get', 'class'], ['literal', ['suburb', 'neighbourhood', 'quarter']]],
    layout: { 'text-field': ['get', 'name:en'], 'text-font': ['Noto Sans Regular'], 'text-size': 12, 'text-transform': 'uppercase', 'text-letter-spacing': .08 },
    paint: { 'text-color': P.label, 'text-halo-color': P.halo, 'text-halo-width': 1.4 } });
}
async function initMap(mode) {
  S.style = mode; const P = M();
  if (mode === 'model' && !CITY) CITY = await getJSON('data/city-model.json', 'the city model', .2);
  const attrib = mode === 'real'
    ? '<a href="https://openfreemap.org" target="_blank" rel="noopener">OpenFreeMap</a> <a href="https://www.openmaptiles.org/" target="_blank" rel="noopener">© OpenMapTiles</a> Data from <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> · Subway: MTA'
    : 'Subway: MTA static GTFS · Land: NYC Open Data, US Census · Buildings are a stylised model on the real street grid';
  map = new maplibregl.Map({
    container: 'map', attributionControl: false,
    style: mode === 'real' ? realStyle() : { version: 8, sources: {}, layers: [{ id: 'bg', type: 'background', paint: { 'background-color': P.water } }] },
    center: [-73.985, 40.748], zoom: 13.2, pitch: 55, bearing: 29, maxPitch: 75, antialias: true,
  });
  map.addControl(new maplibregl.AttributionControl({ compact: true, customAttribution: attrib }));
  if (mode === 'real') {
    // fall back to the bundled city if the tile service can't be reached
    let fails = 0;
    map.on('error', e => { if (e.sourceId === 'omt' && !S.tilesOk && ++fails >= 3) { S.tilesOk = false; switchStyle('model', true); } });
    map.on('data', e => { if (e.sourceId === 'omt' && e.tile) S.tilesOk = true; });
  }
  return new Promise((ok, no) => {
  let loaded = false;
  if (mode === 'real') {
    // if the tile service can't be reached the style never finishes loading
    const bail = () => { if (!loaded) { loaded = true; map.remove(); no(new Error('tiles')); } };
    map.once('error', bail); setTimeout(bail, 10000);
  }
  map.on('load', () => {
    if (loaded) return; loaded = true;
    map.setLight({ anchor: 'map', color: P.light, intensity: P.lightI, position: [1.4, 200, 35] });
    if (mode === 'model') {
      map.addSource('land', { type: 'geojson', data: CITY.land });
      map.addLayer({ id: 'land', type: 'fill', source: 'land', paint: { 'fill-color': ['match', ['get', 'k'], 'nyc', P.land[0], P.land[1]] } });
      map.addSource('parks', { type: 'geojson', data: BASE.parks });
      map.addLayer({ id: 'parks', type: 'fill', source: 'parks', paint: { 'fill-color': P.park } });
      map.addSource('streets', { type: 'geojson', data: CITY.streets });
      map.addLayer({ id: 'streets', type: 'line', source: 'streets', paint: { 'line-color': P.streets, 'line-width': ['interpolate', ['linear'], ['zoom'], 12, .4, 16, 2.2] } });
    }
    const net = { type: 'FeatureCollection', features: Object.entries(SUB.shapes).map(([id, c]) => ({ type: 'Feature', properties: { c: (R.routes[SUB.shapeRoute[id]] || {}).color || '#888' }, geometry: { type: 'LineString', coordinates: c } })) };
    map.addSource('net', { type: 'geojson', data: net });
    map.addLayer({ id: 'net', type: 'line', source: 'net', paint: { 'line-color': ['get', 'c'], 'line-width': ['interpolate', ['linear'], ['zoom'], 11, .6, 16, 2.4], 'line-opacity': .28 } });
    map.addSource('other', { type: 'geojson', data: fc([]) });
    map.addLayer({ id: 'other', type: 'line', source: 'other', paint: { 'line-color': P.other, 'line-width': 1.6, 'line-opacity': .35, 'line-dasharray': [2, 2] } });
    map.addSource('legs', { type: 'geojson', data: fc([]) });
    map.addLayer({ id: 'glow', type: 'line', source: 'legs', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': ['get', 'c'], 'line-width': ['interpolate', ['linear'], ['zoom'], 11, 6, 16, 18], 'line-blur': 9, 'line-opacity': P.glowOp } });
    map.addLayer({ id: 'ride', type: 'line', source: 'legs', filter: ['!=', ['get', 'm'], 'walk'], layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': ['get', 'c'], 'line-width': ['interpolate', ['linear'], ['zoom'], 11, 2.5, 16, 6] } });
    map.addLayer({ id: 'walkl', type: 'line', source: 'legs', filter: ['==', ['get', 'm'], 'walk'], layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': P.walk, 'line-width': ['interpolate', ['linear'], ['zoom'], 11, 2, 16, 4.5], 'line-dasharray': [1.2, 1.4] } });
    map.addSource('trail', { type: 'geojson', data: fc([]) });
    map.addLayer({ id: 'trailg', type: 'line', source: 'trail', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': P.glow, 'line-width': 16, 'line-blur': 10, 'line-opacity': .7 } });
    map.addLayer({ id: 'trail', type: 'line', source: 'trail', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': P.trail, 'line-width': 5 } });
    if (mode === 'real') addRealTop();
    else {
      map.addSource('bld', { type: 'geojson', data: CITY.buildings });
      map.addLayer({ id: 'bld', type: 'fill-extrusion', source: 'bld', paint: { 'fill-extrusion-color': P.bldBaked ? ['get', 'c'] : ['interpolate', ['linear'], ['get', 'h'], 0, P.bld[0], 60, P.bld[1], 180, P.bld[2], 350, P.bld[3]], 'fill-extrusion-height': ['get', 'h'], 'fill-extrusion-base': ['coalesce', ['get', 'b'], 0], 'fill-extrusion-opacity': P.bldOpacity, 'fill-extrusion-vertical-gradient': true } });
    }
    if ($('#b3d').getAttribute('aria-pressed') !== 'true') map.setLayoutProperty('bld', 'visibility', 'none');
    if ($('#bNet').getAttribute('aria-pressed') !== 'true') map.setLayoutProperty('net', 'visibility', 'none');
    map.on('click', e => { if (S.pinMode) { S.pinMode(e.lngLat); S.pinMode = null; map.getCanvas().style.cursor = ''; } });
    ok();
  });
  });
}
async function initMapSafe(mode) {
  try { await initMap(mode); }
  catch (e) { if (mode !== 'real') throw e; await initMap('model'); toast("Couldn't load the street map, so this is the built-in city model", 4000); }
}
async function switchStyle(mode, auto, quiet) {
  if (S.switching || S.style === mode) return; S.switching = true;
  try { if (!auto) localStorage.setItem('nycxmas.style', mode); } catch (e) {}
  const cam = map ? { center: map.getCenter(), zoom: map.getZoom(), pitch: map.getPitch(), bearing: map.getBearing() } : null;
  markers.forEach(m => m.remove()); phMarkers.forEach(m => m.remove()); markers = []; phMarkers = [];
  if (map) map.remove();
  S.tilesOk = false;
  await initMapSafe(mode);
  if (cam) map.jumpTo(cam);
  drawDay(); S.switching = false;
  $('#bStyle').setAttribute('aria-pressed', mode === 'real');
  if (auto && !quiet && S.style === 'model') toast("Couldn't load the street map, so this is the built-in city model", 4000);
}
const fc = f => ({ type: 'FeatureCollection', features: f });
const legColor = l => l.mode === 'walk' ? M().walk : l.mode === 'taxi' ? '#f7b500' : (R.routes[l.route] || {}).color || M().walk;
function dayFeatures(d) {
  const f = [];
  for (const x of S.sched[d] || []) if (x.leg) for (const l of x.leg.legs) {
    if (l.mode === 'transfer' || !l.path || l.path.length < 2) continue;
    f.push({ type: 'Feature', properties: { m: l.mode === 'walk' || l.mode === 'taxi' ? 'walk' : 'ride', c: legColor(l) }, geometry: { type: 'LineString', coordinates: l.path } });
  }
  return f;
}
let markers = [];
function drawDay(fit) {
  if (!map || !map.getSource('legs')) return;
  map.getSource('legs').setData(fc(dayFeatures(S.day)));
  map.getSource('other').setData(fc([0, 1, 2].filter(d => d !== S.day).flatMap(dayFeatures)));
  markers.forEach(m => m.remove()); markers = [];
  const sc = S.sched[S.day] || [];
  const seen = new Map();
  sc.forEach((x, i) => {
    const s = x.s; const key = s.lat.toFixed(4) + s.lng.toFixed(4);
    const el = document.createElement('div'); el.className = 'mk' + (S.sel === s.id ? ' sel' : '');
    const n = seen.get(key) || 0; seen.set(key, n + 1);
    el.innerHTML = `<div class="pin ${esc(s.kind)} ${S.sel === s.id ? 'sel' : ''} ${n ? 'dim' : ''}"><b>${i + 1}</b></div><div class="plab">${esc(s.name)}</div>`;
    el.onclick = ev => { ev.stopPropagation(); select(s.id, true); };
    markers.push(new maplibregl.Marker({ element: el, anchor: 'bottom-left', offset: [-4 + n * 14, 4 - n * 6] }).setLngLat([s.lng, s.lat]).addTo(map));
  });
  drawPhotos();
  if (fit) overview();
}
let phMarkers = [];
function drawPhotos() {
  if (!map) return;
  phMarkers.forEach(m => m.remove()); phMarkers = [];
  const sc = S.sched[S.day] || [];
  for (const x of sc) {
    const ph = S.photos.filter(p => p.stopId === x.s.id);
    ph.forEach((p, k) => {
      let ll = [x.s.lng, x.s.lat];
      if (p.lat && p.lng && R.hav([p.lng, p.lat], ll) < 500) ll = [p.lng, p.lat];
      else { const a = (k / Math.max(ph.length, 1)) * Math.PI * 2 + .6; ll = [ll[0] + Math.cos(a) * 0.00035, ll[1] + Math.sin(a) * 0.00027]; }
      const el = document.createElement('div'); el.className = 'ph';
      const img = document.createElement('img'); img.src = photoURL(p); img.alt = ''; img.dataset.ph = p.id; el.appendChild(img);
      el.onclick = ev => { ev.stopPropagation(); lightbox(x.s.id, p.id); };
      phMarkers.push(new maplibregl.Marker({ element: el }).setLngLat(ll).addTo(map));
    });
  }
}
function boundsOf(coords) { const b = new maplibregl.LngLatBounds(); coords.forEach(c => b.extend(c)); return b; }
// on phones the itinerary is a bottom sheet over the map; keep the route above it
const narrow = () => innerWidth < 760;
const sheetH = () => narrow() && !document.body.classList.contains('rec') ? $('#side').getBoundingClientRect().height : 0;
function overview() {
  const sc = S.sched[S.day] || []; if (!sc.length) return;
  const pts = sc.map(x => [x.s.lng, x.s.lat]); for (const x of sc) if (x.leg) for (const l of x.leg.legs) if (l.path) pts.push(...l.path);
  const sh = sheetH(), pad = narrow() ? { top: 30, bottom: sh + 20, left: 24, right: 64 } : 70;
  if (narrow() && map.getContainer().clientHeight - pad.top - pad.bottom < 120) pad.bottom = Math.max(20, map.getContainer().clientHeight - pad.top - 120);
  map.fitBounds(boundsOf(pts), { padding: pad, pitch: 45, bearing: 29, duration: 1200, maxZoom: 15.5 });
}
function select(id, fly) {
  S.sel = id; const s = S.stops.find(x => x.id === id); render();
  const el = document.querySelector(`.stop[data-id="${CSS.escape(id)}"]`); if (el) el.scrollIntoView({ block: 'nearest' });
  if (fly && s) map.flyTo({ center: [s.lng, s.lat], zoom: 16.3, pitch: 62, duration: 1100, padding: narrow() ? { bottom: Math.min(sheetH(), map.getContainer().clientHeight - 140) } : 0 });
}


/* ================= live MTA ================= */
const tripEpoch = (d, min) => Date.UTC(2026, 11, 20 + d, 0, 0) / 1000 + (min + 300) * 60; // EST = UTC-5
function nowET() {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }).formatToParts(new Date()).map(x => [x.type, x.value]));
  const day = p.year === '2026' && p.month === '12' ? [20, 21, 22].indexOf(+p.day) : -1;
  return { day, min: +p.hour * 60 + +p.minute };
}
const live = {
  alerts: [], next: {}, on: false,
  start() { this.on = true; this.loadAlerts(); setInterval(() => this.loadAlerts(), 300000); this.tick(); setInterval(() => this.tick(), 30000); },
  async loadAlerts() { try { const j = await api('GET', 'mta/alerts'); this.alerts = j.alerts || []; render(); } catch (e) {} },
  alertsFor(l, d) {
    if (!l.route || l.route === 'SIF') return [];
    const a = tripEpoch(d, l.dep), b = tripEpoch(d, l.arr || l.dep + 20);
    return this.alerts.filter(x => x.routes.includes(l.route) && x.periods.some(([s, e]) => s <= b && e >= a));
  },
  key: l => [l.route, l.stations[0], l.stations[l.stations.length - 1]].join('|'),
  async fetch(l) {
    const k = this.key(l);
    try { const j = await api('GET', `mta/next?route=${encodeURIComponent(l.route)}&from=${encodeURIComponent(l.stations[0])}&to=${encodeURIComponent(l.stations[l.stations.length - 1])}`); this.next[k] = { at: Date.now(), now: j.now, trains: j.trains || [] }; }
    catch (e) { this.next[k] = { at: Date.now(), err: e.message, trains: [] }; }
    return this.next[k];
  },
  async tick() {
    if (document.visibilityState !== 'visible') return;
    const n = nowET(); if (n.day < 0) return;
    const rides = [];
    for (const x of S.sched[n.day] || []) if (x.leg) for (const l of x.leg.legs) if (l.mode === 'subway' && l.dep - n.min > -15 && l.dep - n.min < 90) rides.push(l);
    await Promise.all(rides.slice(0, 3).map(l => this.fetch(l)));
    if (rides.length) render();
  },
  chip(l) {
    const v = this.next[this.key(l)]; if (!v || !v.trains || Date.now() - v.at > 120000) return '';
    if (!v.trains.length) return `<span class="chip live">no live trains listed</span>`;
    const now = Date.now() / 1000;
    return `<span class="chip live">Live: ${v.trains.slice(0, 3).map(t => Math.max(0, Math.round((t.dep - now) / 60))).join(', ')} min</span>`;
  },
};
function legDialog(i) {
  const d = S.day, x = S.sched[d][i]; if (!x || !x.leg) return;
  const prev = S.sched[d][i - 1].s, dlg = $('#dMore');
  const rides = x.leg.legs.filter(l => l.mode === 'subway' || l.mode === 'ferry');
  const rows = x.leg.legs.map(l => {
    if (l.mode === 'walk') return `<div class="idea">${icon('walk')}<div><b>Walk ${Math.max(1, Math.round(l.min))} min</b><span>${km(l.m || 0)} km${l.to && l.to !== 'destination' ? ' to ' + esc(l.to) : ''}</span></div></div>`;
    if (l.mode === 'taxi') return `<div class="idea">${icon('taxi')}<div><b>Taxi ~${Math.round(l.min)} min</b><span>Estimate, traffic varies</span></div></div>`;
    if (l.mode === 'transfer') return `<div class="idea"><div><b>Transfer</b><span>${esc(l.from)} to ${esc(l.to)}, about ${Math.round(l.min)} min</span></div></div>`;
    const al = live.alertsFor(l, d);
    return `<div class="idea" style="align-items:flex-start">${bullet(l.route)}<div><b>${esc(l.from)} → ${esc(l.to)}</b><span>${l.stops} stop${l.stops === 1 ? '' : 's'} · ${Math.round(l.min)} min · scheduled to leave ${fmt(l.dep)}${l.mode === 'ferry' ? ' (boats every 30 min)' : ', about every ' + Math.round((l.wait - 1) * 2) + ' min'}</span>
      ${al.map(a => `<div class="gtk"><i>MTA ALERT ON ${esc(a.routes.join(' '))}</i>${esc(a.header)}</div>`).join('')}
      ${l.mode === 'subway' && S.mode === 'api' ? `<div class="hint" data-livebox="${esc(live.key(l))}">${live.chip(l) || ''}</div>` : ''}</div></div>`;
  }).join('');
  dlg.innerHTML = `<div class="dh"><h3>${esc(prev.name)} → ${esc(x.s.name)}</h3><button class="btn ghost" data-x>Close</button></div><div class="db">${rows}
    ${S.mode === 'api' && rides.some(l => l.mode === 'subway') ? `<p class="hint">Live times show trains heading the right way from the boarding station right now.</p>` : ''}
    </div><div class="df"><button class="btn" data-map>Show on map</button>${S.mode === 'api' && rides.some(l => l.mode === 'subway') ? '<button class="btn gold" data-now>Check next trains now</button>' : ''}</div>`;
  dlg.querySelector('[data-x]').onclick = () => dlg.close();
  dlg.querySelector('[data-map]').onclick = () => { dlg.close(); const pts = x.leg.legs.flatMap(l => l.path || []); if (pts.length) map.fitBounds(boundsOf(pts), { padding: 80, pitch: 50, duration: 900, maxZoom: 16.5 }); };
  const now = dlg.querySelector('[data-now]');
  if (now) now.onclick = async () => {
    now.disabled = true; now.textContent = 'Checking…';
    for (const l of rides.filter(r => r.mode === 'subway')) {
      const v = await live.fetch(l); const box = dlg.querySelector(`[data-livebox="${CSS.escape(live.key(l))}"]`); if (!box) continue;
      if (v.err) { box.textContent = 'Live times unavailable: ' + v.err; continue; }
      const t = Date.now() / 1000;
      box.innerHTML = v.trains.length ? '<span class="chip live">Next ' + esc(l.route) + ': ' + v.trains.map(tr => Math.max(0, Math.round((tr.dep - t) / 60)) + ' min').join(' · ') + '</span>' : 'No trains listed on this stretch right now (late night or a service change).';
    }
    now.disabled = false; now.textContent = 'Refresh';
  };
  dlg.showModal();
}

/* ================= edit stop ================= */
function editStop(id) {
  const s = S.stops.find(x => x.id === id); if (!s) return;
  const dlg = $('#dEdit');
  const st = dayStops(+s.day); const idx = st.indexOf(s);
  dlg.innerHTML = `<form method="dialog"><div class="dh"><h3>Edit stop</h3><button class="btn ghost" value="x" aria-label="Close">Close</button></div><div class="db">
    <label for="eN">Name</label><input id="eN" value="${esc(s.name)}">
    <label for="eS">Short description</label><input id="eS" value="${esc(s.sub)}">
    <label for="eT">Good to know</label><textarea id="eT">${esc(s.tip)}</textarea>
    <div class="row2"><div><label for="eD">Time here (minutes)</label><input id="eD" type="number" min="0" step="5" value="${+s.dur || 0}"></div>
    <div><label for="eF">Arrive at a set time (optional)</label><input id="eF" type="time" value="${esc(s.fixed)}"></div></div>
    <div class="row2"><div><label for="eM">Getting here</label><select id="eM">${[['auto', 'Fastest (walk or subway)'], ['walk', 'Walk'], ['transit', 'Subway / ferry'], ['taxi', 'Taxi or rideshare']].map(([v, l]) => `<option value="${v}" ${s.mode === v ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
    <div><label for="eK">Type</label><select id="eK">${KINDS.map(k => `<option ${s.kind === k ? 'selected' : ''}>${k}</option>`).join('')}</select></div></div>
    <div class="row2"><div><label for="eDay">Day</label><select id="eDay">${DAYS.map((d, i) => `<option value="${i}" ${+s.day === i ? 'selected' : ''}>${d.short}</option>`).join('')}</select></div>
    <div><label>Order</label><div style="display:flex;gap:6px"><button type="button" class="btn" id="eUp" ${idx < 1 ? 'disabled' : ''}>Earlier</button><button type="button" class="btn" id="eDn" ${idx >= st.length - 1 ? 'disabled' : ''}>Later</button></div></div></div>
    <p class="hint">Location ${s.lat.toFixed(5)}, ${s.lng.toFixed(5)} · <button type="button" class="btn ghost" id="eMove" style="min-height:32px">Move pin on map</button></p>
    </div><div class="df"><button type="button" class="btn" id="eDel" style="margin-right:auto;color:#ff8f95">Delete</button><button class="btn" value="x">Cancel</button><button class="btn gold" value="ok" id="eOk">Save</button></div></form>`;
  const move = async dir => { const j = idx + dir; const o = st[j]; [s.order, o.order] = [o.order, s.order]; await saveStops([s, o]); dlg.close(); recompute(); render(); };
  $('#eUp', dlg).onclick = () => move(-1); $('#eDn', dlg).onclick = () => move(1);
  $('#eDel', dlg).onclick = async () => { if ($('#eDel', dlg).dataset.sure) { S.stops = S.stops.filter(x => x !== s); await delStop(s.id); dlg.close(); recompute(); render(); toast('Stop deleted'); } else { $('#eDel', dlg).dataset.sure = 1; $('#eDel', dlg).textContent = 'Tap again to delete'; } };
  $('#eMove', dlg).onclick = () => { dlg.close(); toast('Tap the map where this stop should be', 5000); map.getCanvas().style.cursor = 'crosshair'; S.pinMode = async ll => { s.lng = +ll.lng.toFixed(5); s.lat = +ll.lat.toFixed(5); await saveStop(s); recompute(); render(); }; };
  dlg.onclose = async () => {
    if (dlg.returnValue !== 'ok') return;
    const nd = +$('#eDay', dlg).value;
    Object.assign(s, { name: $('#eN', dlg).value.trim() || s.name, sub: $('#eS', dlg).value.trim(), tip: $('#eT', dlg).value.trim(), dur: +$('#eD', dlg).value || 0, fixed: $('#eF', dlg).value, mode: $('#eM', dlg).value, kind: $('#eK', dlg).value });
    if (nd !== +s.day) { s.day = nd; s.order = Math.max(-1, ...dayStops(nd).filter(x => x !== s).map(x => x.order)) + 0.5; normalize(nd); }
    await saveStops(nd !== undefined ? dayStops(+s.day) : [s]); recompute(); render();
  };
  dlg.returnValue = ''; dlg.showModal();
}
function normalize(d) { dayStops(d).forEach((x, i) => { x.order = i; }); }

/* ================= add stop ================= */
function bestSlot(d, ll) {
  const st = dayStops(d); if (st.length < 2) return st.length;
  let best = st.length - 1, cost = Infinity;
  for (let i = 1; i < st.length; i++) { // insert before st[i], never before the first stop
    const a = [st[i - 1].lng, st[i - 1].lat], b = [st[i].lng, st[i].lat];
    const c = R.hav(a, ll) + R.hav(ll, b) - R.hav(a, b);
    if (c < cost) { cost = c; best = i; }
  }
  return best;
}
async function addStop(p) {
  const d = +p.day; const st = dayStops(d);
  const pos = p.pos === 'best' || p.pos == null ? bestSlot(d, [p.lng, p.lat]) : Math.min(+p.pos, st.length);
  const s = { id: 's' + uid(), day: d, name: p.name, sub: p.sub || '', tip: p.tip || '', lat: +(+p.lat).toFixed(5), lng: +(+p.lng).toFixed(5), dur: +p.dur || 45, kind: p.kind || 'landmark', fixed: '', mode: 'auto', order: pos - 0.5 };
  S.stops.push(s); normalize(d);
  await saveStops(dayStops(d));
  S.day = d; recompute(); select(s.id, true);
  const x = S.sched[d].find(y => y.s.id === s.id);
  toast(`Added as stop ${dayStops(d).indexOf(s) + 1} · routes recalculated` + (x && x.leg ? ` · ${Math.round(x.leg.min)} min to get there` : ''));
}
function addDialog(tab = 'ideas', preset) {
  const dlg = $('#dAdd');
  const tabs = [['ideas', 'Ideas'], ['search', 'Find a place'], ['pin', 'Drop a pin'], ['link', 'Paste a link']];
  dlg.innerHTML = `<div class="dh"><h3>Add a stop</h3><button class="btn ghost" data-x>Close</button></div><div class="db">
    <div class="tabs">${tabs.map(([k, l]) => `<button data-tab="${k}" aria-pressed="${k === tab}">${l}</button>`).join('')}</div>
    <div class="row2"><div><label for="aDay">Day</label><select id="aDay">${DAYS.map((d, i) => `<option value="${i}" ${i === S.day ? 'selected' : ''}>${d.short}</option>`).join('')}</select></div>
    <div><label for="aPos">Where in the day</label><select id="aPos"></select></div></div>
    <div id="aBody"></div></div>`;
  const fillPos = () => { const d = +$('#aDay', dlg).value; $('#aPos', dlg).innerHTML = `<option value="best">Best fit (least extra walking)</option>` + dayStops(d).map((s, i) => `<option value="${i + 1}">After ${i + 1}. ${esc(s.name)}</option>`).join(''); };
  $('#aDay', dlg).onchange = fillPos; fillPos();
  const opts = () => ({ day: +$('#aDay', dlg).value, pos: $('#aPos', dlg).value });
  dlg.querySelector('[data-x]').onclick = () => dlg.close();
  dlg.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => { dlg.close(); addDialog(b.dataset.tab); });
  const body = $('#aBody', dlg);
  if (tab === 'ideas') {
    body.innerHTML = `<p class="hint">Saved ideas near the plan. Add one and the day's routes recalculate.</p>` + S.ideas.map((x, i) => `<div class="idea">${icon(x.kind)}<div><b>${esc(x.name)}</b><span>${esc(x.sub)}</span></div><button class="btn" data-i="${i}">Add</button></div>`).join('');
    body.querySelectorAll('[data-i]').forEach(b => b.onclick = () => { const x = S.ideas[+b.dataset.i]; dlg.close(); addStop(Object.assign({}, x, opts())); });
  } else if (tab === 'search') {
    if (S.mode !== 'api') body.innerHTML = `<p class="hint">Place search runs on the site's server, which isn't set up here. Use Drop a pin or Paste a link instead.</p>`;
    else {
      body.innerHTML = `<label for="aQ">Restaurant, market or place in NYC</label><input id="aQ" placeholder="e.g. Joe's Pizza Carmine Street"><div class="row2"><div><label for="aK">Type</label><select id="aK">${KINDS.map(k => `<option ${k === 'food' ? 'selected' : ''}>${k}</option>`).join('')}</select></div><div><label for="aD">Minutes there</label><input id="aD" type="number" value="45" min="0" step="5"></div></div><div style="margin-top:10px"><button class="btn gold" id="aGo">Search</button></div><div id="aRes"></div>`;
      const go = async () => {
        const q = $('#aQ', dlg).value.trim(); if (!q) return; const out = $('#aRes', dlg);
        out.innerHTML = '<p class="hint">Searching…</p>';
        try {
          const rs = (await api('GET', 'geocode?q=' + encodeURIComponent(q))).results || [];
          if (!rs.length) { out.innerHTML = '<p class="hint">Nothing found. Try the street name too, like "Katz\'s Houston St".</p>'; return; }
          out.innerHTML = rs.map((r, i) => `<div class="res"><b>${esc(r.name)}</b><div class="hint">${esc(r.address || r.type)}</div><div style="margin-top:8px"><button class="btn gold" data-r="${i}">Add to ${DAYS[opts().day].short}</button></div></div>`).join('') + '<p class="hint">Search by OpenStreetMap. Check opening hours before you go.</p>';
          out.querySelectorAll('[data-r]').forEach(b => b.onclick = () => { const r = rs[+b.dataset.r]; dlg.close(); addStop(Object.assign({ sub: r.address || '', kind: $('#aK', dlg).value, dur: +$('#aD', dlg).value || 45 }, r, opts())); });
        } catch (e) { out.innerHTML = `<p class="hint">Search did not work: ${esc(e.message || e)}</p>`; }
      };
      $('#aGo', dlg).onclick = go; $('#aQ', dlg).onkeydown = e => { if (e.key === 'Enter') go(); };
    }
  } else if (tab === 'pin') {
    body.innerHTML = `<label for="aN">Name</label><input id="aN" placeholder="e.g. Hot chocolate stop"><div class="row2"><div><label for="aK">Type</label><select id="aK">${KINDS.map(k => `<option>${k}</option>`).join('')}</select></div><div><label for="aD">Minutes there</label><input id="aD" type="number" value="30" min="0" step="5"></div></div><div style="margin-top:12px"><button class="btn gold" id="aPick">${icon('pin')}Pick on the map</button></div>`;
    $('#aPick', dlg).onclick = () => { const o = Object.assign(opts(), { name: $('#aN', dlg).value.trim() || 'New stop', kind: $('#aK', dlg).value, dur: +$('#aD', dlg).value }); dlg.close(); toast('Tap the map to place it', 5000); map.getCanvas().style.cursor = 'crosshair'; S.pinMode = ll => addStop(Object.assign(o, { lat: ll.lat, lng: ll.lng })); };
  } else {
    body.innerHTML = `<label for="aN">Name</label><input id="aN"><label for="aL">Google Maps link or coordinates</label><input id="aL" placeholder="https://maps.google.com/...@40.7580,-73.9855,17z  or  40.7580, -73.9855"><div style="margin-top:12px"><button class="btn gold" id="aOk">Add</button></div><p class="hint">Short links (maps.app.goo.gl) don't include coordinates; open them and copy the full address-bar link.</p>`;
    $('#aOk', dlg).onclick = () => {
      const t = $('#aL', dlg).value; const m = t.match(/@(-?\d+\.\d+),(-?\d+\.\d+)/) || t.match(/!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/) || t.match(/(-?\d{2}\.\d{3,})\s*,\s*(-?\d{2}\.\d{3,})/);
      if (!m) { toast('No coordinates found in that text'); return; }
      const n = $('#aN', dlg).value.trim() || (decodeURIComponent((t.match(/place\/([^/@]+)/) || [])[1] || '').replace(/\+/g, ' ')) || 'New stop';
      dlg.close(); addStop(Object.assign(opts(), { name: n, lat: +m[1], lng: +m[2] }));
    };
  }
  dlg.showModal();
}

/* ================= photos ================= */
let photoTarget = null;
function pickPhotos(stopId) { photoTarget = stopId; $('#file').value = ''; $('#file').click(); }
async function shrink(file) {
  const bmp = await createImageBitmap(file).catch(() => null);
  if (!bmp) throw new Error('This browser cannot open ' + file.name + ' (HEIC?). Export it as JPEG.');
  const k = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas'); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
  c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
  return new Promise(ok => c.toBlob(ok, 'image/jpeg', .86));
}
function matchStop(meta) {
  // GPS first, then time of day, else the selected stop
  const day = meta.date && meta.date.getMonth() === 11 && [20, 21, 22].includes(meta.date.getDate()) ? meta.date.getDate() - 20 : null;
  const pool = (day != null ? [day] : [0, 1, 2]).flatMap(d => S.sched[d] || []);
  if (meta.lat) {
    let b = null, bd = 450; for (const x of pool) { const d = R.hav([meta.lng, meta.lat], [x.s.lng, x.s.lat]); if (d < bd) { bd = d; b = x; } }
    if (b) return b.s.id;
  }
  if (day != null) {
    const t = meta.date.getHours() * 60 + meta.date.getMinutes();
    let b = null, bd = 90; for (const x of S.sched[day]) { const d = t < x.start ? x.start - t : t > x.end ? t - x.end : 0; if (d < bd) { bd = d; b = x; } }
    if (b) return b.s.id;
  }
  return null;
}
$('#file').onchange = async e => {
  const files = [...e.target.files]; if (!files.length) return;
  let ok = 0, unmatched = 0;
  for (const f of files) {
    try {
      let meta = {};
      if (window.exifr) {
        try { const x = await exifr.parse(f); if (x) meta.date = x.DateTimeOriginal || x.CreateDate || null; } catch (er) {}
        try { const g = await exifr.gps(f); if (g && isFinite(g.latitude)) { meta.lat = g.latitude; meta.lng = g.longitude; } } catch (er) {}
      }
      const stopId = photoTarget || matchStop(meta) || S.sel;
      if (!stopId) { unmatched++; continue; }
      const blob = await shrink(f);
      const p = { id: 'p' + uid(), stopId, lat: meta.lat || null, lng: meta.lng || null, takenAt: meta.date ? meta.date.toISOString() : null, name: f.name };
      if (S.mode === 'api') {
        // signed upload straight to Supabase Storage, then record it
        const up = await api('POST', 'photos', p);
        const r = await fetch(up.uploadUrl, { method: 'PUT', headers: { 'content-type': 'image/jpeg', 'x-upsert': 'true' }, body: blob });
        if (!r.ok) throw new Error('Upload failed (' + r.status + ')');
        await api('PATCH', 'photos', Object.assign({ path: up.path }, p));
        p.url = up.url;
      } else { p.idb = 1; await idb.put(p.id, blob); blobURLs.set(p.id, URL.createObjectURL(blob)); local.write(); }
      S.photos.push(p); ok++;
    } catch (er) { toast(er.message || String(er), 4000); }
  }
  photoTarget = null; render();
  toast(`${ok} photo${ok === 1 ? '' : 's'} pinned` + (unmatched ? ` · ${unmatched} had no location or time; select a stop first, then add them` : ''), 4200);
};
function lightbox(stopId, pid) {
  const ph = S.photos.filter(p => p.stopId === stopId); let i = Math.max(0, ph.findIndex(p => p.id === pid));
  const s = S.stops.find(x => x.id === stopId); const dlg = $('#lb');
  const draw = () => { const p = ph[i]; dlg.innerHTML = `<img src="${esc(photoURL(p))}" alt=""><div class="df"><span>${esc(s.name)} · ${i + 1}/${ph.length}</span><span style="display:flex;gap:8px"><button class="btn" data-p>Prev</button><button class="btn" data-n>Next</button><button class="btn" data-cover>Use as card photo</button><button class="btn" data-del style="color:#ff8f95">Remove</button><button class="btn gold" data-x>Close</button></span></div>`;
    dlg.querySelector('[data-p]').onclick = () => { i = (i - 1 + ph.length) % ph.length; draw(); };
    dlg.querySelector('[data-n]').onclick = () => { i = (i + 1) % ph.length; draw(); };
    dlg.querySelector('[data-x]').onclick = () => dlg.close();
    dlg.querySelector('[data-cover]').onclick = async () => { s.cover = p.id; await saveStop(s); toast('Card photo set'); };
    dlg.querySelector('[data-del]').onclick = async () => { S.photos = S.photos.filter(x => x !== p); if (S.mode === 'api' && !p.idb) { try { await api('DELETE', 'photos', { id: p.id }); } catch (e) { toast('Not removed: ' + e.message); } } local.write(); dlg.close(); render(); };
  };
  draw(); dlg.showModal();
}

/* ================= more menu ================= */
function moreDialog() {
  const dlg = $('#dMore');
  dlg.innerHTML = `<div class="dh"><h3>Trip settings</h3><button class="btn ghost" data-x>Close</button></div><div class="db">
    ${DAYS.map((d, i) => `<label for="t${i}">${d.short} title (shown in the video intro)</label><input id="t${i}" value="${esc(S.titles[i])}">`).join('')}
    <p class="hint">${S.mode === 'api' ? 'Your plan and photos sync through this site. Anyone with the link can view; changes need the passcode.' + (code() ? ' <button class="btn ghost" data-lock style="min-height:32px">Forget passcode on this device</button>' : '') : 'Saved in this browser only: the site\'s database is not configured.'}</p>
    <label>Look</label><div class="themes">${Object.entries(THEMES).map(([k, t]) => `<button type="button" data-theme-pick="${k}" aria-pressed="${k === themeName()}"><i style="background:linear-gradient(135deg,${t.sw[0]} 0 50%,${t.sw[1]} 50% 75%,${t.sw[2]} 75%)"></i><div><b>${t.name}</b><span>${t.sub}</span></div></button>`).join('')}</div>
    <p class="hint">Applies on this device. Share a look with a link like <b>?theme=midnight</b>.</p>
    <label>Backup</label><div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn" data-copy>Copy plan as JSON</button><button class="btn" data-imp>Import JSON</button><button class="btn" data-reset>Reload the original plan</button></div>
    <textarea id="mJ" style="margin-top:10px;display:none" placeholder="Paste plan JSON here"></textarea>
    <p class="hint">Live subway status: <a href="https://www.mta.info" target="_blank" rel="noopener" style="color:var(--gold)">mta.info</a>. Planned routes use the MTA's timetable for Dec 20 to 22, 2026; live alerts and next-train times come from the MTA's realtime feeds.</p>
    </div><div class="df"><button class="btn gold" data-save>Save titles</button></div>`;
  dlg.querySelector('[data-x]').onclick = () => dlg.close();
  dlg.querySelector('[data-save]').onclick = async () => { S.titles = DAYS.map((_, i) => $('#t' + i, dlg).value.trim() || DAYS[i].title); local.write(); if (S.mode === 'api') { try { await api('PUT', 'meta', { key: 'titles', value: S.titles }); } catch (e) { toast('Not saved: ' + e.message); } } render(); dlg.close(); };
  dlg.querySelectorAll('[data-theme-pick]').forEach(b => b.onclick = async () => { dlg.querySelectorAll('[data-theme-pick]').forEach(x => x.setAttribute('aria-pressed', x === b)); await setTheme(b.dataset.themePick); });
  const lock = dlg.querySelector('[data-lock]'); if (lock) lock.onclick = () => { try { localStorage.removeItem(CODE); } catch (e) {} lock.remove(); toast('Passcode forgotten on this device'); };
  dlg.querySelector('[data-copy]').onclick = async () => { try { await navigator.clipboard.writeText(JSON.stringify({ stops: S.stops }, null, 1)); toast('Plan copied'); } catch (e) { const t = $('#mJ', dlg); t.style.display = 'block'; t.value = JSON.stringify({ stops: S.stops }); t.select(); toast('Select and copy the text'); } };
  dlg.querySelector('[data-imp]').onclick = async () => { const t = $('#mJ', dlg); if (t.style.display !== 'block') { t.style.display = 'block'; t.focus(); return; }
    try { const v = JSON.parse(t.value); if (!Array.isArray(v.stops)) throw 0; for (const s of S.stops) if (!v.stops.some(x => x.id === s.id)) await delStop(s.id); S.stops = v.stops; await saveStops(S.stops); recompute(); render(); dlg.close(); toast('Plan imported'); } catch (e) { toast('That is not a plan JSON'); } };
  dlg.querySelector('[data-reset]').onclick = async () => { const b = dlg.querySelector('[data-reset]'); if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = 'Tap again: replaces all stops'; return; }
    for (const s of S.stops) if (!S.seedPlan.some(x => x.id === s.id)) await delStop(s.id);
    S.stops = S.seedPlan.map(x => Object.assign({}, x)); await saveStops(S.stops); recompute(); render(); dlg.close(); };
  dlg.showModal();
}

/* ================= playback / record ================= */
const PB = { on: false, raf: 0 };
function buildTour(d) {
  const sc = S.sched[d]; const seg = [];
  sc.forEach((x, i) => {
    if (x.leg) for (const l of x.leg.legs) { if (!l.path || l.path.length < 2 || l.mode === 'transfer') continue; seg.push({ type: 'move', l, len: R.pathLen(l.path) }); }
    seg.push({ type: 'stop', x, i });
  });
  // dedupe consecutive stops at same place (e.g. hotel twice)
  let t = 0, distAcc = 0;
  for (const s of seg) {
    if (s.type === 'move') { const ride = s.l.mode !== 'walk'; s.ms = Math.max(1600, Math.min(ride ? 4200 : 5200, s.len * (ride ? .55 : 3.2))); s.d0 = distAcc; distAcc += s.len; }
    else s.ms = 2900;
    s.t0 = t; t += s.ms;
  }
  return { seg, total: t, dist: distAcc };
}
function along(path, f) {
  const L = R.pathLen(path); let target = L * f, acc = 0;
  for (let i = 1; i < path.length; i++) { const d = R.hav(path[i - 1], path[i]); if (acc + d >= target) { const k = d ? (target - acc) / d : 0; return { p: [path[i - 1][0] + (path[i][0] - path[i - 1][0]) * k, path[i - 1][1] + (path[i][1] - path[i - 1][1]) * k], i }; } acc += d; }
  return { p: path[path.length - 1], i: path.length - 1 };
}
const bearingOf = (a, b) => { const y = Math.sin((b[0] - a[0]) * Math.PI / 180) * Math.cos(b[1] * Math.PI / 180); const x = Math.cos(a[1] * Math.PI / 180) * Math.sin(b[1] * Math.PI / 180) - Math.sin(a[1] * Math.PI / 180) * Math.cos(b[1] * Math.PI / 180) * Math.cos((b[0] - a[0]) * Math.PI / 180); return Math.atan2(y, x) * 180 / Math.PI; };
const angLerp = (a, b, k) => { let d = ((b - a + 540) % 360) - 180; return a + d * k; };
function recOverlay() {
  const d = S.day, t = S.titles[d] || DAYS[d].title; const w = t.split(' '); const cut = Math.ceil(w.length / 2);
  $('#rec').innerHTML = `<div class="rtitle" id="rT"><small>CHRISTMAS 2026</small><small>NEW YORK · ${DAYS[d].short.toUpperCase()}</small><b>${esc(w.slice(0, cut).join(' '))}<br><span>${esc(w.slice(cut).join(' '))}</span></b></div>
   <div class="rcard" id="rC"></div><div class="rkm" id="rK"><small>Day ${d + 1} · ${esc(DAYS[d].date)}</small><span>0.0 km</span></div><div class="rmode" id="rM" style="display:none"></div><div class="rprog"><i id="rP"></i></div>`;
}
function showCard(x, i) {
  const s = x.s; const ph = S.photos.filter(p => p.stopId === s.id); const cov = ph.find(p => p.id === s.cover) || ph[0];
  const c = $('#rC');
  c.innerHTML = `<div class="pic" style="${cov ? `background-image:url('${esc(photoURL(cov)).replace(/'/g, '%27')}')` : `background:var(--card-art)`}"><small>${fmt(x.start).toUpperCase()}</small>${cov ? '' : icon(s.kind)}</div>
   <div class="tx"><b><i>${i + 1}</i>${esc(s.name)}</b><p>${esc(s.sub)}</p>${s.tip ? `<div class="g"><small>GOOD TO KNOW</small>${esc(s.tip)}</div>` : ''}</div>`;
  c.classList.add('on');
}
// During playback the route is drawn over the buildings, and the buildings go
// see-through, so the line stays visible in the street canyons.
const ROUTE_LAYERS = ['glow', 'ride', 'walkl', 'trailg', 'trail'];
function routeOnTop(on) {
  if (!map || !map.getLayer('bld')) return;
  for (const id of ROUTE_LAYERS) if (map.getLayer(id)) on ? map.moveLayer(id) : map.moveLayer(id, 'bld');
  if (on && map.getLayer('hood')) map.moveLayer('hood');
  map.setPaintProperty('bld', 'fill-extrusion-opacity', on ? .6 : M().bldOpacity);
}
function startRecord() {
  document.body.classList.add('rec'); recOverlay(); map.resize(); snow.start(); routeOnTop(true);
  const sc = S.sched[S.day]; if (sc.length) map.jumpTo({ center: [sc[0].s.lng, sc[0].s.lat], zoom: 14.2, pitch: 60, bearing: 29 });
  PB.armed = true;
}
function stopRecord() { stopPlay(); routeOnTop(false); document.body.classList.remove('rec', 'r916', 'clean', 'peek'); setTimeout(() => { map.resize(); drawDay(true); }, 50); snow.stop(); }
function stopPlay() { map.setPadding({ top: 0, bottom: 0, left: 0, right: 0 }); PB.on = false; cancelAnimationFrame(PB.raf); $('#rPlay').textContent = 'Play'; map.getSource('trail').setData(fc([])); markers.forEach(m => m.getElement().style.display = ''); }
function play() {
  if (PB.on) { stopPlay(); return; }
  const tour = buildTour(S.day); if (!tour.seg.length) return;
  recOverlay(); PB.on = true; $('#rPlay').textContent = 'Stop';
  markers.forEach(m => m.getElement().style.display = 'none'); phMarkers.forEach(m => m.remove());
  const shown = new Set(); const trail = []; let cam = null; const t0 = performance.now() + 1800; let lastStop = -1;
  // intro: orbit overview
  overview();
  const step = now => {
    if (!PB.on) return;
    const t = now - t0;
    $('#rT').style.opacity = t < 1200 ? 1 : t < 2200 ? 1 - (t - 1200) / 1000 : 0;
    if (t < 0) { PB.raf = requestAnimationFrame(step); return; }
    if (t > tour.total) { // outro
      $('#rC').classList.remove('on'); $('#rT').style.opacity = 1; $('#rP').style.width = '100%';
      markers.forEach(m => m.getElement().style.display = ''); map.setPadding({ top: 0, bottom: 0, left: 0, right: 0 }); overview(); PB.on = false; $('#rPlay').textContent = 'Play again'; return;
    }
    const k = tour.seg.findIndex(s => t >= s.t0 && t < s.t0 + s.ms); const sg = tour.seg[k];
    $('#rP').style.width = (t / tour.total * 100) + '%';
    if (sg.type === 'move') {
      $('#rC').classList.remove('on');
      const f = (t - sg.t0) / sg.ms; const e = f < .5 ? 2 * f * f : 1 - (-2 * f + 2) ** 2 / 2;
      const { p, i } = along(sg.l.path, e);
      // trail: completed earlier moves + this partial
      for (let j = 0; j < k; j++) if (tour.seg[j].type === 'move' && !shown.has(j)) { shown.add(j); trail.push({ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: tour.seg[j].l.path } }); }
      const part = sg.l.path.slice(0, i).concat([p]);
      map.getSource('trail').setData(fc(trail.concat(part.length > 1 ? [{ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: part } }] : [])));
      const ahead = along(sg.l.path, Math.min(1, e + 120 / Math.max(sg.len, 120))).p;
      const ride = sg.l.mode !== 'walk';
      const z = ride ? Math.max(12, 15 - Math.log2(Math.max(sg.len, 500) / 600)) : 15.5;
      const br = R.hav(p, ahead) > 5 ? bearingOf(p, ahead) : (cam ? cam.b : 29);
      cam = cam ? { c: [cam.c[0] + (p[0] - cam.c[0]) * .2, cam.c[1] + (p[1] - cam.c[1]) * .2], b: angLerp(cam.b, br, .05), z: cam.z + (z - cam.z) * .04 } : { c: p, b: br, z };
      map.jumpTo({ center: cam.c, bearing: cam.b, zoom: cam.z, pitch: ride ? 52 : 60, padding: { top: map.getContainer().clientHeight * .38, bottom: 0, left: 0, right: 0 } });
      $('#rK span').textContent = km(sg.d0 + R.pathLen(part)) + ' km';
      const m = $('#rM'); m.style.display = 'flex';
      m.innerHTML = sg.l.mode === 'walk' ? icon('walk') + ' Walking' : sg.l.mode === 'taxi' ? icon('taxi') + ' Taxi' : bullet(sg.l.route) + ' ' + esc(sg.l.from) + ' → ' + esc(sg.l.to);
    } else {
      $('#rM').style.display = 'none';
      if (lastStop !== k) { lastStop = k; showCard(sg.x, sg.i); const el = markers[sg.i]; if (el) el.getElement().style.display = ''; }
      const s = sg.x.s, f = (t - sg.t0) / sg.ms;
      cam = cam || { c: [s.lng, s.lat], b: 29, z: 16 };
      cam = { c: [cam.c[0] + (s.lng - cam.c[0]) * .12, cam.c[1] + (s.lat - cam.c[1]) * .12], b: cam.b + .06, z: cam.z + (15.9 - cam.z) * .05 };
      map.jumpTo({ center: cam.c, bearing: cam.b, zoom: cam.z, pitch: 60, padding: { top: map.getContainer().clientHeight * .38, bottom: 0, left: 0, right: 0 } });
      if (f > .93) $('#rC').classList.remove('on');
    }
    PB.raf = requestAnimationFrame(step);
  };
  PB.raf = requestAnimationFrame(step);
}
const snow = {
  on: false, flakes: [],
  start() { if (matchMedia('(prefers-reduced-motion: reduce)').matches || $('#rSnow').getAttribute('aria-pressed') !== 'true') return; this.on = true; const c = $('#snow'); const ctx = c.getContext('2d');
    const loop = () => { if (!this.on) { ctx.clearRect(0, 0, c.width, c.height); return; }
      // size from the parent, never from the canvas's own box (which follows its width attribute)
      const box = c.parentElement, w = Math.round(box.clientWidth * devicePixelRatio), h = Math.round(box.clientHeight * devicePixelRatio);
      if (c.width !== w || c.height !== h) { c.width = w; c.height = h; } else ctx.clearRect(0, 0, w, h);
      if (this.flakes.length < 140) this.flakes.push({ x: Math.random() * w, y: -10, r: (Math.random() * 2 + .6) * devicePixelRatio, v: Math.random() * .8 + .4, s: Math.random() * 6 });
      ctx.fillStyle = M().snow;
      for (const f of this.flakes) { f.y += f.v * devicePixelRatio; f.s += .01; f.x += Math.sin(f.s) * .3; if (f.y > h) { f.y = -5; f.x = Math.random() * w; } ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, 7); ctx.fill(); }
      requestAnimationFrame(loop); };
    loop(); },
  stop() { this.on = false; },
};

/* ================= events ================= */
document.querySelectorAll('#days button').forEach(b => b.onclick = () => { S.day = +b.dataset.d; S.sel = null; location.hash = 'day-' + (S.day + 1); render(); drawDay(true); });
addEventListener('hashchange', () => { const m = location.hash.match(/day-(\d)/); if (m && +m[1] - 1 !== S.day) { S.day = Math.min(2, Math.max(0, +m[1] - 1)); render(); drawDay(true); } });
$('#list').addEventListener('click', e => {
  const ed = e.target.closest('[data-edit]'); if (ed) { editStop(ed.dataset.edit); return; }
  const ap = e.target.closest('[data-addph]'); if (ap) { pickPhotos(ap.dataset.addph); return; }
  const im = e.target.closest('[data-ph]'); if (im) { const p = S.photos.find(x => x.id === im.dataset.ph); if (p) lightbox(p.stopId, p.id); return; }
  const lg = e.target.closest('[data-leg]'); if (lg) { const x = S.sched[S.day][+lg.dataset.leg]; const pts = x.leg.legs.flatMap(l => l.path || []); if (pts.length) map.fitBounds(boundsOf(pts), { padding: 80, pitch: 50, duration: 900, maxZoom: 16.5 }); legDialog(+lg.dataset.leg); return; }
  const st = e.target.closest('.stop'); if (st) select(st.dataset.id, true);
});
$('#list').addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.classList.contains('stop')) select(e.target.dataset.id, true); });
$('#bAdd').onclick = () => addDialog('ideas');
$('#bPhotos').onclick = () => { toast(S.sel ? 'Photos go to the selected stop unless they carry location or time' : 'Photos are matched to stops by their location and time', 3500); pickPhotos(null); };
$('#bPlay').onclick = () => { startRecord(); };
$('#bMore').onclick = moreDialog;
$('#bOverview').onclick = overview;
$('#bStyle').onclick = () => switchStyle(S.style === 'real' ? 'model' : 'real');
$('#b3d').onclick = e => { const on = e.currentTarget.getAttribute('aria-pressed') !== 'true'; e.currentTarget.setAttribute('aria-pressed', on); map.setLayoutProperty('bld', 'visibility', on ? 'visible' : 'none'); map.easeTo({ pitch: on ? 55 : 0, duration: 600 }); };
$('#bNet').onclick = e => { const on = e.currentTarget.getAttribute('aria-pressed') !== 'true'; e.currentTarget.setAttribute('aria-pressed', on); map.setLayoutProperty('net', 'visibility', on ? 'visible' : 'none'); };
{
  const side = $('#side'), states = ['peek', '', 'big'];
  const cur = () => side.classList.contains('big') ? 2 : side.classList.contains('peek') ? 0 : 1;
  const setState = i => { side.classList.remove('peek', 'big'); if (states[i]) side.classList.add(states[i]); $('#grab').setAttribute('aria-label', i === 2 ? 'Shrink itinerary' : 'Expand itinerary'); };
  let drag = null;
  const down = e => { if (!narrow() || (e.target.closest('button') && e.target.id !== 'grab')) return; drag = { y: e.clientY, h: side.getBoundingClientRect().height, moved: false, id: e.pointerId }; };
  const move = e => { if (!drag || e.pointerId !== drag.id) return; const dy = e.clientY - drag.y; if (!drag.moved && Math.abs(dy) < 6) return;
    if (!drag.moved) { drag.moved = true; side.classList.add('drag'); try { e.target.setPointerCapture(e.pointerId); } catch (er) {} }
    side.style.height = Math.max(90, Math.min(innerHeight * .9, drag.h - dy)) + 'px'; };
  const up = e => { if (!drag || e.pointerId !== drag.id) return; const d = drag; drag = null; side.classList.remove('drag');
    if (!d.moved) { if (e.target.closest('#grab')) setState(cur() === 2 ? 1 : cur() + 1); return; }
    const dy = e.clientY - d.y; side.style.height = ''; setState(Math.max(0, Math.min(2, cur() + (dy < -40 ? 1 : dy > 40 ? -1 : 0)))); };
  for (const el of [$('#grab'), side.querySelector('.sum')]) { el.addEventListener('pointerdown', down); el.addEventListener('pointermove', move); el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up); }
}
$('#rPlay').onclick = play;
$('#rExit').onclick = stopRecord;
$('#r916').onclick = e => { const on = !document.body.classList.contains('r916'); document.body.classList.toggle('r916', on); e.currentTarget.setAttribute('aria-pressed', on); setTimeout(() => map.resize(), 30); };
$('#rSnow').onclick = e => { const on = e.currentTarget.getAttribute('aria-pressed') !== 'true'; e.currentTarget.setAttribute('aria-pressed', on); on ? snow.start() : snow.stop(); };
const touch = matchMedia('(hover: none)').matches;
$('#rClean').onclick = e => { document.body.classList.add('clean'); toast(touch ? 'Buttons hidden. Tap the screen to bring them back for a few seconds.' : 'Buttons hidden. Hover the top right corner to bring them back; Space plays, Esc exits.', 3500); };
addEventListener('pointerdown', e => {
  if (!touch || !document.body.classList.contains('clean') || e.target.closest('#rctl')) return;
  document.body.classList.add('peek'); clearTimeout(PB.peek); PB.peek = setTimeout(() => document.body.classList.remove('peek'), 3500);
});
addEventListener('keydown', e => {
  if (!document.body.classList.contains('rec')) return;
  if (e.key === ' ') { e.preventDefault(); play(); } if (e.key === 'Escape') stopRecord();
});

/* ================= boot ================= */
try { const q = new URLSearchParams(location.search).get('theme'); if (q in THEMES) localStorage.setItem('nycxmas.theme', q); } catch (e) {}
document.querySelector('meta[name=theme-color]').setAttribute('content', THEMES[themeName()].chrome);
(async () => {
  try {
    BASE = await getJSON('data/base-core.json', 'the map', 0);
    SUB = await getJSON('data/subway.json', 'the subway schedule', .05);
    const plan = await getJSON('data/plan.json', 'your plan', .25, { cache: 'no-cache' }); // edited often: always revalidate
    S.ideas = plan.ideas; S.seedPlan = plan.stops;
    R = new TripRouter(SUB, BASE);
    const online = await connect();
    if (!online) {
      const saved = local.read();
      S.stops = saved && saved.stops && saved.stops.length ? saved.stops : plan.stops.map(x => Object.assign({}, x));
      S.photos = saved && saved.photos ? saved.photos : [];
      if (saved && Array.isArray(saved.titles)) S.titles = saved.titles;
    }
    const m = location.hash.match(/day-(\d)/); if (m) S.day = Math.min(2, Math.max(0, +m[1] - 1));
    $('#loadMsg').textContent = 'Building the skyline…';
    await initMapSafe(prefStyle());
    $('#bStyle').setAttribute('aria-pressed', S.style === 'real');
    recompute(); render(); drawDay(true);
    $('#load').style.display = 'none';
    if (online) live.start();
  } catch (e) {
    $('#loadMsg').textContent = 'Could not load: ' + (e.message || e);
  }
})();
}
