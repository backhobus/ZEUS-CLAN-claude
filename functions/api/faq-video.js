const json = (data, status) => new Response(JSON.stringify(data), {
  status,
  headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' }
});

let auth = null;
const checked = new Map();

async function driveAuth(env, force) {
  if (!force && auth && auth.exp > Date.now()) return auth;
  const res = await fetch(env.APPS_SCRIPT_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
    body: JSON.stringify({ faqAction: 'driveToken', apiToken: env.APPS_SCRIPT_TOKEN }),
    redirect: 'follow'
  });
  const j = JSON.parse(await res.text());
  if (!j || !j.ok || !j.token || !j.folderId) throw new Error('drive_token');
  auth = { token: j.token, folderId: j.folderId, exp: Date.now() + Math.min(Number(j.ttl) || 2400, 2400) * 1000 };
  return auth;
}

async function checkFile(id, a) {
  const hit = checked.get(id);
  if (hit && hit.exp > Date.now()) return hit;
  const res = await fetch('https://www.googleapis.com/drive/v3/files/' + encodeURIComponent(id) + '?fields=mimeType,parents,trashed', {
    headers: { Authorization: 'Bearer ' + a.token }
  });
  if (res.status === 401) throw new Error('auth');
  if (!res.ok) return null;
  const m = await res.json();
  if (m.trashed || !String(m.mimeType || '').startsWith('video/') || !(m.parents || []).includes(a.folderId)) return null;
  const mime = /^video\/(quicktime|x-m4v)$/.test(m.mimeType) ? 'video/mp4' : m.mimeType;
  const v = { mime, exp: Date.now() + 10 * 60 * 1000 };
  if (checked.size > 500) checked.clear();
  checked.set(id, v);
  return v;
}

let live = null;
async function liveIds(env, request, waitUntil) {
  if (live && live.exp > Date.now()) return live.set;
  const key = new Request(new URL('/api/__faq-live-media', request.url).toString());
  const cache = typeof caches !== 'undefined' ? caches.default : null;
  let ids = null;
  if (cache) {
    const hit = await cache.match(key);
    if (hit) { try { ids = (await hit.json()).ids; } catch (error) { ids = null; } }
  }
  if (!Array.isArray(ids)) {
    const url = new URL(env.APPS_SCRIPT_URL);
    url.searchParams.set('action', 'faqMedia');
    const res = await fetch(url.toString(), { headers: { 'Accept': 'application/json' }, redirect: 'follow' });
    const j = JSON.parse(await res.text());
    if (!j || !Array.isArray(j.ids)) throw new Error('live_media');
    ids = j.ids;
    if (cache) {
      const put = cache.put(key, new Response(JSON.stringify({ ids }), {
        headers: { 'Content-Type': 'application/json', 'Cache-Control': 'public, max-age=15' }
      }));
      if (waitUntil) waitUntil(put); else await put;
    }
  }
  live = { set: new Set(ids), exp: Date.now() + 10 * 1000 };
  return live.set;
}

async function serve(request, env, waitUntil) {
  if (!env.APPS_SCRIPT_URL || !env.APPS_SCRIPT_TOKEN) return json({ error: 'service_not_configured' }, 500);
  const id = String(new URL(request.url).searchParams.get('id') || '').trim();
  if (!/^[a-zA-Z0-9_-]{6,200}$/.test(id)) return json({ error: 'invalid_id' }, 400);
  try {
    if (!(await liveIds(env, request, waitUntil)).has(id)) return json({ error: 'not_found' }, 404);
  } catch (error) {
    return json({ error: 'upstream_error' }, 502);
  }

  for (let attempt = 0; attempt < 2; attempt += 1) {
    let a;
    let meta;
    try {
      a = await driveAuth(env, attempt > 0);
      meta = await checkFile(id, a);
    } catch (error) {
      if (attempt === 0) continue;
      return json({ error: 'upstream_error' }, 502);
    }
    if (!meta) return json({ error: 'not_found' }, 404);

    const headers = { Authorization: 'Bearer ' + a.token };
    const range = request.headers.get('Range');
    if (range && /^bytes=\d*-\d*$/.test(range)) headers.Range = range;
    const up = await fetch('https://www.googleapis.com/drive/v3/files/' + encodeURIComponent(id) + '?alt=media', { headers });
    if (up.status === 401 && attempt === 0) { auth = null; continue; }

    const out = new Headers({
      'Content-Type': meta.mime,
      'Accept-Ranges': 'bytes',
      'Cache-Control': 'private, max-age=3600',
      'X-Content-Type-Options': 'nosniff'
    });
    ['Content-Length', 'Content-Range'].forEach(k => { const v = up.headers.get(k); if (v) out.set(k, v); });

    if (up.status === 416) return new Response(null, { status: 416, headers: out });
    if (up.status !== 200 && up.status !== 206) return json({ error: 'upstream_error' }, 502);
    if (request.method === 'HEAD') {
      if (up.body) up.body.cancel();
      return new Response(null, { status: up.status, headers: out });
    }
    return new Response(up.body, { status: up.status, headers: out });
  }
  return json({ error: 'upstream_error' }, 502);
}

export const onRequestGet = ({ request, env, waitUntil }) => serve(request, env, waitUntil);
export const onRequestHead = ({ request, env, waitUntil }) => serve(request, env, waitUntil);
