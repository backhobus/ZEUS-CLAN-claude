const json = (data, status = 200, setCookie = '') => {
  const headers = new Headers({
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff'
  });
  if (setCookie) headers.append('Set-Cookie', setCookie);
  return new Response(JSON.stringify(data), { status, headers });
};

const BROWSER_COOKIE = 'zeus_bid';

function getBrowserId(request) {
  const match = String(request.headers.get('Cookie') || '')
    .match(new RegExp('(?:^|;\\s*)' + BROWSER_COOKIE + '=([A-Za-z0-9-]{20,64})'));
  return match ? match[1] : '';
}

function browserCookie(id) {
  return `${BROWSER_COOKIE}=${id}; Path=/; Max-Age=31536000; HttpOnly; Secure; SameSite=Lax`;
}

async function hashDevice(value) {
  const text = cleanText(value, 300);
  if (!text) return '';
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return Array.from(new Uint8Array(digest))
    .map(byte => byte.toString(16).padStart(2, '0'))
    .join('')
    .slice(0, 32);
}

function getBlockedIps(rawValue) {
  return new Set(
    String(rawValue || '')
      .split(/[\s,;]+/)
      .map(value => value.trim().toLowerCase())
      .filter(Boolean)
  );
}

function cleanText(value, maxLength, fallback = '') {
  const text = String(value ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').trim();
  return (text || fallback).slice(0, maxLength);
}

function detectOs(userAgent, clientPlatform) {
  if (clientPlatform) return cleanText(clientPlatform, 100, '확인 불가');
  const ua = String(userAgent || '');
  if (/iPhone|iPad|iPod/i.test(ua)) return /iPad/i.test(ua) ? 'iPadOS' : 'iOS';
  if (/Android/i.test(ua)) return 'Android';
  if (/Windows NT/i.test(ua)) return 'Windows';
  if (/Mac OS X|Macintosh/i.test(ua)) return 'macOS';
  if (/Linux/i.test(ua)) return 'Linux';
  return '확인 불가';
}

function decodeClientHint(value) {
  return String(value || '').trim().replace(/^"|"$/g, '');
}

export async function onRequestPost({ request, env }) {
  const ip = String(request.headers.get('CF-Connecting-IP') || '').trim().toLowerCase();
  if (!ip || ip === 'unknown') {
    return json({ ok: false, code: 'IP_MISSING' }, 403);
  }

  const country = String(request.cf?.country || '').trim().toUpperCase();
  if (country !== 'KR') {
    return json({ ok: false, code: 'COUNTRY_NOT_ALLOWED' }, 403);
  }

  const blockedIps = getBlockedIps(env.BLOCKED_APPLICATION_IPS);
  if (blockedIps.has(ip)) {
    return json({ ok: false, code: 'IP_BLOCKED' }, 403);
  }

  if (!env.APPS_SCRIPT_URL || !env.APPS_SCRIPT_TOKEN) {
    return json({ ok: false, code: 'SERVICE_NOT_CONFIGURED' }, 500);
  }

  let bodyText = '';
  let payload;
  try {
    bodyText = await request.text();
    if (!bodyText || bodyText.length > 20000) {
      return json({ ok: false, code: 'INVALID' }, 400);
    }
    payload = JSON.parse(bodyText);
  } catch (error) {
    return json({ ok: false, code: 'INVALID' }, 400);
  }

  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    return json({ ok: false, code: 'INVALID' }, 400);
  }

  let browserId = getBrowserId(request);
  const cookieToSet = browserId ? '' : browserCookie(browserId = crypto.randomUUID());
  const deviceKey = await hashDevice(payload.deviceFp);

  const userAgent = request.headers.get('User-Agent') || '';
  const hintedPlatform = decodeClientHint(request.headers.get('Sec-CH-UA-Platform'));
  const hintedModel = decodeClientHint(request.headers.get('Sec-CH-UA-Model'));

  const os = cleanText(payload.os || detectOs(userAgent, hintedPlatform), 100, '확인 불가');
  const deviceModel = cleanText(hintedModel || payload.deviceModel, 100, '기종 확인 불가');

  const allowedPayload = {
    nick: cleanText(payload.nick, 100),
    uid: cleanText(payload.uid, 30).toUpperCase(),
    age: cleanText(payload.age, 100),
    why: cleanText(payload.why, 2000),
    tour: cleanText(payload.tour, 10),
    ipAddress: ip,
    os,
    deviceModel,
    browserId,
    deviceKey,
    apiToken: env.APPS_SCRIPT_TOKEN
  };

  try {
    const upstream = await fetch(env.APPS_SCRIPT_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
      body: JSON.stringify(allowedPayload),
      redirect: 'follow'
    });

    const responseText = await upstream.text();
    let result;
    try {
      result = JSON.parse(responseText);
    } catch (error) {
      return json({ ok: false, code: 'UPSTREAM_ERROR' }, 502);
    }

    if (result?.error === 'already_member') {
      return json({ ok: false, code: 'ALREADY_MEMBER' }, 403, cookieToSet);
    }
    if (result?.error === 'duplicate_recent') {
      return json({ ok: false, code: 'DUPLICATE_RECENT' }, 429, cookieToSet);
    }

    if (!upstream.ok || !result || result.ok !== true) {
      return json({ ok: false, code: result?.error === 'invalid' ? 'INVALID' : 'UPSTREAM_ERROR' }, 502, cookieToSet);
    }

    return json({ ok: true }, 200, cookieToSet);
  } catch (error) {
    return json({ ok: false, code: 'UPSTREAM_ERROR' }, 502, cookieToSet);
  }
}
