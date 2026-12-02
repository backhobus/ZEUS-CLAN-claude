// 모든 Functions 응답(/ 와 /api/*)에 보안 헤더를 붙인다.
// public/_headers 는 Functions 응답에는 적용되지 않으므로 여기서 따로 처리한다.

const COMMON = {
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Strict-Transport-Security': 'max-age=31536000',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=(), usb=()',
  'Cross-Origin-Opener-Policy': 'same-origin'
};

// 홈 화면: 같은 사이트의 모션 iframe 은 허용하고, 다른 사이트가 감싸는 것(클릭재킹)은 막는다.
const PAGE_CSP = "frame-ancestors 'self'; base-uri 'self'; object-src 'none'; form-action 'self'";
// API 응답(JSON·이미지·영상): 문서로 열려도 아무것도 실행되지 않게 한다.
const API_CSP = "default-src 'none'; frame-ancestors 'none'; sandbox";

export async function onRequest(context) {
  const response = await context.next();
  const isApi = new URL(context.request.url).pathname.startsWith('/api/');

  const headers = new Headers(response.headers);
  for (const [key, value] of Object.entries(COMMON)) headers.set(key, value);
  headers.set('X-Frame-Options', isApi ? 'DENY' : 'SAMEORIGIN');
  headers.set('Content-Security-Policy', isApi ? API_CSP : PAGE_CSP);
  // 다른 사이트에서 응답을 읽을 이유가 없으므로 와일드카드 CORS 를 제거한다.
  headers.delete('Access-Control-Allow-Origin');

  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers
  });
}
