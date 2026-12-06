'use strict';

/* =========================================================================
   Weather-Triggered Outbound: prototype logic.
   Forecasts: live from api.weather.gov, or simulated events.
   Contractors and customers: generated mock data (deterministic per market).
   ========================================================================= */

// ---- Your real test calls go here. One object per call. -------------------
// { date: '2026-12-09', line: 'Business you called (city)', scenario: 'After-hours no-cool',
//   hypothesis: 1, outcome: 'Booked / Transferred / Failed', latencySec: 1.2, note: 'What happened' }
const CALL_LOG = [];

const HYPOTHESES = [
  { title: 'Address capture', test: 'Give an address with a unit number and a street name that is easy to mishear. Check whether it is read back correctly before booking.', why: 'A wrong address in the CRM sends a truck to the wrong place. It is the costliest error a booking can have.' },
  { title: 'Emergency triage', test: 'Describe "water on the floor near the water heater" and then "a slow drip". Check whether urgency and dispatch priority differ.', why: 'Treating every call as urgent wastes slots. Missing a real emergency loses the customer.' },
  { title: 'Interruptions under stress', test: 'Cut in mid-sentence, the way a stressed homeowner does. Measure how fast it stops and whether it picks the thread back up.', why: 'Barge-in handling decides whether the caller feels heard or stonewalled.' },
  { title: 'Member recognition', test: 'Say "I\'m on your maintenance plan". Check whether it acknowledges priority status or plan pricing.', why: 'Members are the highest-value customers. Not recognising them makes the plan feel worthless.' },
  { title: 'After-hours handoff', test: 'Ask for a human at 10pm. Time the transfer, or note what happens instead.', why: 'The handoff is where trust in an AI receptionist is won or lost.' },
  { title: 'Spanish-speaking callers', test: 'Open in Spanish on lines in Phoenix, Dallas and Las Vegas. Check whether it switches and keeps booking quality.', why: 'A large share of callers in Sun Belt markets prefer Spanish.' },
];

const CITIES = {
  phx: { name: 'Phoenix, AZ', lat: 33.4484, lon: -112.074, co: 'Saguaro Air & Comfort', area: '(602)', heatT: 108, freezeT: 32, normal: [67, 45], cold: false,
         hoods: ['Arcadia', 'Ahwatukee', 'Maryvale', 'Paradise Valley', 'Laveen', 'Desert Ridge', 'Encanto', 'Deer Valley'] },
  las: { name: 'Las Vegas, NV', lat: 36.1699, lon: -115.1398, co: 'Red Rock Home Services', area: '(702)', heatT: 108, freezeT: 28, normal: [58, 39], cold: false,
         hoods: ['Summerlin', 'Henderson', 'Spring Valley', 'Centennial Hills', 'Enterprise', 'Paradise', 'Whitney', 'Sunrise Manor'] },
  dal: { name: 'Dallas, TX', lat: 32.7767, lon: -96.797, co: 'Trinity Air & Plumbing', area: '(214)', heatT: 100, freezeT: 25, normal: [58, 38], cold: false,
         hoods: ['Lakewood', 'Oak Cliff', 'Preston Hollow', 'Bishop Arts', 'Lake Highlands', 'Uptown', 'Pleasant Grove', 'Kessler Park'] },
  atl: { name: 'Atlanta, GA', lat: 33.749, lon: -84.388, co: 'Peachtree Pipe & Air', area: '(404)', heatT: 95, freezeT: 25, normal: [55, 36], cold: false,
         hoods: ['Grant Park', 'Kirkwood', 'Buckhead', 'West End', 'Inman Park', 'Decatur', 'East Atlanta', 'Virginia-Highland'] },
  slc: { name: 'Salt Lake City, UT', lat: 40.7608, lon: -111.891, co: 'Wasatch Home Comfort', area: '(801)', heatT: 98, freezeT: 10, normal: [39, 23], cold: true,
         hoods: ['Sugar House', 'The Avenues', 'Rose Park', 'Holladay', 'Millcreek', 'Draper', 'Lehi', 'Sandy'] },
  msp: { name: 'Minneapolis, MN', lat: 44.9778, lon: -93.265, co: 'North Loop Heating & Air', area: '(612)', heatT: 92, freezeT: -5, normal: [27, 12], cold: true,
         hoods: ['Linden Hills', 'Northeast', 'Longfellow', 'Powderhorn', 'Kenwood', 'Nokomis', 'Camden', 'Seward'] },
};

