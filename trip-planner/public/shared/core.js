// Shared by the browser and the Netlify Function, so both apply edits the same way.

export const COLLECTIONS = ['crew', 'deadlines', 'stops', 'events', 'flights', 'notes', 'dateIdeas'];
const MAP_FIELDS = { crew: ['checks'], stops: ['votes'], dateIdeas: ['votes'], deadlines: [] };
const MAX_ITEMS = 600;
const MAX_STR = 3000;

export const TZ = {
  Japan: { name: 'Asia/Tokyo', offset: 9 },
  China: { name: 'Asia/Shanghai', offset: 8 },
};

export function emptyState() {
  const s = { version: 0, settings: {}, updatedAt: null };
  for (const c of COLLECTIONS) s[c] = [];
  return s;
}

function clean(v, depth = 0) {
  if (depth > 4) return null;
  if (v == null) return v;
  if (typeof v === 'string') return v.slice(0, MAX_STR);
  if (typeof v === 'number') return Number.isFinite(v) ? v : null;
  if (typeof v === 'boolean') return v;
  if (Array.isArray(v)) return v.slice(0, 100).map((x) => clean(x, depth + 1));
  if (typeof v === 'object') {
    const o = {};
    for (const [k, x] of Object.entries(v).slice(0, 60)) {
      if (k === '__proto__' || k === 'constructor' || k === 'prototype') continue;
      o[String(k).slice(0, 80)] = clean(x, depth + 1);
    }
    return o;
  }
  return null;
}

/** Apply a list of edit operations. Each op touches only the fields it names,
 *  so two friends editing different things at once never overwrite each other. */
export function applyOps(state, ops, who = 'Someone') {
  const s = structuredClone(state || emptyState());
  for (const c of COLLECTIONS) if (!Array.isArray(s[c])) s[c] = [];
  s.settings ||= {};
  const now = new Date().toISOString();
  const by = String(who || 'Someone').slice(0, 60);

  for (const raw of (ops || []).slice(0, 200)) {
    const op = clean(raw);
    if (!op || typeof op !== 'object') continue;

    if (op.op === 'settings' && op.patch && typeof op.patch === 'object') {
      Object.assign(s.settings, op.patch);
      continue;
    }
    if (!COLLECTIONS.includes(op.coll)) continue;
    const list = s[op.coll];
    const idx = list.findIndex((x) => x.id === op.id || (op.item && x.id === op.item.id));

    if (op.op === 'upsert' && op.item && typeof op.item.id === 'string') {
      const patch = { ...op.item };
      for (const f of MAP_FIELDS[op.coll] || []) delete patch[f];
      if (idx >= 0) {
        Object.assign(list[idx], patch, { updatedBy: by, updatedAt: now });
      } else if (list.length < MAX_ITEMS) {
        list.push({ ...op.item, createdBy: op.item.createdBy || by, createdAt: now, updatedBy: by, updatedAt: now });
      }
    } else if (op.op === 'delete' && idx >= 0) {
      list.splice(idx, 1);
    } else if (op.op === 'mapSet' && idx >= 0 && (MAP_FIELDS[op.coll] || []).includes(op.field) && op.key) {
      const m = (list[idx][op.field] ||= {});
      if (op.value === null || op.value === false || op.value === 0) delete m[op.key];
      else m[op.key] = op.value;
    }
  }
  s.version = (s.version || 0) + 1;
  s.updatedAt = now;
  s.updatedBy = by;
  return s;
}

// ---------- dates & route ----------

export function parseDate(iso) {
  const [y, m, d] = String(iso).split('-').map(Number);
  return new Date(Date.UTC(y, (m || 1) - 1, d || 1));
}
export function fmtISO(dt) {
  return dt.toISOString().slice(0, 10);
}
export function addDays(iso, n) {
  const d = parseDate(iso);
  d.setUTCDate(d.getUTCDate() + n);
  return fmtISO(d);
}
/** Day 1 is the arrival day in the first city. */
export function dayDate(settings, day) {
  return addDays(settings.startDate, day - 1);
}
export function daysBetween(a, b) {
  return Math.round((parseDate(b) - parseDate(a)) / 86400000);
}
/** Trip length in days, counting both the arrival and the flight-home day. */
export function tripLength(settings) {
  if (settings.startDate && settings.endDate) return Math.max(1, daysBetween(settings.startDate, settings.endDate) + 1);
  const nights = (settings.route || []).reduce((a, r) => a + (Number(r.nights) || 0), 0);
  return nights + 1;
}
/** Which stop on the route a given day belongs to (departure day belongs to the last city).
 *  Days the route doesn't cover yet come back with an empty city. */
