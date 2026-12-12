/**
 * NUESTRA CASA · servidor de la app de Samuel y Patricia
 *
 * La app vive en GitHub Pages y habla con este script:
 *   POST ?api=entrar {quien, clave}        → devuelve una llave de sesión (t). La primera vez, la clave es el código de la casa
 *   POST ?api=clave  {quien, t, nueva}     → cada uno pone o cambia su contraseña (la llave anterior deja de valer)
 *   GET  ?api=estado&quien=S&t=LLAVE&v=N   → datos de la casa (o {igual:true} si no han cambiado)
 *   POST ?api=ops    {quien, t, ops:[...]} → guarda cambios (cada op: {p:[ruta], v:valor|null})
 *   POST ?api=subir  {quien, t, nombre, data} → guarda una foto en Drive y devuelve su id
 *   GET  ?api=foto&quien=S&t=LLAVE&id=ID   → devuelve la foto
 *   GET  ?ics=LLAVE_CALENDARIO             → calendario para suscribirse (Apple / Google)
 *
 * Si alguien olvida su contraseña: ejecuta «olvideSamuel» u «olvidePatricia» desde el editor
 * y esa persona vuelve a entrar con el código de la casa.
 *
 * MUDANZA A CLOUDFLARE (una sola vez): ejecuta «prepararMudanza» desde el editor. Da un token de un solo uso
 * con el que el servidor nuevo se trae los datos, las contraseñas (cifradas) y las fotos. Después, este script
 * deja de aceptar cambios, manda la app a la casa nueva y solo sigue enviando las notas por correo.
 * Para volver atrás: «deshacerMudanza».
 *
 * Los datos se guardan en un archivo JSON de la carpeta «Nuestra casa · fotos» de Drive.
 * Implementación: Aplicación web · Ejecutar como: Yo · Acceso: Cualquier usuario.
 */

const CODIGO_CASA = 'PON_AQUI_EL_CODIGO';
const URL_APP = 'https://samuelelcure.github.io/nuestra-casa/';
const TZ = 'Atlantic/Canary';
const NOM = { S: 'Samuel', P: 'Patricia', J: 'Juntos' };

/* ---------- Entrada ---------- */

function doGet(e) {
  const p = (e && e.parameter) || {};
  try {
    if (p.api === 'exportar') return json_(exportar_(p.token));
    if (p.api === 'exportarFoto') { tokenMudanza_(p.token); return json_(foto_(p.id)); }
    if (p.api === 'cerrarExportacion') return json_(cerrarExportacion_(p.token, p.nuevo));
    const nuevo = props_().getProperty('NUEVO_SERVIDOR');
    if (nuevo && p.ics) return ContentService.createTextOutput(UrlFetchApp.fetch(nuevo + '?ics=' + encodeURIComponent(p.ics)).getContentText()).setMimeType(ContentService.MimeType.ICAL);
    if (nuevo && p.api) return json_({ error: MUDADA, mudanza: nuevo });
    if (p.ics) return ics_(p.ics);
    if (p.api === 'estado') { verificar_(p.quien, p.t); return json_(Object.assign(estado_(Number(p.v || 0)), social_(p.quien, p.p === '1'))); }
    if (p.api === 'foto') { verificar_(p.quien, p.t); return json_(foto_(p.id)); }
    return HtmlService.createHtmlOutput('<p style="font:18px system-ui;margin:40px">La app de la casa está aquí: <a href="' + URL_APP + '">' + URL_APP + '</a></p>').setTitle('Nuestra casa');
  } catch (err) { return json_({ error: err.message }); }
}

function doPost(e) {
  const p = (e && e.parameter) || {};
  try {
    const b = JSON.parse((e.postData && e.postData.contents) || '{}');
    if (p.api === 'correo') return json_(correoDesdeCasaNueva_(b));
    const nuevo = props_().getProperty('NUEVO_SERVIDOR');
    if (nuevo) return json_({ error: MUDADA, mudanza: nuevo });
    if (p.api === 'entrar') return json_(entrar_(b.quien, b.clave));
    verificar_(b.quien, b.t);
    if (p.api === 'clave') return json_(cambiarClave_(b.quien, b.nueva));
    if (p.api === 'guino') return json_(guino_(b.quien, b.tipo));
    if (p.api === 'ops') return json_(aplicar_(b.ops || [], b.quien));
    if (p.api === 'subir') return json_(subir_(b.data, b.nombre, b.quien));
    throw new Error('Acción desconocida.');
  } catch (err) { return json_({ error: err.message }); }
}

