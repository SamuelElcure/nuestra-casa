// Pruebas del servidor en local (wrangler dev en BASE) con un Google simulado en GAS.
// Uso: BASE=http://127.0.0.1:8787 GAS=http://127.0.0.1:8799/exec node --no-warnings test/pruebas.mjs [fase]
import assert from 'node:assert/strict';
import { createHash, createHmac, createECDH, createDecipheriv, hkdfSync, webcrypto } from 'node:crypto';
import { cifrar, nuevasClavesVapid, b64u } from '../src/push.js';

const BASE = process.env.BASE || 'http://127.0.0.1:8787', GAS = process.env.GAS || 'http://127.0.0.1:8799/exec';
const fase = process.argv[2] || 'todo';
const ok = (m) => console.log('  ✓ ' + m);
const post = async (api, cuerpo, extra = {}) => (await fetch(BASE + '/?api=' + api, { method: 'POST', body: JSON.stringify(cuerpo), headers: extra })).json();
const get = async (q) => (await fetch(BASE + '/?' + new URLSearchParams(q))).json();
const llaveGoogle = (q, guardada) => createHmac('sha256', 'secreto-de-google').update(q + ':' + (guardada || 'provisional')).digest('hex');

async function cifrado() {
  console.log('Cifrado de avisos (RFC 8291)');
  const ua = createECDH('prime256v1'); ua.generateKeys();
  const auth = webcrypto.getRandomValues(new Uint8Array(16));
  const sub = { endpoint: 'https://push.example/x', keys: { p256dh: b64u.a(ua.getPublicKey()), auth: b64u.a(auth) } };
  const texto = JSON.stringify({ titulo: 'Nota de Samuel ♥', texto: 'Hola, ¿qué tal?' });
  const c = Buffer.from(await cifrar(sub, texto));
  const sal = c.subarray(0, 16), rs = c.readUInt32BE(16), idlen = c[20], asPub = c.subarray(21, 21 + idlen), datos = c.subarray(21 + idlen);
  assert.equal(rs, 4096); assert.equal(idlen, 65);
  const secreto = ua.computeSecret(asPub);
  const ikm = Buffer.from(hkdfSync('sha256', secreto, auth, Buffer.concat([Buffer.from('WebPush: info\0'), ua.getPublicKey(), asPub]), 32));
  const cek = Buffer.from(hkdfSync('sha256', ikm, sal, Buffer.from('Content-Encoding: aes128gcm\0'), 16));
  const nonce = Buffer.from(hkdfSync('sha256', ikm, sal, Buffer.from('Content-Encoding: nonce\0'), 12));
  const d = createDecipheriv('aes-128-gcm', cek, nonce); d.setAuthTag(datos.subarray(datos.length - 16));
  const claro = Buffer.concat([d.update(datos.subarray(0, datos.length - 16)), d.final()]);
  assert.equal(claro[claro.length - 1], 2);
  assert.equal(claro.subarray(0, claro.length - 1).toString(), texto);
  ok('un móvil puede descifrar el aviso');
  const v = await nuevasClavesVapid();
  assert.equal(b64u.de(v.publica).length, 65); assert.equal(v.privada.kty, 'EC');
  ok('claves VAPID P-256 bien formadas');
}

async function mudanza() {
  console.log('Mudanza desde Google');
  const mal = await (await fetch(BASE + '/admin/importar', { method: 'POST', body: JSON.stringify({ token: 'b'.repeat(40) }) })).json();
  assert.match(mal.error, /Google dice/); ok('token equivocado: rechazado');
  const r = await (await fetch(BASE + '/admin/importar', { method: 'POST', body: JSON.stringify({ token: 'a'.repeat(40) }) })).json();
  assert.equal(r.ok, true, JSON.stringify(r)); assert.equal(r.fotos, 1); assert.equal(r.fallidas, 1); assert.deepEqual(r.contraseñas, ['Samuel']); assert.equal(r.googleCerrado, true);
  ok('importada: ' + r.claves + ' claves, v' + r.version + ', 1 foto (1 fallida a propósito), Google cerrado');
  const otra = await (await fetch(BASE + '/admin/importar', { method: 'POST', body: JSON.stringify({ token: 'a'.repeat(40) }) })).json();
  assert.match(otra.error, /ya está importada/); ok('no se puede importar dos veces');
  const log = await (await fetch(GAS + '?api=log')).json();
  assert.equal(log.find((x) => x[0] === 'cerrar')[1], 'https://nuestra-casa-puerta.vercel.app'); ok('Google sabe la dirección nueva');
}

