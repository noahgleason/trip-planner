// Run the whole site on your own computer without Netlify:  node dev-server.mjs
// Data is saved to .local-trip.json next to this file.
import http from 'node:http';
import { readFile, writeFile, rename } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { handle } from './server/handler.mjs';

const root = path.dirname(fileURLToPath(import.meta.url));
const pub = path.join(root, 'public');
const dataFile = path.join(root, '.local-trip.json');
const PORT = Number(process.env.PORT) || 8888;
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.json': 'application/json', '.webmanifest': 'application/manifest+json' };

let etag = 0;
let disk = Promise.resolve();
let mem = existsSync(dataFile) ? JSON.parse(await readFile(dataFile, 'utf8')) : null;
const store = {
  async read() {
    return mem ? { data: structuredClone(mem), etag: String(etag) } : null;
  },
  async write(data, expected) {
    if (expected === null && mem) return false;
    if (expected !== null && expected !== String(etag)) return false;
    etag++;
    mem = data;
    const snapshot = JSON.stringify(data, null, 1);
    // Save to disk one write at a time.
    disk = disk.then(async () => {
      await writeFile(dataFile + '.tmp', snapshot);
      await rename(dataFile + '.tmp', dataFile);
    }).catch((e) => console.error('Could not save to disk:', e.message));
    return true;
  },
};

http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://localhost:${PORT}`);
  if (url.pathname === '/api/trip' || url.pathname === '/api/calendar.ics') {
    const chunks = [];
    for await (const c of req) chunks.push(c);
    const request = new Request(url, { method: req.method, headers: req.headers, body: ['GET', 'HEAD'].includes(req.method) ? undefined : Buffer.concat(chunks) });
    let r;
    try {
      r = await handle(request, store, process.env.TRIP_PASSCODE || '');
    } catch (e) {
      console.error(e);
      r = new Response(JSON.stringify({ error: 'Server error' }), { status: 500 });
    }
    res.writeHead(r.status, Object.fromEntries(r.headers));
    res.end(Buffer.from(await r.arrayBuffer()));
    return;
  }
  let p = path.normalize(path.join(pub, decodeURIComponent(url.pathname)));
  if (!p.startsWith(pub)) return res.writeHead(403).end();
  if (url.pathname.endsWith('/')) p = path.join(p, 'index.html');
  try {
    const body = await readFile(p);
    res.writeHead(200, { 'content-type': types[path.extname(p)] || 'application/octet-stream' });
    res.end(body);
  } catch {
    res.writeHead(404).end('Not found');
  }
}).listen(PORT, () => console.log(`Trip planner running at http://localhost:${PORT}`));
