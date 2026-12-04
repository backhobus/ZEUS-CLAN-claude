const BOT_RE = /bot\b|crawler|spider|facebookexternalhit|kakaotalk-scrap|Yeti|Daum|Slackbot|WhatsApp|Embedly|Iframely|Pinterest|vkShare|redditbot|SkypeUriPreview/i;
const ID_RE = /^[a-zA-Z0-9_-]{6,200}$/;

async function findPost(env, id) {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), 2500);
  try {
    const url = new URL(env.APPS_SCRIPT_URL);
    url.searchParams.set('action', 'faq');
    const res = await fetch(url.toString(), { headers: { 'Accept': 'application/json' }, redirect: 'follow', signal: ctl.signal });
    if (!res.ok) return null;
    const j = JSON.parse(await res.text());
    return (j && Array.isArray(j.posts) && j.posts.find(p => p && p.id === id)) || null;
  } catch (error) {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

function coverUrl(origin, cover) {
  const c = String(cover || '');
  if (c.indexOf('img:') === 0 && c.length > 4) return origin + '/api/faq-image?id=' + encodeURIComponent(c.slice(4));
  if (c.indexOf('vid:') === 0 && c.length > 4) return origin + '/api/faq-image?id=' + encodeURIComponent(c.slice(4));
  if (c.indexOf('yt:') === 0 && c.length > 3) return 'https://i.ytimg.com/vi/' + encodeURIComponent(c.slice(3)) + '/hqdefault.jpg';
  return '';
}

const escAttr = s => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

export async function onRequestGet({ request, env, next }) {
  const url = new URL(request.url);
  const id = String(url.searchParams.get('faq') || '');
  if (!id || !ID_RE.test(id) || !env.APPS_SCRIPT_URL || !BOT_RE.test(request.headers.get('User-Agent') || '')) return next();

  const [page, post] = await Promise.all([next(), findPost(env, id)]);
  if (!post || !page.ok || !String(page.headers.get('Content-Type') || '').includes('text/html')) return page;

  const title = String(post.title || 'FAQ').slice(0, 120) + ' · ZEUS CLAN FAQ';
  const desc = String(post.excerpt || 'ZEUS CLAN 자주 묻는 질문').slice(0, 200);
  const image = coverUrl(url.origin, post.cover);
  const pageUrl = url.origin + '/?faq=' + encodeURIComponent(id);
  const content = v => ({ element(e) { e.setAttribute('content', v); } });

  let rw = new HTMLRewriter()
    .on('title', { element(e) { e.setInnerContent(title); } })
    .on('meta[name="description"]', content(desc))
    .on('meta[property="og:type"]', content('article'))
    .on('meta[property="og:title"]', content(title))
    .on('meta[property="og:description"]', content(desc))
    .on('meta[name="twitter:title"]', content(title))
    .on('meta[name="twitter:description"]', content(desc))
    .on('head', { element(e) { e.append('<meta property="og:url" content="' + escAttr(pageUrl) + '">', { html: true }); } });
  if (image) {
    rw = rw
      .on('meta[property="og:image"]', content(image))
      .on('meta[name="twitter:image"]', content(image))
      .on('meta[property="og:image:alt"]', content(String(post.title || 'FAQ').slice(0, 120)))
      .on('meta[property="og:image:type"]', { element(e) { e.remove(); } });
  }
  const out = rw.transform(page);
  const headers = new Headers(out.headers);
  headers.set('Cache-Control', 'no-store');
  return new Response(out.body, { status: out.status, headers });
}
