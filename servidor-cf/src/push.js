// Avisos al móvil (Web Push) sin servicios de terceros: claves VAPID propias y cifrado aes128gcm (RFC 8291 y RFC 8292).
const te = new TextEncoder();

export const b64u = {
  de(s) { s = s.replace(/-/g, '+').replace(/_/g, '/'); while (s.length % 4) s += '='; const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; },
  a(u) { u = new Uint8Array(u); let s = ''; for (let i = 0; i < u.length; i++) s += String.fromCharCode(u[i]); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
};

function unir(...partes) { const n = partes.reduce((a, p) => a + p.length, 0), u = new Uint8Array(n); let o = 0; partes.forEach((p) => { u.set(p, o); o += p.length; }); return u; }

async function hkdf(sal, ikm, info, bytes) {
  const k = await crypto.subtle.importKey('raw', ikm, 'HKDF', false, ['deriveBits']);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt: sal, info: info }, k, bytes * 8));
}

// Crea un par de claves VAPID. La privada se guarda (JWK) en la casa y nunca sale de ella; la pública la usa el móvil para suscribirse.
export async function nuevasClavesVapid() {
  const par = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
  const privada = await crypto.subtle.exportKey('jwk', par.privateKey);
  const publica = b64u.a(await crypto.subtle.exportKey('raw', par.publicKey));
  return { privada, publica };
}

async function firmaVapid(endpoint, vapid, sujeto) {
  const aud = new URL(endpoint).origin;
  const cab = b64u.a(te.encode(JSON.stringify({ typ: 'JWT', alg: 'ES256' })));
  const cuerpo = b64u.a(te.encode(JSON.stringify({ aud: aud, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: sujeto })));
  const k = await crypto.subtle.importKey('jwk', vapid.privada, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  const firma = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, k, te.encode(cab + '.' + cuerpo));
  return 'vapid t=' + cab + '.' + cuerpo + '.' + b64u.a(firma) + ', k=' + vapid.publica;
}

// Cifra el mensaje para una suscripción concreta (aes128gcm, un solo bloque).
export async function cifrar(sub, texto) {
  const uaPub = b64u.de(sub.keys.p256dh), auth = b64u.de(sub.keys.auth);
  const efimera = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']);
  const asPub = new Uint8Array(await crypto.subtle.exportKey('raw', efimera.publicKey));
  const uaKey = await crypto.subtle.importKey('raw', uaPub, { name: 'ECDH', namedCurve: 'P-256' }, false, []);
  const secreto = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: uaKey }, efimera.privateKey, 256));
  const ikm = await hkdf(auth, secreto, unir(te.encode('WebPush: info\0'), uaPub, asPub), 32);
  const sal = crypto.getRandomValues(new Uint8Array(16));
  const cek = await hkdf(sal, ikm, te.encode('Content-Encoding: aes128gcm\0'), 16);
  const nonce = await hkdf(sal, ikm, te.encode('Content-Encoding: nonce\0'), 12);
  const k = await crypto.subtle.importKey('raw', cek, 'AES-GCM', false, ['encrypt']);
  const cifrado = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce }, k, unir(te.encode(texto), new Uint8Array([2]))));
  const rs = new Uint8Array([0, 0, 16, 0]);
  return unir(sal, rs, new Uint8Array([asPub.length]), asPub, cifrado);
}

// Envía un aviso. Devuelve el estado HTTP del servicio de avisos (404/410 = la suscripción ya no vale).
export async function enviarAviso(sub, datos, vapid, sujeto) {
  const cuerpo = await cifrar(sub, JSON.stringify(datos));
  const r = await fetch(sub.endpoint, {
    method: 'POST',
    headers: { Authorization: await firmaVapid(sub.endpoint, vapid, sujeto), 'Content-Encoding': 'aes128gcm', 'Content-Type': 'application/octet-stream', TTL: '86400', Urgency: 'normal' },
    body: cuerpo
  });
  return r.status;
}