/* ---------- Estar a la vez en la app y guiños (solo en memoria temporal, no se guarda historial) ---------- */

const GUINOS = ['beso', 'corazon', 'sonrisa', 'abrazo'];

function social_(quien, visible) {
  const cache = CacheService.getScriptCache(), otro = quien === 'S' ? 'P' : 'S';
  if (visible) cache.put('VISTO_' + quien, String(Date.now()), 90); else cache.remove('VISTO_' + quien);
  const ts = Number(cache.get('VISTO_' + otro) || 0), g = cache.get('GUINO_' + quien);
  if (g) cache.remove('GUINO_' + quien);
  return { social: true, otroEnLinea: Date.now() - ts < 40000, guino: g ? JSON.parse(g) : null };
}

function guino_(quien, tipo) {
  if (GUINOS.indexOf(tipo) < 0) throw new Error('Guiño desconocido.');
  const otro = quien === 'S' ? 'P' : 'S';
  CacheService.getScriptCache().put('GUINO_' + otro, JSON.stringify({ de: quien, tipo: tipo, ts: Date.now() }), 600);
  return { ok: true };
}

function json_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
function props_() { return PropertiesService.getScriptProperties(); }

/* ---------- Contraseñas y llaves de sesión ---------- */

function hex_(bytes) { return bytes.map(function (b) { return ('0' + (b & 255).toString(16)).slice(-2); }).join(''); }
function secreto_() {
  let s = props_().getProperty('SECRETO');
  if (!s) { s = Utilities.getUuid() + Utilities.getUuid(); props_().setProperty('SECRETO', s); }
  return s;
}
function hmac_(texto) { return hex_(Utilities.computeHmacSha256Signature(texto, secreto_())); }
function resumen_(sal, clave) { return hex_(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, sal + ':' + clave, Utilities.Charset.UTF_8)); }
function guardada_(quien) { return props_().getProperty('CLAVE_' + quien); }
function llave_(quien) { return hmac_(quien + ':' + (guardada_(quien) || 'provisional')); }
function llaveCalendario_() { return hmac_('calendario').slice(0, 32); }
function persona_(quien) { if (quien !== 'S' && quien !== 'P') throw new Error('Elige quién eres.'); return quien; }

// Tras 5 intentos fallidos seguidos, esa persona queda bloqueada 15 minutos.
const MAX_FALLOS = 5, BLOQUEO_S = 900;

function entrar_(quien, clave) {
  persona_(quien);
  const cache = CacheService.getScriptCache(), k = 'FALLOS_' + quien, fallos = Number(cache.get(k) || 0);
  if (fallos >= MAX_FALLOS) throw new Error('Contraseña incorrecta demasiadas veces. Espera 15 minutos y vuelve a probar.');
  clave = String(clave || '').trim();
  const g = guardada_(quien);
  let ok;
  if (g) { const partes = g.split(':'); ok = resumen_(partes[0], clave) === partes[1]; }
  else ok = clave === CODIGO_CASA;
  if (!ok) {
    cache.put(k, String(fallos + 1), BLOQUEO_S);
    Utilities.sleep(1000);
    throw new Error(g ? 'Contraseña incorrecta.' : 'Contraseña incorrecta. Si es tu primera vez, usa el código de la casa.');
  }
  cache.remove(k);
  return { t: llave_(quien), provisional: !g, cal: llaveCalendario_() };
}

function verificar_(quien, t) {
  persona_(quien);
  if (!t || String(t) !== llave_(quien)) throw new Error('Sesión caducada. Vuelve a entrar.');
}

function cambiarClave_(quien, nueva) {
  nueva = String(nueva || '').trim();
  if (nueva.length < 8) throw new Error('La contraseña tiene que tener al menos 8 caracteres.');
  if (nueva === CODIGO_CASA) throw new Error('Elige una contraseña distinta del código de la casa.');
  const sal = Utilities.getUuid();
  props_().setProperty('CLAVE_' + quien, sal + ':' + resumen_(sal, nueva));
  return { t: llave_(quien), provisional: false, cal: llaveCalendario_() };
}

function olvideSamuel() { props_().deleteProperty('CLAVE_S'); console.log('Samuel puede volver a entrar con el código de la casa.'); }
function olvidePatricia() { props_().deleteProperty('CLAVE_P'); console.log('Patricia puede volver a entrar con el código de la casa.'); }

