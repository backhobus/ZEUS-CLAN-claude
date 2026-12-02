const json = (data, status = 502) => new Response(JSON.stringify(data), {
  status,
  headers: {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff'
  }
});

// SVG 등 스크립트를 담을 수 있는 형식은 내보내지 않는다.
const ALLOWED_IMAGE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif']);
const isAllowedImage = type => ALLOWED_IMAGE_TYPES.has(String(type || '').split(';')[0].trim().toLowerCase());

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

const BROWSER_CACHE = 'private, max-age=604800, immutable';
export async function onRequestGet({ request, env, waitUntil }) {
  if (!env.APPS_SCRIPT_URL) return json({ error: 'service_not_configured' }, 500);

  const requestUrl = new URL(request.url);
  const id = String(requestUrl.searchParams.get('id') || '').trim();
  if (!/^[a-zA-Z0-9_-]{6,200}$/.test(id)) return json({ error: 'invalid_image_id' }, 400);

  try {
    if (!(await liveIds(env, request, waitUntil)).has(id)) return json({ error: 'not_found' }, 404);
  } catch (error) {
    return json({ error: 'upstream_error' }, 502);
  }
  const etag = '"' + id + '"';
  if (request.headers.get('If-None-Match') === etag) {
    return new Response(null, { status: 304, headers: { 'ETag': etag, 'Cache-Control': BROWSER_CACHE } });
  }
  const toBrowser = res => {
    const h = new Headers(res.headers);
    h.set('Cache-Control', BROWSER_CACHE);
    h.set('ETag', etag);
    return new Response(res.body, { status: res.status, headers: h });
  };

  const cacheKey = new Request(new URL('/api/faq-image?id=' + encodeURIComponent(id), request.url).toString());
  const cache = typeof caches !== 'undefined' ? caches.default : null;
  if (cache) {
    const hit = await cache.match(cacheKey);
    if (hit && isAllowedImage(hit.headers.get('Content-Type'))) return toBrowser(hit);
  }

  try {
    const url = new URL(env.APPS_SCRIPT_URL);
    url.searchParams.set('action', 'faqImage');
    url.searchParams.set('id', id);
    const upstream = await fetch(url.toString(), {
      method: 'GET',
      headers: { 'Accept': 'application/json', 'Cache-Control': 'no-cache' },
      cache: 'no-store',
      redirect: 'follow'
    });
    if (!upstream.ok) return json({ error: 'upstream_error' }, 502);

    let result;
    try {
      result = await upstream.json();
    } catch (error) {
      return json({ error: 'invalid_upstream_response' }, 502);
    }

    const mimeType = String(result?.mimeType || '').toLowerCase();
    const base64 = String(result?.base64 || '');
    if (result?.error || !base64) {
      return json({ error: result?.error || 'image_unavailable' }, 404);
    }
    if (!isAllowedImage(mimeType)) {
      return json({ error: 'unsupported_image_type' }, 415);
    }

    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);

    const response = new Response(bytes, {
      status: 200,
      headers: {
        'Content-Type': mimeType,
        'Content-Length': String(bytes.byteLength),
        'Cache-Control': 'public, max-age=604800',
        'X-Content-Type-Options': 'nosniff',
        'Content-Security-Policy': "default-src 'none'; sandbox"
      }
    });
    if (cache) waitUntil(cache.put(cacheKey, response.clone()));
    return toBrowser(response);
  } catch (error) {
    return json({ error: 'upstream_error' }, 502);
  }
}
