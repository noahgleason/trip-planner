import {
  applyOps, emptyState, dayDate, tripLength, cityForDay, dueDate, addDays, parseDate,
  daysBetween, buildICS, googleCalLink,
} from './shared/core.js';
import { READINESS, KINDS, seedState } from './shared/seed.js';

// ---------------------------------------------------------------- state & sync
const LS = {
  who: 'trip.who', pass: 'trip.pass', local: 'trip.localState',
  get(k) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch { /* private mode */ } },
};

let state = emptyState();
let mode = 'loading'; // 'shared' | 'local' | 'loading'
let me = LS.get(LS.who) || '';
let saving = 0;
let lastError = '';
const ui = { kind: 'All', stopSort: 'votes', showDone: false };

const $ = (s, el = document) => el.querySelector(s);
const h = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = (p) => `${p}-${(crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).slice(2)).slice(0, 13)}`;

function headers() {
  const p = LS.get(LS.pass);
  return { 'content-type': 'application/json', ...(p ? { 'x-trip-pass': p } : {}) };
}

const typing = () => {
  const a = document.activeElement;
  return a && a.closest('#view') && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) && a.type !== 'checkbox';
};

async function load({ quiet = false } = {}) {
  if (saving || (quiet && typing())) return;
  try {
    const r = await fetch('/api/trip', { headers: headers(), cache: 'no-store' });
    if (r.status === 401) return askPasscode();
    const ct = r.headers.get('content-type') || '';
    if (!r.ok || !ct.includes('json')) throw new Error('no-api');
    const data = await r.json();
    const changed = data.version !== state.version || mode !== 'shared';
    state = data;
    mode = 'shared';
    lastError = '';
    if (changed || !quiet) render();
    else setStatus();
  } catch (e) {
    if (mode === 'shared') { lastError = 'Can\'t reach the shared plan. Retrying…'; setStatus(); return; }
    mode = 'local';
    const saved = LS.get(LS.local);
    state = saved ? JSON.parse(saved) : seedState();
    render();
  }
}

async function commit(ops, msg) {
  state = applyOps(state, ops, me || 'Someone');
  render();
  if (msg) toast(msg);
  if (mode === 'local') { LS.set(LS.local, JSON.stringify(state)); return; }
  saving++;
  setStatus();
  try {
    const r = await fetch('/api/trip', { method: 'POST', headers: headers(), body: JSON.stringify({ who: me, ops }) });
    if (r.status === 401) { saving--; return askPasscode(); }
    if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error || r.statusText);
    state = await r.json();
    lastError = '';
  } catch (e) {
    lastError = `Not saved: ${e.message}. Your change will be lost on refresh.`;
  } finally {
    saving--;
    render();
  }
}

function setStatus() {
  const el = $('#sync-status');
  if (!el) return;
  el.classList.toggle('bad', !!lastError || mode === 'local');
  if (lastError) el.textContent = lastError;
  else if (mode === 'local') el.textContent = 'Saved in this browser only';
  else if (saving) el.textContent = 'Saving…';
  else if (state.updatedBy) el.textContent = `Synced. Last edit by ${state.updatedBy}, ${ago(state.updatedAt)}`;
  else el.textContent = 'Synced';
}

function ago(iso) {
  const s = (Date.now() - new Date(iso).getTime()) / 1000;
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.round(s / 60)} min ago`;
  if (s < 86400) return `${Math.round(s / 3600)} h ago`;
  return `${Math.round(s / 86400)} d ago`;
}

let toastTimer;
function toast(t) {
  const el = $('#toast');
  el.textContent = t;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 2200);
}

// ---------------------------------------------------------------- dates
const S = () => state.settings || {};
const fmt = (iso, opts) => (iso ? parseDate(iso).toLocaleDateString('en-US', { timeZone: 'UTC', ...opts }) : '');
const short = (iso) => fmt(iso, { month: 'short', day: 'numeric' });
const longDay = (iso) => fmt(iso, { weekday: 'short', month: 'short', day: 'numeric' });
const todayISO = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
const daysUntil = (iso) => Math.round((parseDate(iso) - parseDate(todayISO())) / 86400000);
const timeRange = (a, b) => {
  if (!b) return time12(a);
  const [x, y] = [time12(a), time12(b)];
  return x.slice(-2) === y.slice(-2) ? `${x.slice(0, -3)}–${y}` : `${x}–${y}`;
};
const time12 = (t) => {
  if (!t) return '';
  const [H, M] = t.split(':').map(Number);
  return `${((H + 11) % 12) + 1}:${String(M).padStart(2, '0')} ${H < 12 ? 'am' : 'pm'}`;
};
function relLabel(n) {
  if (n === 0) return 'today';
  if (n === 1) return 'tomorrow';
  if (n === -1) return 'yesterday';
  return n > 0 ? `in ${n} days` : `${-n} days ago`;
}

function routeStops() {
  const out = [];
  let day = 1;
  for (const r of S().route || []) {
    out.push({ ...r, firstDay: day, lastDay: day + (Number(r.nights) || 0) });
    day += Number(r.nights) || 0;
  }
  return out;
}

const color = (name) => {
  let x = 0;
  for (const c of String(name)) x = (x * 31 + c.charCodeAt(0)) % 360;
  return `hsl(${x} 38% 42%)`;
};
const initials = (n) => String(n).split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase();
const avatar = (n) => `<span class="avatar" style="background:${color(n)}" title="${h(n)}">${h(initials(n))}</span>`;

// ---------------------------------------------------------------- rendering
const views = { overview, dates, suggestions, stops: suggestions, deadlines, itinerary, crew, flights, notes, settings };
// Pages that aren't in the sidebar light up the section they belong to.
const NAV_PARENT = { deadlines: 'overview', notes: 'overview', flights: 'crew', stops: 'suggestions' };

function render() {
  const route = (location.hash || '#overview').slice(1).split('/')[0];
  const view = views[route] ? route : 'overview';
  const navView = NAV_PARENT[view] || view;
  document.querySelectorAll('.nav a, .rail-foot .settings-link').forEach((a) => a.setAttribute('aria-current', a.getAttribute('href') === `#${navView}` ? 'page' : 'false'));
  $('#brand-name').textContent = S().tripName || 'Trip planner';
  document.title = `${S().tripName || 'Trip'} planner`;
  renderWho();
  renderBanner();
  const scrollY = window.scrollY;
  $('#view').innerHTML = views[view]();
  window.scrollTo(0, scrollY);
  setStatus();
}

function renderWho() {
  const sel = $('#who-select');
  const names = state.crew.map((c) => c.name);
  sel.innerHTML = `<option value="">Pick your name</option>${names.map((n) => `<option ${n === me ? 'selected' : ''}>${h(n)}</option>`).join('')}<option value="__add">Add me…</option>`;
}

function renderBanner() {
  const b = $('#banner');
  if (mode === 'local') {
    b.innerHTML = `<div class="banner sheet bad"><strong>You're looking at a local copy.</strong> The shared backend isn't running, so changes save only in this browser. Deploy to Netlify (or run <code>node dev-server.mjs</code>) to share with the group.</div>`;
  } else if (!me && mode === 'shared') {
    b.innerHTML = `<div class="banner sheet"><strong>Who's this?</strong> Pick your name under "You are" so your votes and checklist count. <button class="btn sm primary" data-act="add-me">Add my name</button></div>`;
  } else b.innerHTML = '';
}

