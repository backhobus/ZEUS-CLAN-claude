const json = (data, status = 200) => new Response(JSON.stringify(data), {
  status,
  headers: {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store, no-cache, must-revalidate, max-age=0',
    'Pragma': 'no-cache',
    'X-Content-Type-Options': 'nosniff'
  }
});

/* FAQ는 로그인한 클랜원만 볼 수 있어요. 목록·글은 POST(feed / post) + 로그인 토큰으로만 줘요. */
export async function onRequestGet() {
  return json({ posts: [], error: 'members_only' }, 401);
}

const ACTIONS = new Set([
  'mLogin', 'mCode', 'mResend', 'mSetPw', 'mChangePw',
  'me', 'logout', 'feed', 'post', 'list', 'get',
  'cList', 'cAdd', 'cEdit', 'cDelete',
  'draftAll', 'draftView',
  'uploadImage', 'videoStart', 'touch', 'discard', 'save', 'delete',
  'draftList', 'draftGet', 'draftSave', 'draftDelete'
]);
const FIELDS = [
  'uid', 'password', 'confirm', 'current', 'ticket', 'code',
  'token', 'id', 'ids', 'clientId', 'draftId', 'title', 'blocks', 'mime', 'data', 'name', 'size', 'base', 'session', 'force', 'check', 'end', 'revive',
  'cid', 'parent', 'text'
];
const VIDEO_CHUNK = 16 * 1024 * 1024;
const HANDLE_TTL_MS = 6 * 60 * 60 * 1000;

async function handleKey(secret) {
  const raw = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('faq-video:' + secret));
  return crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt', 'decrypt']);
}
function toB64u(bytes) {
  let s = '';
  bytes.forEach(b => { s += String.fromCharCode(b); });
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
async function sealHandle(secret, obj) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await handleKey(secret), new TextEncoder().encode(JSON.stringify(obj))));
  const out = new Uint8Array(12 + ct.length);
  out.set(iv);
  out.set(ct, 12);
  return toB64u(out);
}
const MAX_BODY = 40 * 1024 * 1024;
const STATUS = {
  unauthorized: 401,
  login_failed: 401,
  forbidden: 403,
  not_found: 404,
  members_only: 401,
  too_soon: 429,
  too_many_tries: 429,
  locked: 429,
  locked_short: 429,
  mail_busy: 503,
  ticket_expired: 410,
  conflict: 409,
  draft_conflict: 409,
  too_many_drafts: 409,
  video_too_large: 413,
  image_too_large: 413,
  upload_expired: 410,
  upload_failed: 502,
  server_error: 502
};

function fromOurPage(request) {
  const host = new URL(request.url).host;
  const site = request.headers.get('Sec-Fetch-Site');
  if (site) return site === 'same-origin';
  const origin = request.headers.get('Origin');
  if (!origin || origin === 'null') return true;
  try { return new URL(origin).host === host; } catch (error) { return false; }
}

/* 기존 가입 신청 화면과 같은 Google Cloud 닉네임 조회(NICK_URL /api/nickname)를 서버에서 그대로 써요. */
async function lookupNick(env, uid) {
  if (!env.NICK_URL || !env.NICK_TOKEN) return '';
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), 5000);
  try {
    const url = new URL('/api/nickname', env.NICK_URL);
    url.searchParams.set('id', uid);
    const res = await fetch(url.toString(), { headers: { 'Accept': 'application/json', 'X-Nick-Token': env.NICK_TOKEN }, signal: ctl.signal });
    const j = await res.json().catch(() => null);
    return res.ok && j && j.name ? String(j.name).slice(0, 100) : '';
  } catch (error) {
    return '';
  } finally {
    clearTimeout(timer);
  }
}

export async function onRequestPost({ request, env }) {
  if (!env.APPS_SCRIPT_URL || !env.APPS_SCRIPT_TOKEN) {
    return json({ ok: false, error: 'service_not_configured' }, 500);
  }
  if (!fromOurPage(request)) return json({ ok: false, error: 'forbidden' }, 403);
  if (Number(request.headers.get('Content-Length') || 0) > MAX_BODY) {
    return json({ ok: false, error: 'too_large' }, 413);
  }

  let payload;
  try {
    const text = await request.text();
    if (!text || text.length > MAX_BODY) return json({ ok: false, error: 'too_large' }, 413);
    payload = JSON.parse(text);
  } catch (error) {
    return json({ ok: false, error: 'invalid' }, 400);
  }
  if (!payload || typeof payload !== 'object' || Array.isArray(payload) || !ACTIONS.has(payload.action)) {
    return json({ ok: false, error: 'invalid' }, 400);
  }

  const forward = { faqAction: payload.action, apiToken: env.APPS_SCRIPT_TOKEN };
  FIELDS.forEach(key => {
    if (payload[key] !== undefined) forward[key] = payload[key];
  });

  if (payload.action === 'mLogin') {
    const uid = String(payload.uid || '').trim().toUpperCase();
    if (!/^[0-9A-Z]{5,20}$/.test(uid) || typeof payload.password !== 'string' || !payload.password) {
      return json({ ok: false, error: 'login_failed' }, 401);
    }
    forward.uid = uid;
    forward.nick = await lookupNick(env, uid);
  }

  try {
    const upstream = await fetch(env.APPS_SCRIPT_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
      body: JSON.stringify(forward),
      redirect: 'follow'
    });
    let result;
    try {
      result = JSON.parse(await upstream.text());
    } catch (error) {
      return json({ ok: false, error: 'upstream_error' }, 502);
    }
    if (!result || typeof result !== 'object') return json({ ok: false, error: 'upstream_error' }, 502);
    if (result.ok === true && payload.action === 'videoStart') {
      if (!result.uri) return json({ ok: false, error: 'upload_failed' }, 502);
      const handle = await sealHandle(env.APPS_SCRIPT_TOKEN, {
        u: result.uri, s: result.size, m: result.mime, e: Date.now() + HANDLE_TTL_MS,
        ss: /^[a-f0-9]{16,40}$/.test(String(payload.session || '')) ? String(payload.session) : ''
      });
      return json({ ok: true, handle, size: result.size, chunkSize: VIDEO_CHUNK });
    }
    if (result.ok === true) return json(result);
    return json(result, STATUS[result.error] || 400);
  } catch (error) {
    return json({ ok: false, error: 'upstream_error' }, 502);
  }
}
