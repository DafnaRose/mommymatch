/**
 * Cloudflare Pages Function: POST /api/send-push
 * שולחת Web Push אמיתי (RFC 8291 aes128gcm + RFC 8292 VAPID ES256)
 * ללא תלות בחבילות חיצוניות — עובד באנדרואיד ובאייפון (PWA).
 *
 * משתני סביבה נדרשים ב-Cloudflare Pages:
 *   VAPID_PUBLIC_KEY   — מפתח ציבורי (Base64URL, 65 bytes uncompressed P-256)
 *   VAPID_PRIVATE_KEY  — מפתח פרטי (Base64URL, 32 bytes P-256)
 *   VAPID_SUBJECT      — כתובת יצירת קשר (למשל mailto:you@example.com)
 *   FIREBASE_DB_URL    — כתובת מסד הנתונים (אופציונלי, ברירת מחדל: Firebase של mommymatch)
 */

const DEFAULT_FIREBASE_DB_URL = 'https://mammymatch-default-rtdb.firebaseio.com';
const encoder = new TextEncoder();

function base64UrlToUint8Array(str) {
  const padding = '='.repeat((4 - (str.length % 4)) % 4);
  const base64 = (str + padding).replace(/-/g, '+').replace(/_/g, '/');
  const raw = atob(base64);
  const out = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

function uint8ArrayToBase64Url(bytes) {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function concatBytes(...arrays) {
  const total = arrays.reduce((sum, a) => sum + a.length, 0);
  const out = new Uint8Array(total);
  let offset = 0;
  for (const arr of arrays) {
    out.set(arr, offset);
    offset += arr.length;
  }
  return out;
}

async function hkdfDerive(ikmBytes, saltBytes, infoBytes, lengthBytes) {
  const key = await crypto.subtle.importKey('raw', ikmBytes, 'HKDF', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits(
    { name: 'HKDF', hash: 'SHA-256', salt: saltBytes, info: infoBytes },
    key,
    lengthBytes * 8
  );
  return new Uint8Array(bits);
}

async function createVapidJwt(audience, subject, vapidPublicKey, vapidPrivateKey) {
  const pubBytes = base64UrlToUint8Array(vapidPublicKey);
  if (pubBytes.length !== 65 || pubBytes[0] !== 4) {
    throw new Error('Invalid VAPID_PUBLIC_KEY format');
  }
  const x = uint8ArrayToBase64Url(pubBytes.slice(1, 33));
  const y = uint8ArrayToBase64Url(pubBytes.slice(33, 65));

  const signingKey = await crypto.subtle.importKey(
    'jwk',
    { kty: 'EC', crv: 'P-256', x, y, d: vapidPrivateKey },
    { name: 'ECDSA', namedCurve: 'P-256' },
    false,
    ['sign']
  );

  const header = uint8ArrayToBase64Url(
    encoder.encode(JSON.stringify({ typ: 'JWT', alg: 'ES256' }))
  );
  const payload = uint8ArrayToBase64Url(
    encoder.encode(
      JSON.stringify({
        aud: audience,
        exp: Math.floor(Date.now() / 1000) + 12 * 3600,
        sub: subject
      })
    )
  );

  const unsignedToken = `${header}.${payload}`;
  const sigBuffer = await crypto.subtle.sign(
    { name: 'ECDSA', hash: 'SHA-256' },
    signingKey,
    encoder.encode(unsignedToken)
  );
  const sig = uint8ArrayToBase64Url(new Uint8Array(sigBuffer));
  return `${unsignedToken}.${sig}`;
}

async function encryptWebPushPayload(subscription, payloadObj) {
  const uaPublicBytes = base64UrlToUint8Array(subscription.keys.p256dh);
  const authSecretBytes = base64UrlToUint8Array(subscription.keys.auth);

  const asKeyPair = await crypto.subtle.generateKey(
    { name: 'ECDH', namedCurve: 'P-256' },
    true,
    ['deriveBits']
  );
  const asPublicBytes = new Uint8Array(
    await crypto.subtle.exportKey('raw', asKeyPair.publicKey)
  );

  const uaPublicKey = await crypto.subtle.importKey(
    'raw',
    uaPublicBytes,
    { name: 'ECDH', namedCurve: 'P-256' },
    false,
    []
  );

  const ecdhSecret = new Uint8Array(
    await crypto.subtle.deriveBits(
      { name: 'ECDH', public: uaPublicKey },
      asKeyPair.privateKey,
      256
    )
  );

  const keyInfo = concatBytes(
    encoder.encode('WebPush: info\0'),
    uaPublicBytes,
    asPublicBytes
  );
  const prkIkm = await hkdfDerive(ecdhSecret, authSecretBytes, keyInfo, 32);

  const salt = crypto.getRandomValues(new Uint8Array(16));
  const cekBytes = await hkdfDerive(
    prkIkm,
    salt,
    encoder.encode('Content-Encoding: aes128gcm\0'),
    16
  );
  const nonceBytes = await hkdfDerive(
    prkIkm,
    salt,
    encoder.encode('Content-Encoding: nonce\0'),
    12
  );

  const aesKey = await crypto.subtle.importKey(
    'raw',
    cekBytes,
    { name: 'AES-GCM' },
    false,
    ['encrypt']
  );

  const plaintext = concatBytes(
    encoder.encode(JSON.stringify(payloadObj)),
    new Uint8Array([2]) // RFC 8188 final record delimiter
  );

  const ciphertext = new Uint8Array(
    await crypto.subtle.encrypt(
      { name: 'AES-GCM', iv: nonceBytes },
      aesKey,
      plaintext
    )
  );

  // RFC 8188 header: salt(16) || rs(4) || idlen(1) || asPublicBytes(65)
  const rsBytes = new Uint8Array([0, 0, 16, 0]); // 4096 big-endian
  const idLenByte = new Uint8Array([asPublicBytes.length]);

  return concatBytes(salt, rsBytes, idLenByte, asPublicBytes, ciphertext);
}

async function sendSinglePush(subscription, payloadObj, env) {
  const endpointUrl = new URL(subscription.endpoint);
  const audience = `${endpointUrl.protocol}//${endpointUrl.host}`;
  const subject = (env.VAPID_SUBJECT || 'mailto:mommymatch@example.com').trim();
  const jwt = await createVapidJwt(
    audience,
    subject,
    env.VAPID_PUBLIC_KEY.trim(),
    env.VAPID_PRIVATE_KEY.trim()
  );

  const encryptedBody = await encryptWebPushPayload(subscription, payloadObj);

  const res = await fetch(subscription.endpoint, {
    method: 'POST',
    headers: {
      Authorization: `vapid t=${jwt}, k=${env.VAPID_PUBLIC_KEY.trim()}`,
      'Content-Encoding': 'aes128gcm',
      'Content-Type': 'application/octet-stream',
      TTL: '86400',
      Urgency: 'high'
    },
    body: encryptedBody
  });

  return { ok: res.ok, status: res.status };
}

export async function onRequestPost({ request, env }) {
  if (!env.VAPID_PUBLIC_KEY || !env.VAPID_PRIVATE_KEY) {
    return new Response(
      JSON.stringify({ ok: false, error: 'Missing VAPID keys in Cloudflare environment variables' }),
      { status: 500, headers: { 'Content-Type': 'application/json' } }
    );
  }

  let body;
  try {
    body = await request.json();
  } catch (e) {
    return new Response(JSON.stringify({ ok: false, error: 'Invalid JSON' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' }
    });
  }

  const recipientMomIds = Array.isArray(body.recipientMomIds) ? body.recipientMomIds : [];
  if (recipientMomIds.length === 0) {
    return new Response(JSON.stringify({ ok: true, sent: 0 }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' }
    });
  }

  const dbBase = (env.FIREBASE_DB_URL || DEFAULT_FIREBASE_DB_URL).trim().replace(/\/+$/, '');
  const subsRes = await fetch(`${dbBase}/mammy_match_state/pushSubscriptions.json`, {
    cache: 'no-store'
  });

  if (!subsRes.ok) {
    return new Response(JSON.stringify({ ok: false, error: 'Failed reading subscriptions' }), {
      status: 502,
      headers: { 'Content-Type': 'application/json' }
    });
  }

  const allSubs = (await subsRes.json()) || {};
  const payload = {
    title: body.title || 'mommymatch',
    body: body.body || 'יש לך מאץ׳ חדש!',
    url: body.url || '/?screen=matches'
  };

  const directSub =
    body.directSubscription &&
    body.directSubscription.endpoint &&
    body.directSubscription.keys &&
    body.directSubscription.keys.p256dh &&
    body.directSubscription.keys.auth
      ? body.directSubscription
      : null;

  const results = [];
  for (const momId of recipientMomIds) {
    const sub = allSubs[momId] || (recipientMomIds.length === 1 ? directSub : null);
    if (!sub || !sub.endpoint || !sub.keys || !sub.keys.p256dh || !sub.keys.auth) {
      continue;
    }
    try {
      const r = await sendSinglePush(sub, payload, env);
      results.push({ momId, ...r });
    } catch (err) {
      results.push({ momId, ok: false, error: String(err) });
    }
  }

  return new Response(JSON.stringify({ ok: true, results }), {
    status: 200,
    headers: { 'Content-Type': 'application/json' }
  });
}
