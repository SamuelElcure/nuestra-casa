// La casa: un solo Durable Object con todos los datos (SQLite), las fotos, las sesiones y los avisos.
// Habla el mismo idioma que el servidor de Google que sustituye, así la app apenas cambia.
import { DurableObject } from 'cloudflare:workers';
import { nuevasClavesVapid, enviarAviso } from './push.js';

const NOM = { S: 'Samuel', P: 'Patricia', J: 'Juntos' };
const GUINOS = ['beso', 'corazon', 'sonrisa', 'abrazo'];
const MAX_FALLOS = 5, BLOQUEO_MS = 15 * 60000, ESPERA_MS = 25000, EN_LINEA_MS = 40000, CODIGO_MS = 24 * 3600000;
const TZ = 'Atlantic/Canary';
const te = new TextEncoder();

const hex = (buf) => Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, '0')).join('');
const esObj = (o) => o !== null && typeof o === 'object' && !Array.isArray(o);
const dormir = (ms) => new Promise((r) => setTimeout(r, ms));
const aleatorio = (n) => hex(crypto.getRandomValues(new Uint8Array(n)));
function iguales(a, b) {
  if (a.length !== b.length) return false;
  let d = 0; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}
class Fallo extends Error {}

export class Casa extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
    this.sql.exec(`CREATE TABLE IF NOT EXISTS datos (k1 TEXT NOT NULL, k2 TEXT NOT NULL, v TEXT NOT NULL, PRIMARY KEY (k1, k2));
      CREATE TABLE IF NOT EXISTS meta (k TEXT PRIMARY KEY, v TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS fotos (id TEXT PRIMARY KEY, tipo TEXT NOT NULL, datos BLOB NOT NULL, creada TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS avisos (endpoint TEXT PRIMARY KEY, quien TEXT NOT NULL, sub TEXT NOT NULL, creada TEXT NOT NULL);`);
    this.estado = null;
    this.visto = { S: 0, P: 0 };
    this.guinos = {};
    this.esperas = new Set();
  }

  /* ---------- meta ---------- */
  meta(k) { const r = this.sql.exec('SELECT v FROM meta WHERE k = ?', k).toArray()[0]; return r ? r.v : null; }
  ponerMeta(k, v) { if (v === null || v === undefined) this.sql.exec('DELETE FROM meta WHERE k = ?', k); else this.sql.exec('INSERT INTO meta (k, v) VALUES (?, ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v', k, String(v)); }
  version() { return Number(this.meta('v') || 0); }

  /* ---------- datos ---------- */
  // Cada clave de primer nivel que es un mapa (notas, puntos, hechas…) se guarda en filas sueltas: así nada crece sin límite en una sola fila.
  cargar() {
    if (this.estado) return this.estado;
    const est = {};
    for (const r of this.sql.exec('SELECT k1, k2, v FROM datos ORDER BY k1, k2')) {
      if (r.k2 === '') est[r.k1] = JSON.parse(r.v);
      else { if (!esObj(est[r.k1])) est[r.k1] = {}; est[r.k1][r.k2] = JSON.parse(r.v); }
    }
    this.estado = est;
    return est;
  }
  escribirClave(k1) {
    const v = this.estado[k1];
    this.sql.exec('DELETE FROM datos WHERE k1 = ?', k1);
    if (v === undefined) return;
    if (esObj(v)) {
      this.sql.exec('INSERT INTO datos (k1, k2, v) VALUES (?, ?, ?)', k1, '', '{}');
      for (const k2 of Object.keys(v)) if (k2 !== '' && v[k2] !== undefined) this.sql.exec('INSERT INTO datos (k1, k2, v) VALUES (?, ?, ?)', k1, k2, JSON.stringify(v[k2]));
    } else this.sql.exec('INSERT INTO datos (k1, k2, v) VALUES (?, ?, ?)', k1, '', JSON.stringify(v));
  }
  escribirHija(k1, k2) {
    const v = this.estado[k1][k2];
    if (v === undefined) this.sql.exec('DELETE FROM datos WHERE k1 = ? AND k2 = ?', k1, k2);
    else this.sql.exec('INSERT INTO datos (k1, k2, v) VALUES (?, ?, ?) ON CONFLICT(k1, k2) DO UPDATE SET v = excluded.v', k1, k2, JSON.stringify(v));
  }

  aplicar(ops, quien) {
    const est = this.cargar();
    const antes = { notas: {}, propuestas: {} }, enteras = new Set(), hijas = new Map();
    for (const op of ops) {
      if (!op || !Array.isArray(op.p) || !op.p.length || op.p.some((x) => typeof x !== 'string' && typeof x !== 'number')) continue;
      const p = op.p.map(String), k1 = p[0];
      if (k1 === '__proto__' || p.includes('__proto__') || p.includes('constructor') || p.includes('prototype')) continue;
      if ((k1 === 'notas' || k1 === 'propuestas') && p.length >= 2 && !(p[1] in antes[k1])) antes[k1][p[1]] = est[k1] && est[k1][p[1]] ? JSON.parse(JSON.stringify(est[k1][p[1]])) : null;
      const eraMapa = esObj(est[k1]);
      let o = est;
      for (let i = 0; i < p.length - 1; i++) { if (!esObj(o[p[i]])) o[p[i]] = {}; o = o[p[i]]; }
      const k = p[p.length - 1];
      if (op.v === null || op.v === undefined) delete o[k]; else o[k] = op.v;
      if (p.length >= 2 && eraMapa && esObj(est[k1]) && !enteras.has(k1)) { if (!hijas.has(k1)) hijas.set(k1, new Set()); hijas.get(k1).add(p[1]); }
      else { enteras.add(k1); hijas.delete(k1); }
    }
    const v = this.version() + 1;
    this.ctx.storage.transactionSync(() => {
      enteras.forEach((k1) => this.escribirClave(k1));
      hijas.forEach((set, k1) => set.forEach((k2) => this.escribirHija(k1, k2)));
      this.ponerMeta('v', v);
    });
    this.despertar(() => true);
    this.avisosPorCambios(antes, est, quien);
    return { v: v, estado: est };
  }

  /* ---------- contraseñas y llaves (compatibles con las del servidor de Google) ---------- */
  secreto() {
    let s = this.meta('secreto');
    if (!s) { s = aleatorio(32); this.ponerMeta('secreto', s); }
    return s;
  }
  async hmac(texto) {
    const k = await crypto.subtle.importKey('raw', te.encode(this.secreto()), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
    return hex(await crypto.subtle.sign('HMAC', k, te.encode(texto)));
  }
  async resumen(sal, clave) { return hex(await crypto.subtle.digest('SHA-256', te.encode(sal + ':' + clave))); }
  guardada(q) { return this.meta('clave_' + q); }
  llave(q) { return this.hmac(q + ':' + (this.guardada(q) || 'provisional')); }
  async llaveCal() { return (await this.hmac('calendario')).slice(0, 32); }
  persona(q) { if (q !== 'S' && q !== 'P') throw new Fallo('Elige quién eres.'); return q; }
  async verificar(q, t) {
    this.persona(q);
    if (!t || !iguales(String(t), await this.llave(q))) throw new Fallo('Sesión caducada. Vuelve a entrar.');
  }

  async entrar(q, clave) {
    this.persona(q);
    const f = JSON.parse(this.meta('fallos_' + q) || '{"n":0,"hasta":0}');
    if (f.n >= MAX_FALLOS && Date.now() < f.hasta) throw new Fallo('Contraseña incorrecta demasiadas veces. Espera 15 minutos y vuelve a probar.');
    clave = String(clave || '').trim();
    const g = this.guardada(q);
    let ok = false, conCodigo = false;
    if (g) { const [sal, h] = g.split(':'); ok = iguales(await this.resumen(sal, clave), h); }
    if (!ok) {
      const c = JSON.parse(this.meta('codigo_' + q) || 'null'), solo = clave.replace(/[\s-]/g, '');
      if (c && Date.now() < c.hasta && /^\d{8}$/.test(solo) && iguales(await this.resumen(c.sal, solo), c.h)) { ok = true; conCodigo = true; }
    }
    if (!ok && !g && this.env.CODIGO_CASA && clave === this.env.CODIGO_CASA) ok = true;
    if (!ok) {
      this.ponerMeta('fallos_' + q, JSON.stringify({ n: (Date.now() < f.hasta ? f.n : 0) + 1, hasta: Date.now() + BLOQUEO_MS }));
      await dormir(1000);
      throw new Fallo('Contraseña incorrecta.');
    }
    this.ponerMeta('fallos_' + q, null);
    if (conCodigo) { this.ponerMeta('codigo_' + q, null); this.ponerMeta('clave_' + q, null); }
    return { t: await this.llave(q), provisional: !this.guardada(q), cal: await this.llaveCal() };
  }

  async cambiarClave(q, nueva) {
    nueva = String(nueva || '').trim();
    if (nueva.length < 8) throw new Fallo('La contraseña tiene que tener al menos 8 caracteres.');
    if (this.env.CODIGO_CASA && nueva === this.env.CODIGO_CASA) throw new Fallo('Elige una contraseña distinta del código de la casa.');
    const sal = crypto.randomUUID();
    this.ponerMeta('clave_' + q, sal + ':' + (await this.resumen(sal, nueva)));
    this.ponerMeta('codigo_' + q, null);
    return { t: await this.llave(q), provisional: false, cal: await this.llaveCal() };
  }

  // Quien está dentro le da a la otra persona un código de un solo uso para volver a entrar (vale 24 horas).
  async restablecer(q) {
    const otro = q === 'S' ? 'P' : 'S', n = crypto.getRandomValues(new Uint32Array(1))[0] % 100000000;
    const codigo = String(n).padStart(8, '0'), sal = crypto.randomUUID(), hasta = Date.now() + CODIGO_MS;
    this.ponerMeta('codigo_' + otro, JSON.stringify({ sal: sal, h: await this.resumen(sal, codigo), hasta: hasta }));
    this.ponerMeta('fallos_' + otro, null);
    return { codigo: codigo.slice(0, 4) + '-' + codigo.slice(4), hasta: new Date(hasta).toISOString(), para: otro };
  }

  // «He olvidado mi contraseña»: un código de un solo uso al correo que la persona tiene guardado en Ajustes (vale 30 minutos).
  async olvido(q) {
    this.persona(q);
    const est = this.cargar(), aj = est.ajustes || {}, correo = String((aj.correo && aj.correo[q]) || '').trim(), otro = NOM[q === 'S' ? 'P' : 'S'];
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(correo)) throw new Fallo('No hay ningún correo guardado para ' + NOM[q] + '. Pide a ' + otro + ' que te dé un código desde su app (Ajustes → Mi contraseña).');
    const ultimo = Number(this.meta('olvido_' + q) || 0);
    if (Date.now() - ultimo < 10 * 60000) throw new Fallo('Ya se ha enviado un código hace menos de 10 minutos. Míralo en tu correo (también en «Spam» o «Promociones»).');
    const c = JSON.parse(this.meta('correo') || 'null');
    if (!c) throw new Fallo('El envío de correos no está disponible. Pide a ' + otro + ' que te dé un código desde su app.');
    const n = crypto.getRandomValues(new Uint32Array(1))[0] % 100000000, codigo = String(n).padStart(8, '0'), sal = crypto.randomUUID();
    const r = await fetch(this.env.APPS_SCRIPT + '?api=correo', { method: 'POST', body: JSON.stringify({ secreto: c, tipo: 'codigo', codigo: codigo.slice(0, 4) + '-' + codigo.slice(4), correo: correo, nota: { para: q } }), redirect: 'follow' });
    let j = {}; try { j = await r.json(); } catch (e) { /* respuesta rara */ }
    if (!j.ok) throw new Fallo('No se ha podido enviar el correo. Prueba en un rato o pide a ' + otro + ' un código desde su app.');
    this.ponerMeta('codigo_' + q, JSON.stringify({ sal: sal, h: await this.resumen(sal, codigo), hasta: Date.now() + 30 * 60000 }));
    this.ponerMeta('olvido_' + q, Date.now());
    this.ponerMeta('fallos_' + q, null);
    const [u, dom] = correo.split('@');
    return { ok: true, correo: u.slice(0, 2) + '•••@' + dom };
  }

  /* ---------- estar a la vez, guiños y espera larga ---------- */
  enLinea(q) { return Date.now() - this.visto[q] < EN_LINEA_MS; }
  marcar(q, visible) {
    const otro = q === 'S' ? 'P' : 'S', estaba = this.enLinea(q);
    this.visto[q] = visible ? Date.now() : 0;
    if (estaba !== this.enLinea(q)) this.despertar((e) => e.quien === otro);
  }
  social(q) {
    const otro = q === 'S' ? 'P' : 'S';
    let g = this.guinos[q] || null;
    if (g && Date.now() - g.ts > 600000) g = null;
    delete this.guinos[q];
    return { social: true, otroEnLinea: this.enLinea(otro), guino: g };
  }
  despertar(filtro) { for (const e of this.esperas) if (filtro(e)) e.listo(); }
  async esperar(q, v, otroAntes) {
    if (this.guinos[q] || v !== this.version()) return;
    await new Promise((listo) => {
      const e = { quien: q, listo: null };
      const t = setTimeout(() => e.listo(), ESPERA_MS);
      // Si la otra persona deja de estar sin avisar (cierra el móvil), se nota al cumplirse su plazo.
      const vigia = setInterval(() => { if (this.enLinea(q === 'S' ? 'P' : 'S') !== otroAntes) e.listo(); }, 5000);
      e.listo = () => { clearTimeout(t); clearInterval(vigia); this.esperas.delete(e); listo(); };
      this.esperas.add(e);
    });
  }
  guino(q, tipo) {
    if (!GUINOS.includes(tipo)) throw new Fallo('Guiño desconocido.');
    const otro = q === 'S' ? 'P' : 'S';
    this.guinos[otro] = { de: q, tipo: tipo, ts: Date.now() };
    this.despertar((e) => e.quien === otro);
    return { ok: true };
  }

  /* ---------- fotos ---------- */
  subir(data, nombre, q) {
    const m = String(data || '').match(/^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/);
    if (!m) throw new Fallo('El archivo no es una imagen.');
    const bin = Uint8Array.from(atob(m[2]), (c) => c.charCodeAt(0));
    if (bin.length > 1800000) throw new Fallo('La foto es demasiado grande.');
    const id = 'f' + aleatorio(12);
    this.sql.exec('INSERT INTO fotos (id, tipo, datos, creada) VALUES (?, ?, ?, ?)', id, m[1], bin, new Date().toISOString());
    return { id: id };
  }
  foto(id) {
    const r = this.sql.exec('SELECT tipo, datos FROM fotos WHERE id = ?', String(id)).toArray()[0];
    if (!r) throw new Fallo('Esa foto no está en la casa.');
    const u = new Uint8Array(r.datos);
    let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000));
    return { data: 'data:' + r.tipo + ';base64,' + btoa(s) };
  }

  /* ---------- avisos al móvil ---------- */
  async vapid() {
    let v = this.meta('vapid');
    if (!v) { v = JSON.stringify(await nuevasClavesVapid()); this.ponerMeta('vapid', v); }
    return JSON.parse(v);
  }
  guardarAviso(q, sub) {
    if (!sub || typeof sub.endpoint !== 'string' || !/^https:\/\//.test(sub.endpoint) || !sub.keys || !sub.keys.p256dh || !sub.keys.auth) throw new Fallo('Suscripción no válida.');
    this.sql.exec('INSERT INTO avisos (endpoint, quien, sub, creada) VALUES (?, ?, ?, ?) ON CONFLICT(endpoint) DO UPDATE SET quien = excluded.quien, sub = excluded.sub', sub.endpoint, q, JSON.stringify({ endpoint: sub.endpoint, keys: { p256dh: sub.keys.p256dh, auth: sub.keys.auth } }), new Date().toISOString());
    return { ok: true };
  }
  quitarAviso(q, endpoint) { this.sql.exec('DELETE FROM avisos WHERE endpoint = ? AND quien = ?', String(endpoint || ''), q); return { ok: true }; }
  async avisar(q, datos) {
    const subs = this.sql.exec('SELECT endpoint, sub FROM avisos WHERE quien = ?', q).toArray();
    if (!subs.length) return 0;
    const vapid = await this.vapid();
    let enviados = 0;
    await Promise.all(subs.map(async (r) => {
      try {
        const st = await enviarAviso(JSON.parse(r.sub), Object.assign({ url: this.env.URL_APP }, datos), vapid, this.env.URL_APP);
        if (st === 404 || st === 410) this.sql.exec('DELETE FROM avisos WHERE endpoint = ?', r.endpoint);
        else if (st < 300) enviados++;
      } catch (e) { console.warn('aviso', e && e.message); }
    }));
    return enviados;
  }
  avisosPorCambios(antes, est, quien) {
    const tareas = [];
    Object.keys(antes.notas).forEach((id) => {
      const n = est.notas && est.notas[id];
      if (antes.notas[id] || !n || !n.para || n.para === quien) return;
      const titulo = n.tipo === 'mano' ? NOM[n.de] + ' te pide una mano' : n.tipo === 'juntos' ? NOM[n.de] + ' propone hacerla juntos' : 'Nota de ' + NOM[n.de] + ' ♥';
      tareas.push(this.avisar(n.para, { titulo: titulo, texto: String(n.texto || '').slice(0, 180), tag: 'nota-' + id }));
      tareas.push(this.correo(n, est));
    });
    Object.keys(antes.propuestas).forEach((id) => {
      const a = antes.propuestas[id], p = est.propuestas && est.propuestas[id];
      if (!p) return;
      if (!a && p.estado === 'pendiente' && p.para && p.para !== quien) tareas.push(this.avisar(p.para, { titulo: NOM[p.de] + ' propone un cambio', texto: String(p.texto || '').slice(0, 180), tag: 'prop-' + id, ir: 'nosotros' }));
      if (a && a.estado === 'pendiente' && (p.estado === 'aceptada' || p.estado === 'rechazada') && p.de && p.de !== quien) tareas.push(this.avisar(p.de, { titulo: p.estado === 'aceptada' ? NOM[p.para] + ' ha aceptado tu propuesta' : NOM[p.para] + ' prefiere hablarlo', texto: String(p.texto || '').slice(0, 180), tag: 'prop-' + id, ir: 'nosotros' }));
    });
    if (tareas.length) this.ctx.waitUntil(Promise.all(tareas).catch(() => {}));
  }
  // Las notas por correo siguen saliendo desde Google (con la misma cuota y el mismo diseño), si la persona lo tiene activado.
  async correo(n, est) {
    const aj = est.ajustes || {}, c = JSON.parse(this.meta('correo') || 'null');
    if (!c || !aj.correo || !aj.correo[n.para] || !aj.avisoCorreo || !aj.avisoCorreo[n.para]) return;
    try { await fetch(this.env.APPS_SCRIPT + '?api=correo', { method: 'POST', body: JSON.stringify({ secreto: c, nota: n, correo: aj.correo[n.para] }), redirect: 'follow' }); } catch (e) { console.warn('correo', e && e.message); }
  }

  /* ---------- lo que toca cada día (como en el calendario) ---------- */
  hoy() { return new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date()); }
  delDia(est, s) {
    const lista = (m) => (m ? Object.keys(m).map((k) => m[k]).filter(Boolean) : []);
    const d = new Date(s + 'T12:00:00Z'), dow = (d.getUTCDay() + 6) % 7;
    const lun = new Date(d.getTime() - dow * 864e5), sem = Math.round((lun.getTime() - Date.UTC(2024, 0, 1, 12)) / (7 * 864e5));
    const ov = est.ov || {}, ocultas = est.ocultas || {};
    return lista(est.tpl).filter((t) => t.dow === dow && sem % (t.cada || 1) === 0 && !ocultas[s + '|' + t.id]).map((t) => ({ n: t.n, min: t.min, q: ov[s + '|' + t.id] || t.quien }))
      .concat(lista(est.extras).filter((x) => x.fecha === s).map((x) => ({ n: x.n, min: x.min, q: ov['x' + x.id] || x.quien })));
  }
  async avisoManana() {
    const est = this.cargar(), aj = est.ajustes || {}, s = this.hoy(), r = {};
    for (const q of ['S', 'P']) {
      if (!(aj.avisoManana && aj.avisoManana[q])) continue;
      if (est.treguas && est.treguas[q + '|' + s]) continue;
      const ts = this.delDia(est, s).filter((t) => t.q === q || t.q === 'J');
      if (!ts.length) continue;
      const min = ts.reduce((a, t) => a + (Number(t.min) || 0), 0);
      r[q] = await this.avisar(q, { titulo: 'Hoy te toca', texto: ts.map((t) => t.n.toLowerCase() + (t.q === 'J' ? ' (juntos)' : '')).join(', ').replace(/^./, (c) => c.toUpperCase()) + ' · ' + min + ' min', tag: 'manana-' + s, ir: 'hoy' });
    }
    return r;
  }

  ics() {
    const est = this.cargar(), lista = (m) => (m ? Object.keys(m).map((k) => m[k]).filter(Boolean) : []);
    const espacios = lista(est.espacios), hoy = new Date(this.hoy() + 'T12:00:00Z');
    const sello = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z');
    const escIcs = (s) => String(s).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n');
    const L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Nuestra casa//ES', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'X-WR-CALNAME:Nuestra casa', 'X-WR-TIMEZONE:' + TZ, 'REFRESH-INTERVAL;VALUE=DURATION:PT4H', 'X-PUBLISHED-TTL:PT4H'];
    for (let i = -7; i < 63; i++) {
      const d = new Date(hoy.getTime() + i * 864e5), s = d.toISOString().slice(0, 10), dow = (d.getUTCDay() + 6) % 7;
      const del = this.delDia(est, s), f = s.replace(/-/g, ''), fin = new Date(d.getTime() + 864e5).toISOString().slice(0, 10).replace(/-/g, '');
      ['S', 'P'].forEach((q) => {
        const ts = del.filter((t) => t.q === q || t.q === 'J').map((t) => t.n + (t.q === 'J' ? ' (juntos)' : ''));
        if (ts.length) L.push('BEGIN:VEVENT', 'UID:casa-' + f + '-' + q + '@nuestra-casa', 'DTSTAMP:' + sello, 'DTSTART;VALUE=DATE:' + f, 'DTEND;VALUE=DATE:' + fin, 'SUMMARY:' + escIcs(NOM[q] + ': ' + ts.join(', ')), 'TRANSP:TRANSPARENT', 'END:VEVENT');
      });
      espacios.filter((e) => (e.fecha ? e.fecha === s : e.dow === dow)).forEach((e) => {
        L.push('BEGIN:VEVENT', 'UID:casa-esp-' + e.id + '-' + f + '@nuestra-casa', 'DTSTAMP:' + sello, 'DTSTART;TZID=' + TZ + ':' + f + 'T' + String(e.desde).replace(':', '') + '00', 'DTEND;TZID=' + TZ + ':' + f + 'T' + String(e.hasta).replace(':', '') + '00', 'SUMMARY:' + escIcs('Tiempo de ' + NOM[e.quien]), 'END:VEVENT');
      });
    }
    L.push('END:VCALENDAR');
    return L.join('\r\n');
  }

  /* ---------- la mudanza desde Google (una sola vez) ---------- */
  async importar(token) {
    if (this.meta('importado')) throw new Fallo('La casa ya está importada.');
    if (!/^[a-f0-9]{32,}$/.test(String(token || ''))) throw new Fallo('Token no válido.');
    const base = this.env.APPS_SCRIPT;
    const r = await fetch(base + '?api=exportar&token=' + token, { redirect: 'follow' });
    const j = await r.json();
    if (j.error) throw new Fallo('Google dice: ' + j.error);
    const est = (j.datos && j.datos.estado) || {};
    this.ctx.storage.transactionSync(() => {
      this.sql.exec('DELETE FROM datos');
      this.estado = est;
      Object.keys(est).forEach((k1) => this.escribirClave(k1));
      this.ponerMeta('v', Number((j.datos && j.datos.v) || 0) + 1);
      if (j.secreto) this.ponerMeta('secreto', j.secreto);
      ['S', 'P'].forEach((q) => this.ponerMeta('clave_' + q, (j.claves && j.claves[q]) || null));
      if (j.correo) this.ponerMeta('correo', JSON.stringify(j.correo));
    });
    let fotos = 0, fallidas = [];
    for (const id of j.fotos || []) {
      try {
        const rf = await fetch(base + '?api=exportarFoto&token=' + token + '&id=' + encodeURIComponent(id), { redirect: 'follow' });
        const jf = await rf.json(), m = String(jf.data || '').match(/^data:(image\/[a-z]+);base64,(.+)$/);
        if (!m) { fallidas.push(id); continue; }
        this.sql.exec('INSERT INTO fotos (id, tipo, datos, creada) VALUES (?, ?, ?, ?) ON CONFLICT(id) DO NOTHING', id, m[1], Uint8Array.from(atob(m[2]), (c) => c.charCodeAt(0)), new Date().toISOString());
        fotos++;
      } catch (e) { fallidas.push(id); }
    }
    this.ponerMeta('importado', new Date().toISOString());
    // Google deja de aceptar cambios y manda a la app a la casa nueva.
    let cerrado = false;
    try { const rc = await fetch(base + '?api=cerrarExportacion&token=' + token + '&nuevo=' + encodeURIComponent(this.env.URL_PUERTA || ''), { redirect: 'follow' }); cerrado = !!(await rc.json()).ok; } catch (e) { /* se puede cerrar a mano */ }
    return { ok: true, claves: Object.keys(est).length, version: this.version(), fotos: fotos, fallidas: fallidas.length, contraseñas: ['S', 'P'].filter((q) => this.guardada(q)).map((q) => NOM[q]), correo: !!j.correo, googleCerrado: cerrado };
  }

  /* ---------- entrada ---------- */
  async fetch(req) {
    const url = new URL(req.url), p = Object.fromEntries(url.searchParams);
    try {
      if (url.pathname === '/interno/manana') return Response.json(await this.avisoManana());
      if (url.pathname === '/admin/importar' && req.method === 'POST') { const b = await req.json(); return Response.json(await this.importar(b.token)); }
      if (req.method === 'GET') {
        if (p.ics) {
          if (!iguales(String(p.ics), await this.llaveCal())) throw new Fallo('Enlace de calendario no válido.');
          return new Response(this.ics(), { headers: { 'Content-Type': 'text/calendar; charset=utf-8' } });
        }
        if (p.api === 'estado') {
          await this.verificar(p.quien, p.t);
          const v = Number(p.v || 0), visible = p.p === '1', otro = p.quien === 'S' ? 'P' : 'S';
          this.marcar(p.quien, visible);
          if (p.espera === '1' && visible) { await this.esperar(p.quien, v, this.enLinea(otro)); this.marcar(p.quien, visible); }
          const actual = this.version(), base = { servidor: 'cf', largo: true };
          const datos = v && v === actual ? { v: actual, igual: true } : { v: actual, estado: this.cargar() };
          return Response.json(Object.assign(base, datos, this.social(p.quien)));
        }
        if (p.api === 'foto') { await this.verificar(p.quien, p.t); return Response.json(this.foto(p.id)); }
        if (p.api === 'vapid') return Response.json({ clave: (await this.vapid()).publica });
        return new Response('<!doctype html><meta charset="utf-8"><p style="font:18px system-ui;margin:40px">La app de la casa está aquí: <a href="' + this.env.URL_APP + '">' + this.env.URL_APP + '</a></p>', { headers: { 'Content-Type': 'text/html; charset=utf-8' } });
      }
      const texto = await req.text();
      if (texto.length > 3000000) throw new Fallo('Demasiado grande.');
      const b = JSON.parse(texto || '{}');
      if (p.api === 'entrar') return Response.json(await this.entrar(b.quien, b.clave));
      if (p.api === 'olvido') return Response.json(await this.olvido(b.quien));
      await this.verificar(b.quien, b.t);
      if (p.api === 'clave') return Response.json(await this.cambiarClave(b.quien, b.nueva));
      if (p.api === 'restablecer') return Response.json(await this.restablecer(b.quien));
      if (p.api === 'guino') return Response.json(this.guino(b.quien, b.tipo));
      if (p.api === 'ops') return Response.json(this.aplicar(Array.isArray(b.ops) ? b.ops : [], b.quien));
      if (p.api === 'subir') return Response.json(this.subir(b.data, b.nombre, b.quien));
      if (p.api === 'avisos') return Response.json(b.sub ? this.guardarAviso(b.quien, b.sub) : this.quitarAviso(b.quien, b.endpoint));
      if (p.api === 'probarAviso') return Response.json({ enviados: await this.avisar(b.quien, { titulo: 'Avisos activados', texto: 'Así te llegarán las notas y las propuestas.', tag: 'prueba' }) });
      throw new Fallo('Acción desconocida.');
    } catch (e) {
      if (!(e instanceof Fallo)) console.error(e);
      return Response.json({ error: e instanceof Fallo ? e.message : 'Algo ha fallado en el servidor.' });
    }
  }
}
