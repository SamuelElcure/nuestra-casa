// Puerta del servidor: CORS para la app, cabeceras de seguridad y todo lo demás a la casa (Durable Object).
import { Casa } from './casa.js';
export { Casa };

function casa(env) { return env.CASA.get(env.CASA.idFromName('casa')); }

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    const origen = req.headers.get('Origin') || '';
    const permitidos = String(env.ORIGENES || '').split(',').map((s) => s.trim()).filter(Boolean);
    const cors = {
      'Access-Control-Allow-Origin': permitidos.includes(origen) ? origen : permitidos[0] || 'null',
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
      'Access-Control-Max-Age': '86400',
      Vary: 'Origin'
    };
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
    if (req.method !== 'GET' && req.method !== 'POST') return new Response('No', { status: 405, headers: cors });
    // Lo interno solo lo llama el propio servidor (el aviso de la mañana).
    if (url.pathname.startsWith('/interno/')) return new Response('No', { status: 404 });
    if (url.pathname !== '/' && url.pathname !== '/admin/importar') return new Response('No encontrado', { status: 404, headers: cors });
    const r = await casa(env).fetch(req);
    const h = new Headers(r.headers);
    Object.entries(cors).forEach(([k, v]) => h.set(k, v));
    h.set('Cache-Control', 'no-store');
    h.set('X-Content-Type-Options', 'nosniff');
    h.set('Referrer-Policy', 'no-referrer');
    return new Response(r.body, { status: r.status, headers: h });
  },
  async scheduled(ev, env, ctx) {
    ctx.waitUntil(casa(env).fetch('https://casa/interno/manana', { method: 'POST' }).then((r) => r.text()).then((t) => console.log('aviso de la mañana', t)));
  }
};