function conBloqueo_(fn) {
  const l = LockService.getScriptLock();
  l.waitLock(20000);
  try { return fn(); } finally { l.releaseLock(); }
}

function carpeta_() {
  const id = props_().getProperty('CARPETA_FOTOS');
  if (id) { try { return DriveApp.getFolderById(id); } catch (e) {} }
  const c = DriveApp.createFolder('Nuestra casa · fotos');
  props_().setProperty('CARPETA_FOTOS', c.getId());
  return c;
}

/* ---------- Datos ---------- */

function archivo_() {
  const id = props_().getProperty('ARCHIVO_DATOS');
  if (id) { try { return DriveApp.getFileById(id); } catch (e) {} }
  const f = carpeta_().createFile('Nuestra casa · datos.json', JSON.stringify({ v: 0, estado: null }), 'application/json');
  props_().setProperty('ARCHIVO_DATOS', f.getId());
  return f;
}

// Los datos se leen de la memoria rápida de Google (CacheService) y, si no están, del archivo de Drive.
function leer_() {
  const c = CacheService.getScriptCache().get('DATOS');
  if (c) { try { return JSON.parse(c); } catch (e) {} }
  const txt = archivo_().getBlob().getDataAsString() || '{"v":0,"estado":null}';
  if (txt.length < 95000) CacheService.getScriptCache().put('DATOS', txt, 21600);
  return JSON.parse(txt);
}
function escribir_(d) {
  const txt = JSON.stringify(d);
  archivo_().setContent(txt);
  if (txt.length < 95000) CacheService.getScriptCache().put('DATOS', txt, 21600); else CacheService.getScriptCache().remove('DATOS');
}

function estado_(v) {
  const actual = Number(props_().getProperty('VERSION') || 0);
  if (v && v === actual) return { v: actual, igual: true };
  const d = leer_();
  return { v: d.v, estado: d.estado };
}

function aplicar_(ops, quien) {
  return conBloqueo_(function () {
    const d = leer_(), est = d.estado || {}, nuevas = [];
    ops.forEach(function (op) {
      if (!op || !Array.isArray(op.p) || !op.p.length) return;
      if (op.p[0] === 'notas' && op.p.length === 2 && op.v && !(est.notas && est.notas[op.p[1]])) nuevas.push(op.v);
      let o = est;
      for (let i = 0; i < op.p.length - 1; i++) {
        const k = String(op.p[i]);
        if (!o[k] || typeof o[k] !== 'object' || Array.isArray(o[k])) o[k] = {};
        o = o[k];
      }
      const k = String(op.p[op.p.length - 1]);
      if (op.v === null || op.v === undefined) delete o[k]; else o[k] = op.v;
    });
    d.v = Number(d.v || 0) + 1; d.estado = est;
    escribir_(d);
    props_().setProperty('VERSION', String(d.v));
    nuevas.forEach(function (n) { try { avisarNota_(n, est); } catch (e) { console.warn(e); } });
    return { v: d.v, estado: est };
  });
}

/* ---------- Fotos ---------- */

function subir_(data, nombre, quien) {
  const m = String(data || '').match(/^data:(image\/(?:jpeg|png|webp));base64,(.+)$/);
  if (!m) throw new Error('El archivo no es una imagen.');
  const hoy = Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd');
  const limpio = String(nombre || 'foto').replace(/[^a-z0-9-]/gi, '').slice(0, 30);
  const f = carpeta_().createFile(Utilities.newBlob(Utilities.base64Decode(m[2]), m[1], hoy + '-' + limpio + '-' + (NOM[quien] || '') + '.jpg'));
  return { id: f.getId() };
}

function foto_(id) {
  const f = DriveApp.getFileById(String(id));
  if (f.getParents().next().getId() !== carpeta_().getId()) throw new Error('Esa foto no es de la casa.');
  const b = f.getBlob();
  return { data: 'data:' + b.getContentType() + ';base64,' + Utilities.base64Encode(b.getBytes()) };
}

/* ---------- Notas por correo (si la persona lo ha activado) ---------- */

