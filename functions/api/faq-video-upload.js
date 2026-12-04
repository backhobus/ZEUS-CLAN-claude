const json = (data, status = 200) => new Response(JSON.stringify(data), {
  status,
  headers: {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff'
  }
});

const MAX_CHUNK = 64 * 1024 * 1024;
const QUANTUM = 256 * 1024;

async function handleKey(secret) {
  const raw = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('faq-video:' + secret));
  return crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt', 'decrypt']);
}
function fromB64u(s) {
  const b64 = s.replace(/-/g, '+').replace(/_/g, '/');
  const bin = atob(b64 + '='.repeat((4 - (b64.length % 4)) % 4));
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i += 1) out[i] = bin.charCodeAt(i);
  return out;
}
async function openHandle(secret, handle) {
  try {
    if (!handle || handle.length > 4000) return null;
    const bytes = fromB64u(handle);
    const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: bytes.slice(0, 12) }, await handleKey(secret), bytes.slice(12));
    const obj = JSON.parse(new TextDecoder().decode(plain));
    if (!obj || typeof obj.u !== 'string' || !obj.u.startsWith('https://www.googleapis.com/')) return null;
    return obj.e > Date.now() ? obj : null;
  } catch (error) {
    return null;
  }
}

async function callScript(env, body) {
  try {
    const res = await fetch(env.APPS_SCRIPT_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
      body: JSON.stringify(Object.assign({ apiToken: env.APPS_SCRIPT_TOKEN }, body)),
      redirect: 'follow'
    });
    return JSON.parse(await res.text());
  } catch (error) {
    return { ok: false, error: 'upstream_error' };
  }
}

async function finish(res, env, token, session) {
  if (res.status === 308) {
    const m = String(res.headers.get('Range') || '').match(/bytes=0-(\d+)/);
    return json({ ok: true, done: false, next: m ? Number(m[1]) + 1 : 0 });
  }
  if (res.status === 200 || res.status === 201) {
    let id = '';
    try { id = String((await res.json()).id || ''); } catch (error) { id = ''; }
    if (!id) return json({ ok: false, error: 'upload_failed' }, 502);
    const done = await callScript(env, { faqAction: 'videoDone', token, id, session });
    if (!done || done.ok !== true) {
      const error = done?.error || 'upload_failed';
      return json({ ok: false, error }, error === 'unauthorized' ? 401 : 502);
    }
    return json({ ok: true, done: true, id });
  }
  if (res.status === 404 || res.status === 410) return json({ ok: false, error: 'upload_expired' }, 410);
  return json({ ok: false, error: 'upload_failed', status: res.status }, 502);
}

export async function onRequestPut({ request, env }) {
  if (!env.APPS_SCRIPT_URL || !env.APPS_SCRIPT_TOKEN) {
    return json({ ok: false, error: 'service_not_configured' }, 500);
  }
  const h = await openHandle(env.APPS_SCRIPT_TOKEN, String(request.headers.get('X-Upload-Handle') || ''));
  if (!h) return json({ ok: false, error: 'upload_expired' }, 410);
  const token = String(request.headers.get('X-Faq-Token') || '');

  try {
    if (request.headers.get('X-Upload-Query') === '1') {
      const res = await fetch(h.u, {
        method: 'PUT',
        headers: { 'Content-Range': 'bytes */' + h.s },
        body: new Uint8Array(0),
        redirect: 'manual'
      });
      return finish(res, env, token, h.ss || '');
    }

    const offset = Number(request.headers.get('X-Upload-Offset'));
    const length = Number(request.headers.get('Content-Length'));
    const valid = Number.isInteger(offset) && offset >= 0 &&
      Number.isInteger(length) && length > 0 && length <= MAX_CHUNK &&
      offset + length <= h.s &&
      (offset + length === h.s || length % QUANTUM === 0);
    if (!valid || !request.body) return json({ ok: false, error: 'invalid_video' }, 400);

    const { readable, writable } = new FixedLengthStream(length);
    const piping = request.body.pipeTo(writable);
    const res = await fetch(h.u, {
      method: 'PUT',
      headers: {
        'Content-Range': 'bytes ' + offset + '-' + (offset + length - 1) + '/' + h.s,
        'Content-Type': h.m
      },
      body: readable,
      redirect: 'manual'
    });
    await piping.catch(() => {});
    return finish(res, env, token, h.ss || '');
  } catch (error) {
    return json({ ok: false, error: 'upload_failed' }, 502);
  }
}