const TECHS = 8, JOBS_PER_TECH = 5, CAPACITY = TECHS * JOBS_PER_TECH;
const REPLACEMENT_TICKET = 11500, MEMBERSHIP_PRICE = 228;

const HOT_W = [['Central AC', .45], ['Heat pump', .2], ['Gas furnace', .12], ['Water heater', .17], ['Tankless water heater', .06]];
const COLD_W = [['Central AC', .2], ['Heat pump', .12], ['Gas furnace', .4], ['Water heater', .2], ['Tankless water heater', .08]];
const FIRST = ['Maria', 'James', 'Linda', 'Robert', 'Patricia', 'Michael', 'Jennifer', 'David', 'Elizabeth', 'Carlos', 'Susan', 'Daniel', 'Jessica', 'Jose', 'Karen', 'Thomas', 'Nancy', 'Kevin', 'Lisa', 'Brian', 'Angela', 'Luis', 'Michelle', 'Eric', 'Sandra', 'Jason', 'Ashley', 'Ryan', 'Kimberly', 'Juan', 'Donna', 'Gary', 'Emily', 'Tyler', 'Rebecca', 'Aaron', 'Laura', 'Nathan', 'Megan', 'Diego'];
const LAST = ['Garcia', 'Johnson', 'Nguyen', 'Smith', 'Martinez', 'Brown', 'Lopez', 'Davis', 'Wilson', 'Anderson', 'Hernandez', 'Thomas', 'Taylor', 'Moore', 'Jackson', 'Martin', 'Lee', 'Perez', 'Thompson', 'White', 'Harris', 'Clark', 'Ramirez', 'Lewis', 'Robinson', 'Walker', 'Young', 'Allen', 'King', 'Wright', 'Scott', 'Torres', 'Hill', 'Flores', 'Green', 'Adams', 'Nelson', 'Baker', 'Rivera', 'Campbell'];

const isWater = c => c.system.toLowerCase().includes('water heater');

const EVENTS = {
  heat: {
    relevant: ['Central AC', 'Heat pump'],
    segs: [
      { id: 'mem', name: 'Members due for an AC tune-up', test: c => c.member && c.lastServiceMo >= 5, conv: .46, ticket: 95,
        why: 'The plan already includes the visit. Members expect a call before a heat event.' },
      { id: 'age', name: 'Aging AC and heat pumps (12+ yrs)', test: c => c.age >= 12, conv: .24, ticket: 149, repl: .09,
        why: 'Older compressors are the first to fail in sustained heat.' },
      { id: 'lap', name: 'No service in 18+ months', test: c => c.lastServiceMo >= 18, conv: .15, ticket: 129, memb: .2,
        why: 'Dirty coils and low refrigerant show up in the first hot week.' },
    ],
  },
  freeze: {
    relevant: ['Gas furnace', 'Heat pump', 'Water heater', 'Tankless water heater'],
    segs: [
      { id: 'mem', name: 'Members due for a heating safety check', test: c => c.member && c.lastServiceMo >= 5, conv: .44, ticket: 95,
        why: 'Included in the plan. Catches cracked heat exchangers and bad igniters early.' },
      { id: 'pipe', name: 'Water heaters: freeze prep', test: c => isWater(c), conv: .2, ticket: 189,
        why: 'Frozen supply lines and burst pipes are the expensive calls of a freeze.' },
      { id: 'age', name: 'Aging furnaces and heat pumps (12+ yrs)', test: c => c.age >= 12, conv: .22, ticket: 149, repl: .08,
        why: 'A no-heat call during a freeze is an emergency. A check two days earlier is not.' },
      { id: 'lap', name: 'No heating service in 18+ months', test: c => c.lastServiceMo >= 18, conv: .14, ticket: 129, memb: .18,
        why: 'Lapsed customers are the most likely to call a competitor when it breaks.' },
    ],
  },
  none: {
    relevant: ['Central AC', 'Heat pump', 'Gas furnace', 'Water heater', 'Tankless water heater'],
    segs: [
      { id: 'mem', name: 'Members due for a seasonal tune-up', test: c => c.member && c.lastServiceMo >= 6, conv: .38, ticket: 95,
        why: 'Keeps members on schedule and the board steady.' },
      { id: 'age', name: 'Systems 15+ yrs: replacement consult', test: c => c.age >= 15, conv: .1, ticket: 0, repl: .12,
        why: 'Quiet weeks are the best time for a replacement conversation, before it breaks.' },
      { id: 'lap', name: 'Lapsed 18+ months', test: c => c.lastServiceMo >= 18, conv: .1, ticket: 129, memb: .15,
        why: 'Win them back before the next weather event.' },
    ],
  },
};

