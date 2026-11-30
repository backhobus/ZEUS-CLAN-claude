const json = (data, status = 200) => new Response(JSON.stringify(data), {
  status,
  headers: {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store, no-cache, must-revalidate, max-age=0',
    'Pragma': 'no-cache',
    'X-Content-Type-Options': 'nosniff'
  }
});

// 홈페이지 FAQ 공개 목록 (읽기 전용, 작성자 메일은 포함되지 않음)
// 글 작성·수정·삭제는 별도 관리자 사이트(ZEUS-faq-admin)의 /api/faq 에서만 처리한다.
export async function onRequestGet({ env }) {
  if (!env.APPS_SCRIPT_URL) return json({ posts: [], error: 'service_not_configured' }, 500);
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
