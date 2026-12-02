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

// IPv6 주소를 8칸(각 4자리 hex) 배열로 변환. 잘못된 형식이면 null.
function parseIpv6(input) {
  let text = String(input || '').trim().toLowerCase().replace(/^\[|\]$/g, '').replace(/%.*$/, '');
  if (!text.includes(':')) return null;

  const v4 = text.match(/^(.*:)(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (v4) {
    const o = v4.slice(2).map(Number);
    if (o.some(n => n > 255)) return null;
    text = v4[1] + ((o[0] << 8) | o[1]).toString(16) + ':' + ((o[2] << 8) | o[3]).toString(16);
  }

  const halves = text.split('::');
  if (halves.length > 2) return null;
  const toGroups = part => (part ? part.split(':') : []);
  const head = toGroups(halves[0]);
  const tail = halves.length === 2 ? toGroups(halves[1]) : [];
  if (![...head, ...tail].every(g => /^[0-9a-f]{1,4}$/.test(g))) return null;

  let groups;
  if (halves.length === 2) {
    const missing = 8 - head.length - tail.length;
    if (missing < 1) return null;
    groups = [...head, ...Array(missing).fill('0'), ...tail];
  } else {
    if (head.length !== 8) return null;
    groups = head;
  }
  return groups.map(g => g.padStart(4, '0'));
}

// BLOCKED_APPLICATION_IPS 파싱
//  - IPv4            : 완전 일치 (예: 1.2.3.4)
//  - IPv6 앞 4칸      : 앞 4칸이 같은 모든 IPv6 차단 (예: 2001:db8:abcd:12  /  2001:db8:abcd:12::  /  2001:db8:abcd:12::/64)
//  - IPv6 전체 주소   : 완전 일치 (8칸 또는 :: 축약형)
function getBlockedIps(rawValue) {
  const exact = new Set();
  const v6Prefixes = new Set();

  String(rawValue || '')
    .split(/[\s,;]+/)
    .map(value => value.trim().toLowerCase().replace(/^\[|\]$/g, ''))
    .filter(Boolean)
    .forEach(entry => {
      if (!entry.includes(':')) {
        exact.add(entry);
        return;
      }

      const hasSlash64 = /\/64$/.test(entry);
      const body = entry.replace(/\/64$/, '');

      // 앞 4칸만 적은 경우 (뒤에 :, :: 가 붙어도 허용)
      if (/^[0-9a-f]{1,4}(:[0-9a-f]{1,4}){3}:{0,2}$/.test(body)) {
        v6Prefixes.add(body.replace(/:+$/, '').split(':').map(g => g.padStart(4, '0')).join(':'));
        return;
      }

      const groups = parseIpv6(body);
      if (!groups) return;
      if (hasSlash64) {
        v6Prefixes.add(groups.slice(0, 4).join(':'));
      } else {
        exact.add(groups.join(':'));
      }
    });

  return { exact, v6Prefixes };
}

function isBlockedIp(ip, rules) {
  const groups = parseIpv6(ip);
  if (!groups) return rules.exact.has(ip);
  return rules.exact.has(groups.join(':')) || rules.v6Prefixes.has(groups.slice(0, 4).join(':'));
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

// 우리 페이지(같은 출처)의 브라우저에서 보낸 요청인지 확인한다. (CSRF 방어)
//  - Sec-Fetch-Site 가 있으면(최신 브라우저) 반드시 same-origin
//  - 없으면 Origin 이 우리 호스트와 같아야 한다. (브라우저는 POST 에 항상 Origin 을 붙인다)
//  - 둘 다 없으면 브라우저 요청이 아니므로 거부
function fromOurPage(request) {
  const host = new URL(request.url).host;
  const site = request.headers.get('Sec-Fetch-Site');
  if (site) return site === 'same-origin';
  const origin = request.headers.get('Origin');
  if (!origin) return false;
  try { return new URL(origin).host === host; } catch (error) { return false; }
}

// text/plain 등 CORS 프리플라이트를 우회하는 형식은 거부하고 JSON 만 받는다.
function isJsonRequest(request) {
  const type = String(request.headers.get('Content-Type') || '').split(';')[0].trim().toLowerCase();
  return type === 'application/json';
}

// 닉네임은 클라이언트가 보낸 값을 믿지 않고 서버에서 UID 로 다시 조회한다.
async function lookupNick(env, uid) {
  const url = new URL('/api/nickname', env.NICK_URL);
  url.searchParams.set('id', uid);
  const res = await fetch(url.toString(), { headers: { 'Accept': 'application/json', 'X-Nick-Token': env.NICK_TOKEN } });
  let j = null;
  try { j = await res.json(); } catch (error) { j = null; }
  if (res.ok && j && j.name) return { name: String(j.name), krw: j.krw === true };
  if (j && j.error === 'not found') return null;
  throw new Error('nick_lookup');
}

export async function onRequestPost({ request, env }) {
  if (!fromOurPage(request)) {
    return json({ ok: false, code: 'FORBIDDEN' }, 403);
  }
  if (!isJsonRequest(request)) {
    return json({ ok: false, code: 'INVALID' }, 415);
  }
  if (Number(request.headers.get('Content-Length') || 0) > 20000) {
    return json({ ok: false, code: 'INVALID' }, 413);
  }

  const ip = String(request.headers.get('CF-Connecting-IP') || '').trim().toLowerCase();
  if (!ip || ip === 'unknown') {
    return json({ ok: false, code: 'IP_MISSING' }, 403);
  }

  const country = String(request.cf?.country || '').trim().toUpperCase();
  if (country !== 'KR') {
    return json({ ok: false, code: 'COUNTRY_NOT_ALLOWED' }, 403);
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

  // 서버 측 입력 검증 (클라이언트 화면의 제한과 동일하게)
  const uid = cleanText(payload.uid, 30).toUpperCase();
  const ageText = cleanText(payload.age, 10);
  const age = /^\d{1,2}$/.test(ageText) ? Number(ageText) : NaN;
  const why = cleanText(payload.why, 1001);
  const tour = cleanText(payload.tour, 10);
  if (!/^[0-9A-Z]{7,16}$/.test(uid) || uid.includes('O') || !/[A-Z]/.test(uid) ||
      !(age >= 17 && age <= 60) ||
      !why || why.length > 1000 ||
      !['예', '아니요'].includes(tour)) {
    return json({ ok: false, code: 'INVALID' }, 400);
  }

  // 닉네임 서버 재확인 (NICK_URL/NICK_TOKEN 이 설정된 경우)
  let nick = cleanText(payload.nick, 100);
  if (env.NICK_URL && env.NICK_TOKEN) {
    let found;
    try {
      found = await lookupNick(env, uid);
    } catch (error) {
      return json({ ok: false, code: 'UPSTREAM_ERROR' }, 502);
    }
    if (!found || !found.krw) return json({ ok: false, code: 'INVALID' }, 400);
    nick = cleanText(found.name, 100);
  }

  let browserId = getBrowserId(request);
  const cookieToSet = browserId ? '' : browserCookie(browserId = crypto.randomUUID());

  const userAgent = request.headers.get('User-Agent') || '';
  const hintedPlatform = decodeClientHint(request.headers.get('Sec-CH-UA-Platform'));
  const hintedModel = decodeClientHint(request.headers.get('Sec-CH-UA-Model'));

  const os = cleanText(payload.os || detectOs(userAgent, hintedPlatform), 100, '확인 불가');
  const deviceModel = cleanText(hintedModel || payload.deviceModel, 100, '기종 확인 불가');

  const allowedPayload = {
    nick,
    uid,
    age: String(age),
    why,
    tour,
    ipAddress: ip,
    // 차단 IP도 신청은 받고, Apps Script에서 확인 대상으로 표시합니다.
    ipBlocked: isBlockedIp(ip, getBlockedIps(env.BLOCKED_APPLICATION_IPS)),
    os,
    deviceModel,
    browserId,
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