// ---------------------------------------------------------------------------
// Utilities
const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const money = n => '$' + Math.round(n).toLocaleString('en-US');
const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function mulberry32(a) {
  return function () {
    a |= 0; a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
function hashStr(s) { let h = 2166136261; for (const ch of s) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }
function pickW(r, entries) {
  let x = r() * entries.reduce((s, e) => s + e[1], 0);
  for (const [k, w] of entries) { if ((x -= w) <= 0) return k; }
  return entries[0][0];
}
const pick = (r, arr) => arr[Math.floor(r() * arr.length)];
function isoDay(offset) {
  const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() + offset);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
const toDate = iso => new Date(iso + 'T12:00:00');
const dayLabel = iso => { const d = toDate(iso); return `${DOW[d.getDay()]} ${MON[d.getMonth()]} ${d.getDate()}`; };
const dowOf = iso => DOW[toDate(iso).getDay()];

// ---------------------------------------------------------------------------
// Mock customer base
function makeCustomers(key) {
  const c = CITIES[key], r = mulberry32(hashStr(key)), out = [];
  const thisYear = new Date().getFullYear();
  for (let i = 0; i < 260; i++) {
    const system = pickW(r, c.cold ? COLD_W : HOT_W);
    const age = Math.floor(1 + Math.pow(r(), 1.6) * 21);
    const member = r() < 0.31;
    const lastServiceMo = member ? 1 + Math.floor(r() * 14) : 2 + Math.floor(r() * 38);
    out.push({
      id: i, first: pick(r, FIRST), last: pick(r, LAST), hood: pick(r, c.hoods), system,
      age, installYear: thisYear - age, member, lastServiceMo,
      consent: r() < 0.87,
      phone: `${c.area} •••-${1000 + Math.floor(r() * 9000)}`,
      ltv: Math.round((member ? 600 : 150) + r() * 3800),
    });
  }
  return out;
}

// ---------------------------------------------------------------------------
// Forecasts
function simulated(c, type) {
  const r = mulberry32(hashStr(c.name + type));
  const j = () => Math.round(r() * 4 - 2);
  return Array.from({ length: 7 }, (_, i) => {
    const spike = i >= 3 && i <= 5;
    let hi, lo, cond;
    if (type === 'heat') {
      const bump = [0, 2, 4, 9, 13, 11, 6][i];
      hi = c.heatT - 12 + bump + j();
      if (spike && hi < c.heatT + 1) hi = c.heatT + 1 + (i - 3);
      lo = hi - 24 + j();
      cond = spike ? 'Excessive heat' : i === 6 ? 'Hot' : 'Sunny';
    } else {
      const drop = [0, -2, -5, -12, -15, -13, -7][i];
      lo = c.freezeT + 12 + drop + j();
      if (spike && lo > c.freezeT - 1) lo = c.freezeT - 1 - (i - 3);
      hi = lo + 14 + j();
      cond = spike ? 'Arctic air' : i === 2 ? 'Cold front' : 'Partly cloudy';
    }
    return { date: isoDay(i), hi, lo, cond };
  });
}

function seasonalNormal(c) {
  const r = mulberry32(hashStr(c.name + 'normal'));
  return Array.from({ length: 7 }, (_, i) => ({
    date: isoDay(i), hi: c.normal[0] + Math.round(r() * 6 - 3), lo: c.normal[1] + Math.round(r() * 6 - 3), cond: 'Seasonal normal',
  }));
}

const liveCache = new Map();
async function fetchLive(c) {
  if (liveCache.has(c.name)) return liveCache.get(c.name);
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 8000);
  try {
    const opts = { signal: ctrl.signal, headers: { Accept: 'application/geo+json' } };
    const p = await fetch(`https://api.weather.gov/points/${c.lat},${c.lon}`, opts);
    if (!p.ok) throw new Error('points ' + p.status);
    const pj = await p.json();
    const f = await fetch(pj.properties.forecast, opts);
    if (!f.ok) throw new Error('forecast ' + f.status);
    const fj = await f.json();
    const byDate = new Map();
    for (const per of fj.properties.periods) {
      const d = per.startTime.slice(0, 10);
      if (!byDate.has(d)) byDate.set(d, { date: d, hi: null, lo: null, cond: '' });
      const o = byDate.get(d);
      if (per.isDaytime) { o.hi = per.temperature; o.cond = per.shortForecast; }
      else { o.lo = per.temperature; if (!o.cond) o.cond = per.shortForecast; }
    }
    const days = [...byDate.values()].slice(0, 7);
    const res = { days, at: new Date() };
    liveCache.set(c.name, res);
    return res;
  } finally { clearTimeout(timer); }
}

// ---------------------------------------------------------------------------
// Core model
function detect(days, c) {
  const heatDay = d => d.hi != null && d.hi >= c.heatT;
  const freezeDay = d => d.lo != null && d.lo <= c.freezeT;
  for (let i = 0; i < days.length; i++) {
    if (heatDay(days[i])) {
      const ev = days.filter(heatDay);
      return { type: 'heat', idx: i, peak: Math.max(...ev.map(d => d.hi)), n: ev.length, isEvent: heatDay };
    }
    if (freezeDay(days[i])) {
      const ev = days.filter(freezeDay);
      return { type: 'freeze', idx: i, peak: Math.min(...ev.map(d => d.lo)), n: ev.length, isEvent: freezeDay };
    }
  }
  return { type: 'none', idx: -1, isEvent: () => false };
}

function buildCampaign(customers, ev) {
  const E = EVENTS[ev.type];
  const relevant = customers.filter(c => E.relevant.includes(c.system));
  const excluded = relevant.filter(c => !c.consent && E.segs.some(s => s.test(c)));
  const queue = [];
  for (const c of relevant) {
    if (!c.consent) continue;
    const si = E.segs.findIndex(s => s.test(c));
    if (si < 0) continue;
    const seg = E.segs[si];
    queue.push({ ...c, seg, score: (E.segs.length - si) * 100 + c.age * 3 + c.lastServiceMo * 1.2 + c.ltv / 500 });
  }
  queue.sort((a, b) => b.score - a.score);
  const segStats = E.segs.map(s => {
    const n = queue.filter(q => q.seg === s).length;
    const book = n * s.conv;
    const memberships = s.memb ? book * s.memb : 0;
    const repl = s.repl ? n * s.repl : 0;
    return { s, n, book, rev: book * s.ticket + memberships * MEMBERSHIP_PRICE, memberships, repl };
  });
  const sum = k => segStats.reduce((t, x) => t + x[k], 0);
  return { queue, excluded, segStats, bookings: sum('book'), revenue: sum('rev'), memberships: sum('memberships'), replLeads: sum('repl') };
}

function buildBoard(days, c, ev, bookings) {
  const r = mulberry32(hashStr(c.name + 'board'));
  const base = days.map((d, i) => {
    let b = 26 + Math.floor(r() * 6);
    if (ev.type === 'heat' && ev.isEvent(d)) b = 44 + (d.hi - c.heatT) * 4;
    else if (ev.type === 'freeze' && ev.isEvent(d)) b = 44 + (c.freezeT - d.lo) * 3;
    else if (i > 0 && ev.isEvent(days[i - 1])) b = 38;
    return Math.min(Math.max(b, 0), 72);
  });
  let lead;
  if (ev.type === 'none') lead = [1, 2, 3, 4, 5, 6];
  else if (ev.idx > 1) lead = Array.from({ length: ev.idx - 1 }, (_, k) => k + 1);
  else lead = days.map((d, i) => i).filter(i => i > 0 && !ev.isEvent(days[i]));
  let remaining = Math.round(bookings);
  const fill = days.map(() => 0);
  for (const i of lead) {
    const f = Math.min(Math.max(0, CAPACITY - base[i]), remaining);
    fill[i] = f; remaining -= f;
  }
  const slack = lead.reduce((t, i) => t + Math.max(0, CAPACITY - base[i]), 0);
  return { base, fill, lead, slack, spill: remaining };
}

// ---------------------------------------------------------------------------
// Rendering
const state = { city: 'phx', scenario: 'heat', selected: null, model: null };

function renderForecast(days, c, ev) {
  $('#forecast').innerHTML = days.map(d => {
    const cls = ev.isEvent(d) ? ev.type : '';
    return `<div class="day ${cls}">
      <div class="dow">${esc(dayLabel(d.date))}</div>
      <div class="hi">${d.hi == null ? '—' : d.hi + '°'}</div>
      <div class="lo">low ${d.lo == null ? '—' : d.lo + '°'}</div>
      <div class="cond" title="${esc(d.cond)}">${esc(d.cond)}</div>
    </div>`;
  }).join('');
}

function renderBanner(c, ev, days, board) {
  const el = $('#banner');
  el.className = 'banner ' + (ev.type === 'none' ? '' : ev.type);
  if (ev.type === 'none') {
    el.innerHTML = `<strong>No weather trigger in ${esc(c.name)} this week.</strong> Nothing reaches ${c.heatT}°F or drops to ${c.freezeT}°F. Outbound runs its evergreen campaign instead: member tune-ups, win-backs and replacement consults. Try a simulated event to see the trigger fire.`;
    return;
  }
  const when = dayLabel(days[ev.idx].date);
  const what = ev.type === 'heat'
    ? `Heat trigger: <strong>${ev.peak}°F</strong> peak, ${ev.n} day${ev.n > 1 ? 's' : ''} at or above ${c.heatT}°F, starting <strong>${esc(when)}</strong>.`
    : `Freeze trigger: lows down to <strong>${ev.peak}°F</strong>, ${ev.n} night${ev.n > 1 ? 's' : ''} at or below ${c.freezeT}°F, starting <strong>${esc(when)}</strong>.`;
  const lead = board.lead.length && ev.idx > 1
    ? ` The board has <strong>${board.slack} open slots</strong> before it hits. The call list below is ranked to fill them first.`
    : ' The event is already here, so Outbound fills the open days around it instead.';
  el.innerHTML = what + lead;
}

function renderKpis(customers, camp, board) {
  const placed = board.fill.reduce((a, b) => a + b, 0);
  const k = [
    ['Customers in CRM', customers.length],
    ['Calls queued', camp.queue.length],
    ['Projected bookings', Math.round(camp.bookings)],
    ['Slow-day slots filled', `${placed}/${board.slack}`, true],
    ['Projected revenue', money(camp.revenue), true],
    ['Replacement leads', `${Math.round(camp.replLeads)} · ${money(camp.replLeads * REPLACEMENT_TICKET)}`],
  ];
  $('#kpis').innerHTML = k.map(([l, v, hl]) => `<div class="kpi ${hl ? 'hl' : ''}"><div class="v">${v}</div><div class="l">${l}</div></div>`).join('');
}

function renderBoard(days, board) {
  const W = 640, H = 260, padL = 30, padB = 34, padT = 14;
  const max = Math.max(CAPACITY + 10, ...board.base.map((b, i) => b + board.fill[i])) + 4;
  const y = v => padT + (H - padT - padB) * (1 - v / max);
  const bw = (W - padL) / days.length;
  let s = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Jobs per day versus capacity">`;
  for (const t of [0, 20, 40, 60]) if (t <= max) s += `<text x="${padL - 6}" y="${y(t) + 4}" text-anchor="end">${t}</text>`;
  days.forEach((d, i) => {
    const x = padL + i * bw + bw * 0.18, w = bw * 0.64;
    const b = board.base[i], f = board.fill[i];
    const within = Math.min(b, CAPACITY), over = Math.max(0, b - CAPACITY);
    s += `<rect x="${x}" y="${y(within)}" width="${w}" height="${y(0) - y(within)}" rx="3" fill="var(--base)"/>`;
    if (over) s += `<rect x="${x}" y="${y(b)}" width="${w}" height="${y(within) - y(b)}" rx="3" fill="var(--over)"/>`;
    if (f) s += `<rect x="${x}" y="${y(b + f)}" width="${w}" height="${y(b) - y(b + f)}" rx="3" fill="var(--accent)"/>`;
    s += `<text class="val" x="${x + w / 2}" y="${y(b + f) - 5}" text-anchor="middle">${b + f}</text>`;
    s += `<text x="${x + w / 2}" y="${H - 14}" text-anchor="middle">${dowOf(d.date)}</text>`;
  });
  s += `<line x1="${padL}" x2="${W}" y1="${y(CAPACITY)}" y2="${y(CAPACITY)}" stroke="var(--text)" stroke-dasharray="5 4" stroke-width="1.2"/>`;
  s += `<text x="${W - 2}" y="${y(CAPACITY) - 5}" text-anchor="end">capacity ${CAPACITY}</text>`;
  s += '</svg>';
  $('#board').innerHTML = s;
  $('#capnote').textContent = `${TECHS} techs × ${JOBS_PER_TECH} jobs/day` + (board.spill > 0 ? ` · ${board.spill} more bookings spill to next week` : '');
}

function renderSegments(camp) {
  const maxN = Math.max(1, ...camp.segStats.map(x => x.n));
  $('#segments').innerHTML = camp.segStats.map(x => `
    <div class="segrow">
      <div class="top"><span class="name">${esc(x.s.name)}</span><span class="muted small">${Math.round(x.s.conv * 100)}% book</span></div>
      <div class="why">${esc(x.s.why)}</div>
      <div class="stats">
        <span><b>${x.n}</b> to call</span>
        <span><b>${Math.round(x.book)}</b> bookings</span>
        <span><b>${money(x.rev)}</b></span>
        ${x.repl ? `<span><b>${Math.round(x.repl)}</b> replacement leads</span>` : ''}
      </div>
      <div class="bar"><i style="width:${(x.n / maxN) * 100}%"></i></div>
    </div>`).join('');
}

function serviceAgo(m) { return m < 12 ? `${m} mo ago` : `${(m / 12).toFixed(1)} yrs ago`; }

function renderCalls(camp) {
  const rows = camp.queue.slice(0, 40);
  $('#calls').innerHTML = `<thead><tr><th>#</th><th>Customer</th><th>Equipment</th><th>Last service</th><th>Segment</th></tr></thead><tbody>` +
    rows.map((q, i) => `<tr data-id="${q.id}" class="${state.selected === q.id ? 'sel' : ''}">
      <td>${i + 1}</td>
      <td>${esc(q.first)} ${esc(q.last[0])}. <span class="muted">· ${esc(q.hood)}</span> ${q.member ? '<span class="chip member">Member</span>' : ''}</td>
      <td>${esc(q.system)} <span class="muted">· ${q.age} yrs</span></td>
      <td>${serviceAgo(q.lastServiceMo)}</td>
      <td><span class="chip">${esc(q.seg.name.split(':')[0])}</span></td>
    </tr>`).join('') + '</tbody>';
  $('#excluded').textContent = `Showing the top ${rows.length} of ${camp.queue.length}. ${camp.excluded.length} matching customers were left out because there is no call consent on file (TCPA).`;
}

function slotFor(q, days, board) {
  const order = [...board.lead, ...days.map((d, i) => i).filter(i => i > 0 && !board.lead.includes(i))];
  const open = order.filter(i => board.fill[i] > 0 || board.base[i] < CAPACITY);
  const a = open[q.id % Math.max(1, Math.min(2, open.length))] ?? 1;
  const b = open.find(i => i !== a) ?? a;
  const win = ['8–10am', '10am–12pm', '1–3pm', '3–5pm'];
  return [`${dowOf(days[a].date)} ${win[q.id % 4]}`, `${dowOf(days[b].date)} ${win[(q.id + 2) % 4]}`];
}

function reasonLine(q, ev, days, c) {
  const when = ev.idx >= 0 ? dowOf(days[ev.idx].date) : '';
  const sys = q.system.toLowerCase();
  if (ev.type === 'heat') {
    if (q.seg.id === 'mem') return `The forecast shows ${ev.peak}° starting ${when}. Your maintenance plan includes an AC tune-up, and you're due, so we're calling members first to get it done before the heat.`;
    if (q.seg.id === 'age') return `Your ${sys} was installed in ${q.installYear}. Systems that age are the ones we get emergency calls about once it hits ${ev.peak}°, so we're offering a check before ${when}.`;
    return `It's been about ${serviceAgo(q.lastServiceMo).replace(' ago', '')} since your last service, and ${ev.peak}° is coming ${when}. A quick tune-up now is a lot cheaper than a no-cool call on the hottest day.`;
  }
  if (ev.type === 'freeze') {
    if (q.seg.id === 'mem') return `Temperatures drop to ${ev.peak}° starting ${when}. Your plan includes a heating safety check, so we're calling members first.`;
    if (q.seg.id === 'pipe') return `Lows of ${ev.peak}° are coming ${when}. We're helping customers with water heaters insulate exposed lines and check the unit before the freeze.`;
    if (q.seg.id === 'age') return `Your ${sys} is from ${q.installYear}. With ${ev.peak}° coming ${when}, we'd rather find a problem now than get a no-heat call at 2am.`;
    return `It's been a while since your last heating service, and ${ev.peak}° is coming ${when}. We have a few openings before then.`;
  }
  if (q.seg.id === 'mem') return `You're due for your seasonal tune-up under your maintenance plan, and we have open slots this week.`;
  if (q.seg.id === 'age') return `Your ${sys} is from ${q.installYear}. We're offering free replacement consults this week, so you can plan ahead instead of replacing it in an emergency.`;
  return `It's been a while since we've seen you, and we have open slots this week for a tune-up at $89.`;
}

function renderScript(q, ev, days, c) {
  if (!q) { $('#script').innerHTML = '<p class="muted">Pick a customer from the list.</p>'; return; }
  const [s1, s2] = slotFor(q, days, state.model.board);
  const offer = q.seg.id === 'mem'
    ? 'It\'s already covered by your plan, so there\'s nothing to pay for the visit.'
    : q.seg.id === 'lap' ? 'We\'re doing it for $89 this week, and you can join the maintenance plan at the visit if you like.'
    : q.seg.id === 'pipe' ? 'The freeze-prep visit is $189 and includes insulating exposed lines.'
    : q.seg.ticket ? `The check is $${q.seg.ticket}, and the tech will give you an honest read on how much life it has left.` : 'The consult is free and takes about 30 minutes.';
  const tag = `WX-${ev.type.toUpperCase()}-${ev.idx >= 0 ? days[ev.idx].date : isoDay(0)}`;
  const payload = {
    action: 'crm.createJob',
    customerId: `C-${10000 + q.id}`,
    jobType: q.seg.id === 'pipe' ? 'Plumbing · Freeze prep' : q.seg.id === 'age' && ev.type === 'none' ? 'Sales · Replacement consult' : 'HVAC · Maintenance',
    equipment: `${q.system} (${q.installYear})`,
    slot: s1,
    campaign: tag,
    tags: [q.seg.id, q.member ? 'member' : 'non-member', 'ai-outbound'],
    notes: `Booked by AI outbound ahead of weather event. Segment: ${q.seg.name}.`,
  };
  $('#script').innerHTML = `
    <div class="script">
      <div class="who"><b>${esc(q.first)} ${esc(q.last)}</b> · ${esc(q.phone)} · ${esc(q.hood)} · ${esc(q.seg.name)}</div>
      <div class="line ai"><span class="sp">Agent</span><span>Hi, is this ${esc(q.first)}? This is the virtual assistant calling for ${esc(c.co)}. Just so you know, this call may be recorded.</span></div>
      <div class="line"><span class="sp">${esc(q.first)}</span><span>Yes, who is this?</span></div>
      <div class="line ai"><span class="sp">Agent</span><span>${esc(reasonLine(q, ev, days, c))}</span></div>
      <div class="line ai"><span class="sp">Agent</span><span>${esc(offer)} I have <b>${esc(s1)}</b> or <b>${esc(s2)}</b>. Which works better?</span></div>
      <div class="branch"><b>If "I'll wait and see"</b>Totally fair. Those days usually fill up once the weather turns, so I can hold ${esc(s1)} for 24 hours with no commitment. Want me to?</div>
      <div class="branch"><b>If "Am I talking to a real person?"</b>I'm an AI assistant for ${esc(c.co)}. I can book this for you, or connect you with someone on the team right now.</div>
      <div class="branch"><b>If "Not interested" or "Don't call me"</b>Understood. I'll take you off these calls. Have a good one. <span class="muted">(Writes do-not-call to the CRM.)</span></div>
      <pre>${esc(JSON.stringify(payload, null, 2))}</pre>
    </div>`;
}

let renderToken = 0;
async function render() {
  const token = ++renderToken;
  const c = CITIES[state.city];
  $('#contractor').textContent = c.co;
  let days, source;
  if (state.scenario === 'live') {
    $('#source').textContent = `Fetching the National Weather Service forecast for ${c.name}…`;
    try {
      const live = await fetchLive(c);
      days = live.days;
      source = `Live NWS forecast for ${c.name} · fetched ${live.at.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}`;
    } catch (e) {
      days = seasonalNormal(c);
      source = `Couldn't reach api.weather.gov, so this shows the seasonal normal for ${c.name} instead.`;
    }
  } else {
    days = simulated(c, state.scenario);
    source = `Simulated ${state.scenario === 'heat' ? 'heatwave' : 'freeze'} for ${c.name} · trigger at ${state.scenario === 'heat' ? c.heatT + '°F high' : c.freezeT + '°F low'}`;
  }
  // Ignore stale renders if the user changed inputs mid-fetch.
  if (token !== renderToken) return;
  $('#source').textContent = source;

  const customers = makeCustomers(state.city);
  const ev = detect(days, c);
  const camp = buildCampaign(customers, ev);
  const board = buildBoard(days, c, ev, camp.bookings);
  state.model = { c, days, ev, camp, board };
  if (!camp.queue.some(q => q.id === state.selected)) state.selected = camp.queue[0]?.id ?? null;

  renderForecast(days, c, ev);
  renderBanner(c, ev, days, board);
  renderKpis(customers, camp, board);
  renderBoard(days, board);
  renderSegments(camp);
  renderCalls(camp);
  renderScript(camp.queue.find(q => q.id === state.selected), ev, days, c);
}

function renderTeardown() {
  $('#hyps').innerHTML = HYPOTHESES.map((h, i) => {
    const calls = CALL_LOG.filter(l => l.hypothesis === i + 1).length;
    return `<article class="card hyp">
      <div class="card-head"><h3>${i + 1}. ${esc(h.title)}</h3><span class="status ${calls ? 'done' : ''}">${calls ? calls + ' call' + (calls > 1 ? 's' : '') + ' logged' : 'Not tested yet'}</span></div>
      <p><span class="k">Why it matters</span><br>${esc(h.why)}</p>
      <p><span class="k">Test</span><br>${esc(h.test)}</p>
    </article>`;
  }).join('');
  $('#logcount').textContent = `${CALL_LOG.length} call${CALL_LOG.length === 1 ? '' : 's'} logged`;
  const head = '<thead><tr><th>Date</th><th>Line called</th><th>Scenario</th><th>Hypothesis</th><th>Outcome</th><th>Note</th></tr></thead>';
  const body = CALL_LOG.length
    ? CALL_LOG.map(l => `<tr><td>${esc(l.date)}</td><td>${esc(l.line)}</td><td>${esc(l.scenario)}</td><td>${esc(l.hypothesis)}</td><td>${esc(l.outcome)}</td><td style="white-space:normal">${esc(l.note)}</td></tr>`).join('')
    : '<tr><td colspan="6" class="muted">No calls logged yet. Results appear here as the tests run.</td></tr>';
  $('#log').innerHTML = head + '<tbody>' + body + '</tbody>';
}

function init() {
  const sel = $('#city');
  sel.innerHTML = Object.entries(CITIES).map(([k, c]) => `<option value="${k}">${esc(c.name)}</option>`).join('');
  sel.value = state.city;
  sel.addEventListener('change', () => { state.city = sel.value; state.selected = null; render(); });
  $('#scenario').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    state.scenario = b.dataset.v;
    for (const x of $('#scenario').children) x.setAttribute('aria-pressed', String(x === b));
    render();
  });
  $('#calls').addEventListener('click', e => {
    const tr = e.target.closest('tr[data-id]'); if (!tr) return;
    state.selected = Number(tr.dataset.id);
    for (const x of $('#calls').querySelectorAll('tr.sel')) x.classList.remove('sel');
    tr.classList.add('sel');
    const { ev, days, c, camp } = state.model;
    renderScript(camp.queue.find(q => q.id === state.selected), ev, days, c);
  });
  renderTeardown();
  render();
}

if (typeof document !== 'undefined') init();
if (typeof module !== 'undefined') module.exports = { CITIES, makeCustomers, simulated, detect, buildCampaign, buildBoard };
