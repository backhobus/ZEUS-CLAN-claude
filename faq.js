const json = (data, status = 200) => new Response(JSON.stringify(data), {
  status,
  headers: {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store, no-cache, must-revalidate, max-age=0',
    'Pragma': 'no-cache',
    'X-Content-Type-Options': 'nosniff'
  }
});

// 홈페이지 FAQ (읽기 전용, 작성자 메일은 포함되지 않음)
//   GET /api/faq        → 글 목록 (제목·요약·대표 이미지)
//   GET /api/faq?id=... → 글 한 개의 전체 내용 (글·사진·영상 순서)
// 글 작성·수정·삭제는 별도 관리자 사이트(ZEUS-faq-admin)의 /api/faq 에서만 처리한다.
export async function onRequestGet({ request, env }) {
  if (!env.APPS_SCRIPT_URL) return json({ posts: [], error: 'service_not_configured' }, 500);
  const id = String(new URL(request.url).searchParams.get('id') || '').trim();
  if (id) return getPost(env, id);
  try {
    const url = new URL(env.APPS_SCRIPT_URL);
    url.searchParams.set('action', 'faq');
    const upstream = await fetch(url.toString(), {
      method: 'GET',
      headers: { 'Accept': 'application/json', 'Cache-Control': 'no-cache' },
      cache: 'no-store',
      redirect: 'follow'
    });
    if (!upstream.ok) return json({ posts: [], error: 'upstream_error' }, 502);
    let result;
    try {
      result = JSON.parse(await upstream.text());
    } catch (error) {
      return json({ posts: [], error: 'invalid_upstream_response' }, 502);
    }
    if (!result || !Array.isArray(result.posts) || result.error) {
      return json({ posts: [], error: result?.error || 'invalid_upstream_response' }, 502);
    }
    return json({ posts: result.posts });
  } catch (error) {
    return json({ posts: [], error: 'upstream_error' }, 502);
  }
}

async function getPost(env, id) {
  if (!/^[a-zA-Z0-9_-]{6,200}$/.test(id)) return json({ error: 'not_found' }, 404);
  try {
    const url = new URL(env.APPS_SCRIPT_URL);
    url.searchParams.set('action', 'faqPost');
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
      result = JSON.parse(await upstream.text());
    } catch (error) {
      return json({ error: 'invalid_upstream_response' }, 502);
    }
    if (result?.error === 'not_found') return json({ error: 'not_found' }, 404);
    if (!result || !result.post || !Array.isArray(result.post.blocks)) {
      return json({ error: result?.error || 'invalid_upstream_response' }, 502);
    }
    return json({ post: result.post });
  } catch (error) {
    return json({ error: 'upstream_error' }, 502);
  }
}