function pageHead(title, lede = '', actions = '') {
  return `<header class="page-head"><h1>${h(title)}</h1>${actions ? `<div class="actions">${actions}</div>` : ''}${lede ? `<p class="lede">${lede}</p>` : ''}</header>`;
}

// ---- overview
function overview() {
  const s = S();
  const len = tripLength(s);
  const end = s.startDate ? dayDate(s, len) : '';
  const until = s.startDate ? daysUntil(s.startDate) : null;
  let countdown = '';
  if (until != null) {
    if (until > 0) countdown = `<span class="count">${until} days</span> until we land`;
    else if (until > -len) countdown = `<span class="count">Day ${1 - until}</span> of ${len}`;
    else countdown = 'Trip complete';
  }
  const stops = routeStops();
  const station = (r, i) => {
    const next = stops[i + 1];
    const cross = next && next.country !== r.country;
    const cls = [r.country === 'China' ? 'china' : 'japan', cross ? 'cross' : ''].join(' ');
    return `<button class="station ${cls}" data-act="goto-day" data-day="${r.firstDay}" aria-label="${h(r.city)}, ${r.nights} nights, see day ${r.firstDay}">
      <span class="nights">${r.nights} night${r.nights == 1 ? '' : 's'}</span>
      <span class="line" aria-hidden="true"></span><span class="dot" aria-hidden="true"></span>
      <span class="city">${h(r.city)}</span>
      <span class="when">${s.startDate ? `${short(dayDate(s, r.firstDay))}` : ''}</span>
    </button>`;
  };
  const home = s.startDate ? `<div class="station" style="flex:.55" aria-hidden="true"><span class="nights"></span><span class="dot" style="width:16px;height:16px;border-width:4px;border-color:var(--muted);margin-top:11px"></span><span class="city" style="font-size:.95rem;color:var(--muted)">Home</span><span class="when">${short(end)}</span></div>` : '';

  const upcoming = state.deadlines
    .filter((d) => !d.done)
    .map((d) => ({ ...d, due: dueDate(s, d) }))
    .sort((a, b) => a.due.localeCompare(b.due))
    .slice(0, 5);
  const top = [...state.stops].sort((a, b) => score(b) - score(a)).filter((x) => score(x) > 0).slice(0, 5);
  const pinned = state.notes.filter((n) => n.pinned);

  return `
  <section class="hero">
    <h1>${h(s.tripName || 'Our trip')}</h1>
    <p class="dates">${s.startDate ? `${longDay(s.startDate)} to ${longDay(end)}, ${fmt(end, { year: 'numeric' })}. ${len} days${stops.length ? `, ${stops.length} cities` : ''}.` : 'Set your dates on the Dates page.'} ${countdown}</p>
    ${s.datesTentative ? '<a class="tentative" href="#dates">Dates aren\'t locked yet. Suggest dates or vote on the Dates page.</a>' : ''}
  </section>
  ${stops.length ? `<section class="route sheet" aria-label="Route">
    <div class="route-track">${stops.map(station).join('')}${home}</div>
    <div class="route-legend"><span><i style="background:var(--japan)"></i>Japan</span><span><i style="background:var(--china)"></i>China</span><span><i style="background:repeating-linear-gradient(90deg,var(--japan) 0 6px,transparent 6px 9px,var(--china) 9px 15px,transparent 15px 18px)"></i>Flight between countries</span></div>
  </section>` : `<section class="route sheet route-empty" aria-label="Route">
    <h2>No cities yet</h2>
    <p class="muted">Everything starts from scratch. Add places on <a href="#suggestions">Suggestions</a>, vote for the ones you want, then add the winning cities to the route in <a href="#settings">Trip settings</a>.</p>
  </section>`}
  <div class="ov-grid">
    <section>
      <h2>Coming up <a href="#deadlines">All deadlines</a></h2>
      <ul class="mini-list sheet" style="padding:4px 16px">
        ${upcoming.length ? upcoming.map((d) => {
          const n = d.due ? daysUntil(d.due) : null;
          return `<li><span class="date">${h(short(d.due))}</span><span class="grow">${h(d.title)}${d.owner ? ` <span class="muted small">(${h(d.owner)})</span>` : ''}</span>${n != null && n < 0 ? '<span class="stamp">Overdue</span>' : `<span class="muted small">${relLabel(n)}</span>`}</li>`;
        }).join('') : '<li class="muted">Everything is done.</li>'}
      </ul>
    </section>
    <section>
      <h2>Top suggestions <a href="#suggestions">All suggestions</a></h2>
      <ul class="mini-list sheet" style="padding:4px 16px">
        ${top.length ? top.map((t) => `<li><span class="date">${score(t)} vote${score(t) === 1 ? '' : 's'}</span><span class="grow">${h(t.name)} <span class="muted small">${h([t.kind, t.city].filter(Boolean).join(', '))}</span></span></li>`).join('') : (state.stops.length ? '<li class="muted">No votes yet. <a href="#suggestions">Vote for what you want to do</a>.</li>' : '<li class="muted">Nothing suggested yet. <a href="#suggestions">Add the first one</a>.</li>')}
      </ul>
    </section>
    <section>
      <h2>Pinned decisions <a href="#notes">All</a></h2>
      ${pinned.length ? pinned.map((n) => `<div class="note sheet pinned"><p class="text">${h(n.text)}</p></div>`).join('') : '<p class="muted">Nothing pinned yet.</p>'}
    </section>
  </div>`;
}

// ---- dates
const rangeLabel = (a, b) => `${longDay(a)} to ${longDay(b)}`;
const rangeDays = (a, b) => daysBetween(a, b) + 1;
/** A person's days with the group; anyone who hasn't said otherwise is on the group dates. */
const personRange = (c) => (c.from && c.to ? { from: c.from, to: c.to, own: true } : { from: S().startDate, to: S().endDate || dayDate(S(), tripLength(S())), own: false });
const isHere = (c, date) => {
  const r = personRange(c);
  return !r.from || !r.to || (date >= r.from && date <= r.to);
};

