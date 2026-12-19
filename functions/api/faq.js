const json = (data, status = 200) => new Response(JSON.stringify(data), {
  status,
  headers: {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store, no-cache, must-revalidate, max-age=0',
    'Pragma': 'no-cache',
    'X-Content-Type-Options': 'nosniff'
  }
});

const RENAME = { login: 'memberLogin', firstPassword: 'memberFirstPassword', changePassword: 'memberPassword', code: 'memberCode', resend: 'memberResend' };
const ACTIONS = new Set([
  'login', 'firstPassword', 'code', 'resend', 'changePassword', 'me', 'logout',
  'list', 'get', 'uploadImage', 'videoStart', 'touch', 'discard', 'save', 'delete',
  'draftList', 'draftGet', 'draftSave', 'draftDelete', 'draftAll', 'draftPeek', 'adminLog', 'pin', 'unpin',
  'commentList', 'commentAdd', 'commentEdit', 'commentDelete', 'like', 'notis', 'notiRead',
  'clanFind', 'clanJoin', 'clanLeave', 'clanBlack', 'clanLog', 'clanUndo', 'clanApplicant'
]);
const FIELDS = ['token', 'id', 'ids', 'clientId', 'draftId', 'title', 'blocks', 'mime', 'data', 'name', 'size', 'base', 'session', 'force', 'check', 'end', 'revive',
  'uid', 'password', 'newPassword', 'confirm', 'changeToken', 'codeToken', 'code', 'commentId', 'parentId', 'text', 'on', 'view',
  'nick', 'age', 'image', 'images', 'reasons', 'detail'];
const VIDEO_CHUNK = 16 * 1024 * 1024;
const HANDLE_TTL_MS = 6 * 60 * 60 * 1000;
const MAX_BODY = 40 * 1024 * 1024;
const NICK_TIMEOUT_MS = 25000;
const STATUS = {
  unauthorized: 401,
  forbidden: 403,
  not_found: 404,
  comment_not_found: 404,
  wrong_login: 400,
  ip_locked: 429,
  comment_too_fast: 429,
  wrong_code: 400,
  code_expired: 410,
  too_many_tries: 429,
  too_soon: 429,
  locked: 429,
  mail_busy: 503,
  change_expired: 410,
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
  for (const h of ['Origin', 'Referer']) {
    const v = request.headers.get(h);
    if (v) { try { return new URL(v).host === host; } catch (error) { return false; } }
  }
  return false;
}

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

async function callScript(env, body) {
  const upstream = await fetch(env.APPS_SCRIPT_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
    body: JSON.stringify(Object.assign({ apiToken: env.APPS_SCRIPT_TOKEN }, body)),
    redirect: 'follow'
  });
  const result = JSON.parse(await upstream.text());
  if (!result || typeof result !== 'object') throw new Error('upstream');
  return result;
}

async function lookupNick(env, uid) {
  if (!env.NICK_URL || !env.NICK_TOKEN || !/^[A-Za-z0-9]{1,16}$/.test(uid)) return '';
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), NICK_TIMEOUT_MS);
  try {
    const url = new URL('/api/nickname', env.NICK_URL);
    url.searchParams.set('id', uid);
    const res = await fetch(url.toString(), { headers: { 'Accept': 'application/json', 'X-Nick-Token': env.NICK_TOKEN }, signal: ctl.signal });
    let j = null;
    try { j = await res.json(); } catch (error) { j = null; }
    return res.ok && j && j.name ? String(j.name).trim().slice(0, 60) : '';
  } catch (error) {
    return '';
  } finally {
    clearTimeout(timer);
  }
}

async function attachNick(env, result, token) {
  const fresh = result.nickToday === true;
  delete result.nickToday;
  if (fresh) return result;
  const nick = await lookupNick(env, String(result.uid || ''));
  if (!nick) return result;
  try {
    const saved = await callScript(env, { faqAction: 'memberNick', token, nick });
    if (saved.ok === true && saved.nick) result.nick = saved.nick;
  } catch (error) { }
  return result;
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

  const forward = { faqAction: RENAME[payload.action] || payload.action };
  FIELDS.forEach(key => {
    if (payload[key] !== undefined) forward[key] = payload[key];
  });
  if (payload.action === 'login') {
    forward.clientIp = String(request.headers.get('CF-Connecting-IP') || '').trim().toLowerCase();
  }

  try {
    let result;
    try {
      result = await callScript(env, forward);
    } catch (error) {
      return json({ ok: false, error: 'upstream_error' }, 502);
    }
    if (result.ok === true && payload.action === 'videoStart') {
      if (!result.uri) return json({ ok: false, error: 'upload_failed' }, 502);
      const handle = await sealHandle(env.APPS_SCRIPT_TOKEN, {
        u: result.uri, s: result.size, m: result.mime, e: Date.now() + HANDLE_TTL_MS,
        ss: /^[a-f0-9]{16,40}$/.test(String(payload.session || '')) ? String(payload.session) : ''
      });
      return json({ ok: true, handle, size: result.size, chunkSize: VIDEO_CHUNK });
    }
    if (result.ok === true && result.token && (payload.action === 'login' || payload.action === 'firstPassword')) {
      return json(await attachNick(env, result, result.token));
    }
    if (result.ok === true && payload.action === 'me' && result.member === true && result.nickToday === false) {
      return json(await attachNick(env, result, String(payload.token || '')));
    }
    if (result.ok === true) delete result.nickToday;
    if (result.ok === true) return json(result);
    return json(result, STATUS[result.error] || 400);
  } catch (error) {
    return json({ ok: false, error: 'upstream_error' }, 502);
  }
}
