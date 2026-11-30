const json = (data, status) => new Response(JSON.stringify(data), {
  status,
  headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' }
});

// FAQ 영상 재생: GET /api/faq-video?id=드라이브파일ID
// 구글 드라이브에서 영상을 바로 꺼내 기기 자체 플레이어(<video>)로 흘려보낸다.
// - Range 요청을 그대로 넘겨서 중간부터 보기(탐색)가 된다.
// - FAQ 폴더 안의 영상 파일만 내보낸다. 드라이브 토큰은 서버 안에서만 쓰고 밖으로 나가지 않는다.
// - 드라이브의 '동영상 처리 중' 단계를 거치지 않으므로 올리자마자 재생된다.
let auth = null;            // { token, folderId, exp } — 같은 서버 인스턴스 안에서 재사용
const checked = new Map();  // 파일ID → { mime, exp }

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
  // MOV(아이폰 원본)는 MP4와 같은 구조라 video/mp4 로 알려 주면 크롬 등에서 더 잘 재생된다
  const mime = /^video\/(quicktime|x-m4v)$/.test(m.mimeType) ? 'video/mp4' : m.mimeType;
  const v = { mime, exp: Date.now() + 10 * 60 * 1000 };
  if (checked.size > 500) checked.clear();
  checked.set(id, v);
  return v;
}

async function serve(request, env) {
  if (!env.APPS_SCRIPT_URL || !env.APPS_SCRIPT_TOKEN) return json({ error: 'service_not_configured' }, 500);
  const id = String(new URL(request.url).searchParams.get('id') || '').trim();
  if (!/^[a-zA-Z0-9_-]{6,200}$/.test(id)) return json({ error: 'invalid_id' }, 400);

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

export const onRequestGet = ({ request, env }) => serve(request, env);
export const onRequestHead = ({ request, env }) => serve(request, env);
