import { getStore } from '@netlify/blobs';
import { handle } from '../../server/handler.mjs';

const KEY = 'trip-state';

export default async (req) => {
  const blobs = getStore({ name: 'trip-planner', consistency: 'strong' });
  const store = {
    async read() {
      const r = await blobs.getWithMetadata(KEY, { type: 'json', consistency: 'strong' });
      return r ? { data: r.data, etag: r.etag } : null;
    },
    async write(data, etag) {
      const res = await blobs.setJSON(KEY, data, etag ? { onlyIfMatch: etag } : { onlyIfNew: true });
      return res ? res.modified !== false : true;
    },
  };
  return handle(req, store, process.env.TRIP_PASSCODE || '');
};

export const config = {
  path: ['/api/trip', '/api/calendar.ics'],
};