async function sesiones() {
  console.log('Contraseñas y sesiones');
  const s = await post('entrar', { quien: 'S', clave: 'clave-samuel-1' });
  const guardada = 'sal-123:' + createHash('sha256').update('sal-123:clave-samuel-1').digest('hex');
  assert.equal(s.t, llaveGoogle('S', guardada)); assert.equal(s.provisional, false);
  ok('Samuel entra con su contraseña de siempre y su llave es la misma que en Google (no tiene que volver a entrar)');
  const e1 = await get({ api: 'estado', quien: 'S', t: s.t, v: 0, p: '1' });
  assert.equal(e1.v, 42); assert.equal(e1.estado.tpl['1'].n, 'Cena'); assert.deepEqual(e1.estado.lista, [1, 2, 3]); assert.equal(e1.estado.bote, 5); assert.equal(e1.servidor, 'cf');
  ok('los datos llegan iguales (mapas, listas y números)');
  const p0 = await post('entrar', { quien: 'P', clave: 'cualquiera1' });
  assert.match(p0.error, /incorrecta/); ok('Patricia sin contraseña ni código: no entra');
  const cod = await post('restablecer', { quien: 'S', t: s.t });
  assert.match(cod.codigo, /^\d{4}-\d{4}$/); assert.equal(cod.para, 'P'); ok('Samuel genera un código de un solo uso para Patricia');
  const p1 = await post('entrar', { quien: 'P', clave: cod.codigo.replace('-', ' ') });
  assert.equal(p1.provisional, true); ok('Patricia entra con el código (con espacio en vez de guion) y se le pide contraseña nueva');
  const p2 = await post('entrar', { quien: 'P', clave: cod.codigo });
  assert.match(p2.error, /incorrecta/); ok('el código ya no vale una segunda vez');
  const corta = await post('clave', { quien: 'P', t: p1.t, nueva: 'corta' });
  assert.match(corta.error, /8 caracteres/); ok('contraseña corta rechazada');
  const p3 = await post('clave', { quien: 'P', t: p1.t, nueva: 'gata-terraza-domingo' });
  assert.equal(p3.provisional, false); assert.notEqual(p3.t, p1.t);
  const viejo = await get({ api: 'estado', quien: 'P', t: p1.t, v: 0 });
  assert.match(viejo.error, /Sesión caducada/); ok('Patricia pone su contraseña; la llave provisional deja de valer');
  const p4 = await post('entrar', { quien: 'P', clave: 'gata-terraza-domingo' });
  assert.equal(p4.t, p3.t); ok('Patricia entra con su contraseña nueva');
  for (let i = 0; i < 5; i++) await post('entrar', { quien: 'P', clave: 'mal-' + i });
  const bloq = await post('entrar', { quien: 'P', clave: 'gata-terraza-domingo' });
  assert.match(bloq.error, /15 minutos/); ok('5 fallos seguidos: 15 minutos de bloqueo, aunque luego acierte');
  const cod2 = await post('restablecer', { quien: 'S', t: s.t });
  const p5 = await post('entrar', { quien: 'P', clave: cod2.codigo });
  assert.equal(p5.provisional, true); ok('un código nuevo de Samuel levanta el bloqueo');
  const p6 = await post('clave', { quien: 'P', t: p5.t, nueva: 'gata-terraza-domingo' });
  return { S: s.t, P: p6.t };
}

async function datosYTiempoReal(t) {
  console.log('Datos y tiempo real');
  const e = await get({ api: 'estado', quien: 'S', t: t.S, v: 0, p: '1' });
  const igual = await get({ api: 'estado', quien: 'S', t: t.S, v: e.v, p: '1' });
  assert.equal(igual.igual, true); ok('si no ha cambiado nada, responde «igual»');
  // Patricia espera; Samuel cambia algo al segundo: a Patricia le llega enseguida
  const espera = get({ api: 'estado', quien: 'P', t: t.P, v: e.v, p: '1', espera: '1' });
  await new Promise((r) => setTimeout(r, 1000));
  const t0 = Date.now();
  const r = await post('ops', { quien: 'S', t: t.S, ops: [{ p: ['notas', '99'], v: { id: 99, de: 'S', para: 'P', texto: 'Te quiero', leida: false } }, { p: ['tpl', '1', 'min'], v: 50 }, { p: ['hechas', '2026-12-12|1'], v: true }, { p: ['bote'], v: 6 }, { p: ['tpl', '2'], v: null }] });
  assert.equal(r.v, e.v + 1);
  const ep = await espera, ms = Date.now() - t0;
  assert.equal(ep.v, e.v + 1); assert.equal(ep.estado.notas['99'].texto, 'Te quiero'); assert.ok(ms < 1000, ms + ' ms');
  ok('el cambio de Samuel le llega a Patricia ' + ms + ' ms después de guardarlo, sin esperar a la siguiente consulta');
  assert.equal(ep.estado.tpl['1'].min, 50); assert.equal(ep.estado.tpl['1'].n, 'Cena'); assert.equal(ep.estado.tpl['2'], undefined); assert.equal(ep.estado.bote, 6);
  ok('rutas profundas, borrados y valores sueltos bien aplicados');
  const log = await (await fetch(GAS + '?api=log')).json();
  const correo = log.find((x) => x[0] === 'correo');
  assert.ok(correo && correo[1].nota.texto === 'Te quiero' && correo[1].secreto === 'relay-secreto' && correo[1].correo === 'p@example.com'); ok('la nota sale también por correo a través de Google (Patricia lo tiene activado)');
  // guiño
  const t1 = Date.now();
  const espS = get({ api: 'estado', quien: 'S', t: t.S, v: r.v, p: '1', espera: '1' });
  await new Promise((res) => setTimeout(res, 500));
  await post('guino', { quien: 'P', t: t.P, tipo: 'beso' });
  const g = await espS;
  assert.equal(g.guino.tipo, 'beso'); assert.equal(g.guino.de, 'P'); assert.equal(g.otroEnLinea, true); assert.ok(Date.now() - t1 < 1500);
  ok('el guiño de Patricia llega a Samuel al momento y ve el punto verde');
  const g2 = await get({ api: 'estado', quien: 'S', t: t.S, v: r.v, p: '1' });
  assert.equal(g2.guino, null); ok('el guiño solo se entrega una vez');
  // sin cambios: la espera larga se corta a los 25 s
  const t2 = Date.now();
  const larga = await get({ api: 'estado', quien: 'S', t: t.S, v: r.v, p: '1', espera: '1' });
  const d2 = Date.now() - t2;
  assert.equal(larga.igual, true); assert.ok(d2 > 20000 && d2 < 31000, d2);
  ok('sin cambios, la espera larga termina sola a los ' + Math.round(d2 / 1000) + ' s');
  return r.v;
}