function dates() {
  const s = S();
  const end = s.startDate ? dayDate(s, tripLength(s)) : '';
  const ideas = [...(state.dateIdeas || [])].sort((a, b) => score(b) - score(a) || a.start.localeCompare(b.start));
  const idea = (d) => {
    const mine = !!(d.votes || {})[me];
    const current = d.start === s.startDate && d.end === end;
    return `<article class="stop">
      <button class="vote" aria-pressed="${mine}" data-act="date-vote" data-id="${h(d.id)}" aria-label="${mine ? 'Remove your vote for' : 'Vote for'} ${h(rangeLabel(d.start, d.end))}"><span class="n">${score(d)}</span><span class="l">${mine ? 'works' : 'vote'}</span></button>
      <div>
        <h3 class="name">${h(rangeLabel(d.start, d.end))}</h3>
        <div class="where"><span class="chip">${rangeDays(d.start, d.end)} days</span>${current ? '<span class="chip japan">Current plan</span>' : ''}${d.createdBy ? `<span class="muted small">Suggested by ${h(d.createdBy)}</span>` : ''}</div>
        ${d.note ? `<p class="blurb">${h(d.note)}</p>` : ''}
        ${score(d) ? `<div class="voters">${Object.keys(d.votes).map(avatar).join('')}</div>` : ''}
      </div>
      <div class="side">
        ${current ? '' : `<button class="btn sm" data-act="use-dates" data-id="${h(d.id)}">Use these dates</button>`}
        <button class="icon-btn" data-act="edit" data-coll="dateIdeas" data-id="${h(d.id)}">Edit</button>
      </div>
    </article>`;
  };

  return pageHead('Dates',
    'MSU and U-M graduations are May 7–9, 2027. The plan is to leave about two weeks later, on a Tuesday or Wednesday, for about two weeks. Suggest a window, vote for every one that works for you, and add your own dates if you\'re arriving late or leaving early.',
    `<button class="btn" data-act="my-dates">Set my dates</button><button class="btn primary" data-act="new" data-coll="dateIdeas">Suggest dates</button>`)
    + `<section class="plan-dates sheet">
        <div><span class="small muted">The plan right now</span>
          <p class="big">${s.startDate ? h(rangeLabel(s.startDate, end)) : 'No dates yet'}</p>
          <p class="small muted">${s.startDate ? `${tripLength(s)} days. ` : ''}${s.datesTentative ? 'Not locked: still open to suggestions.' : 'Locked in. Book flights around these.'}</p></div>
        <button class="btn ${s.datesTentative ? 'primary' : ''}" data-act="lock-dates">${s.datesTentative ? 'Lock these dates' : 'Reopen dates'}</button>
      </section>
      <section class="section"><h2>Suggested dates</h2>
        <div class="stops">${ideas.length ? ideas.map(idea).join('') : '<p class="empty">No suggestions yet.</p>'}</div>
      </section>
      <section class="section"><h2>Everyone's dates</h2>${whoWhen()}</section>`;
}

function whoWhen() {
  const s = S();
  if (!state.crew.length) return '<p class="empty sheet">Nobody has added their name yet. Pick "Add me…" under "You are", then set your dates.</p>';
  const tripEnd = s.startDate ? dayDate(s, tripLength(s)) : '';
  const people = state.crew.map((c) => ({ c, ...personRange(c) })).filter((p) => p.from && p.to);
  if (!people.length) return '<p class="empty sheet">Set the trip dates first.</p>';

  // Summary: when is the whole crew together, and who differs from the group dates.
  const latestStart = people.reduce((m, p) => (p.from > m ? p.from : m), people[0].from);
  const earliestEnd = people.reduce((m, p) => (p.to < m ? p.to : m), people[0].to);
  const together = latestStart <= earliestEnd
    ? `<p><strong>All ${people.length} of us overlap ${h(rangeLabel(latestStart, earliestEnd))}</strong> <span class="muted">(${rangeDays(latestStart, earliestEnd)} days).</span></p>`
    : `<p><strong>There's no day when all ${people.length} of us are there.</strong> <span class="muted">Worth sorting out before anyone books.</span></p>`;
  const diffs = [];
  for (const p of people.filter((x) => x.own)) {
    if (s.startDate && p.from > s.startDate) diffs.push(`${h(p.c.name)} joins ${h(longDay(p.from))}, ${daysBetween(s.startDate, p.from)} day${daysBetween(s.startDate, p.from) === 1 ? '' : 's'} after the group`);
    if (s.startDate && p.from < s.startDate) diffs.push(`${h(p.c.name)} gets there ${h(longDay(p.from))}, ${daysBetween(p.from, s.startDate)} day${daysBetween(p.from, s.startDate) === 1 ? '' : 's'} early`);
    if (tripEnd && p.to < tripEnd) diffs.push(`${h(p.c.name)} heads home ${h(longDay(p.to))}, ${daysBetween(p.to, tripEnd)} day${daysBetween(p.to, tripEnd) === 1 ? '' : 's'} early`);
    if (tripEnd && p.to > tripEnd) diffs.push(`${h(p.c.name)} stays until ${h(longDay(p.to))}, ${daysBetween(tripEnd, p.to)} day${daysBetween(tripEnd, p.to) === 1 ? '' : 's'} after`);
  }
  const unset = people.filter((p) => !p.own).map((p) => p.c.name);

  // Timeline from the earliest to the latest day anyone is there, with the group dates shaded.
  let lo = people.reduce((m, p) => (p.from < m ? p.from : m), s.startDate || people[0].from);
  let hi = people.reduce((m, p) => (p.to > m ? p.to : m), tripEnd || people[0].to);
  const span = rangeDays(lo, hi);
  const pct = (iso) => (daysBetween(lo, iso) / span) * 100;
  const band = s.startDate ? `<span class="tl-trip" style="left:${pct(s.startDate)}%;width:${(rangeDays(s.startDate, tripEnd) / span) * 100}%"></span>` : '';
  const ticks = [];
  for (let i = 0; i < span; i += span > 24 ? 7 : span > 10 ? 3 : 1) ticks.push(`<span style="left:${(i / span) * 100}%">${h(short(addDays(lo, i)))}</span>`);
  const row = (p) => {
    const cls = !p.own ? 'unset' : p.c.datesStatus === 'firm' ? 'firm' : 'maybe';
    const label = !p.own ? 'Group dates (not set)' : `${short(p.from)} to ${short(p.to)}${p.c.datesStatus === 'firm' ? ', firm' : ', tentative'}`;
    return `<div class="tl-row">
      <div class="tl-name">${avatar(p.c.name)}<span><strong>${h(p.c.name)}</strong>${p.c.name === me ? ' <span class="muted small">(you)</span>' : ''}<br><span class="small muted">${h(label)}</span></span></div>
      <div class="tl-track">${band}<span class="tl-bar ${cls}" style="left:${pct(p.from)}%;width:${(rangeDays(p.from, p.to) / span) * 100}%" title="${h(p.c.name)}: ${h(rangeLabel(p.from, p.to))}"></span></div>
      <button class="icon-btn" data-act="edit-dates" data-id="${h(p.c.id)}" aria-label="Edit ${h(p.c.name)}'s dates">Edit</button>
      ${p.c.datesNote ? `<p class="tl-note small">${h(p.c.datesNote)}</p>` : ''}
    </div>`;
  };
  people.sort((a, b) => (a.own === b.own ? a.from.localeCompare(b.from) || a.c.name.localeCompare(b.c.name) : a.own ? -1 : 1));

  return `<div class="sheet who-when">
      ${together}
      ${diffs.length ? `<ul class="small">${diffs.map((d) => `<li>${d}</li>`).join('')}</ul>` : ''}
      ${unset.length ? `<p class="small muted">No dates yet, so shown on the group dates: ${unset.map(h).join(', ')}.</p>` : ''}
    </div>
    <div class="timeline">
      <div class="tl-row tl-axis"><div></div><div class="tl-ticks">${ticks.join('')}</div><div></div></div>
      ${people.map(row).join('')}
    </div>
    <p class="small muted tl-legend"><span><i class="tl-bar firm"></i>Firm</span><span><i class="tl-bar maybe"></i>Tentative</span><span><i class="tl-bar unset"></i>Not set yet</span><span><i class="tl-trip"></i>Group dates</span></p>`;
}

