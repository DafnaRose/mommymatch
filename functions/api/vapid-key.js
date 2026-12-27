/**
 * Cloudflare Pages Function: GET /api/vapid-key
 * מחזירה לדפדפן את מפתח ה-VAPID הציבורי מתוך משתני הסביבה של Cloudflare.
 */

export async function onRequestGet({ env }) {
  const publicKey = (env.VAPID_PUBLIC_KEY || '').trim();
  return new Response(
    JSON.stringify({ publicKey }),
    {
      status: 200,
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'no-store'
      }
    }
  );
}