function avisarNota_(n, est) {
  const aj = est.ajustes || {}, correo = aj.correo && aj.correo[n.para], quiere = aj.avisoCorreo && aj.avisoCorreo[n.para];
  if (!correo || !quiere) return;
  const papel = ['#fbeef3', '#e9eef8', '#fff4d6'][n.papel || 0];
  const asunto = n.tipo === 'mano' ? NOM[n.de] + ' te pide una mano' : 'Una nota de ' + NOM[n.de] + ' ♥';
  const texto = String(n.texto || '').replace(/[<>&]/g, function (c) { return { '<': '&lt;', '>': '&gt;', '&': '&amp;' }[c]; });
  MailApp.sendEmail({ to: correo, subject: asunto, body: n.texto + '\n\n— ' + NOM[n.de] + '\n\n' + URL_APP,
    htmlBody: '<div style="max-width:480px;margin:20px auto;padding:24px;background:' + papel + ';border-radius:8px;font:26px/1.3 \'Caveat\',\'Bradley Hand\',\'Segoe Print\',cursive;color:#1c2433">' + texto + '<div style="font-size:19px;color:#4a5468;margin-top:14px">' + NOM[n.de] + ' · para ' + NOM[n.para] + '</div></div><p style="text-align:center;font:14px system-ui"><a href="' + URL_APP + '">Abrir Nuestra casa</a></p>' });
}

/* ---------- Calendario para suscribirse ---------- */

