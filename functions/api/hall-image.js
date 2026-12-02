const json = (data, status = 200) => new Response(JSON.stringify(data), {
  status,
  headers: {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store, no-cache, must-revalidate, max-age=0',
    'Pragma': 'no-cache',
    'X-Content-Type-Options': 'nosniff'
  }
});

// SVG 등 스크립트를 담을 수 있는 형식은 내보내지 않는다.
const ALLOWED_IMAGE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif']);
const isAllowedImage = type => ALLOWED_IMAGE_TYPES.has(String(type || '').split(';')[0].trim().toLowerCase());

let live = null;
async function hallList(env, request, waitUntil) {
  if (live && live.exp > Date.now()) return live.map;
  const key = new Request(new URL('/api/__hall-live', request.url).toString());
  const cache = typeof caches !== 'undefined' ? caches.default : null;
  let images = null;
  if (cache) {
    const hit = await cache.match(key);
    if (hit) { try { images = (await hit.json()).images; } catch (error) { images = null; } }
  }
  if (!Array.isArray(images)) {
    const url = new URL(env.APPS_SCRIPT_URL);
    url.searchParams.set('action', 'hall');
    const res = await fetch(url.toString(), { headers: { 'Accept': 'application/json' }, redirect: 'follow' });
    const j = JSON.parse(await res.text());
    if (!j || !Array.isArray(j.images) || j.error) throw new Error('hall_list');
    images = j.images.map(x => ({ id: String(x.id || ''), modifiedAt: Number(x.modifiedAt) || 0 }));
    if (cache) {
      const put = cache.put(key, new Response(JSON.stringify({ images }), {
        headers: { 'Content-Type': 'application/json', 'Cache-Control': 'public, max-age=15' }
      }));
      if (waitUntil) waitUntil(put); else await put;
    }
  }
  live = { map: new Map(images.map(x => [x.id, x.modifiedAt])), exp: Date.now() + 10 * 1000 };
  return live.map;
}

export async function onRequestGet({ request, env, waitUntil }) {
  if (!env.APPS_SCRIPT_URL) {
    return json({ error: 'service_not_configured' }, 500);
  }

  const requestUrl = new URL(request.url);
  const id = String(requestUrl.searchParams.get('id') || '').trim();
  if (!/^[a-zA-Z0-9_-]{10,200}$/.test(id)) {
    return json({ error: 'invalid_image_id' }, 400);
  }

  let modifiedAt;
  try {
    const map = await hallList(env, request, waitUntil);
    if (!map.has(id)) return json({ error: 'not_found' }, 404);
    modifiedAt = map.get(id);
  } catch (error) {
    return json({ error: 'upstream_error' }, 502);
  }

  const current = requestUrl.searchParams.get('v') === String(modifiedAt);
  const etag = '"' + id + '-' + modifiedAt + '"';
  const browserCache = current ? 'private, max-age=604800, immutable' : 'no-cache';
  if (request.headers.get('If-None-Match') === etag) {
    return new Response(null, { status: 304, headers: { 'ETag': etag, 'Cache-Control': browserCache } });
  }
  const toBrowser = res => {
    const h = new Headers(res.headers);
    h.set('Cache-Control', browserCache);
    h.set('ETag', etag);
    h.delete('Pragma');
    return new Response(res.body, { status: res.status, headers: h });
  };

  const cache = typeof caches !== 'undefined' ? caches.default : null;
  const cacheKey = new Request(new URL('/api/hall-image?id=' + encodeURIComponent(id) + '&v=' + modifiedAt, request.url).toString());
  if (cache) {
    const hit = await cache.match(cacheKey);
    if (hit && isAllowedImage(hit.headers.get('Content-Type'))) return toBrowser(hit);
  }

  try {
    const url = new URL(env.APPS_SCRIPT_URL);
    url.searchParams.set('action', 'hallImage');
    url.searchParams.set('id', id);
    const upstream = await fetch(url.toString(), {
      method: 'GET',
      headers: {
        'Accept': 'application/json',
        'Cache-Control': 'no-cache'
      },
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
      return json({ error: result?.error || 'image_unavailable' }, 502);
    }
    if (!isAllowedImage(mimeType)) {
      return json({ error: 'unsupported_image_type' }, 415);
    }

    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) {
      bytes[i] = binary.charCodeAt(i);
    }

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