// ---- deadlines
function deadlines() {
  const s = S();
  const list = state.deadlines
    .map((d) => ({ ...d, due: dueDate(s, d) }))
    .filter((d) => ui.showDone || !d.done)
    .sort((a, b) => (a.due || '9999').localeCompare(b.due || '9999'));
  const doneN = state.deadlines.filter((d) => d.done).length;
  const groups = {};
  for (const d of list) {
    const k = d.due ? fmt(d.due, { month: 'long', year: 'numeric' }) : 'No date';
    (groups[k] ||= []).push(d);
  }
  const owners = state.crew.map((c) => c.name);
  const row = (d) => {
    const n = d.due ? daysUntil(d.due) : null;
    const overdue = !d.done && n != null && n < 0;
    return `<div class="dl ${d.done ? 'done' : ''} ${overdue ? 'overdue' : ''}">
      <input class="check" type="checkbox" ${d.done ? 'checked' : ''} data-act="dl-done" data-id="${h(d.id)}" aria-label="Mark ${h(d.title)} done">
      <div class="due">${h(short(d.due)) || '—'}<small>${n != null ? relLabel(n) : ''}</small></div>
      <div>
        <div class="title">${h(d.title)} ${overdue ? '<span class="stamp">Overdue</span>' : ''}</div>
        <div class="meta">
          ${d.category ? `<span class="chip">${h(d.category)}</span>` : ''}
          <select class="small" data-act="dl-owner" data-id="${h(d.id)}" aria-label="Owner for ${h(d.title)}" style="min-height:28px;padding:2px 6px">
            <option value="">No owner</option>${['Everyone', ...owners].map((o) => `<option ${o === d.owner ? 'selected' : ''}>${h(o)}</option>`).join('')}
          </select>
          ${d.done && d.updatedBy ? `<span class="muted small">Done by ${h(d.updatedBy)}</span>` : ''}
        </div>
      </div>
      <div class="tools"><button class="icon-btn" data-act="edit" data-coll="deadlines" data-id="${h(d.id)}">Edit</button></div>
      ${d.detail ? `<p class="detail">${h(d.detail)}</p>` : ''}
    </div>`;
  };
  return pageHead('Deadlines',
    'Dates move with the trip: change the start date in Trip settings and every "days before" deadline shifts with it. Assign an owner so nothing falls through the cracks.',
    `<button class="btn" data-act="toggle-done">${ui.showDone ? 'Hide' : 'Show'} done (${doneN})</button>
     <button class="btn" data-act="ics" data-kind="deadlines">Add to calendar (.ics)</button>
     <button class="btn primary" data-act="new" data-coll="deadlines">Add deadline</button>`)
    + (Object.keys(groups).length ? Object.entries(groups).map(([k, v]) => `<section class="month"><h2>${h(k)}</h2>${v.map(row).join('')}</section>`).join('') : '<p class="empty">All caught up.</p>');
}

// ---- suggestions
const score = (st) => Object.keys(st.votes || {}).length;
const KIND_LABEL = { All: 'All', Place: 'Places', Food: 'Food', City: 'Cities', Stay: 'Stays', Other: 'Other' };
const KIND_NEW = { All: 'Add a suggestion', Place: 'Suggest a place', Food: 'Suggest food', City: 'Suggest a city', Stay: 'Suggest a stay', Other: 'Add a suggestion' };
const kindOf = (st) => st.kind || 'Place';
const plannable = (st) => ['Place', 'Food'].includes(kindOf(st));

