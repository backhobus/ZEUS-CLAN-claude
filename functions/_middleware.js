const COMMON = {
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Strict-Transport-Security': 'max-age=31536000',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=(), usb=()',
  'Cross-Origin-Opener-Policy': 'same-origin'
};

const PAGE_CSP = "frame-ancestors 'self'; base-uri 'self'; object-src 'none'; form-action 'self'";
const API_CSP = "default-src 'none'; frame-ancestors 'none'; sandbox";

export async function onRequest(context) {
  const response = await context.next();
  const isApi = new URL(context.request.url).pathname.startsWith('/api/');

  const headers = new Headers(response.headers);
  for (const [key, value] of Object.entries(COMMON)) headers.set(key, value);
  headers.set('X-Frame-Options', isApi ? 'DENY' : 'SAMEORIGIN');
  headers.set('Content-Security-Policy', isApi ? API_CSP : PAGE_CSP);
  headers.delete('Access-Control-Allow-Origin');

  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers
  });
}