async function fotosYCalendario(t) {
  console.log('Fotos y calendario');
  const f = await get({ api: 'foto', quien: 'S', t: t.S, id: 'DRIVE1' });
  assert.match(f.data, /^data:image\/png;base64,/); ok('la foto traída de Drive se ve');
  const jpg = 'data:image/jpeg;base64,' + Buffer.from('jpeg-falso-' + 'z'.repeat(2000)).toString('base64');
  const s = await post('subir', { quien: 'P', t: t.P, nombre: 'ticket', data: jpg });
  const f2 = await get({ api: 'foto', quien: 'S', t: t.S, id: s.id });
  assert.equal(f2.data, jpg); ok('subir una foto y verla desde el otro móvil');
  const malo = await post('subir', { quien: 'P', t: t.P, data: 'data:text/html;base64,PHNjcmlwdD4=' });
  assert.match(malo.error, /no es una imagen/); ok('solo acepta imágenes');
  const sinLlave = await get({ api: 'foto', quien: 'S', t: 'nada', id: s.id });
  assert.match(sinLlave.error, /Sesión/); ok('sin sesión no se ven las fotos');
  const cal = createHmac('sha256', 'secreto-de-google').update('calendario').digest('hex').slice(0, 32);
  const ics = await (await fetch(BASE + '/?ics=' + cal)).text();
  assert.match(ics, /^BEGIN:VCALENDAR/); assert.match(ics, /SUMMARY:Samuel: Cena/); assert.match(ics, /Tiempo de Samuel/);
  ok('el calendario funciona con el mismo enlace secreto que en Google');
  const icsMal = await (await fetch(BASE + '/?ics=' + 'x'.repeat(32))).json();
  assert.match(icsMal.error, /no válido/); ok('enlace de calendario falso: rechazado');
}

async function puerta() {
  console.log('Puerta y seguridad');
  const r = await fetch(BASE + '/?api=vapid', { headers: { Origin: 'http://localhost:8765' } });
  assert.equal(r.headers.get('access-control-allow-origin'), 'http://localhost:8765'); assert.equal(r.headers.get('cache-control'), 'no-store');
  const r2 = await fetch(BASE + '/?api=vapid', { headers: { Origin: 'https://malo.example' } });
  assert.notEqual(r2.headers.get('access-control-allow-origin'), 'https://malo.example'); ok('CORS solo para la app');
  assert.equal((await fetch(BASE + '/interno/manana', { method: 'POST' })).status, 404); ok('lo interno no se puede llamar desde fuera');
  const proto = await post('ops', { quien: 'S', t: 'x', ops: [] }); assert.match(proto.error, /Sesión/); ok('sin llave no se guarda nada');
}

async function persistencia(t, v) {
  console.log('Tras reiniciar el servidor');
  const e = await get({ api: 'estado', quien: 'S', t: t.S, v: 0, p: '1' });
  assert.equal(e.v, v); assert.equal(e.estado.notas['99'].texto, 'Te quiero'); assert.equal(e.estado.tpl['1'].min, 50); assert.equal(e.estado.tpl['2'], undefined); assert.equal(e.estado.hechas['2026-12-12|1'], true);
  ok('los datos siguen ahí, iguales');
  const s = await post('entrar', { quien: 'S', clave: 'clave-samuel-1' }); assert.equal(s.t, t.S); ok('las sesiones siguen valiendo');
}

if (fase === 'cifrado' || fase === 'todo') await cifrado();
if (fase === 'todo') {
  await mudanza(); const t = await sesiones(); const v = await datosYTiempoReal(t); await fotosYCalendario(t); await puerta();
  const fs = await import('node:fs'); fs.writeFileSync('/tmp/casa-sesion.json', JSON.stringify({ t, v }));
}
if (fase === 'persistencia') { const fs = await import('node:fs'); const { t, v } = JSON.parse(fs.readFileSync('/tmp/casa-sesion.json', 'utf8')); await persistencia(t, v); }
console.log('Todo bien.');