export function cityForDay(settings, day) {
  const route = settings.route || [];
  let acc = 0;
  for (const r of route) {
    acc += Number(r.nights) || 0;
    if (day <= acc) return r;
  }
  const last = route[route.length - 1];
  if (last && day === acc + 1) return last;
  return { city: '', country: last ? last.country : 'Japan' };
}
export function dueDate(settings, d) {
  if (d.date) return d.date;
  if (settings.startDate && Number.isFinite(Number(d.offset))) return addDays(settings.startDate, -Number(d.offset));
  return '';
}

// ---------- calendar export ----------

function pad(n) {
  return String(n).padStart(2, '0');
}
function esc(t) {
  return String(t || '').replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/,/g, '\\,').replace(/;/g, '\\;');
}
function fold(line) {
  const out = [];
  let l = line;
  while (l.length > 74) {
    out.push(l.slice(0, 74));
    l = ' ' + l.slice(74);
  }
  out.push(l);
  return out.join('\r\n');
}
/** Neither Japan nor China uses daylight saving, so a fixed offset converts exactly to UTC. */
export function toUTCStamp(isoDate, hhmm, offsetHours) {
  const [h, m] = String(hhmm).split(':').map(Number);
  const d = parseDate(isoDate);
  d.setUTCHours((h || 0) - offsetHours, m || 0, 0, 0);
  return `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}T${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}00Z`;
}
export function eventTimes(state, ev) {
  const settings = state.settings;
  const date = dayDate(settings, Number(ev.day));
  const country = ev.country || cityForDay(settings, Number(ev.day)).country || 'Japan';
  const off = (TZ[country] || TZ.Japan).offset;
  if (!ev.start) return { allDay: true, date, country };
  let end = ev.end;
  if (!end || end <= ev.start) {
    const [h, m] = ev.start.split(':').map(Number);
    end = `${pad(Math.min(h + 1, 23))}:${pad(m)}`;
  }
  return { allDay: false, date, country, startUTC: toUTCStamp(date, ev.start, off), endUTC: toUTCStamp(date, end, off) };
}

export function buildICS(state, { itinerary = true, deadlines = false } = {}) {
  const s = state.settings || {};
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
  const lines = [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Group Trip Planner//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
    `X-WR-CALNAME:${esc(s.tripName || 'Group trip')}`,
  ];
  const push = (fields) => {
    lines.push('BEGIN:VEVENT');
    for (const f of fields) if (f) lines.push(fold(f));
    lines.push('END:VEVENT');
  };
  if (itinerary && s.startDate) {
    for (const ev of state.events || []) {
      const t = eventTimes(state, ev);
      const city = cityForDay(s, Number(ev.day)).city;
      const desc = [ev.notes, ev.who ? `Who: ${ev.who}` : '', city ? `City: ${city}` : ''].filter(Boolean).join('\n');
      push([
        `UID:${ev.id}@trip-planner`, `DTSTAMP:${stamp}`,
        t.allDay ? `DTSTART;VALUE=DATE:${t.date.replace(/-/g, '')}` : `DTSTART:${t.startUTC}`,
        t.allDay ? `DTEND;VALUE=DATE:${addDays(t.date, 1).replace(/-/g, '')}` : `DTEND:${t.endUTC}`,
        `SUMMARY:${esc(ev.title)}`,
        ev.location ? `LOCATION:${esc(ev.location)}` : '',
        desc ? `DESCRIPTION:${esc(desc)}` : '',
      ]);
    }
  }
  if (deadlines) {
    for (const d of state.deadlines || []) {
      const due = dueDate(s, d);
      if (!due) continue;
      push([
        `UID:${d.id}@trip-planner-deadline`, `DTSTAMP:${stamp}`,
        `DTSTART;VALUE=DATE:${due.replace(/-/g, '')}`, `DTEND;VALUE=DATE:${addDays(due, 1).replace(/-/g, '')}`,
        `SUMMARY:${esc('Deadline: ' + d.title)}`, d.detail ? `DESCRIPTION:${esc(d.detail)}` : '',
      ]);
    }
  }
  lines.push('END:VCALENDAR');
  return lines.join('\r\n') + '\r\n';
}

export function googleCalLink(state, ev) {
  const t = eventTimes(state, ev);
  const dates = t.allDay
    ? `${t.date.replace(/-/g, '')}/${addDays(t.date, 1).replace(/-/g, '')}`
    : `${t.startUTC}/${t.endUTC}`;
  const p = new URLSearchParams({ action: 'TEMPLATE', text: ev.title || '', dates, details: ev.notes || '', location: ev.location || '' });
  return `https://calendar.google.com/calendar/render?${p.toString()}`;
}