function suggestions() {
  const list = state.stops.filter((x) => ui.kind === 'All' || kindOf(x) === ui.kind);
  list.sort(ui.stopSort === 'votes' ? (a, b) => score(b) - score(a) || a.name.localeCompare(b.name) : (a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
  const count = (k) => (k === 'All' ? state.stops.length : state.stops.filter((x) => kindOf(x) === k).length);
  const seg = (key, opts, label = (o) => o) => `<div class="seg" role="group">${opts.map((o) => `<button aria-pressed="${ui[key] === o}" data-act="ui" data-key="${key}" data-val="${h(o)}">${h(label(o))}</button>`).join('')}</div>`;
  const planned = new Set(state.events.map((e) => e.stopId).filter(Boolean));
  const row = (st) => {
    const mine = !!(st.votes || {})[me];
    const where = [st.city, st.country && st.country !== 'Either' ? st.country : ''].filter(Boolean).join(', ');
    return `<article class="stop">
      <button class="vote" aria-pressed="${mine}" data-act="vote" data-id="${h(st.id)}" aria-label="${mine ? 'Remove your vote for' : 'Vote for'} ${h(st.name)}"><span class="n">${score(st)}</span><span class="l">${mine ? 'voted' : 'vote'}</span></button>
      <div>
        <h3 class="name">${h(st.name)}</h3>
        <div class="where"><span class="chip">${h(kindOf(st))}</span>${where ? `<span class="muted small">${h(where)}</span>` : ''}${st.createdBy ? `<span class="muted small">· from ${h(st.createdBy)}</span>` : ''}</div>
        ${st.blurb ? `<p class="blurb">${h(st.blurb)}</p>` : ''}
        ${st.booking ? `<p class="booking">Book ahead: ${h(st.booking)}</p>` : ''}
        ${st.link ? `<p class="small"><a href="${h(safeUrl(st.link))}" target="_blank" rel="noopener">More info</a></p>` : ''}
        ${score(st) ? `<div class="voters">${Object.keys(st.votes).map(avatar).join('')}</div>` : ''}
      </div>
      <div class="side">
        ${!plannable(st) ? '' : planned.has(st.id) ? '<span class="chip">In itinerary</span>' : `<button class="btn sm" data-act="plan-stop" data-id="${h(st.id)}">Add to itinerary</button>`}
        <button class="icon-btn" data-act="edit" data-coll="stops" data-id="${h(st.id)}">Edit</button>
      </div>
    </article>`;
  };
  const kinds = ['All', ...KINDS].filter((k) => k === 'All' || k === ui.kind || count(k));
  return pageHead('Suggestions',
    'Anything you want the group to consider: a place, a food spot, a whole city, somewhere to stay. Vote for as many as you like.',
    `<button class="btn primary" data-act="new-suggestion">${h(KIND_NEW[ui.kind] || KIND_NEW.All)}</button>`)
    + (state.stops.length ? `<div class="filters">${seg('kind', kinds, (k) => `${KIND_LABEL[k]} ${count(k)}`)}<span class="spacer"></span>${seg('stopSort', ['votes', 'newest'], (o) => (o === 'votes' ? 'Most votes' : 'Newest'))}</div>` : '')
    + `<div class="stops">${list.length ? list.map(row).join('') : state.stops.length ? `<p class="empty">No ${h(KIND_LABEL[ui.kind].toLowerCase())} yet.</p>` : `<div class="empty sheet"><p>Nothing suggested yet. What do you want to do?</p><p class="kind-starts">${KINDS.map((k) => `<button class="btn sm" data-act="new-suggestion" data-kind="${k}">${h(KIND_NEW[k])}</button>`).join('')}</p></div>`}</div>`;
}

// ---- itinerary
function itinerary() {
  const s = S();
  if (!s.startDate) return pageHead('Itinerary', 'Set a start date in Trip settings first.');
  const len = tripLength(s);
  const today = todayISO();
  const calUrl = `${location.origin}/api/calendar.ics${LS.get(LS.pass) ? `?key=${encodeURIComponent(LS.get(LS.pass))}` : ''}`;
  const byDay = {};
  for (const e of state.events) (byDay[e.day] ||= []).push(e);
  const out = [];
  const nav = [];
  for (let d = 1; d <= len; d++) {
    const date = dayDate(s, d);
    const city = cityForDay(s, d);
    const evs = (byDay[d] || []).sort((a, b) => (a.start || '00:00').localeCompare(b.start || '00:00'));
    const cls = city.city ? (city.country === 'China' ? 'china' : 'japan') : '';
    const away = state.crew.filter((c) => !isHere(c, date));
    nav.push(`<a href="#itinerary/${d}" class="${cls}" data-act="goto-day" data-day="${d}">${d}</a>`);
    out.push(`<section class="day ${date === today ? 'today' : ''}" id="day-${d}">
      <div class="day-head"><span class="num">${d}</span><span class="date">${h(longDay(date))}</span>${city.city ? `<span class="chip ${cls}">${h(city.city)}</span>` : '<span class="chip">City TBD</span>'}${d === len ? '<span class="chip">Fly home</span>' : ''}${away.length ? `<span class="chip" title="Not here: ${h(away.map((c) => c.name).join(', '))}">${state.crew.length - away.length} of ${state.crew.length} here</span>` : ''}<span class="spacer"></span><button class="btn sm" data-act="new-event" data-day="${d}">Add event</button></div>
      ${evs.length ? evs.map((e) => `<div class="ev">
        <div class="time">${e.start ? timeRange(e.start, e.end) : 'All day'}</div>
        <div>
          <div class="title">${h(e.title)}${e.who ? ` <span class="chip">${h(e.who)}</span>` : ''}</div>
          ${e.location ? `<div class="loc"><a href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${e.location}, ${city.city}`)}" target="_blank" rel="noopener">${h(e.location)}</a></div>` : ''}
          ${e.notes ? `<p class="notes">${h(e.notes)}</p>` : ''}
        </div>
        <div class="tools"><a class="icon-btn" href="${h(googleCalLink(state, e))}" target="_blank" rel="noopener" title="Add this event to Google Calendar">+ GCal</a><button class="icon-btn" data-act="edit" data-coll="events" data-id="${h(e.id)}">Edit</button></div>
      </div>`).join('') : '<p class="empty-day">Nothing planned yet.</p>'}
    </section>`);
  }
  const orphans = state.events.filter((e) => !(Number(e.day) >= 1 && Number(e.day) <= len));
  if (orphans.length) out.push(`<section class="day"><div class="day-head"><span class="date">Outside the trip dates</span></div>${orphans.map((e) => `<div class="ev"><div class="time">Day ${h(e.day)}</div><div class="title">${h(e.title)}</div><div class="tools"><button class="icon-btn" data-act="edit" data-coll="events" data-id="${h(e.id)}">Edit</button></div></div>`).join('')}</section>`);

  return pageHead('Itinerary',
    'Times are local: Japan time in Japan, China time in China. Exported calendar events land at the right moment wherever your phone is.',
    `<button class="btn" onclick="window.print()">Print</button><button class="btn primary" data-act="new-event" data-day="1">Add event</button>`)
    + `<details class="export sheet">
        <summary><h3>Put it in Google Calendar</h3></summary>
        <div class="row"><strong class="small" style="min-width:140px">Live subscription</strong><code>${h(calUrl)}</code><button class="btn sm" data-act="copy" data-text="${h(calUrl)}">Copy link</button></div>
        <p class="small muted">In Google Calendar on a computer: Other calendars, +, From URL, paste the link. It stays in sync as the plan changes (Google refreshes subscribed calendars every several hours). Works only once the site is deployed.</p>
        <div class="row"><strong class="small" style="min-width:140px">One-time file</strong><button class="btn sm" data-act="ics" data-kind="itinerary">Download itinerary (.ics)</button><span class="small muted">Import it at Settings, Import &amp; export. Re-importing updates events instead of duplicating them.</span></div>
      </details>
      <nav class="daynav" aria-label="Jump to day">${nav.join('')}</nav>${out.join('')}`;
}

// ---- crew
function crew() {
  const rows = state.crew.map((c) => {
    const done = READINESS.filter((r) => c.checks && c.checks[r.key]).length;
    return `<tr><th scope="row">${avatar(c.name)} ${h(c.name)}${c.name === me ? ' <span class="muted small">(you)</span>' : ''} <button class="icon-btn" data-act="edit" data-coll="crew" data-id="${h(c.id)}" aria-label="Edit ${h(c.name)}">Edit</button></th>
      ${READINESS.map((r) => {
        const on = !!(c.checks && c.checks[r.key]);
        return `<td><button class="tick" aria-pressed="${on}" data-act="check" data-id="${h(c.id)}" data-key="${r.key}" aria-label="${h(c.name)}: ${h(r.label)}">✓</button></td>`;
      }).join('')}<td class="total">${done}/${READINESS.length}</td></tr>`;
  }).join('');
  return pageHead('Crew',
    'Tick off your own row as you go. The group can see at a glance who still needs a visa, a flight or a data plan.',
    `<button class="btn" data-act="new" data-coll="crew">Add person</button><button class="btn primary" data-act="new" data-coll="flights">Add my flight</button>`)
    + (state.crew.length ? `<div class="matrix-wrap"><table class="matrix"><thead><tr><th></th>${READINESS.map((r) => `<th scope="col">${h(r.label)}</th>`).join('')}<th scope="col">Done</th></tr></thead><tbody>${rows}</tbody></table></div>` : '<p class="empty sheet">Add everyone who\'s coming. Each person can then pick their name under "You are".</p>')
    + `<section class="section"><h2>Flights</h2>${flightBoards()}</section>`;
}

// ---- flights
function flights() {
  return pageHead('Flights',
    'Everyone adds their own flights once booked, so the group knows who lands when and can share rides from the airport. Times are local to each airport.',
    `<button class="btn primary" data-act="new" data-coll="flights">Add my flight</button>`) + flightBoards();
}
function flightBoards() {
  if (!state.flights.length) return '<p class="muted">No flights added yet. Once you book, hit "Add my flight" so the group can see who lands when.</p>';
  const legs = ['Outbound', 'Within the trip', 'Return'];
  const fmtDT = (v) => (v ? new Date(v + 'Z').toLocaleString('en-US', { timeZone: 'UTC', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) : '');
  const table = (leg) => {
    const fs = state.flights.filter((f) => (f.leg || 'Outbound') === leg).sort((a, b) => (leg === 'Return' ? (a.depart || '').localeCompare(b.depart || '') : (a.arrive || '').localeCompare(b.arrive || '')));
    if (!fs.length) return `<p class="muted small" style="padding:8px 0">No ${leg.toLowerCase()} flights added.</p>`;
    return `<div class="matrix-wrap"><table class="board"><thead><tr><th>Who</th><th>Flight</th><th>From</th><th>Departs</th><th>To</th><th>Arrives</th><th></th></tr></thead><tbody>
      ${fs.map((f) => `<tr><td>${h(f.person)}</td><td><span class="fno">${h(f.flightNo)}</span><br><span class="small muted">${h(f.airline)}</span></td><td>${h(f.from)}</td><td>${fmtDT(f.depart)}</td><td>${h(f.to)}</td><td>${fmtDT(f.arrive)}</td><td><button class="icon-btn" data-act="edit" data-coll="flights" data-id="${h(f.id)}">Edit</button></td></tr>`).join('')}
    </tbody></table></div>`;
  };
  const booked = new Set(state.flights.filter((f) => f.leg !== 'Within the trip').map((f) => f.person));
  const missing = state.crew.filter((c) => !booked.has(c.name)).map((c) => c.name);
  return (missing.length && state.crew.length ? `<p class="small" style="margin-bottom:12px">Still to add flights: ${missing.map(h).join(', ')}</p>` : '')
    + legs.map((l) => `<section class="section"><h2>${l === 'Outbound' ? 'Arrivals in Japan' : l === 'Return' ? 'Flights home' : 'Within the trip'}</h2>${table(l)}</section>`).join('');
}

// ---- notes
function notes() {
  const list = [...state.notes].sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0) || (b.createdAt || '').localeCompare(a.createdAt || ''));
  return pageHead('Decisions & notes',
    'Things the group has agreed on, plus anything worth remembering. Pin the important ones so they show on the overview.',
    '')
    + `<form class="sheet" style="padding:14px;margin-bottom:18px;display:grid;gap:10px" data-form="note"><label class="field"><span>New note or decision</span><textarea name="text" required placeholder="e.g. We're splitting accommodation evenly; Sam books the Kyoto apartment."></textarea></label><div style="display:flex;gap:12px;align-items:center"><label class="small"><input type="checkbox" name="pinned"> Pin to overview</label><span class="spacer"></span><button class="btn primary">Post note</button></div></form>`
    + (list.length ? list.map((n) => `<article class="note sheet ${n.pinned ? 'pinned' : ''}"><p class="text">${h(n.text)}</p><div class="meta">${n.createdBy ? avatar(n.createdBy) : ''}<span>${h(n.createdBy || '')}${n.createdAt ? `, ${ago(n.createdAt)}` : ''}</span><span class="spacer"></span><button class="icon-btn" data-act="pin" data-id="${h(n.id)}">${n.pinned ? 'Unpin' : 'Pin'}</button><button class="icon-btn" data-act="edit" data-coll="notes" data-id="${h(n.id)}">Edit</button></div></article>`).join('') : '<p class="empty">No notes yet.</p>');
}

