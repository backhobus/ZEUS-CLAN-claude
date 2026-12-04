/* 글쓰기·관리 화면(/faq-manage/)과 전체 관리자 임시저장 보기에서 쓰는 사진 미리보기.
 * 아직 등록 전인 사진(임시저장·편집 중)도 보여야 해서, FAQ 관리자 사이트의 /api/faq-image 와 같은 방식으로 동작해요.
 * 다른 사이트에서 직접 끌어다 쓰지 못하게 같은 홈페이지에서 온 요청만 받아요. */
const json = (data, status = 502) => new Response(JSON.stringify(data), {
  status,
  headers: {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff'
  }
});

function fromOurPage(request) {
  const host = new URL(request.url).host;
  const site = request.headers.get('Sec-Fetch-Site');
  if (site) return site === 'same-origin';
  for (const h of ['Origin', 'Referer']) {
    const v = request.headers.get(h);
    if (v) { try { return new URL(v).host === host; } catch (error) { return false; } }
  }
  return true;
}

export async function onRequestGet({ request, env }) {
  if (!env.APPS_SCRIPT_URL) return json({ error: 'service_not_configured' }, 500);
  if (!fromOurPage(request)) return json({ error: 'forbidden' }, 403);

  const requestUrl = new URL(request.url);
  const id = String(requestUrl.searchParams.get('id') || '').trim();
  if (!/^[a-zA-Z0-9_-]{6,200}$/.test(id)) return json({ error: 'invalid_image_id' }, 400);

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
    if (!['image/jpeg', 'image/png', 'image/webp', 'image/gif'].includes(mimeType.split(';')[0].trim())) {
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
        'Cache-Control': 'private, max-age=86400, immutable',
        'X-Content-Type-Options': 'nosniff',
        'Content-Security-Policy': "default-src 'none'; sandbox"
      }
    });
    return response;
  } catch (error) {
    return json({ error: 'upstream_error' }, 502);
  }
}
