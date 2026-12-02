const json = (data, status = 200) => new Response(JSON.stringify(data), {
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
  return false;
}

export async function onRequestGet({ request, env }) {
  if (!env.NICK_URL || !env.NICK_TOKEN) return json({ error: 'service_not_configured' }, 500);
  if (!fromOurPage(request)) return json({ error: 'forbidden' }, 403);

  const uid = String(new URL(request.url).searchParams.get('id') || '').trim();
  if (!/^[A-Za-z0-9]{1,16}$/.test(uid)) return json({ error: 'invalid id' }, 400);

  try {
    const url = new URL('/api/nickname', env.NICK_URL);
    url.searchParams.set('id', uid);
    const res = await fetch(url.toString(), { headers: { 'Accept': 'application/json', 'X-Nick-Token': env.NICK_TOKEN } });
    let j = null;
    try { j = await res.json(); } catch (error) { j = null; }
    if (res.ok && j && j.name) return json({ name: String(j.name), krw: j.krw === true });
    const error = j && j.error === 'not found' ? 'not found' : 'lookup failed';
    return json({ error }, error === 'not found' ? 404 : 502);
  } catch (error) {
    return json({ error: 'lookup failed' }, 502);
  }
}