function ics_(c) {
  if (String(c) !== llaveCalendario_()) throw new Error('Enlace de calendario no válido.');
  const est = leer_().estado || {};
  const lista = function (m) { return Object.keys(m || {}).map(function (k) { return m[k]; }); };
  const tpl = lista(est.tpl), extras = lista(est.extras), espacios = lista(est.espacios), ov = est.ov || {}, ocultas = est.ocultas || {};
  const hoy = new Date(Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd') + 'T12:00:00Z');
  const L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Nuestra casa//ES', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'X-WR-CALNAME:Nuestra casa', 'X-WR-TIMEZONE:' + TZ, 'REFRESH-INTERVAL;VALUE=DURATION:PT4H', 'X-PUBLISHED-TTL:PT4H'];
  const sello = Utilities.formatDate(new Date(), 'UTC', "yyyyMMdd'T'HHmmss'Z'");
  const escIcs = function (s) { return String(s).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n'); };
  for (let i = -7; i < 63; i++) {
    const d = new Date(hoy.getTime() + i * 864e5), s = Utilities.formatDate(d, 'UTC', 'yyyy-MM-dd'), dow = (d.getUTCDay() + 6) % 7;
    const lun = new Date(d.getTime() - dow * 864e5), sem = Math.round((lun.getTime() - Date.UTC(2024, 0, 1, 12)) / (7 * 864e5));
    const del = tpl.filter(function (t) { return t.dow === dow && sem % (t.cada || 1) === 0 && !ocultas[s + '|' + t.id]; }).map(function (t) { return { n: t.n, q: ov[s + '|' + t.id] || t.quien }; })
      .concat(extras.filter(function (x) { return x.fecha === s; }).map(function (x) { return { n: x.n, q: ov['x' + x.id] || x.quien }; }));
    const f = s.replace(/-/g, ''), fin = Utilities.formatDate(new Date(d.getTime() + 864e5), 'UTC', 'yyyyMMdd');
    ['S', 'P'].forEach(function (q) {
      const ts = del.filter(function (t) { return t.q === q || t.q === 'J'; }).map(function (t) { return t.n + (t.q === 'J' ? ' (juntos)' : ''); });
      if (!ts.length) return;
      L.push('BEGIN:VEVENT', 'UID:casa-' + f + '-' + q + '@nuestra-casa', 'DTSTAMP:' + sello, 'DTSTART;VALUE=DATE:' + f, 'DTEND;VALUE=DATE:' + fin, 'SUMMARY:' + escIcs(NOM[q] + ': ' + ts.join(', ')), 'TRANSP:TRANSPARENT', 'END:VEVENT');
    });
    espacios.filter(function (e) { return e.fecha ? e.fecha === s : e.dow === dow; }).forEach(function (e) {
      L.push('BEGIN:VEVENT', 'UID:casa-esp-' + e.id + '-' + f + '@nuestra-casa', 'DTSTAMP:' + sello, 'DTSTART;TZID=' + TZ + ':' + f + 'T' + e.desde.replace(':', '') + '00', 'DTEND;TZID=' + TZ + ':' + f + 'T' + e.hasta.replace(':', '') + '00', 'SUMMARY:' + escIcs('Tiempo de ' + NOM[e.quien]), 'END:VEVENT');
    });
  }
  L.push('END:VCALENDAR');
  return ContentService.createTextOutput(L.join('\r\n')).setMimeType(ContentService.MimeType.ICAL);
}

/* ---------- Mudanza a Cloudflare ---------- */

const MUDADA = 'La casa se ha mudado a un servidor más rápido. Cierra la app del todo y vuelve a abrirla.';

function prepararMudanza() {
  const t = (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, '');
  props_().setProperty('EXPORTAR_TOKEN', t);
  console.log('Token de un solo uso para la mudanza: ' + t);
}
function deshacerMudanza() { props_().deleteProperty('NUEVO_SERVIDOR'); console.log('La app vuelve a usar este servidor.'); }

function tokenMudanza_(t) {
  const g = props_().getProperty('EXPORTAR_TOKEN');
  if (!g || !t || String(t) !== g) throw new Error('Token no válido.');
}

function exportar_(t) {
  tokenMudanza_(t);
  let correo = props_().getProperty('CORREO_SECRETO');
  if (!correo) { correo = (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, ''); props_().setProperty('CORREO_SECRETO', correo); }
  const fotos = [], it = carpeta_().getFiles(), datosId = props_().getProperty('ARCHIVO_DATOS');
  while (it.hasNext()) { const f = it.next(); if (f.getId() !== datosId && /^image\//.test(f.getMimeType())) fotos.push(f.getId()); }
  return { datos: leer_(), secreto: secreto_(), claves: { S: guardada_('S'), P: guardada_('P') }, correo: correo, fotos: fotos };
}

function cerrarExportacion_(t, nuevo) {
  tokenMudanza_(t);
  if (!/^https:\/\//.test(String(nuevo || ''))) throw new Error('Falta la dirección nueva.');
  props_().setProperty('NUEVO_SERVIDOR', String(nuevo).replace(/\/$/, '') + '/');
  props_().deleteProperty('EXPORTAR_TOKEN');
  return { ok: true };
}

// La casa nueva pide enviar por correo una nota (solo si conoce el secreto que se le dio en la mudanza).
function correoDesdeCasaNueva_(b) {
  const g = props_().getProperty('CORREO_SECRETO');
  if (!g || !b || b.secreto !== g) throw new Error('No autorizado.');
  const n = b.nota || {}, correo = String(b.correo || '');
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(correo)) throw new Error('Correo no válido.');
  const est = { ajustes: { correo: {}, avisoCorreo: {} } };
  if (b.tipo === 'codigo') {
    const cod = String(b.codigo || '').replace(/[^0-9-]/g, '');
    MailApp.sendEmail({ to: correo, subject: 'Tu código para entrar en Nuestra casa', name: 'Nuestra casa',
      body: 'Has pedido entrar en Nuestra casa sin tu contraseña.\n\nTu código: ' + cod + '\n\nEscríbelo donde va la contraseña. Vale 30 minutos y solo sirve una vez; después elegirás una contraseña nueva.\n\nSi no lo has pedido tú, no hagas nada: tu contraseña sigue igual.\n\n' + URL_APP,
      htmlBody: '<div style="max-width:460px;margin:20px auto;padding:24px;border-radius:14px;background:#f2f5fb;font:16px/1.5 system-ui,sans-serif;color:#1c2433"><p>Has pedido entrar en <b>Nuestra casa</b> sin tu contraseña.</p><p style="font-size:34px;font-weight:800;letter-spacing:.08em;margin:18px 0">' + cod + '</p><p>Escríbelo donde va la contraseña. Vale 30 minutos y solo sirve una vez; después elegirás una contraseña nueva.</p><p style="color:#4a5468;font-size:14px">Si no lo has pedido tú, no hagas nada: tu contraseña sigue igual.</p><p><a href="' + URL_APP + '">Abrir Nuestra casa</a></p></div>' });
    return { ok: true };
  }
  est.ajustes.correo[n.para] = correo; est.ajustes.avisoCorreo[n.para] = true;
  avisarNota_(n, est);
  return { ok: true };
}

/* ---------- Para autorizar los permisos una vez desde el editor ---------- */

function autorizar() {
  archivo_();
  console.log('Carpeta: ' + carpeta_().getUrl());
  console.log('Cuota de correo restante hoy: ' + MailApp.getRemainingDailyQuota());
}
