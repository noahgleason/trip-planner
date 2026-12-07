import { applyOps, buildICS } from '../public/shared/core.js';
import { seedState } from '../public/shared/seed.js';

const json = (body, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json', 'cache-control': 'no-store' },
  });

/**
 * store must provide:
 *   read()  -> { data, etag } | null
 *   write(data, etag|null) -> boolean   (false if someone else wrote first)
 */
export async function handle(req, store, passcode) {
  const url = new URL(req.url);
  const isCal = url.pathname.endsWith('.ics');

  if (passcode) {
    const given = req.headers.get('x-trip-pass') || url.searchParams.get('key') || '';
    if (given !== passcode) return json({ error: 'passcode' }, 401);
  }

  const load = async () => {
    const cur = await store.read();
    if (cur) return cur;
    const seeded = seedState();
    await store.write(seeded, null);
    return (await store.read()) || { data: seeded, etag: null };
  };

  if (req.method === 'GET') {
    const { data } = await load();
    if (isCal) {
      const deadlines = url.searchParams.get('deadlines') === '1';
      const itinerary = url.searchParams.get('itinerary') !== '0';
      return new Response(buildICS(data, { itinerary, deadlines }), {
        headers: { 'content-type': 'text/calendar; charset=utf-8', 'cache-control': 'no-store' },
      });
    }
    return json(data);
  }

  if (req.method === 'POST') {
    let body;
    try {
      body = await req.json();
    } catch {
      return json({ error: 'Send JSON: { who, ops: [...] }' }, 400);
    }
    if (body.reset === true) {
      const seeded = seedState();
      const cur = await store.read();
      await store.write(seeded, cur ? cur.etag : null);
      return json(seeded);
    }
    if (!Array.isArray(body.ops)) return json({ error: 'Missing ops' }, 400);

    // Optimistic concurrency: retry if another friend saved in between.
    for (let attempt = 0; attempt < 6; attempt++) {
      const cur = await load();
      const next = applyOps(cur.data, body.ops, body.who);
      if (JSON.stringify(next).length > 4_000_000) return json({ error: 'Trip is too large' }, 413);
      if (await store.write(next, cur.etag)) return json(next);
      await new Promise((r) => setTimeout(r, 40 + Math.random() * 120));
    }
    return json({ error: 'Busy, try again' }, 409);
  }

  return json({ error: 'Method not allowed' }, 405);
}