// ---- settings
function settings() {
  const s = S();
  return pageHead('Trip settings', 'Changing the dates shifts every itinerary day and deadline automatically. The group can suggest and vote on dates on the <a href="#dates">Dates</a> page.')
    + `<form class="form-grid" data-form="settings">
      <label class="field"><span>Trip name</span><input type="text" name="tripName" value="${h(s.tripName)}"></label>
      <label class="small"><input type="checkbox" name="datesTentative" ${s.datesTentative ? 'checked' : ''}> Dates are still a placeholder (shows a reminder on the overview)</label>
      <div class="two">
        <label class="field"><span>First day of the trip (Day 1)</span><input type="date" name="startDate" value="${h(s.startDate)}"><span class="hint">Flights from the US usually leave the day before and cross the date line.</span></label>
        <label class="field"><span>Last day (flying home)</span><input type="date" name="endDate" value="${h(s.endDate)}"></label>
      </div>
      <div class="field"><span>Route</span>
        <div class="route-edit">${(s.route || []).map((r, i) => `<div class="route-row">
          <input type="text" name="city-${i}" value="${h(r.city)}" aria-label="City ${i + 1}">
          <select name="country-${i}" aria-label="Country ${i + 1}">${['Japan', 'China'].map((c) => `<option ${c === r.country ? 'selected' : ''}>${c}</option>`).join('')}</select>
          <input type="number" min="0" max="30" name="nights-${i}" value="${h(r.nights)}" aria-label="Nights in ${h(r.city)}">
          <span><button type="button" class="icon-btn" data-act="route-move" data-i="${i}" data-dir="-1" aria-label="Move up">Up</button><button type="button" class="icon-btn" data-act="route-del" data-i="${i}">Remove</button></span>
        </div>`).join('')}</div>
        ${(s.route || []).length ? '' : '<p class="muted small">No cities yet. Add them once the group has voted on stops.</p>'}<span class="hint">City, country, nights. Events stay on their day number, so check the itinerary after reordering cities.</span>
        <div><button type="button" class="btn sm" data-act="route-add">Add city</button></div>
      </div>
      <div><button class="btn primary">Save settings</button></div>
    </form>
    <section class="section"><h2>Backup</h2><p class="muted" style="margin-bottom:10px">Download everything as a file, just in case.</p>
      <button class="btn" data-act="backup">Download backup (.json)</button>
      <button class="btn danger" data-act="reset">Reset to the starter plan</button>
    </section>`;
}

// ---------------------------------------------------------------- forms
const crewNames = () => state.crew.map((c) => c.name);
const dayOptions = () => {
  const s = S();
  const out = [];
  for (let d = 1; d <= tripLength(s); d++) out.push([String(d), `Day ${d}, ${s.startDate ? longDay(dayDate(s, d)) : ''} (${cityForDay(s, d).city})`]);
  return out;
};

const SCHEMAS = {
  crew: { title: 'Person', fields: [['name', 'Name', 'text', { required: true }], ['home', 'Home airport', 'text', { placeholder: 'e.g. DTW' }], ['notes', 'Notes', 'textarea', { placeholder: 'Dietary needs, arriving late, etc.' }]] },
  deadlines: { title: 'Deadline', fields: [['title', 'What needs doing', 'text', { required: true }], ['offset', 'Days before the trip starts', 'number', { hint: 'Use a negative number for during the trip. Leave blank if you set a fixed date.' }], ['date', 'Or a fixed date', 'date', { hint: 'Overrides "days before".' }], ['category', 'Category', 'select', { options: ['Group', 'Docs', 'Flights', 'Stays', 'Tickets', 'Transport', 'Money'] }], ['detail', 'Details', 'textarea']] },
  stops: { title: 'Suggestion', fields: [['kind', 'What kind', 'select', { options: KINDS.map((k) => [k, { Place: 'Place or activity', Food: 'Food or drink', City: 'City to visit', Stay: 'Place to stay', Other: 'Something else' }[k]]) }], ['name', 'Your suggestion', 'text', { required: true, placeholder: 'e.g. Fushimi Inari, Chengdu, a ryokan night' }], ['city', 'Where', 'text', { half: true, placeholder: 'City or area, if you know' }], ['country', 'Country', 'select', { half: true, options: ['Japan', 'China', 'Either'] }], ['blurb', 'Why', 'textarea'], ['link', 'Link', 'text', { placeholder: 'https://' }]] },
  events: { title: 'Event', fields: [['title', 'What', 'text', { required: true }], ['day', 'Day', 'select', { options: dayOptions }], ['start', 'Starts', 'time', { half: true }], ['end', 'Ends', 'time', { half: true }], ['location', 'Where', 'text'], ['who', 'Who', 'text', { placeholder: 'Everyone, or names' }], ['notes', 'Notes', 'textarea'], ['country', 'Time zone', 'select', { options: [['', 'Same as that day\'s city'], ['Japan', 'Japan time'], ['China', 'China time']], hint: 'Only change for travel days, e.g. a flight leaving Japan on a China day.' }]] },
  flights: { title: 'Flight', fields: [['person', 'Who', 'select', { options: () => crewNames(), required: true }], ['leg', 'Which leg', 'select', { options: ['Outbound', 'Within the trip', 'Return'] }], ['airline', 'Airline', 'text', { half: true }], ['flightNo', 'Flight number', 'text', { half: true }], ['from', 'From (airport)', 'text', { half: true }], ['to', 'To (airport)', 'text', { half: true }], ['depart', 'Departs (local time)', 'datetime-local'], ['arrive', 'Arrives (local time)', 'datetime-local']] },
  dateIdeas: { title: 'Date suggestion', fields: [['start', 'First day', 'date', { required: true, half: true }], ['end', 'Last day', 'date', { required: true, half: true }], ['note', 'Why these dates?', 'textarea', { placeholder: 'e.g. Gives everyone a week after graduation parties' }]] },
  myDates: { title: 'Dates', coll: 'crew', noDelete: true, fields: [['from', 'First day with the group', 'date', { half: true }], ['to', 'Last day with the group', 'date', { half: true }], ['datesStatus', 'How sure?', 'select', { options: [['maybe', 'Tentative, still figuring it out'], ['firm', 'Firm, booked or certain']] }], ['datesNote', 'Anything the group should know', 'textarea', { placeholder: 'e.g. Have to be back for work on June 7, so I\'m leaving from Beijing early' }]] },
  notes: { title: 'Note', fields: [['text', 'Note', 'textarea', { required: true }], ['pinned', 'Pin to overview', 'checkbox']] },
};

