// Idempotently registers study.fashf.ru -> 127.0.0.1:18310 in system Caddy Admin API
import http from 'node:http';

const ADMIN = process.env.CADDY_ADMIN ?? 'http://127.0.0.1:2019';
const SERVER = process.env.CADDY_SERVER ?? 'srv0';
const UPSTREAM = process.env.UPSTREAM ?? '127.0.0.1:18310';
const ID = 'breakpoint-study';

const route = {
  '@id': ID,
  match: [{ host: ['study.fashf.ru'] }],
  handle: [
    { handler: 'encode', encodings: { zstd: {}, gzip: {} }, prefer: ['zstd', 'gzip'] },
    {
      handler: 'headers',
      response: {
        deferred: true,
        delete: ['Server'],
        set: { 'Strict-Transport-Security': ['max-age=31536000'] },
      },
    },
    {
      handler: 'reverse_proxy',
      upstreams: [{ dial: UPSTREAM }],
    },
  ],
  terminal: true,
};

function call(path, method = 'GET', body) {
  const data = body === undefined ? undefined : JSON.stringify(body);
  return new Promise((resolve, reject) => {
    const req = http.request(
      new URL(path, ADMIN),
      {
        method,
        timeout: 4000,
        headers: data
          ? { 'content-type': 'application/json', 'content-length': Buffer.byteLength(data) }
          : {},
      },
      (res) => {
        let text = '';
        res.setEncoding('utf8');
        res.on('data', (c) => {
          text += c;
        });
        res.on('end', () => resolve({ ok: res.statusCode < 300, status: res.statusCode, text }));
      }
    );
    req.on('error', reject);
    req.on('timeout', () => req.destroy(new Error('timeout')));
    req.end(data);
  });
}

const canon = (v) =>
  Array.isArray(v)
    ? v.map(canon)
    : v && typeof v === 'object'
      ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, canon(v[k])]))
      : v;

const existing = await call(`/id/${ID}`);
if (existing.ok) {
  const cur = JSON.parse(existing.text);
  if (JSON.stringify(canon(cur)) === JSON.stringify(canon(route))) process.exit(0);
  const r = await call(`/id/${ID}`, 'PATCH', route);
  console.log('breakpoint-study route updated', r.status, r.ok ? '' : r.text);
  if (!r.ok) process.exit(1);
} else {
  const r = await call(`/config/apps/http/servers/${SERVER}/routes/0`, 'PUT', route);
  console.log('breakpoint-study route added', r.status, r.ok ? '' : r.text);
  if (!r.ok) process.exit(1);
}