function fieldHTML([name, label, type, o = {}], val) {
  const v = val ?? '';
  let input;
  if (type === 'textarea') input = `<textarea name="${name}" ${o.required ? 'required' : ''} placeholder="${h(o.placeholder || '')}">${h(v)}</textarea>`;
  else if (type === 'select') {
    const opts = typeof o.options === 'function' ? o.options() : o.options;
    input = `<select name="${name}" ${o.required ? 'required' : ''} style="width:100%">${opts.map((x) => {
      const [ov, ol] = Array.isArray(x) ? x : [x, x];
      return `<option value="${h(ov)}" ${String(ov) === String(v) ? 'selected' : ''}>${h(ol)}</option>`;
    }).join('')}</select>`;
  } else if (type === 'checkbox') return `<label class="small"><input type="checkbox" name="${name}" ${v ? 'checked' : ''}> ${h(label)}</label>`;
  else input = `<input type="${type}" name="${name}" value="${h(v)}" ${o.required ? 'required' : ''} placeholder="${h(o.placeholder || '')}">`;
  return `<label class="field"><span>${h(label)}</span>${input}${o.hint ? `<span class="hint">${h(o.hint)}</span>` : ''}</label>`;
}

let modalSubmit = null;
function openForm(kind, item = null, preset = {}) {
  const schema = SCHEMAS[kind];
  const coll = schema.coll || kind;
  const data = { ...preset, ...(item || {}) };
  if (coll === 'flights' && !data.person) data.person = me;
  $('#modal-title').textContent = kind === 'myDates' ? (item.name === me ? 'Your dates' : `${item.name}'s dates`) : `${item ? 'Edit' : 'Add'} ${schema.title.toLowerCase()}`;
  const parts = [];
  const fs = schema.fields;
  for (let i = 0; i < fs.length; i++) {
    if (fs[i][3]?.half && fs[i + 1]?.[3]?.half) {
      parts.push(`<div class="two">${fieldHTML(fs[i], data[fs[i][0]])}${fieldHTML(fs[i + 1], data[fs[i + 1][0]])}</div>`);
      i++;
    } else parts.push(fieldHTML(fs[i], data[fs[i][0]]));
  }
  $('#modal-body').innerHTML = parts.join('');
  const del = $('#modal-delete');
  del.hidden = !item || !!schema.noDelete;
  del.onclick = () => {
    if (!confirm(`Delete "${item.title || item.name || item.text?.slice(0, 40) || 'this'}" for everyone?`)) return;
    $('#modal').close();
    commit([{ op: 'delete', coll, id: item.id }], 'Deleted');
  };
  modalSubmit = () => {
    const f = $('#modal-form');
    const out = { id: item ? item.id : uid(coll.slice(0, 2)) };
    for (const [name, , type] of schema.fields) {
      const el = f.elements[name];
      if (!el) continue;
      if (type === 'checkbox') out[name] = el.checked;
      else if (type === 'number') out[name] = el.value === '' ? null : Number(el.value);
      else out[name] = el.value.trim();
    }
    if (coll === 'events') out.day = Number(out.day);
    const [a, b] = kind === 'myDates' ? [out.from, out.to] : kind === 'dateIdeas' ? [out.start, out.end] : [];
    if (a && b && b < a) { toast('The last day is before the first day'); return false; }
    if (kind === 'myDates' && !!a !== !!b) { toast('Add both days, or clear both to use the group dates'); return false; }
    if (kind === 'dateIdeas' && !item) out.votes = me ? { [me]: true } : {};
    if (preset.stopId) out.stopId = preset.stopId;
    if (kind === 'crew' && !item && crewNames().includes(out.name)) { toast('That name is already on the crew'); return false; }
    if (kind === 'crew' && item && item.name !== out.name && me === item.name) { me = out.name; LS.set(LS.who, me); }
    commit([{ op: 'upsert', coll, item: out }], item ? 'Saved' : kind === 'dateIdeas' ? 'Suggested' : 'Added');
    return true;
  };
  $('#modal').showModal();
  setTimeout(() => $('#modal-body input, #modal-body textarea, #modal-body select')?.focus(), 30);
}
$('#modal-form').addEventListener('submit', (e) => {
  e.preventDefault();
  if (modalSubmit && modalSubmit() !== false) $('#modal').close();
});
$('#modal-cancel').addEventListener('click', () => $('#modal').close());

function addMe() {
  const name = prompt('Your name (as your friends know you):');
  if (!name || !name.trim()) return renderWho();
  const n = name.trim();
  me = n;
  LS.set(LS.who, n);
  if (!crewNames().includes(n)) commit([{ op: 'upsert', coll: 'crew', item: { id: uid('cr'), name: n, checks: {} } }], `Welcome, ${n}`);
  else render();
}

function askPasscode() {
  mode = 'shared';
  $('#view').innerHTML = `<div class="sheet" style="max-width:420px;margin:12vh auto 0;padding:24px;display:grid;gap:14px">
    <h1 style="font-size:1.8rem">Trip planner</h1><p class="muted">Enter the group passcode to see the plan.</p>
    <form data-form="pass" style="display:grid;gap:10px"><input type="password" name="pass" aria-label="Passcode" required autofocus><button class="btn primary">Open the plan</button></form></div>`;
  $('#sync-status').textContent = 'Locked';
}

function download(name, text, type) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type }));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
function safeUrl(u) {
  return /^https?:\/\//i.test(u) ? u : `https://${u}`;
}

// ---------------------------------------------------------------- events
document.addEventListener('click', async (e) => {
  const t = e.target.closest('[data-act]');
  if (!t || t.tagName === 'SELECT') return;
  const { act, id, coll } = t.dataset;
  const find = (c) => (state[c] || []).find((x) => x.id === id);

  if (act === 'new') openForm(coll);
  else if (act === 'edit') openForm(coll, find(coll));
  else if (act === 'new-suggestion') openForm('stops', null, { kind: t.dataset.kind || (ui.kind === 'All' ? 'Place' : ui.kind) });
  else if (act === 'new-event') openForm('events', null, { day: Number(t.dataset.day) });
  else if (act === 'add-me') addMe();
  else if (act === 'my-dates') {
    if (!me) { toast('Pick your name first'); return addMe(); }
    const c = state.crew.find((x) => x.name === me);
    if (!c) return addMe();
    openForm('myDates', c);
  } else if (act === 'edit-dates') openForm('myDates', find('crew'));
  else if (act === 'date-vote') {
    if (!me) { toast('Pick your name first'); return addMe(); }
    const on = !(find('dateIdeas').votes || {})[me];
    commit([{ op: 'mapSet', coll: 'dateIdeas', id, field: 'votes', key: me, value: on }], on ? 'Vote added' : 'Vote removed');
  } else if (act === 'use-dates') {
    const d = find('dateIdeas');
    commit([{ op: 'settings', patch: { startDate: d.start, endDate: d.end } }], 'Trip dates updated for everyone');
  } else if (act === 'lock-dates') commit([{ op: 'settings', patch: { datesTentative: !S().datesTentative } }], S().datesTentative ? 'Dates locked' : 'Dates reopened');
  else if (act === 'dl-done') commit([{ op: 'upsert', coll: 'deadlines', item: { id, done: t.checked } }], t.checked ? 'Marked done' : 'Reopened');
  else if (act === 'toggle-done') { ui.showDone = !ui.showDone; render(); }
  else if (act === 'ui') { ui[t.dataset.key] = t.dataset.val; render(); }
  else if (act === 'vote') {
    if (!me) { toast('Pick your name first'); return addMe(); }
    const st = find('stops');
    const on = !(st.votes || {})[me];
    commit([{ op: 'mapSet', coll: 'stops', id, field: 'votes', key: me, value: on }], on ? 'Vote added' : 'Vote removed');
  } else if (act === 'check') {
    const c = find('crew');
    const on = !(c.checks || {})[t.dataset.key];
    commit([{ op: 'mapSet', coll: 'crew', id, field: 'checks', key: t.dataset.key, value: on }]);
  } else if (act === 'plan-stop') {
    const st = find('stops');
    const r = routeStops().find((x) => x.city.toLowerCase() === (st.city || '').toLowerCase());
    openForm('events', null, { title: st.name, location: st.name, day: r ? Math.max(r.firstDay, Math.min(r.firstDay + 1, r.lastDay - 1)) : 1, notes: st.booking ? `Book ahead: ${st.booking}` : '', stopId: st.id });
  } else if (act === 'goto-day') {
    e.preventDefault();
    if (!location.hash.startsWith('#itinerary')) { location.hash = '#itinerary'; await new Promise((r) => setTimeout(r, 30)); }
    document.getElementById(`day-${t.dataset.day}`)?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  } else if (act === 'pin') commit([{ op: 'upsert', coll: 'notes', item: { id, pinned: !find('notes').pinned } }]);
  else if (act === 'copy') { await navigator.clipboard?.writeText(t.dataset.text); toast('Link copied'); }
  else if (act === 'ics') {
    const kind = t.dataset.kind;
    download(`${(S().tripName || 'trip').replace(/[^\w]+/g, '-')}-${kind}.ics`, buildICS(state, { itinerary: kind === 'itinerary', deadlines: kind === 'deadlines' }), 'text/calendar');
    toast('Calendar file downloaded');
  } else if (act === 'backup') download('trip-backup.json', JSON.stringify(state, null, 2), 'application/json');
  else if (act === 'reset') {
    if (!confirm('Replace the whole plan, for everyone, with the starter plan? Download a backup first if unsure.')) return;
    if (mode === 'local') { state = seedState(); LS.set(LS.local, JSON.stringify(state)); return render(); }
    const r = await fetch('/api/trip', { method: 'POST', headers: headers(), body: JSON.stringify({ reset: true }) });
    if (r.ok) { state = await r.json(); render(); toast('Plan reset'); }
  } else if (act === 'route-add' || act === 'route-del' || act === 'route-move') {
    const route = readRouteForm();
    const i = Number(t.dataset.i);
    if (act === 'route-add') route.push({ city: 'New city', country: 'Japan', nights: 1 });
    if (act === 'route-del') route.splice(i, 1);
    if (act === 'route-move' && i > 0) [route[i - 1], route[i]] = [route[i], route[i - 1]];
    commit([{ op: 'settings', patch: { route } }]);
  }
});

document.addEventListener('change', (e) => {
  const t = e.target;
  if (t.id === 'who-select') {
    if (t.value === '__add') return addMe();
    me = t.value;
    LS.set(LS.who, me);
    render();
    return;
  }
  if (t.dataset.act === 'dl-owner') commit([{ op: 'upsert', coll: 'deadlines', item: { id: t.dataset.id, owner: t.value } }], 'Owner updated');
  if (t.dataset.act === 'ui-select') { ui[t.dataset.key] = t.value; render(); }
});

function readRouteForm() {
  const f = document.querySelector('[data-form="settings"]');
  return (S().route || []).map((r, i) => ({
    city: f?.elements[`city-${i}`]?.value.trim() || r.city,
    country: f?.elements[`country-${i}`]?.value || r.country,
    nights: Number(f?.elements[`nights-${i}`]?.value ?? r.nights) || 0,
  }));
}

document.addEventListener('submit', (e) => {
  const f = e.target.closest('[data-form]');
  if (!f) return;
  e.preventDefault();
  const kind = f.dataset.form;
  if (kind === 'settings') {
    const startDate = f.elements.startDate.value;
    const endDate = f.elements.endDate.value;
    if (startDate && endDate && endDate < startDate) { toast('The last day is before the first day'); return; }
    commit([{ op: 'settings', patch: { tripName: f.elements.tripName.value.trim(), datesTentative: f.elements.datesTentative.checked, startDate, endDate, route: readRouteForm() } }], 'Settings saved');
  } else if (kind === 'note') {
    const text = f.elements.text.value.trim();
    if (!text) return;
    commit([{ op: 'upsert', coll: 'notes', item: { id: uid('nt'), text, pinned: f.elements.pinned.checked } }], 'Posted');
  } else if (kind === 'pass') {
    LS.set(LS.pass, f.elements.pass.value);
    load();
  }
});

window.addEventListener('hashchange', () => {
  const [view, day] = location.hash.slice(1).split('/');
  render();
  if (view === 'itinerary' && day) document.getElementById(`day-${day}`)?.scrollIntoView();
  else window.scrollTo(0, 0);
  $('#main').focus({ preventScroll: true });
});

// Keep everyone in sync without a refresh.
setInterval(() => { if (document.visibilityState === 'visible' && mode === 'shared' && !$('#modal').open) load({ quiet: true }); }, 15000);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && mode === 'shared') load({ quiet: true }); });
setInterval(setStatus, 30000);

load();
