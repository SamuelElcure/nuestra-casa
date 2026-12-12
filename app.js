'use strict';
// Nuestra casa · cuadrante de corresponsabilidad de Samuel y Patricia
// Datos compartidos en el Apps Script de la casa; cada cambio viaja como operaciones de ruta (set / borrar).

const API = 'https://nuestra-casa-puerta.vercel.app/';
const VERSION_APP = '1.15.1';
const SERVIDOR_CF = API.indexOf('script.google.com') < 0;
const CLAVES = ['tpl', 'ov', 'extras', 'ocultas', 'prog', 'hechas', 'modo', 'modoDia', 'espacios', 'periodicas', 'gastos', 'presupuesto', 'fijos', 'notas', 'fotos', 'tema', 'ajustes', 'puntos', 'premios', 'canjes', 'festivos', 'treguas', 'registro', 'propuestas'];
const COLECCIONES = ['tpl', 'extras', 'espacios', 'periodicas', 'gastos', 'fijos', 'notas', 'premios', 'canjes', 'propuestas'];
const TREGUA_TEXTO = 'Hoy voy en tregua: el trabajo me tiene a tope. Haré mis cosas de casa, pero quizá no hoy. Gracias por entenderlo.';
const GUINOS = { beso: { e: '😘', art: 'un beso' }, corazon: { e: '❤️', art: 'un corazón' }, sonrisa: { e: '😊', art: 'una sonrisa' }, abrazo: { e: '🤗', art: 'un abrazo' } };
const ptsDe = (min) => Math.max(1, Math.round(min / 5));
const NOM = { S: 'Samuel', P: 'Patricia', J: 'Juntos' };
const COL = { S: ['#edf2fb', '#2f5fb3'], P: ['#fcedf3', '#be185d'], J: ['#f1ecfb', '#6d28d9'] };
const DIAS = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];
const FEST = { '2026-12-08': 'Inmaculada Concepción', '2026-12-25': 'Navidad', '2027-01-01': 'Año Nuevo', '2027-01-06': 'Reyes', '2027-02-02': 'Virgen de Candelaria (Tenerife)', '2027-02-09': 'Martes de Carnaval (La Laguna)', '2027-03-25': 'Jueves Santo', '2027-03-26': 'Viernes Santo', '2027-05-01': 'Día del Trabajo', '2027-08-16': 'Asunción (se descansa el lunes)', '2027-09-14': 'Santísimo Cristo de La Laguna', '2027-10-12': 'Fiesta Nacional', '2027-11-01': 'Todos los Santos', '2027-12-06': 'Constitución', '2027-12-08': 'Inmaculada Concepción', '2027-12-25': 'Navidad' };
const pad = (n) => String(n).padStart(2, '0');
const hoyReal = () => { const d = new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const clon = (x) => (x === undefined ? undefined : JSON.parse(JSON.stringify(x)));
const igual = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const esObj = (x) => x && typeof x === 'object' && !Array.isArray(x);
let contador = 0;
const nid = () => Date.now() * 100 + (contador++ % 100);

function semilla() {
  const T = (id, dow, n, min, quien, area, cada) => ({ id, dow, n, min, quien, area, cada: cada || 1 });
  const C = (id, tipo, n, cada, texto, min, quien, extra) => Object.assign({ id, tipo, n, cada, texto, min, quien, ultima: '' }, extra || {});
  return {
    tpl: [
      T(1, 0, 'Cena', 45, 'S', 'Cenas y loza'), T(2, 0, 'Loza', 20, 'P', 'Cenas y loza'), T(3, 0, 'Baños', 60, 'S', 'Baños y suelos'), T(4, 0, 'Poner el robot', 5, 'S', 'Suelos'), T(5, 0, 'Lavadora', 40, 'P', 'Ropa'),
      T(6, 1, 'Cena', 45, 'P', 'Cenas y loza'), T(7, 1, 'Loza', 20, 'S', 'Cenas y loza'), T(8, 1, 'Fregar el suelo', 40, 'S', 'Suelos'), T(9, 1, 'Basura', 5, 'S', 'Basura'), T(10, 1, 'Limpiar la nevera', 30, 'P', 'Cocina a fondo'),
      T(11, 2, 'Cena', 45, 'S', 'Cenas y loza'), T(12, 2, 'Loza', 20, 'P', 'Cenas y loza'), T(13, 2, 'Pasar la aspiradora', 30, 'P', 'Suelos'), T(14, 2, 'Basura', 5, 'S', 'Basura'), T(15, 2, 'Lavadora', 40, 'P', 'Ropa'), T(16, 2, 'Limpiar la cocina', 15, 'P', 'Cocina a fondo'), T(17, 2, 'Forros del sillón', 20, 'S', 'Camas y sofá', 2),
      T(18, 3, 'Cena', 45, 'P', 'Cenas y loza'), T(19, 3, 'Loza', 20, 'S', 'Cenas y loza'), T(20, 3, 'Poner el robot', 5, 'S', 'Suelos'), T(21, 3, 'Cambiar sábanas', 20, 'S', 'Camas y sofá'), T(22, 3, 'Quitar el polvo', 30, 'P', 'Polvo y orden'),
      T(23, 4, 'Cena', 45, 'S', 'Cenas y loza'), T(24, 4, 'Loza', 20, 'P', 'Cenas y loza'), T(25, 4, 'Basura', 5, 'S', 'Basura'), T(26, 4, 'Lavadora', 40, 'P', 'Ropa'), T(27, 4, 'Limpiar la cocina', 15, 'P', 'Cocina a fondo'),
      T(28, 5, 'Cena', 45, 'P', 'Cenas y loza'), T(29, 5, 'Loza', 20, 'S', 'Cenas y loza'),
      T(30, 6, 'Cena', 45, 'S', 'Cenas y loza'), T(31, 6, 'Loza', 20, 'P', 'Cenas y loza'), T(32, 6, 'Basura', 5, 'S', 'Basura'), T(33, 6, 'Ordenar la casa', 15, 'J', 'Polvo y orden')
    ],
    periodicas: [
      C(1, 'invisible', 'Limpiar la arena de la gata', 2, 'cada 1 o 2 días', 5, 'S', { fija: true }),
      C(2, 'invisible', 'Cambiar la arena entera', 10, 'cada semana y media', 15, 'S', { fija: true }),
      C(3, 'invisible', 'Pensar el menú y la lista', 7, 'cada semana', 30, 'P'),
      C(4, 'invisible', 'Citas, recibos y la casera', 7, 'cada semana', 30, 'S'),
      C(5, 'invisible', 'Cumpleaños y regalos', 30, 'cada mes', 30, 'P'),
      C(6, 'invisible', 'Reponer baño y limpieza', 7, 'cada semana', 10, 'P'),
      C(7, 'cuidado', 'Lavar el coche', 14, 'cada dos semanas', 30, 'S'),
      C(8, 'cuidado', 'Revisión del coche en el taller', 180, 'cada seis meses', 60, 'S'),
      C(9, 'cuidado', 'Limpiar la terraza', 14, 'cada dos semanas', 30, 'S'),
      C(10, 'cuidado', 'Cuarto de lavado, un poco cada uno', 14, 'cada dos semanas', 20, 'J', { partes: [{ quien: 'S', n: 'Recoger y barrer', min: 10, ultima: '' }, { quien: 'P', n: 'Ordenar productos y cestos', min: 10, ultima: '' }] })
    ],
    ov: {}, extras: [], ocultas: {}, prog: {}, hechas: {}, modo: { S: 'tiron', P: 'ratos' }, modoDia: {}, espacios: [], gastos: [], fijos: [], notas: [],
    presupuesto: { activo: false, importe: 400 }, fotos: {}, tema: 'auto', ajustes: { correo: { S: '', P: '' }, avisoCorreo: { S: false, P: false } },
    puntos: {}, canjes: [], festivos: Object.assign({}, FEST), treguas: {}, registro: {}, propuestas: [],
    premios: [{ id: 1, n: 'Peli y palomitas en casa', p: 60 }, { id: 2, n: 'Desayuno especial juntos', p: 100 }, { id: 3, n: 'Cena fuera los dos', p: 200 }, { id: 4, n: 'Excursión de domingo', p: 300 }]
  };
}

// ---------- almacenamiento: colecciones como mapas por id ----------
function aAlmacen(sh) {
  const o = {};
  CLAVES.forEach((k) => {
    if (sh[k] === undefined) return;
    if (COLECCIONES.includes(k)) { const m = {}; sh[k].forEach((x) => { m[String(x.id)] = x; }); o[k] = m; } else o[k] = sh[k];
  });
  return o;
}
function deAlmacen(al) {
  const base = semilla(), o = {};
  CLAVES.forEach((k) => {
    const v = al[k];
    if (COLECCIONES.includes(k)) o[k] = v ? Object.keys(v).map((i) => v[i]).filter(Boolean).sort((a, b) => Number(a.id) - Number(b.id)) : (base[k] || []);
    else o[k] = v === undefined ? base[k] : v;
  });
  return o;
}
function diferencias(a, b, ruta, ops) {
  const ks = new Set(Object.keys(a || {}).concat(Object.keys(b || {})));
  ks.forEach((k) => {
    const x = a ? a[k] : undefined, y = b ? b[k] : undefined, r = ruta.concat([k]);
    if (igual(x, y)) return;
    if (esObj(x) && esObj(y)) diferencias(x, y, r, ops);
    else ops.push({ p: r, v: y === undefined ? null : y });
  });
  return ops;
}
function aplicarOps(al, ops) {
  ops.forEach((op) => {
    let o = al;
    for (let i = 0; i < op.p.length - 1; i++) { if (!esObj(o[op.p[i]])) o[op.p[i]] = {}; o = o[op.p[i]]; }
    const k = op.p[op.p.length - 1];
    if (op.v === null) delete o[k]; else o[k] = clon(op.v);
  });
  return al;
}

// ---------- servidor ----------
const Sync = {
  v: 0, almacen: null, pendientes: [], enviando: false, sinConexion: false,
  async llamar(params, cuerpo) {
    if (API.indexOf('http') !== 0) throw new Error('Falta la dirección del servidor.');
    const url = API + '?' + new URLSearchParams(params).toString();
    const r = cuerpo ? await fetch(url, { method: 'POST', body: JSON.stringify(cuerpo), redirect: 'follow' }) : await fetch(url, { redirect: 'follow' });
    let j; try { j = await r.json(); } catch (e) { const err = new Error('El servidor no ha respondido bien.'); err.servidor = true; throw err; }
    if (j.error) { if (j.error.indexOf('Sesión caducada') === 0) App.caducada(); const err = new Error(j.error); err.servidor = true; throw err; }
    return j;
  },
  fallo(e) { this.sinConexion = !e.servidor; this.errorServidor = e.servidor ? e.message : ''; if (e.servidor) App.comprobarVersion(); App.render(); },
  guardarLocal() {
    const txt = JSON.stringify({ v: this.v, almacen: this.almacen, pendientes: this.pendientes });
    try { localStorage.setItem('casa.almacen', txt); } catch (e) { limpiarFotosViejas(); try { localStorage.setItem('casa.almacen', txt); } catch (e2) { /* sin espacio */ } }
  },
  cargarLocal() { try { const j = JSON.parse(localStorage.getItem('casa.almacen') || 'null'); if (j) { this.v = j.v; this.almacen = j.almacen; this.pendientes = j.pendientes || []; } } catch (e) { /* nada */ } },
  encolar(ops) { if (!ops.length) return; aplicarOps(this.almacen, ops); this.pendientes = this.pendientes.concat(ops); this.guardarLocal(); this.enviar(); },
  async enviar() {
    if (this.enviando || !this.pendientes.length) return;
    this.enviando = true;
    const lote = this.pendientes.slice();
    try {
      const j = await this.llamar({ api: 'ops' }, { quien: App.yo, t: App.token, ops: lote });
      this.pendientes = this.pendientes.slice(lote.length);
      this.v = j.v; this.almacen = aplicarOps(j.estado, this.pendientes);
      this.sinConexion = false; this.errorServidor = ''; this.guardarLocal(); App.desdeServidor();
    } catch (e) { this.fallo(e); setTimeout(() => { this.enviando = false; this.enviar(); }, 8000); return; }
    this.enviando = false;
    if (this.pendientes.length) this.enviar();
  },
  async consultar(espera) {
    if (!espera && (this.enviando || this.pendientes.length)) return this.enviar();
    try {
      const visible = !((this.almacen || {}).ajustes && this.almacen.ajustes.ocultarme && this.almacen.ajustes.ocultarme[App.yo]);
      const q = { api: 'estado', quien: App.yo, t: App.token, v: this.v, p: visible ? '1' : '0' };
      if (espera && visible) q.espera = '1';
      const j = await this.llamar(q);
      App.social(j);
      this.largo = !!j.largo;
      this.sinConexion = false; if (this.errorServidor) { this.errorServidor = ''; App.render(); }
      if (j.igual || (this.v && j.v < this.v)) return;
      if (!j.estado || !j.estado.tpl) { this.almacen = aAlmacen(semilla()); this.pendientes = diferencias({}, this.almacen, [], []); this.guardarLocal(); App.render(); return this.enviar(); }
      this.v = j.v; this.almacen = aplicarOps(j.estado, this.pendientes); this.guardarLocal(); App.desdeServidor();
    } catch (e) { this.fallo(e); if (espera) await new Promise((r) => setTimeout(r, 4000)); }
  },
  // Con el servidor nuevo, la app se queda «escuchando»: el servidor contesta en cuanto hay un cambio, un guiño o la otra persona entra o sale.
  async escuchar() {
    if (this.escuchando) return;
    this.escuchando = true;
    try {
      while (App.token && !App.U.ponerClave && document.visibilityState === 'visible') {
        const t0 = Date.now(), oculto = !!((this.almacen || {}).ajustes && this.almacen.ajustes.ocultarme && this.almacen.ajustes.ocultarme[App.yo]);
        await this.consultar(true);
        if (!this.largo || oculto) await new Promise((r) => setTimeout(r, 8000));
        else if (Date.now() - t0 < 1000) await new Promise((r) => setTimeout(r, 1000));
      }
    } finally { this.escuchando = false; }
  }
};

// ---------- fotos: Drive vía servidor, con caché ----------
const Fotos = {
  cache: {}, pedidas: {},
  clave(id) { return new Request(location.origin + '/__foto/' + encodeURIComponent(id)); },
  url(id) {
    if (!id) return '';
    if (this.cache[id]) return this.cache[id];
    if (this.pedidas[id]) return '';
    this.pedidas[id] = true;
    (async () => {
      let data = '';
      try { if (window.caches) { const r = await (await caches.open('casa-fotos')).match(this.clave(id)); if (r) data = await r.text(); } } catch (e) { /* sin caché */ }
      if (!data) {
        try { const j = await Sync.llamar({ api: 'foto', quien: App.yo, t: App.token, id: id }); data = j.data; this.guardar(id, data); } catch (e) { this.pedidas[id] = false; return; }
      }
      this.cache[id] = data; App.render();
    })();
    return '';
  },
  guardar(id, data) { try { if (window.caches) caches.open('casa-fotos').then((c) => c.put(this.clave(id), new Response(data))); } catch (e) { /* nada */ } },
  comprimir(file, max) {
    return new Promise((ok, mal) => {
      const img = new Image(), u = URL.createObjectURL(file);
      img.onload = () => { const k = Math.min(1, max / Math.max(img.width, img.height)), c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(u); ok(c.toDataURL('image/jpeg', 0.82)); };
      img.onerror = mal; img.src = u;
    });
  },
  async subir(file, nombre) {
    const data = await this.comprimir(file, 1400);
    const j = await Sync.llamar({ api: 'subir' }, { quien: App.yo, t: App.token, nombre: nombre, data: data });
    this.cache[j.id] = data; this.guardar(j.id, data);
    return j.id;
  }
};

// ---------- lógica (la del mockup definitivo) ----------
const App = {
  token: '', cal: '', yo: '', U: {}, H: [],
  uiInicial() {
    return { pantalla: 'hoy', vistaCal: 'semana', fecha: hoyReal(), mesDinero: hoyReal().slice(0, 7), exportado: false, historial: [], aviso: '', deshacible: false, resalte: '', consejo: Math.floor(Math.random() * 7), surgeTexto: '',
      verForm: false, fNombre: '', fSeccion: 'dia', fCada: '7', fMin: '15', fQuien: 'auto', verEspacio: false, eCuando: 'una', eDesde: '18:00', eHasta: '19:00', eNota: '',
      notaTexto: '', notaPapel: 0, notaLetra: 0, notaEnviada: false, detalleDinero: false, gConcepto: '', gImporte: '', gCat: 'sup', gPago: 'S', gTicket: '', gTicketCargando: false,
      verFijo: false, xConcepto: '', xImporte: '', xPago: 'J', notaAbierta: '', tutorial: -1, ed: null, treguaEd: null };
  },
  full() { return Object.assign({}, this.U, deAlmacen(Sync.almacen || aAlmacen(semilla())), { yo: this.yo }); },
  setState(o) {
    const compartido = {}, ui = {};
    Object.keys(o).forEach((k) => { (CLAVES.includes(k) ? compartido : ui)[k] = o[k]; });
    Object.assign(this.U, ui);
    if (Object.keys(compartido).length) {
      const antes = Sync.almacen, despues = Object.assign({}, antes, aAlmacen(compartido));
      Sync.encolar(diferencias(antes, despues, [], []));
    }
    this.render();
  },
  desdeServidor() { this.render(); },
  temas() {
    return {
      primavera: { nombre: 'Primavera', bg: '#fff5f3', side: '#fde9ec', main: '#c8324e', soft: '#fbe3e8', arte: '<circle cx="168" cy="44" r="26" fill="#f2b632"></circle><g fill="#5f8f3e"><path d="M40 176c10-30 22-44 36-50-6 18-12 34-10 50z"></path><path d="M150 176c-6-22-18-36-34-42 8 16 12 30 10 42z"></path></g><g fill="#c8324e"><rect x="66" y="40" width="26" height="140" rx="13"></rect><rect x="104" y="70" width="22" height="110" rx="11"></rect><rect x="34" y="96" width="18" height="84" rx="9"></rect></g>' },
      verano: { nombre: 'Verano', bg: '#f1fafa', side: '#e0f3f3', main: '#13808f', soft: '#d8f0f0', arte: '<circle cx="104" cy="74" r="44" fill="#e8962e"></circle><g fill="none" stroke-linecap="round" stroke-width="10"><path d="M14 132c18-14 36-14 54 0s36 14 54 0 36-14 54 0" stroke="#13808f"></path><path d="M14 160c18-14 36-14 54 0s36 14 54 0 36-14 54 0" stroke="#13808f" opacity=".55"></path></g>' },
      otono: { nombre: 'Otoño', bg: '#fbf3ea', side: '#f5e6d6', main: '#a9481f', soft: '#f3e1cf', arte: '<g transform="rotate(-18 60 70)"><path d="M60 22c26 18 30 54 0 86-30-32-26-68 0-86z" fill="#e0a031"></path></g><path d="M86 176c-34 0-46-26-36-46 8-16 30-22 46-34 16 12 38 18 46 34 10 20-2 46-36 46z" fill="#a9481f"></path>' },
      invierno: { nombre: 'Invierno', bg: '#f2f4f9', side: '#e6ebf4', main: '#34558a', soft: '#e4eaf5', arte: '<circle cx="172" cy="40" r="16" fill="#c9962e"></circle><path d="M6 180 92 52l92 128z" fill="#34558a"></path><path d="M68 88 92 52l24 36-12-6-12 10-12-10z" fill="#ffffff"></path><g fill="#d98aa6"><circle cx="30" cy="40" r="7"></circle><circle cx="46" cy="58" r="5"></circle><circle cx="20" cy="66" r="4"></circle></g>' }
    };
  },
  estAuto(s) { const m = Number(s.slice(5, 7)); return m >= 3 && m <= 5 ? 'primavera' : m >= 6 && m <= 8 ? 'verano' : m >= 9 && m <= 11 ? 'otono' : 'invierno'; },
  pasosDe(n) {
    const P = { 'Lavadora': ['Poner', 'Subir', 'Tender', 'Doblar'], 'Baños': ['Lavabo', 'Ducha', 'Váter', 'Suelo'], 'Limpiar la cocina': ['Encimera', 'Fuegos', 'Fregadero'],
      'Fregar el suelo': ['Salón', 'Pasillo', 'Dormitorio', 'Cocina'], 'Pasar la aspiradora': ['Salón', 'Dormitorio', 'Pasillo'], 'Limpiar la nevera': ['Caducados', 'Baldas', 'Puertas'],
      'Cambiar sábanas': ['Quitar', 'Poner las limpias'], 'Quitar el polvo': ['Salón', 'Dormitorio', 'Estanterías'], 'Ordenar la casa': ['Salón', 'Cocina', 'Entrada'], 'Forros del sillón': ['Quitar', 'Poner los limpios'] };
    return P[n] || null;
  },
  d(s) { return new Date(s + 'T12:00:00Z'); },
  k(f) { return f.toISOString().slice(0, 10); },
  mas(s, n) { return this.k(new Date(this.d(s).getTime() + n * 864e5)); },
  dow(s) { return (this.d(s).getUTCDay() + 6) % 7; },
  lunes(s) { return this.mas(s, -this.dow(s)); },
  semanaN(s) { return Math.round((this.d(this.lunes(s)).getTime() - Date.UTC(2024, 0, 1, 12)) / (7 * 864e5)); },
  del(st, s) {
    const dw = this.dow(s), n = this.semanaN(s);
    const a = st.tpl.filter((t) => t.dow === dw && n % (t.cada || 1) === 0 && !st.ocultas[s + '|' + t.id]).map((t) => ({ src: 'tpl', id: t.id, fecha: s, key: s + '|' + t.id, n: t.n, min: t.min, area: t.area, quien: st.ov[s + '|' + t.id] || t.quien, cambiada: !!st.ov[s + '|' + t.id] }));
    const b = st.extras.filter((x) => x.fecha === s).map((x) => ({ src: 'extra', id: x.id, fecha: s, key: 'x' + x.id, n: x.n, min: x.min, area: x.area || 'Una vez', quien: st.ov['x' + x.id] || x.quien, cambiada: false }));
    return a.concat(b);
  },
  espDel(st, s) { const dw = this.dow(s); return st.espacios.filter((e) => (e.fecha ? e.fecha === s : e.dow === dw)); },
  minEsp(e) { const m = (h) => Number(h.slice(0, 2)) * 60 + Number(h.slice(3)); return Math.max(0, m(e.hasta) - m(e.desde)); },
  carga(lista, p) { return lista.filter((t) => t.quien === p || t.quien === 'J').reduce((a, t) => a + t.min, 0); },
  cargaPer(st, p) { return Math.round(st.periodicas.reduce((a, x) => a + (x.partes ? x.partes.filter((y) => y.quien === p).reduce((b, y) => b + y.min * 7 / x.cada, 0) : ((x.quien === p || x.quien === 'J') ? x.min * 7 / x.cada : 0)), 0)); },
  cargaSemana(st, s, p) { const l = [0, 1, 2, 3, 4, 5, 6].map((i) => this.del(st, this.mas(this.lunes(s), i))).reduce((a, x) => a.concat(x), []); return this.carga(l, p) + this.cargaPer(st, p); },
  guardar(cambios, aviso, paraRegistro) {
    const st = this.full(), foto = {};
    Object.keys(cambios).filter((c) => CLAVES.includes(c) && c !== 'registro' && c !== 'notas').forEach((c) => { foto[c] = clon(st[c]); });
    if (cambios.notas) foto.notas = clon(st.notas);
    this.setState(Object.assign({ historial: st.historial.concat([foto]).slice(-50), aviso: aviso, deshacible: true, resalte: '' }, cambios, this.apunte(st, paraRegistro || aviso)));
  },
  apunte(st, texto) {
    // Añade una línea al buzón de cambios (solo esa clave, sin tocar las del otro) y borra las de hace más de 30 días.
    const reg = Object.assign({}, st.registro || {}), limite = new Date(Date.now() - 30 * 864e5).toISOString();
    Object.keys(reg).forEach((k) => { if (!reg[k] || reg[k].fecha < limite) delete reg[k]; });
    reg[String(nid())] = { quien: this.yo, texto: texto, fecha: new Date().toISOString() };
    return { registro: reg };
  },
  deshacer() {
    const st = this.full();
    if (!st.historial.length) return;
    const u = st.historial[st.historial.length - 1];
    this.setState(Object.assign({}, u, this.apunte(st, 'Ha deshecho un cambio.'), { historial: st.historial.slice(0, -1), resalte: '', deshacible: false, aviso: st.historial.length > 1 ? 'Cambio deshecho. Quedan ' + (st.historial.length - 1) + ' por deshacer.' : 'Cambio deshecho.' }));
  },
  info(aviso) { this.setState({ aviso: aviso, deshacible: false }); },
  ir(p) { this.setState({ pantalla: p, verForm: false, verEspacio: false, verFijo: false }); window.scrollTo(0, 0); },
  nombreDia(s) { return new Intl.DateTimeFormat('es-ES', { weekday: 'long', day: 'numeric', timeZone: 'UTC' }).format(this.d(s)); },
  modoDe(st, p) { return st.modoDia[st.fecha + '|' + p] || st.modo[p]; },
  hechaYa(st, t) { const ps = this.pasosDe(t.n), h = st.prog[t.key] || []; return !!st.hechas[t.key] || (!!ps && ps.every((x, i) => h[i])); },
  mover(s, t) { const st = this.full(), nuevo = t.quien === 'S' ? 'P' : 'S', ov = Object.assign({}, st.ov); ov[t.key] = nuevo; this.guardar({ ov: ov }, '«' + t.n + '» del ' + this.nombreDia(s) + ' pasa a ' + NOM[nuevo] + '.'); },
  tomar(s, t, hecha) {
    const st = this.full(), yo = this.yo, otro = yo === 'S' ? 'P' : 'S', ov = Object.assign({}, st.ov); ov[t.key] = yo;
    const cambios = { ov: ov }, pt = ptsDe(t.min);
    if (hecha) { const hh = Object.assign({}, st.hechas), pu = Object.assign({}, st.puntos); hh[t.key] = true; pu['h|' + t.key] = { f: s, q: yo, n: t.n, p: pt, m: t.min, a: t.area, por: otro }; cambios.hechas = hh; cambios.puntos = pu; }
    cambios.notas = st.notas.concat([{ id: nid(), de: yo, para: otro, texto: hecha ? NOM[yo] + ' ha hecho «' + t.n + '» por ti ♥' : NOM[yo] + ' se encarga de «' + t.n + '» el ' + this.nombreDia(s) + '. Tú descansa de esa ♥', papel: 0, letra: 0, tipo: 'ayuda', fecha: new Date().toISOString(), leida: false }]);
    this.guardar(cambios, hecha ? '«' + t.n + '» hecha por ti en lugar de ' + NOM[otro] + '. +' + pt + ' puntos. Le llega un aviso.' : 'Te encargas tú de «' + t.n + '» el ' + this.nombreDia(s) + '. A ' + NOM[otro] + ' le llega un aviso.', hecha ? 'Ha hecho «' + t.n + '» por ' + NOM[otro] + ' (' + this.nombreDia(s) + ').' : 'Se encarga de «' + t.n + '» en lugar de ' + NOM[otro] + ' (' + this.nombreDia(s) + ').');
  },
  posponerVarias(s, lista, aviso) {
    const st = this.full(), sig = this.mas(s, 1), ocultas = Object.assign({}, st.ocultas), extras = st.extras.slice();
    lista.forEach((t) => {
      if (t.key.startsWith('x')) { const n = Number(t.key.slice(1)); extras.forEach((x, i) => { if (x.id === n) extras[i] = Object.assign({}, x, { fecha: sig }); }); }
      else { ocultas[t.key] = true; extras.push({ id: nid(), fecha: sig, n: t.n, min: t.min, quien: t.quien, area: t.area + ' · movida de ayer' }); }
    });
    this.guardar({ ocultas: ocultas, extras: extras }, aviso);
  },
  azar() {
    const st = this.full();
    let mejor = null;
    for (let i = 0; i < 40; i++) { const r = this.repartoUno(st); if (!mejor || r.dif < mejor.dif) mejor = r; }
    const h = (m) => Math.floor(m / 60) + ' h ' + pad(Math.round(m % 60));
    this.guardar({ tpl: mejor.tpl, ov: {} }, 'Reparto nuevo, contando la gata y las invisibles: Samuel ' + h(mejor.carga.S) + ', Patricia ' + h(mejor.carga.P) + '. El tiempo propio no se toca.');
  },
  repartoUno(st) {
    const tpl = st.tpl.map((t) => Object.assign({}, t, { quien: t.quien === 'J' ? 'J' : null }));
    const carga = { S: this.cargaPer(st, 'S'), P: this.cargaPer(st, 'P') }, diaC = [0, 1, 2, 3, 4, 5, 6].map(() => ({ S: 0, P: 0 }));
    tpl.filter((t) => t.quien === 'J').forEach((t) => { carga.S += t.min; carga.P += t.min; diaC[t.dow].S += t.min; diaC[t.dow].P += t.min; });
    tpl.filter((t) => !t.quien).map((t) => ({ t: t, r: Math.random() })).sort((a, b) => (b.t.min / b.t.cada + b.r * 12) - (a.t.min / a.t.cada + a.r * 12)).map((x) => x.t).forEach((t) => {
      let q = null;
      if (t.n === 'Cena' || t.n === 'Loza') { const par = tpl.find((o) => o.dow === t.dow && o.n === (t.n === 'Cena' ? 'Loza' : 'Cena') && o.quien); if (par) q = par.quien === 'S' ? 'P' : 'S'; }
      if (!q) { const pS = carga.S + diaC[t.dow].S * 1.5, pP = carga.P + diaC[t.dow].P * 1.5; q = pS === pP ? (Math.random() < 0.5 ? 'S' : 'P') : (pS < pP ? 'S' : 'P'); }
      t.quien = q; carga[q] += t.min / t.cada; diaC[t.dow][q] += t.min;
    });
    const dias = diaC.reduce((a, d) => a + Math.max(0, Math.abs(d.S - d.P) - 40), 0);
    return { tpl: tpl, carga: carga, dif: Math.abs(carga.S - carga.P) + dias * 0.15 };
  },
  quienAuto(st) { return this.cargaSemana(st, st.fecha, 'S') <= this.cargaSemana(st, st.fecha, 'P') ? 'S' : 'P'; },
  anadir() {
    const st = this.full(), n = (st.fNombre || '').trim();
    if (!n) return this.info('Escribe el nombre de la tarea.');
    const q = st.fQuien === 'auto' ? this.quienAuto(st) : st.fQuien, nq = { S: 'Samuel', P: 'Patricia', J: 'los dos' }[q];
    const cierre = { verForm: false, fNombre: '' };
    if (st.fSeccion === 'semanal') return this.guardar(Object.assign({ tpl: st.tpl.concat([{ id: nid(), dow: this.dow(st.fecha), n: n, min: Number(st.fMin), quien: q, area: 'Nueva', cada: 1 }]) }, cierre), '«' + n + '» añadida cada ' + new Intl.DateTimeFormat('es-ES', { weekday: 'long', timeZone: 'UTC' }).format(this.d(st.fecha)) + ', para ' + nq + '.');
    if (st.fSeccion === 'dia') return this.guardar(Object.assign({ extras: st.extras.concat([{ id: nid(), fecha: st.fecha, n: n, min: Number(st.fMin), quien: q }]) }, cierre), '«' + n + '» añadida el ' + this.nombreDia(st.fecha) + ', para ' + nq + '.');
    const cada = Number(st.fCada), textos = { 2: 'cada 2 días', 3: 'cada 3 días', 7: 'cada semana', 10: 'cada 10 días', 14: 'cada dos semanas', 30: 'cada mes', 90: 'cada tres meses', 180: 'cada seis meses' };
    const p = { id: nid(), tipo: st.fSeccion === 'invisible' ? 'invisible' : 'cuidado', n: n, cada: cada, texto: textos[cada], min: Number(st.fMin), quien: q, ultima: '' };
    this.guardar(Object.assign({ periodicas: st.periodicas.concat([p]) }, cierre), '«' + n + '» añadida a ' + (p.tipo === 'invisible' ? 'tareas invisibles' : 'cada cierto tiempo') + ', ' + p.texto + ', para ' + nq + '.');
  },
  periodicaHecha(p, iParte) {
    const st = this.full(), hoy = hoyReal(), yo = this.yo, otro = yo === 'S' ? 'P' : 'S';
    const pu = Object.assign({}, st.puntos);
    const porTi = (duenio, n) => duenio === otro ? { notas: st.notas.concat([{ id: nid(), de: yo, para: otro, texto: NOM[yo] + ' ha hecho «' + n + '» por ti ♥', papel: 0, letra: 0, tipo: 'ayuda', fecha: new Date().toISOString(), leida: false }]) } : {};
    if (iParte !== undefined) { const y = p.partes[iParte], pt = ptsDe(y.min); pu['c|' + p.id + '.' + iParte + '|' + hoy] = Object.assign({ f: hoy, q: yo, n: y.n, p: pt, m: y.min, a: p.tipo === 'invisible' ? 'Invisibles' : 'Cuidado de la casa' }, y.quien === otro ? { por: otro } : {}); return this.guardar(Object.assign({ puntos: pu, periodicas: st.periodicas.map((x) => x.id === p.id ? Object.assign({}, x, { partes: x.partes.map((z, j) => j === iParte ? Object.assign({}, z, { ultima: hoy }) : z) }) : x) }, porTi(y.quien, y.n)), '«' + y.n + '» hecho hoy. +' + pt + ' puntos al bote.' + (y.quien === otro ? ' A ' + NOM[otro] + ' le llega un aviso.' : '')); }
    const pt = ptsDe(p.min); pu['c|' + p.id + '|' + hoy] = Object.assign({ f: hoy, q: yo, n: p.n, p: pt, m: p.min, a: p.tipo === 'invisible' ? 'Invisibles' : 'Cuidado de la casa' }, p.quien === otro ? { por: otro } : {});
    this.guardar(Object.assign({ puntos: pu, periodicas: st.periodicas.map((x) => x.id === p.id ? Object.assign({}, x, { ultima: hoy }) : x) }, porTi(p.quien, p.n)), '«' + p.n + '»: hecho hoy. +' + pt + ' puntos al bote.' + (p.quien === otro ? ' A ' + NOM[otro] + ' le llega un aviso.' : ''));
  },
  quitarPeriodica(p) { const st = this.full(); this.guardar({ periodicas: st.periodicas.filter((x) => x.id !== p.id) }, '«' + p.n + '» quitada.'); },
  mandarNota(texto, tipo) {
    const st = this.full(), otro = this.yo === 'S' ? 'P' : 'S';
    const n = { id: nid(), de: this.yo, para: otro, texto: texto, papel: st.notaPapel, letra: st.notaLetra, tipo: tipo || 'nota', fecha: new Date().toISOString(), leida: false };
    this.setState({ notas: st.notas.concat([n]) });
  },
  leerNota(n) { const st = this.full(); this.setState({ notaAbierta: n.id, notas: st.notas.map((x) => x.id === n.id ? Object.assign({}, x, { leida: true }) : x) }); },

  vals() {
    const st = this.full(), hoy = hoyReal(), TM = this.temas();
    const estKey = st.tema === 'auto' ? this.estAuto(st.fecha) : st.tema, t = TM[estKey];
    const otro = this.yo === 'S' ? 'P' : 'S';
    const hm = (m) => m >= 60 ? Math.floor(m / 60) + ' h ' + pad(Math.round(m % 60)) : Math.round(m) + ' min';
    const eur = (n) => new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR' }).format(n);
    const fD = this.d(st.fecha), lun = this.lunes(st.fecha), semL = [0, 1, 2, 3, 4, 5, 6].map((i) => this.mas(lun, i));
    const cS = this.cargaSemana(st, st.fecha, 'S'), cP = this.cargaSemana(st, st.fecha, 'P');
    const espSem = semL.map((s) => this.espDel(st, s).map((e) => Object.assign({ dia: s }, e))).reduce((a, l) => a.concat(l), []);
    const tS = espSem.filter((e) => e.quien === 'S').reduce((a, e) => a + this.minEsp(e), 0), tP = espSem.filter((e) => e.quien === 'P').reduce((a, e) => a + this.minEsp(e), 0);
    const espT = (e) => (e.quien === this.yo && e.nota ? e.nota + ' · ' : 'Tiempo de ' + NOM[e.quien] + ' · ') + e.desde + '–' + e.hasta;
    const fmt = (o, f) => new Intl.DateTimeFormat('es-ES', Object.assign({ timeZone: 'UTC' }, o)).format(f || fD);
    const tituloDia = fmt({ weekday: 'long', day: 'numeric', month: 'long' });
    const mesD = this.d(st.mesDinero + '-15');
    const titulos = { hoy: tituloDia.charAt(0).toUpperCase() + tituloDia.slice(1) + (st.festivos[st.fecha] ? ' · ' + st.festivos[st.fecha].toLowerCase() : ''), cal: st.vistaCal === 'semana' ? 'Semana del ' + this.d(lun).getUTCDate() + ' al ' + this.d(semL[6]).getUTCDate() + ' de ' + fmt({ month: 'long' }, this.d(semL[6])) : fmt({ month: 'long', year: 'numeric' }).replace(/^./, (c) => c.toUpperCase()), cuidado: 'Cuidado de la casa', vamos: 'Cómo vamos', dinero: 'Dinero de ' + fmt({ month: 'long' }, mesD), nosotros: 'Nosotros', ajustes: 'Ajustes y fotos' };
    const diasDesde = (s) => Math.round((this.d(hoy).getTime() - this.d(s).getTime()) / 864e5);
    const perItem = (p) => {
      const ults = p.partes ? p.partes.map((y) => y.ultima) : [p.ultima], sinDato = ults.some((u) => !u);
      const ult = ults.filter(Boolean).sort()[0], n = ult ? diasDesde(ult) : 0, resta = sinDato ? 99 : p.cada - n;
      const estado = sinDato ? 'Sin apuntar todavía' : resta > 1 ? 'Al día' : resta === 1 ? 'Toca mañana' : resta === 0 ? 'Toca hoy' : 'Toca desde hace ' + (-resta) + (resta === -1 ? ' día' : ' días');
      const hace = p.partes ? 'Un poco cada uno' : (sinDato ? 'Toca «Hecho hoy» la próxima vez' : n <= 0 ? 'Hecho hoy' : n === 1 ? 'Hecho ayer' : 'Hecho hace ' + n + ' días');
      return { id: p.id, quienK: p.partes ? (p.partes.filter((y) => !y.ultima || diasDesde(y.ultima) >= p.cada).some((y) => y.quien === this.yo) ? this.yo : '-') : p.quien, n: p.n, hace: hace, texto: p.texto, estado: estado, resta: resta, quien: p.partes ? 'Los dos' : NOM[p.quien] + (p.fija ? ' · siempre' : ''), colQuien: p.partes ? '#6d28d9' : COL[p.quien][1],
        fondo: resta > 1 ? '#f2f4f9' : '#fff4dc', colEstado: resta > 1 ? '#4a5468' : '#8a5a00', pct: sinDato ? '0%' : Math.min(100, Math.round(n / p.cada * 100)) + '%', barra: resta > 1 ? '#9fb3d1' : '#e0a031',
        partes: (p.partes || []).map((y, j) => { const dn = y.ultima ? diasDesde(y.ultima) : null; return { texto: NOM[y.quien] + ': ' + y.n, hace: dn === null ? 'sin apuntar' : dn <= 0 ? 'hoy' : dn === 1 ? 'ayer' : 'hace ' + dn + ' días', color: COL[y.quien][1], hecho: () => this.periodicaHecha(p, j) }; }),
        hecho: () => this.periodicaHecha(p), quitar: () => this.quitarPeriodica(p), editar: () => this.abrirEditorPer(p),
        mover: () => { if (p.fija || p.partes) return this.info(p.fija ? 'La gata es siempre de Samuel.' : 'Esta se reparte por partes.'); if (p.quien !== this.yo && p.quien !== 'J') return this.info('Esta es de ' + NOM[p.quien] + '. Solo ' + (p.quien === 'P' ? 'ella' : 'él') + ' puede pasarla.'); const nq = p.quien === 'S' ? 'P' : 'S'; this.guardar({ periodicas: st.periodicas.map((x) => x.id === p.id ? Object.assign({}, x, { quien: nq }) : x) }, '«' + p.n + '» pasa a ' + NOM[nq] + '.'); } };
    };
    const hoyL = this.del(st, st.fecha);
    const diaCols = ['S', 'P'].map((p) => {
      const l = hoyL.filter((x) => x.quien === p || x.quien === 'J'), m = this.modoDe(st, p), o = p === 'S' ? 'P' : 'S';
      const pend = l.filter((x) => !this.hechaYa(st, x));
      const esencial = (x) => x.n === 'Cena' || x.n === 'Loza' || x.min <= 15;
      const puedeEsperar = pend.filter((x) => !esencial(x));
      const minPend = pend.reduce((a, x) => a + x.min, 0), margen = Math.round(minPend * 1.25 / 5) * 5, fin = 19 * 60 + margen;
      const consejo = !l.length ? 'Día libre de tareas.' : m === 'ratos' ? 'A ratitos: cada tarea va en pasos pequeños. Lo que hagas cuenta y se puede seguir luego.'
        : m === 'poco' ? 'Hoy con poco tiempo: lo esencial son ' + hm(pend.filter(esencial).reduce((a, x) => a + x.min, 0)) + '. ' + (puedeEsperar.length ? 'Lo demás puede esperar: ' + puedeEsperar.map((x) => x.n.toLowerCase()).join(', ') + '.' : 'No hay nada más pendiente.')
        : (minPend ? 'Del tirón: ' + hm(minPend) + '; con margen, ' + hm(margen) + '. Si empiezas a las 19:00, terminas sobre las ' + pad(Math.floor(fin / 60)) + ':' + pad(fin % 60) + '.' : 'Todo hecho por hoy. El resto del día es tuyo.');
      const conPasosModo = m === 'ratos' || m === 'poco';
      return { p: p, nombre: NOM[p], color: COL[p][1], colorSuave: COL[p][0], otro: NOM[o], total: hm(this.carga(l, p)), vacio: !l.length,
        tregua: !!(st.treguas || {})[p + '|' + st.fecha],
        cambiarTregua: () => {
          if (p !== this.yo) return this.info('La tregua la pone cada uno en su columna.');
          const tr = Object.assign({}, st.treguas || {}), k = p + '|' + st.fecha;
          if (tr[k]) { delete tr[k]; return this.guardar({ treguas: tr }, 'Tregua quitada: las tareas de hoy vuelven a ser de hoy.'); }
          if (p !== this.yo) { tr[k] = true; return this.guardar({ treguas: tr }, NOM[p] + ' en tregua hoy: sus tareas quedan para cuando pueda.'); }
          const aj = st.ajustes || {};
          this.U.treguaEd = { texto: (aj.treguaTexto && aj.treguaTexto[p]) || TREGUA_TEXTO, recordar: true };
          this.render();
        },
        pendTregua: [1, 2, 3, 4, 5, 6, 7].map((i) => this.mas(st.fecha, -i)).filter((d) => (st.treguas || {})[p + '|' + d]).reduce((acc, d) => acc.concat(this.del(st, d).filter((x) => x.quien === p && !this.hechaYa(st, x)).map((x) => {
          const pt = ptsDe(x.min);
          return { n: x.n, min: x.min, dia: this.nombreDia(d), fg: COL[p][1], bg: COL[p][0],
            marcar: () => { const hh = Object.assign({}, st.hechas), pu = Object.assign({}, st.puntos); hh[x.key] = true; pu['h|' + x.key] = { f: hoyReal(), q: p, n: x.n, p: pt, m: x.min, a: x.area }; this.guardar({ hechas: hh, puntos: pu }, '«' + x.n + '» (de la tregua) hecha. +' + pt + ' puntos al bote.'); } };
        })), []),
        esRatos: m === 'ratos', esPoco: m === 'poco', consejo: consejo, consejoFondo: m === 'poco' ? '#eaf6ef' : m === 'ratos' ? '#fff7e6' : '#eef2f8', esYo: p === this.yo,
        modos: [['tiron', 'Del tirón'], ['ratos', 'A ratitos'], ['poco', 'Poco tiempo']].map((x) => ({ n: x[1], activo: m === x[0],
          elegir: () => { if (p !== this.yo) return this.info('Cada uno elige cómo hace su día.'); const md = Object.assign({}, st.modoDia); md[st.fecha + '|' + p] = x[0]; this.guardar({ modoDia: md }, NOM[p] + ' hoy: ' + x[1].toLowerCase() + '.'); } })),
        resto: () => puedeEsperar.length ? this.posponerVarias(st.fecha, puedeEsperar, 'Pasa a mañana: ' + puedeEsperar.map((x) => x.n.toLowerCase()).join(', ') + '. Sin problema.') : this.info('No queda nada que pueda esperar.'),
        mano: () => { this.mandarNota('Hoy voy justo de tiempo. ¿Me echas una mano con algo de lo mío? Otro día te la echo yo.', 'mano'); this.info('Le ha llegado a ' + NOM[o] + ': «Hoy voy justo de tiempo. ¿Me echas una mano?»'); },
        ratito: () => { for (const x of l) { const ps = this.pasosDe(x.n), h = st.prog[x.key] || []; if (ps) { const i = ps.findIndex((y, j) => !h[j]); if (i >= 0 && !st.hechas[x.key]) return this.setState({ resalte: x.key, deshacible: false, aviso: 'Un ratito: «' + ps[i] + '» de ' + x.n.toLowerCase() + '. Con eso ya avanzas.' }); } else if (!st.hechas[x.key]) return this.setState({ resalte: x.key, deshacible: false, aviso: 'Un ratito: «' + x.n + '».' }); } this.info('No queda nada pendiente hoy. A descansar.'); },
        tareas: l.map((x) => {
          const ps = conPasosModo ? this.pasosDe(x.n) : null, h = st.prog[x.key] || [], nh = ps ? ps.filter((y, i) => h[i]).length : 0, hecha = this.hechaYa(st, x);
          return { n: x.n + (x.quien === 'J' ? ' · juntos' : ''), min: x.min, bg: COL[x.quien][0], fg: COL[x.quien][1], sub: (x.area || '') + (x.cambiada ? ' · cambiada' : ''),
            resalte: st.resalte === x.key, hecha: hecha, atenuada: m === 'poco' && !esencial(x) && !hecha,
            marcar: () => { const hh = Object.assign({}, st.hechas), pu = Object.assign({}, st.puntos), pt = ptsDe(x.min); if (hh[x.key]) { delete hh[x.key]; delete pu['h|' + x.key]; } else { hh[x.key] = true; pu['h|' + x.key] = { f: st.fecha, q: x.quien, n: x.n, p: pt, m: x.min, a: x.area }; } this.guardar({ hechas: hh, puntos: pu }, hh[x.key] ? '«' + x.n + '» hecha. +' + pt + ' puntos al bote.' : '«' + x.n + '» vuelve a pendiente.'); },
            pasos: (ps || []).map((y, i) => ({ n: y, hecho: !!h[i],
              marcar: () => { const pr = Object.assign({}, st.prog), arr = (pr[x.key] || []).slice(); for (let j = 0; j < ps.length; j++) arr[j] = !!arr[j]; arr[i] = !arr[i]; pr[x.key] = arr; const k2 = arr.filter(Boolean).length, pu = Object.assign({}, st.puntos), pk = 'p|' + x.key + '|' + i, pt = Math.max(1, Math.round(ptsDe(x.min) / ps.length)); if (arr[i]) pu[pk] = { f: st.fecha, q: x.quien, n: x.n + ' · ' + y, p: pt, m: Math.round(x.min / ps.length), a: x.area }; else delete pu[pk]; this.guardar({ prog: pr, puntos: pu }, k2 === ps.length ? '«' + x.n + '» terminada. Bien hecho.' : '«' + y + '» ' + (arr[i] ? 'hecho, +' + pt + ' puntos' : 'desmarcado') + ': llevas ' + k2 + ' de ' + ps.length + '.'); } })),
            progreso: ps ? (nh === ps.length ? 'Terminada' : nh ? 'Llevas ' + nh + ' de ' + ps.length + '. Cuenta igual.' : 'Sin empezar') : '', conPasos: !!ps,
            otro: x.quien === 'S' ? 'Patricia' : 'Samuel', mover: () => this.mover(st.fecha, x), esJ: x.quien === 'J',
            esMia: x.quien === this.yo || x.quien === 'J', duenio: NOM[x.quien],
            juntosHoy: x.quien === 'J' && st.ov[x.key] === 'J',
            juntos: () => { const ov = Object.assign({}, st.ov), o2 = this.yo === 'S' ? 'P' : 'S'; ov[x.key] = 'J'; this.guardar({ ov: ov, notas: st.notas.concat([{ id: nid(), de: this.yo, para: o2, texto: '¿Hacemos juntos «' + x.n + '» el ' + this.nombreDia(st.fecha) + '? Así se hace antes y en compañía ♥', papel: 0, letra: 0, tipo: 'juntos', fecha: new Date().toISOString(), leida: false }]) }, '«' + x.n + '» del ' + this.nombreDia(st.fecha) + ' pasa a ser de los dos. A ' + NOM[o2] + ' le llega un aviso.', '«' + x.n + '» del ' + this.nombreDia(st.fecha) + ': propone hacerla juntos.'); },
            separar: () => { const ov = Object.assign({}, st.ov); delete ov[x.key]; this.guardar({ ov: ov }, '«' + x.n + '» vuelve a ser de quien la tenía.'); }, tomar: () => this.tomar(st.fecha, x, false), hechoPorMi: () => this.tomar(st.fecha, x, true),
            editar: () => this.abrirEditor(x),
            puedePosponer: x.n !== 'Cena' && x.n !== 'Loza', posponer: () => this.posponerVarias(st.fecha, [x], '«' + x.n + '» pasa al ' + this.nombreDia(this.mas(st.fecha, 1)) + '. Sin problema.') };
        })
      };
    });
    const chip = (s) => (x) => ({ n: x.n + (x.quien === 'J' ? ' · juntos' : ''), min: x.min, bg: COL[x.quien][0], fg: COL[x.quien][1], hecha: this.hechaYa(st, x), mover: () => x.quien === 'J' ? this.info('Esta la hacen juntos.') : x.quien === this.yo ? this.mover(s, x) : this.tomar(s, x, false), esMia: x.quien === this.yo });
    const primero = this.k(new Date(Date.UTC(fD.getUTCFullYear(), fD.getUTCMonth(), 1, 12))), ini = this.lunes(primero), mes = [];
    for (let w = 0; w < 6; w++) { const ds = []; for (let i = 0; i < 7; i++) { const s = this.mas(ini, w * 7 + i), l = this.del(st, s), f = this.d(s), es = this.espDel(st, s);
      ds.push({ num: f.getUTCDate(), hoy: s === hoy, tag: st.festivos[s] ? 'Festivo' : '', mS: hm(this.carga(l, 'S')), mP: hm(this.carga(l, 'P')), esp: es.length ? 'Tiempo de ' + es.map((e) => NOM[e.quien]).join(' y ') : '', fuera: f.getUTCMonth() !== fD.getUTCMonth(), abrir: () => { this.setState({ pantalla: 'hoy', fecha: s }); window.scrollTo(0, 0); } }); }
      if (w === 5 && ds[0].fuera) break; mes.push(ds); }
    const per = st.periodicas.map((p) => Object.assign(perItem(p), { tipo: p.tipo }));
    const CONS = [
      ['Repartan según horarios y gustos', 'No por costumbre: según el trabajo de cada uno, lo que se le da mejor y lo que le apetece.', 'Guía práctica de corresponsabilidad familiar (Illes Balears, 2018)'],
      ['Que los dos sepan hacer de todo', 'Así nadie es imprescindible y cualquiera puede cubrir al otro un mal día.', 'Guía práctica de corresponsabilidad familiar (Illes Balears, 2018)'],
      ['Alternen y hagan cosas juntos', 'Cambiar tareas por semana o por día, y hacer algunas a la vez: cocinar o tender la ropa en pareja.', 'Guía práctica de corresponsabilidad familiar (Illes Balears, 2018)'],
      ['Revisen el plan tras la primera semana', 'Lo que no funcione se cambia. El plan está para ayudar, no para cumplirlo a la fuerza.', 'Guía práctica de corresponsabilidad familiar (Illes Balears, 2018)'],
      ['Quien tiene una tarea, la tiene entera', 'La piensa, la organiza y la hace. Así nadie tiene que ir recordándole nada al otro.', 'Método Fair Play, Eve Rodsky'],
      ['El tiempo de los dos vale lo mismo', 'Y los dos necesitan un rato para sí. Por eso el tiempo propio va en el calendario.', 'Método Fair Play, Eve Rodsky'],
      ['Hablen desde cómo se sienten', 'Mejor «hoy voy desbordado» que «nunca haces nada». Sin reproches se llega antes a un acuerdo.', 'Recomendación habitual de psicología de pareja']
    ].map((c) => ({ titulo: c[0], texto: c[1], fuente: c[2] }));
    const gMes = st.gastos.filter((g) => g.fecha.slice(0, 7) === st.mesDinero);
    const varTot = gMes.reduce((a, g) => a + g.importe, 0), fijTot = st.fijos.reduce((a, f) => a + f.importe, 0), total = varTot + fijTot;
    const parte = (x) => x.pago === 'S' ? x.importe : x.pago === 'J' ? x.importe / 2 : 0, apS = gMes.reduce((a, g) => a + parte(g), 0) + st.fijos.reduce((a, f) => a + parte(f), 0), apP = total - apS, ajuste = Math.abs(apS - total / 2);
    const CAT = { sup: ['Lo necesario', '#34558a'], ocio: ['Ocio y caprichos', '#be185d'], cul: ['Cultura', '#6d28d9'], ext: ['Extras e imprevistos', '#c9962e'] };
    const PAP = [['Rosa almendro', '#fbeef3'], ['Azul de enero', '#e9eef8'], ['Luz de casa', '#fff4d6']], LET = ['Caveat, cursive', 'Kalam, cursive'];
    const horas = []; for (let h = 7; h <= 23; h++) { horas.push(pad(h) + ':00'); if (h < 23) horas.push(pad(h) + ':30'); }
    const espHoy = this.espDel(st, st.fecha);
    const pronto = per.filter((p) => p.resta <= 1).sort((a, b) => a.resta - b.resta).slice(0, 4);
    const misNotas = st.notas.filter((n) => n.para === this.yo).sort((a, b) => b.id - a.id), sinLeer = misNotas.filter((n) => !n.leida);
    const notaVista = (n) => ({ id: n.id, texto: n.texto, de: NOM[n.de], papel: PAP[n.papel || 0][1], letra: LET[n.letra || 0], fecha: new Intl.DateTimeFormat('es-ES', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }).format(new Date(n.fecha)), leida: n.leida, mano: n.tipo === 'mano', tregua: n.tipo === 'tregua', abrir: () => this.leerNota(n) });
    const icsUrl = API + '?ics=' + encodeURIComponent(this.cal);
    return {
      st: st, t: t, estKey: estKey, hoy: hoy, fechaCorta: fmt({ day: 'numeric', month: 'long' }), tituloPantalla: titulos[st.pantalla], yoNombre: NOM[this.yo], otroNombre: NOM[otro], otro: otro, hm: hm, eur: eur,
      deshacer: () => this.deshacer(), sinHistorial: st.historial.length === 0,
      fotoUrl: Fotos.url(st.fotos[estKey]),
      saludo: 'Hoy tienes ' + hm(this.carga(hoyL, this.yo)) + ' de tareas' + (espHoy.some((e) => e.quien === this.yo) ? ' y un rato para ti.' : '.'),
      miHoy: (() => {
        const yo = this.yo, h = hoyReal(), lista = this.del(st, h).filter((x) => (x.quien === yo || x.quien === 'J') && !this.hechaYa(st, x));
        const perHoy = per.filter((p2) => p2.resta <= 0 && (p2.quienK === yo || p2.quienK === 'J'));
        const nombres = lista.map((x) => x.n.toLowerCase()).concat(perHoy.map((p2) => p2.n.toLowerCase()));
        const minutos = lista.reduce((a, x) => a + x.min, 0);
        const tregua = !!(st.treguas || {})[yo + '|' + h];
        const lis = nombres.length > 1 ? nombres.slice(0, -1).join(', ') + ' y ' + nombres[nombres.length - 1] : nombres[0];
        return { vacio: !nombres.length, tregua: tregua,
          texto: tregua ? 'Hoy estás en tregua. Lo tuyo te espera para cuando puedas.' : !nombres.length ? 'Hoy ya no te queda nada. El resto del día es tuyo ♥' : 'Hoy te toca: ' + (nombres.length > 4 ? nombres.slice(0, 4).join(', ') + ' y ' + (nombres.length - 4) + ' más' : lis) + (minutos ? ' · ' + hm(minutos) : ''),
          ir: () => { this.setState({ pantalla: 'hoy', fecha: h, verForm: false, verEspacio: false }); setTimeout(() => { const c = Array.from(document.querySelectorAll('.persona')).find((e) => e.textContent === NOM[yo]); if (c) c.closest('.card').scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 60); } };
      })(),
      props: (() => {
        const yo = this.yo, fmtF = (f) => new Intl.DateTimeFormat('es-ES', { day: 'numeric', month: 'short' }).format(new Date(f));
        const map = (x) => ({ texto: x.texto, de: NOM[x.de], color: COL[x.de][1], fecha: fmtF(x.fecha), estado: x.estado, aceptar: () => this.responderPropuesta(x, true), rechazar: () => this.responderPropuesta(x, false), retirar: () => this.responderPropuesta(x, false, true),
          entendido: () => this.setState({ propuestas: st.propuestas.map((z) => z.id === x.id ? Object.assign({}, z, { avisado: true }) : z) }) });
        const todas = st.propuestas.slice().sort((a, b) => b.id - a.id);
        return { paraMi: todas.filter((x) => x.para === yo && x.estado === 'pendiente').map(map), mias: todas.filter((x) => x.de === yo && x.estado === 'pendiente').map(map),
          respondidas: todas.filter((x) => x.de === yo && !x.avisado && (x.estado === 'aceptada' || x.estado === 'rechazada')).map(map),
          historial: todas.filter((x) => x.estado !== 'pendiente' && x.estado !== 'retirada').slice(0, 6).map(map) };
      })(),
      cambios: (() => {
        const visto = localStorage.getItem('casa.visto.' + this.yo) || '', otroK = this.yo === 'S' ? 'P' : 'S';
        const lista = Object.keys(st.registro || {}).map((k) => st.registro[k]).filter(Boolean).sort((a, b) => b.fecha.localeCompare(a.fecha));
        const nuevos = lista.filter((r) => r.quien === otroK && r.fecha > visto);
        const fmtF = (f) => new Intl.DateTimeFormat('es-ES', { weekday: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }).format(new Date(f));
        return { nuevos: nuevos.length, de: NOM[otroK], lista: lista.slice(0, 40).map((r) => ({ quien: NOM[r.quien], color: COL[r.quien][1], texto: r.texto, fecha: fmtF(r.fecha), nuevo: r.quien === otroK && r.fecha > visto })),
          visto: () => { localStorage.setItem('casa.visto.' + this.yo, new Date().toISOString()); this.render(); } };
      })(),
      bote: (() => { const gan = Object.keys(st.puntos || {}).map((k) => st.puntos[k]), total = gan.reduce((a, x) => a + (x.p || 0), 0) - st.canjes.reduce((a, c) => a + c.p, 0), sem = gan.filter((x) => x.f >= lun && x.f <= semL[6]).reduce((a, x) => a + (x.p || 0), 0);
        const prem = st.premios.slice().sort((a, b) => a.p - b.p), sig = prem.find((x) => x.p > total);
        return { total: total, semana: sem, siguiente: sig ? 'Faltan ' + (sig.p - total) + ' para «' + sig.n + '»' : prem.length ? 'Ya pueden canjear cualquier premio' : 'Añadan un premio',
          pct: sig ? Math.round(total / sig.p * 100) + '%' : '100%',
          ultimos: gan.slice().sort((a, b) => (b.f || '').localeCompare(a.f || '')).slice(0, 6).map((x) => ({ texto: x.n, quien: NOM[x.q] || '', p: x.p, color: (COL[x.q] || COL.J)[1] })),
          premios: prem.map((x) => ({ n: x.n, p: x.p, puede: total >= x.p, falta: Math.max(0, x.p - total),
            canjear: () => { if (total < x.p) return this.info('Aún faltan ' + (x.p - total) + ' puntos para «' + x.n + '».'); const otro = this.yo === 'S' ? 'P' : 'S', nota = { id: nid(), de: this.yo, para: otro, texto: 'Hemos canjeado «' + x.n + '». Nos lo hemos ganado ♥', papel: 0, letra: 0, tipo: 'premio', fecha: new Date().toISOString(), leida: false };
              this.guardar({ canjes: st.canjes.concat([{ id: nid(), fecha: hoyReal(), n: x.n, p: x.p, quien: this.yo }]), notas: st.notas.concat([nota]) }, 'Canjeado: «' + x.n + '». A disfrutarlo juntos. Le ha llegado una nota a ' + NOM[otro] + '.'); },
            quitar: () => this.guardar({ premios: st.premios.filter((z) => z.id !== x.id) }, 'Premio «' + x.n + '» quitado.') })),
          canjes: st.canjes.slice().sort((a, b) => b.id - a.id).slice(0, 5).map((c) => ({ texto: c.n + ' · ' + new Intl.DateTimeFormat('es-ES', { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(this.d(c.fecha)), p: c.p })) };
      })(),
      balanceTitulo: Math.abs(cS - cP) <= 30 ? 'Esta semana van a la par' : 'Esta semana se ha descompensado un poco',
      cargaS: hm(cS), cargaP: hm(cP), propioS: hm(tS), propioP: hm(tP), horas: horas,
      espaciosHoy: espHoy.map((e) => ({ texto: espT(e), color: COL[e.quien][1], mio: e.quien === this.yo, quitar: () => this.guardar({ espacios: st.espacios.filter((x) => x.id !== e.id) }, 'Tiempo propio quitado.') })),
      espaciosSemana: espSem.map((e) => ({ texto: this.nombreDia(e.dia).replace(/^./, (c) => c.toUpperCase()) + ': ' + espT(e), color: COL[e.quien][1] })),
      diaCols: diaCols, pronto: pronto, consejo: CONS[st.consejo % CONS.length], consejos: CONS,
      sinLeer: sinLeer.map(notaVista), misNotas: misNotas.slice(0, 12).map(notaVista), notaAbierta: st.notas.find((n) => n.id === st.notaAbierta),
      semana: semL.map((s, i) => { const l = this.del(st, s), S = l.filter((x) => x.quien === 'S' || x.quien === 'J'), Pp = l.filter((x) => x.quien === 'P' || x.quien === 'J');
        return { nombre: DIAS[i], num: this.d(s).getUTCDate(), tag: (st.festivos[s] || (s === hoy ? 'Hoy' : (i >= 5 ? 'Finde tranquilo' : ''))) + (['S', 'P'].filter((q) => (st.treguas || {})[q + '|' + s]).map((q) => ' · 🕊 ' + NOM[q]).join('')), esHoy: s === hoy,
          mS: hm(this.carga(l, 'S')), mP: hm(this.carga(l, 'P')), s: S.map(chip(s)), p: Pp.map(chip(s)), esp: this.espDel(st, s).map((e) => ({ texto: espT(e), color: COL[e.quien][1] })), abrir: () => { this.setState({ pantalla: 'hoy', fecha: s }); window.scrollTo(0, 0); } }; }),
      mes: mes, icsUrl: icsUrl, webcal: icsUrl.replace(/^https:/, 'webcal:'),
      secciones: [['invisible', 'Tareas invisibles', 'Las que no se ven: pensar, recordar, cuidar a la gata. Cuentan en el reparto igual que las demás.'], ['cuidado', 'Cada cierto tiempo', 'Mantenimiento que no va por días: el coche, la terraza, el cuarto de lavado y lo que añadan.']].map((x) => ({ titulo: x[1], sub: x[2], items: per.filter((p) => p.tipo === x[0]), anadir: () => { this.setState({ verForm: true, verEspacio: false, fSeccion: x[0] === 'invisible' ? 'invisible' : 'cada', fCada: '14' }); window.scrollTo(0, 0); } })),
      din: { total: eur(total), variables: eur(varTot), fijos: eur(fijTot), hayGastos: gMes.length > 0 || st.fijos.length > 0,
        presTexto: st.presupuesto.activo ? 'de ' + eur(st.presupuesto.importe) + ' · quedan ' + eur(Math.max(0, st.presupuesto.importe - varTot)) : 'sin presupuesto fijado',
        presPct: Math.min(100, Math.round(varTot / Math.max(1, st.presupuesto.importe) * 100)) + '%',
        parTitulo: ajuste < 15 ? 'Van a la par este mes' : ajuste < 60 ? 'Van casi a la par. Queda un pequeño ajuste.' : 'Queda un ajuste pendiente, sin prisa.', aporteS: eur(apS), aporteP: eur(apP), ajuste: eur(ajuste),
        cats: Object.keys(CAT).map((c) => ({ n: CAT[c][0], color: CAT[c][1], total: eur(gMes.filter((g) => g.cat === c).reduce((a, g) => a + g.importe, 0)) })),
        fijosLista: st.fijos.map((f) => ({ n: f.n, importe: eur(f.importe), pago: f.pago === 'J' ? 'a medias' : 'paga ' + NOM[f.pago], quitar: () => this.guardar({ fijos: st.fijos.filter((x) => x.id !== f.id) }, 'Gasto fijo «' + f.n + '» quitado.') })),
        lista: gMes.slice().sort((a, b) => b.fecha.localeCompare(a.fecha) || b.id - a.id).map((g) => ({ concepto: g.concepto, importe: eur(g.importe), cat: CAT[g.cat][0], pago: g.pago === 'J' ? 'a medias' : 'pagó ' + NOM[g.pago], fecha: new Intl.DateTimeFormat('es-ES', { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(this.d(g.fecha)),
          ticket: g.ticket ? Fotos.url(g.ticket) : '', conTicket: !!g.ticket, ticketId: g.ticket,
          quitar: () => this.guardar({ gastos: st.gastos.filter((x) => x.id !== g.id) }, 'Gasto «' + g.concepto + '» quitado.') })) },
      temas: [['auto', 'Automática (' + TM[this.estAuto(st.fecha)].nombre.toLowerCase() + ')']].concat(Object.keys(TM).map((x) => [x, TM[x].nombre])).map((o) => ({ n: o[1], activo: st.tema === o[0], elegir: () => this.setState({ tema: o[0] }) })),
      fotosEst: Object.keys(TM).map((x) => ({ k: x, n: TM[x].nombre, url: Fotos.url(st.fotos[x]), hay: !!st.fotos[x], fondo: TM[x].soft, borde: TM[x].main, quitar: () => { const fo = Object.assign({}, st.fotos); delete fo[x]; this.guardar({ fotos: fo }, 'Foto de ' + TM[x].nombre.toLowerCase() + ' quitada.'); } })),
      PAP: PAP, LET: LET
    };
  },

  // ---------- vista ----------
  h(fn) { this.H.push(fn); return this.H.length - 1; },
  render() {
    const act = document.activeElement;
    if (act && act.tagName === 'INPUT' && act.type !== 'checkbox' && act.closest && act.closest('.form-clave') && !this._forzar) { this._renderPendiente = true; return; }
    this._forzar = false; this._renderPendiente = false;
    const raiz = document.getElementById('app');
    if (!raiz) return;
    this.H = [];
    if (!this.token || !this.yo) { raiz.innerHTML = this.vLogin(); return; }
    if (this.U.ponerClave) { raiz.innerHTML = this.vPonerClave(); return; }
    if (!Sync.almacen) { raiz.innerHTML = '<div class="cargando">Abriendo la casa…</div>'; return; }
    const v = this.vals();
    document.documentElement.style.setProperty('--main', v.t.main);
    document.documentElement.style.setProperty('--bg', v.t.bg);
    document.documentElement.style.setProperty('--side', v.t.side);
    document.documentElement.style.setProperty('--soft', v.t.soft);
    const meta = document.querySelector('meta[name=theme-color]'); if (meta) meta.setAttribute('content', v.t.bg);
    const P = v.st.pantalla;
    const cuerpo = P === 'hoy' ? this.vHoy(v) : P === 'cal' ? this.vCal(v) : P === 'cuidado' ? this.vCuidado(v) : P === 'vamos' ? this.vVamos(v) : P === 'dinero' ? this.vDinero(v) : P === 'nosotros' ? this.vNosotros(v) : this.vAjustes(v);
    const g7v = raiz.querySelector('.g7'); const desliz = g7v ? g7v.scrollLeft : null;
    raiz.innerHTML = this.vNav(v) + '<main class="main">' + this.vCabecera(v) + cuerpo + '</main>' + (this.U.tutorial >= 0 ? this.vTutorial() : '') + (this.U.ed ? this.vEditor() : '') + (this.U.treguaEd ? this.vTreguaEd() : '');
    const g7 = raiz.querySelector('.g7');
    if (g7 && g7.scrollWidth > g7.clientWidth + 4) { if (desliz !== null) g7.scrollLeft = desliz; else { const hoy = g7.querySelector('.dia.hoy'); if (hoy) g7.scrollLeft = Math.max(0, hoy.getBoundingClientRect().left - g7.getBoundingClientRect().left - 8); } }
    if (this.U.tutorial >= 0) { const t = this.U.tutorial; requestAnimationFrame(() => { this.colocarTutorial(this._tutoUltimo !== t); this._tutoUltimo = t; setTimeout(() => this.colocarTutorial(false), 350); }); }
  },
  vLogin() {
    const elegido = this.U.loginYo || '';
    return '<div class="login"><div class="card login-card"><div class="logo-login">' + logo(96) + '</div><h1>Nuestra casa</h1><p class="sub">Cuadrante de corresponsabilidad de Samuel y Patricia.</p>'
      + '<span class="lab">¿Quién eres?</span><div class="seg">' + ['S', 'P'].map((p) => '<button type="button" aria-pressed="' + (elegido === p) + '" data-c="' + this.h(() => { this.U.loginYo = p; this.render(); }) + '">' + NOM[p] + '</button>').join('') + '</div>'
      + '<form class="form-clave" method="post" action="#" data-s="' + this.h(() => this.entrar()) + '">'
      + '<input class="oculto-usuario" type="text" name="username" autocomplete="username" readonly tabindex="-1" aria-hidden="true" value="' + (elegido ? NOM[elegido] : '') + '">'
      + '<label class="lab">Tu contraseña<small class="sub" style="font-weight:400">' + (this.U.loginCon === 'codigo' ? 'Escribe el código de un solo uso (el del correo o el que te ha dado ' + (elegido ? NOM[elegido === 'S' ? 'P' : 'S'] : 'el otro') + ').' : 'La primera vez, escribe el código de la casa. Al entrar pondrás tu propia contraseña.') + '</small><input class="inp" id="login-codigo" name="password" type="' + (this.U.verTexto ? 'text' : 'password') + '" autocomplete="current-password" autocapitalize="none" autocorrect="off" spellcheck="false" value="' + esc(this.U.loginCodigo || '') + '" data-in="' + this.h((e) => { this.U.loginCodigo = e.target.value; }) + '"></label>'
      + '<label class="fila nw sub"><input type="checkbox" class="chk" ' + (this.U.verTexto ? 'checked' : '') + ' data-ch="' + this.h(() => { this.U.verTexto = !this.U.verTexto; this.render(); }) + '"> Ver lo que escribo</label>'
      + '<button class="b1" type="submit">Entrar</button></form>'
      + (this.U.loginError ? '<p class="error">' + esc(this.U.loginError) + '</p>' : '')
      + '<details class="olvido"><summary>He olvidado mi contraseña</summary>' + (SERVIDOR_CF ? '<p class="sub">Te mandamos un código de un solo uso al correo que tengas guardado en Ajustes. Escríbelo aquí como contraseña y luego eliges una nueva.</p>'
        + (elegido ? '<button type="button" class="b2" data-c="' + this.h(() => this.olvidoClave()) + '">Enviarme un código al correo</button>' : '<p class="sub"><b>Primero elige quién eres.</b></p>')
        + (this.U.olvidoMsg ? '<p class="' + (this.U.olvidoOk ? 'aviso-ok' : 'error') + '">' + esc(this.U.olvidoMsg) + '</p>' : '')
        + '<p class="sub">¿Sin correo guardado? Pide a ' + (elegido ? NOM[elegido === 'S' ? 'P' : 'S'] : 'la otra persona') + ' que entre y vaya a <b>Ajustes → Mi contraseña → Darle un código para entrar</b>.</p>' : '<p class="sub">Avisa a ' + (elegido ? NOM[elegido === 'S' ? 'P' : 'S'] : 'la otra persona') + ': puede ponerla a cero y volverás a entrar con el código de la casa para elegir una nueva.</p>') + '</details></div></div>';
  },
  social(j) {
    if (!j || !j.social) return;
    const antes = this.U.otroEnLinea;
    this.U.socialActivo = true; this.U.otroEnLinea = !!j.otroEnLinea;
    if (j.guino) this.mostrarGuino(j.guino);
    if (antes !== this.U.otroEnLinea) this.render();
  },
  async mandarGuino(tipo) {
    const G = GUINOS[tipo], otro = this.yo === 'S' ? 'P' : 'S';
    this.U.guinoEnviado = Date.now();
    try { await Sync.llamar({ api: 'guino' }, { quien: this.yo, t: this.token, tipo: tipo }); this.info('Le has mandado ' + G.art + ' a ' + NOM[otro] + ' ' + G.e); }
    catch (e) { this.info('No se ha podido mandar el guiño. Prueba en un momento.'); }
  },
  mostrarGuino(g) {
    const G = GUINOS[g.tipo]; if (!G) return;
    const d = document.createElement('div'); d.className = 'guino-grande'; d.setAttribute('role', 'status');
    d.innerHTML = '<span class="guino-e">' + G.e + '</span><span>' + esc(NOM[g.de]) + ' te manda ' + G.art + '</span>';
    document.body.appendChild(d); setTimeout(() => d.classList.add('fuera'), 3200); setTimeout(() => d.remove(), 4000);
    try { if (navigator.vibrate) navigator.vibrate(80); } catch (e) { /* nada */ }
  },
  async versionPublicada() {
    try { const r = await fetch('version.json?t=' + Date.now(), { cache: 'no-store' }); const j = await r.json(); return j.v; } catch (e) { return null; }
  },
  async comprobarVersion() {
    const v = await this.versionPublicada();
    if (v && v !== VERSION_APP && !this.U.versionNueva) { this.U.versionNueva = v; this.render(); }
  },
  async actualizar() {
    this.setState({ aviso: 'Actualizando…', deshacible: false });
    const v = await this.versionPublicada();
    if (v && v !== VERSION_APP) {
      try { if ('serviceWorker' in navigator) { const rs = await navigator.serviceWorker.getRegistrations(); await Promise.all(rs.map((r) => r.update())); } if (window.caches) { const ks = await caches.keys(); await Promise.all(ks.filter((k) => k !== 'casa-fotos').map((k) => caches.delete(k))); } } catch (e) { /* sigue */ }
      location.reload(); return;
    }
    if (Sync.pendientes.length) await Sync.enviar();
    if (!Sync.pendientes.length) Sync.v = 0;
    await Sync.consultar();
    this.setState({ aviso: Sync.sinConexion ? 'Sin conexión: no se ha podido actualizar. Lo intento de nuevo en un momento.' : 'Al día: ya tienes lo último de los dos.', deshacible: false });
  },
  async entrar() {
    const dl = document.getElementById('login-codigo'); if (dl) this.U.loginCodigo = dl.value;
    const yo = this.U.loginYo, c = (this.U.loginCodigo || '').trim();
    if (!yo) { this.U.loginError = 'Elige quién eres.'; return this.render(); }
    if (!c) { this.U.loginError = 'Escribe tu contraseña o, si es la primera vez, el código de la casa.'; return this.render(); }
    this.U.loginError = 'Comprobando…'; this.render();
    let j;
    try { j = await Sync.llamar({ api: 'entrar' }, { quien: yo, clave: c }); } catch (e) { this.U.loginError = e.message.indexOf('Contraseña') === 0 ? e.message : 'No hay conexión con la casa. Prueba en un momento.'; return this.render(); }
    this.sesion(yo, j);
    this.U.loginError = ''; this.U.loginCodigo = '';
    this.U.ponerClave = !!j.provisional;
    if (!j.provisional && !localStorage.getItem('casa.tutorial.' + yo)) this.U.tutorial = 0;
    this.render(); Sync.consultar(); if (SERVIDOR_CF) setTimeout(() => Sync.escuchar(), 500);
  },
  sesion(yo, j) {
    this.yo = yo; this.token = j.t; this.cal = j.cal;
    localStorage.setItem('casa.yo', yo); localStorage.setItem('casa.t', j.t); localStorage.setItem('casa.cal', j.cal);
  },
  caducada() {
    localStorage.removeItem('casa.t'); this.token = ''; this.U.loginYo = this.yo; this.U.loginError = 'Tu sesión ha caducado (por ejemplo, porque has cambiado la contraseña en otro móvil). Vuelve a entrar.'; this.render();
  },
  vPonerClave() {
    return '<div class="login"><div class="card login-card"><div class="logo-login">' + logo(80) + '</div><h1>Pon tu contraseña</h1><p class="sub">Hola, ' + NOM[this.yo] + '. El código de la casa solo vale para la primera vez. Elige una contraseña tuya: solo la sabrás tú.</p>'
      + this.camposClave() + '</div></div>';
  },
  camposClave() {
    // Un formulario de verdad, con el nombre de usuario: así el navegador sabe de quién es la contraseña y la guarda bien.
    const tipo = this.U.verTexto ? 'text' : 'password';
    return '<form class="form-clave" method="post" action="#" data-s="' + this.h(() => this.guardarClave()) + '">'
      + '<label class="lab">Usuario<input class="inp" type="text" name="username" autocomplete="username" readonly value="' + NOM[this.yo] + '"></label>'
      + '<label class="lab">Nueva contraseña<small class="sub" style="font-weight:400">Al menos 8 caracteres. Mejor una frase corta que recuerdes, por ejemplo «gata-terraza-domingo».</small><input class="inp" id="clave1" name="new-password" type="' + tipo + '" autocomplete="new-password" autocapitalize="none" autocorrect="off" spellcheck="false" value="' + esc(this.U.clave1 || '') + '" data-in="' + this.h((e) => { this.U.clave1 = e.target.value; }) + '"></label>'
      + '<label class="lab">Repítela<input class="inp" id="clave2" name="confirm-password" type="' + tipo + '" autocomplete="new-password" autocapitalize="none" autocorrect="off" spellcheck="false" value="' + esc(this.U.clave2 || '') + '" data-in="' + this.h((e) => { this.U.clave2 = e.target.value; }) + '"></label>'
      + '<label class="fila nw sub"><input type="checkbox" class="chk" ' + (this.U.verTexto ? 'checked' : '') + ' data-ch="' + this.h(() => { const a = document.getElementById('clave1'), b = document.getElementById('clave2'); if (a) this.U.clave1 = a.value; if (b) this.U.clave2 = b.value; this.U.verTexto = !this.U.verTexto; this.render(); }) + '"> Ver la contraseña</label>'
      + '<p class="sub aviso-clave">Si el móvil te propone una contraseña segura, puedes usarla, pero <b>marca «Ver la contraseña» y apúntala</b> antes de guardar: si el navegador no llega a guardarla, no habría forma de saberla.</p>'
      + '<button class="b1" type="submit">Guardar mi contraseña</button></form>'
      + (this.U.claveError ? '<p class="' + (this.U.claveError === 'Guardando…' ? 'sub' : 'error') + '">' + esc(this.U.claveError) + '</p>' : '');
  },
  async guardarClave() {
    const da = document.getElementById('clave1'), db = document.getElementById('clave2');
    if (da) this.U.clave1 = da.value; if (db) this.U.clave2 = db.value;
    const a = (this.U.clave1 || '').trim(), b = (this.U.clave2 || '').trim();
    if (a.length < 8) { this.U.claveError = 'La contraseña tiene que tener al menos 8 caracteres.'; return this.render(); }
    if (a !== b) { this.U.claveError = 'Las dos contraseñas no coinciden.'; return this.render(); }
    this.U.claveError = 'Guardando…'; this.render();
    let j;
    try { j = await Sync.llamar({ api: 'clave' }, { quien: this.yo, t: this.token, nueva: a }); } catch (e) { this.U.claveError = e.message.indexOf('Sesión') === 0 ? '' : e.message.indexOf('contraseña') >= 0 || e.message.indexOf('Elige') === 0 ? e.message : 'No hay conexión con la casa. Prueba en un momento.'; return this.render(); }
    this.sesion(this.yo, j);
    const primera = this.U.ponerClave;
    this.U.ponerClave = false; this.U.clave1 = ''; this.U.clave2 = ''; this.U.claveError = ''; this.U.verClave = false; this.U.verTexto = false;
    if (primera && !localStorage.getItem('casa.tutorial.' + this.yo)) this.U.tutorial = 0;
    this.U.aviso = 'Contraseña guardada. A partir de ahora entras con ella.'; this.U.deshacible = false;
    this.render();
  },
  salir() { ['casa.codigo', 'casa.t', 'casa.cal', 'casa.yo', 'casa.almacen'].forEach((k) => localStorage.removeItem(k)); this.token = ''; this.cal = ''; this.yo = ''; Sync.almacen = null; Sync.v = 0; Sync.pendientes = []; this.render(); },
  pasosTutorial() {
    const o = NOM[this.yo === 'S' ? 'P' : 'S'], yo = this.yo;
    const q = (sel) => document.querySelector(sel);
    const qt = (sel, txt) => Array.from(document.querySelectorAll(sel)).find((e) => e.textContent.indexOf(txt) >= 0);
    const tarjeta = (txt) => { const h = qt('.card h2', txt); return h ? h.closest('.card') : null; };
    const miCol = () => { const c = Array.from(document.querySelectorAll('.persona')).find((e) => e.textContent === NOM[yo]); return c ? c.closest('.card') : null; };
    const enMiCol = (sel) => { const c = miCol(); return c ? c.querySelector(sel) : null; };
    const enMiColTxt = (sel, txt) => { const c = miCol(); return c ? Array.from(c.querySelectorAll(sel)).find((e) => e.textContent.indexOf(txt) >= 0) : null; };
    return [
      ['hoy', null, 'Bienvenido a Nuestra casa', 'Te enseño la app entera, parte por parte. Este bocadillo irá señalando cada cosa. Puedes saltarlo y verlo luego desde Ajustes.'],
      ['hoy', () => q('.nav'), 'Las secciones', 'Desde aquí vas a Hoy, Calendario, Casa, Cómo vamos, Dinero, Nosotros y Ajustes.'],
      ['hoy', () => q('.hero'), 'Tu día', 'Un saludo con lo que tienes hoy. La foto cambia con la estación, y pueden poner las suyas.'],
      ['hoy', () => q('.centro'), 'Cómo va la semana', 'Las horas de tareas de cada uno, invisibles incluidas, y el tiempo propio. La idea es ir a la par, no llevar cuentas.'],
      ['hoy', () => q('.bote-mini'), 'Puntos en familia', 'El bote común de los dos. Cada tarea hecha suma puntos que luego cambian por un plan juntos.'],
      ['hoy', () => qt('.b2', 'Reservar mi tiempo'), 'Tu tiempo propio', 'Aparta un rato solo para ti, un día o cada semana. El reparto lo respeta.'],
      ['hoy', () => q('.franja'), 'El tiempo de cada uno hoy', 'Aquí se ve quién ha reservado su rato hoy.'],
      ['hoy', () => q('.dianav'), 'Cambiar de día', 'Aquí ves qué día estás mirando. Con «Anterior» y «Siguiente» ves las tareas de otro día (por ejemplo, para preparar mañana). «Volver a hoy» te trae de vuelta.'],
      ['hoy', () => miCol(), 'Tu columna', 'Lo que te toca hoy. Al lado está la de ' + o + '. Las tareas «juntos» salen en las dos.'],
      ['hoy', () => enMiCol('.seg'), 'Cómo lo haces hoy', '«Del tirón»: todo seguido. «A ratitos»: en pasos pequeños. «Poco tiempo»: lo esencial y lo demás a mañana. Lo eliges cada día.'],
      ['hoy', () => enMiCol('.b2.tregua'), 'Tregua', '¿Un día de mucho trabajo? Pulsa aquí: tus tareas no pasan a ' + o + ' y te esperan los días siguientes. Puedes escribirle tu propio mensaje.'],
      ['hoy', () => enMiCol('.check') || enMiCol('.paso'), 'Marcar como hecha', 'Toca el círculo cuando acabes (o cada paso, si vas a ratitos). Suma puntos al bote. Si te equivocas, vuelve a tocar.'],
      ['hoy', () => enMiColTxt('.b3', 'Pasar a'), 'Pasar al otro', 'Si hoy le viene mejor a ' + o + ', se la pasas solo por hoy.'],
      ['hoy', () => enMiColTxt('.b3', 'Mejor mañana'), 'Mejor mañana', 'Mueve la tarea al día siguiente.'],
      ['hoy', () => enMiColTxt('.b3', 'Editar'), 'Editar una tarea', 'Cambia el nombre, el tiempo, el día, cada cuánto o quién la hace. También puedes quitarla.'],
      ['hoy', () => tarjeta('Toca pronto'), 'Toca pronto', 'Lo de cada cierto tiempo que ya toca: la arena, el coche, la terraza…'],
      ['hoy', () => q('.form.sep'), '¿Ha surgido algo?', 'Apunta un imprevisto y va para quien lleve menos esa semana.'],
      ['hoy', () => qt('.card .eti', 'CONSEJO') && qt('.card .eti', 'CONSEJO').closest('.card'), 'Consejo del día', 'Ideas de corresponsabilidad sacadas de guías y del método Fair Play.'],
      ['hoy', () => qt('.cab .b2', 'Deshacer'), 'Deshacer', 'Cualquier cambio se puede deshacer, uno tras otro.'],
      ['hoy', () => qt('.cab .b1', 'Añadir tarea'), 'Añadir una tarea', 'Para un día, cada semana, cada cierto tiempo o como tarea invisible.'],
      ['cal', () => q('.main .seg'), 'Semana o mes', 'Cambia la vista del calendario. Toca un día para abrirlo en Hoy.'],
      ['cal', () => qt('.b2', 'Repartir al azar'), 'Repartir al azar', 'Hace un reparto nuevo y equilibrado de las tareas semanales, contando la gata y las invisibles.'],
      ['cal', () => qt('.b1', 'Llevar a mi calendario'), 'Al calendario del móvil', 'Suscribe el Calendario del iPhone, del Mac o Google Calendar al de la casa.'],
      ['cal', () => q('.dia.hoy') || q('.dia'), 'Cada día', 'Lo de cada uno ese día. Toca una tarea para pasarla al otro.'],
      ['cuidado', () => tarjeta('Tareas invisibles'), 'Tareas invisibles', 'Lo que no se ve pero cansa: pensar el menú, recordar citas, la gata. Cuentan igual en el reparto.'],
      ['cuidado', () => q('.peri'), 'El contador', 'Cuánto hace que se hizo y cuándo toca. Al tocar «Hecho hoy», vuelve a cero y suma puntos.'],
      ['cuidado', () => tarjeta('Cada cierto tiempo'), 'Cada cierto tiempo', 'El coche, la terraza, el cuarto de lavado… Con «+ Añadir» pones lo que quieran, como limpiar los cuadros.'],
      ['vamos', () => q('.semaforos'), 'Cómo vamos', 'Cuatro semáforos para ver de un vistazo cómo va la casa: el reparto, si vamos al día, lo de cada cierto tiempo y el tiempo propio. Verde: bien. Ámbar: ojo. Rojo: conviene hablarlo.'],
      ['vamos', () => q('.main .seg'), 'El periodo', 'Esta semana, las últimas 4 semanas o 3 meses. Todo lo de abajo cambia con él.'],
      ['vamos', () => tarjeta('Semana a semana') || tarjeta('Día a día'), 'La tendencia', 'Los minutos que ha hecho cada uno. Toca una barra para ver el detalle, o «Ver en tabla» para verlo en números.'],
      ['vamos', () => tarjeta('Quién se ocupa de qué'), 'Quién se ocupa de qué', 'Cada tipo de tarea, con la parte de cada uno. Sirve para ver si algo recae siempre en la misma persona.'],
      ['vamos', () => tarjeta('Para acompañarnos'), 'Consejos', 'Salen solos según cómo vaya la casa, sin señalar a nadie.'],
      ['vamos', () => q('#registro-tareas'), 'El registro', 'Todo lo que se ha hecho, día a día. Puedes ver solo lo tuyo, lo de ' + o + ' o lo hecho juntos.'],
      ['dinero', () => q('.g4'), 'El dinero del mes', 'Se suma solo: fijos más compras. «Entre los dos» dice cómo van, sin señalar a nadie.'],
      ['dinero', () => tarjeta('Apuntar un gasto'), 'Apuntar un gasto', 'Concepto, importe, tipo y quién pagó. Puedes añadir la foto del ticket: se guarda en Drive.'],
      ['dinero', () => tarjeta('Presupuesto'), 'Presupuesto', 'Opcional: un tope al mes para compras y casa, con lo que llevan por tipo de gasto.'],
      ['dinero', () => tarjeta('Gastos fijos'), 'Gastos fijos', 'Alquiler, luz, agua… se suman cada mes. Pueden ir a medias o a nombre de uno.'],
      ['dinero', () => tarjeta('kakebo'), 'Cierre de mes', 'Tres preguntas para pensar juntos a fin de mes, sin reproches.'],
      ['nosotros', () => q('.bote'), 'El bote de los dos', 'Los puntos que han juntado y los premios. Al canjear uno, al otro le llega una nota.'],
      ['nosotros', () => q('#propuestas'), 'Propuestas', 'Para cambiar algo del plan que les afecta a los dos, como quién hace una tarea todas las semanas. Nada cambia hasta que el otro dice que sí. También puedes proponer cualquier otra cosa.'],
      ['nosotros', () => q('#buzon'), 'Buzón de cambios', 'Aquí ves lo que cada uno ha cambiado en la app. Cuando ' + o + ' cambie algo, te sale un aviso en Hoy.'],
      ['hoy', () => { const c = Array.from(document.querySelectorAll('.persona')).find((e) => e.textContent === o); return c ? c.closest('.card') : null; }, 'La columna de ' + o, 'Ves todo lo suyo, pero solo marca cada uno lo propio. Si haces algo suyo, pulsa «Lo hago yo» o «Ya lo he hecho yo»: se lo apunta a tu nombre y le llega un aviso.'],
      ['nosotros', () => tarjeta('Una nota para'), 'Una nota para ' + o, 'Escríbela con letra a mano y elige el papel. Le aparece en su app al abrirla.'],
      ['nosotros', () => tarjeta('Notas que te han dejado'), 'Tus notas', 'Aquí guardas las que te deja ' + o + '. Las nuevas también avisan en Hoy.'],
      ['nosotros', () => tarjeta('Cómo nos organizamos'), 'Consejos', 'Los consejos de corresponsabilidad, con sus fuentes.'],
      ['ajustes', () => tarjeta('Estación y fotos'), 'Estación y fotos', 'Los colores cambian solos con la fecha. Aquí suben una foto suya para cada estación.'],
      ['ajustes', () => tarjeta('Festivos'), 'Festivos', 'Los de Canarias, Tenerife y La Laguna. Pueden añadir los suyos.'],
      ['ajustes', () => tarjeta('Avisos por correo'), 'Avisos por correo', 'Si quieres, las notas también te llegan al correo.'],
      ['ajustes', () => tarjeta('Mi contraseña'), 'Tu contraseña', 'Cada uno tiene la suya y la puede cambiar aquí.'],
      ['ajustes', () => tarjeta('Tutorial'), 'Volver a ver esto', 'Este recorrido se puede repetir cuando quieras.'],
      ['hoy', () => q('.nav'), 'Ayuda en cada botón', 'Si dudas de qué hace algo, pasa el ratón por encima (en el móvil, mantenlo pulsado) y verás la explicación abajo.'],
      ['hoy', null, 'Listo', 'Un consejo para empezar: revisen el reparto juntos al acabar la primera semana. Lo que no funcione, se cambia.']
    ];
  },
  vTutorial() {
    const pasos = this.pasosTutorial(), i = Math.min(this.U.tutorial, pasos.length - 1), p = pasos[i], ultimo = i === pasos.length - 1;
    const ir = (n) => () => { if (n >= pasos.length || n < 0) return this.cerrarTutorial(); this.U.tutorial = n; this.U.pantalla = pasos[n][0]; this.U.verForm = false; this.U.verEspacio = false; this.U.ed = null; this.U.treguaEd = null; this.render(); };
    return '<div class="tuto-bloq"></div><div class="tuto-spot" id="tuto-spot"></div><div class="tuto guia" id="tuto-bocadillo" role="dialog" aria-modal="true" aria-labelledby="tuto-t"><i class="tuto-flecha" id="tuto-flecha"></i><div class="entre"><small class="eti">' + (i + 1) + ' DE ' + pasos.length + '</small>' + (ultimo ? '' : '<button class="b3 gris" data-c="' + this.h(() => this.cerrarTutorial()) + '">Saltar</button>') + '</div>'
      + '<div class="tuto-barra"><div style="width:' + Math.round((i + 1) / pasos.length * 100) + '%"></div></div><h2 id="tuto-t">' + p[2] + '</h2><p>' + p[3] + '</p>'
      + '<div class="fila nw">' + (i > 0 ? '<button class="b2" data-c="' + this.h(ir(i - 1)) + '">‹ Atrás</button>' : '') + '<button class="b1" style="flex:1" data-c="' + this.h(ir(i + 1)) + '">' + (ultimo ? 'Empezar' : i === 0 ? 'Enséñamelo' : 'Siguiente ›') + '</button></div></div>';
  },
  colocarTutorial(desplazar) {
    if (this.U.tutorial < 0) return;
    const pasos = this.pasosTutorial(), p = pasos[Math.min(this.U.tutorial, pasos.length - 1)];
    const spot = document.getElementById('tuto-spot'), b = document.getElementById('tuto-bocadillo'), fl = document.getElementById('tuto-flecha');
    if (!spot || !b) return;
    let el = null; try { el = p[1] ? p[1]() : null; } catch (e) { el = null; }
    const W = window.innerWidth, H = window.innerHeight, m = 12, ancho = Math.min(380, W - 2 * m);
    b.style.width = ancho + 'px';
    if (!el) { spot.style.cssText = 'left:50%;top:50%;width:0;height:0'; b.style.left = ((W - ancho) / 2) + 'px'; b.style.top = Math.max(m, (H - b.offsetHeight) / 2) + 'px'; fl.style.display = 'none'; return; }
    if (desplazar) { const r0 = el.getBoundingClientRect(); if (r0.top < 70 || r0.bottom > H - 220) el.scrollIntoView({ block: r0.height > H * 0.5 ? 'start' : 'center' }); }
    const r = el.getBoundingClientRect(), pad = 6;
    const top = Math.max(4, r.top - pad), alto = Math.min(r.height + 2 * pad, H - top - 4);
    spot.style.cssText = 'left:' + (r.left - pad) + 'px;top:' + top + 'px;width:' + (r.width + 2 * pad) + 'px;height:' + alto + 'px';
    const bh = b.offsetHeight, abajo = H - (top + alto), arriba = top;
    let by, flechaArriba;
    if (abajo >= bh + 20) { by = top + alto + 14; flechaArriba = true; } else if (arriba >= bh + 20) { by = top - bh - 14; flechaArriba = false; } else { by = Math.max(m, H - bh - m); flechaArriba = null; }
    const cx = r.left + r.width / 2, bx = Math.min(Math.max(m, cx - ancho / 2), W - ancho - m);
    b.style.left = bx + 'px'; b.style.top = by + 'px';
    if (flechaArriba === null) { fl.style.display = 'none'; return; }
    fl.style.display = 'block'; fl.style.left = Math.min(Math.max(16, cx - bx - 8), ancho - 32) + 'px';
    fl.className = 'tuto-flecha ' + (flechaArriba ? 'arriba' : 'abajo');
  },
  cerrarTutorial() { localStorage.setItem('casa.tutorial.' + this.yo, '1'); this.U.tutorial = -1; this.U.pantalla = 'hoy'; window.scrollTo(0, 0); this.render(); },
  vNav(v) {
    const NAV = [['hoy', 'Hoy'], ['cal', 'Calendario'], ['cuidado', 'Casa'], ['vamos', 'Cómo vamos', 'Resumen'], ['dinero', 'Dinero'], ['nosotros', 'Nosotros'], ['ajustes', 'Ajustes']];
    return '<nav class="nav" aria-label="Secciones"><div class="navlogo">' + logo(52) + '<div><b>Nuestra casa</b><span>Samuel y Patricia</span></div></div>'
      + NAV.map((n) => '<button class="navb" aria-current="' + (v.st.pantalla === n[0] ? 'page' : 'false') + '" data-c="' + this.h(() => this.ir(n[0])) + '"><span class="ico">' + icono(n[0]) + (n[0] === 'nosotros' && (v.sinLeer.length || v.cambios.nuevos || v.props.paraMi.length || v.props.respondidas.length) ? '<i class="punto"></i>' : '') + '</span><span class="navt' + (n[2] ? ' largo' : '') + '">' + n[1] + '</span>' + (n[2] ? '<span class="navt corto">' + n[2] + '</span>' : '') + '</button>').join('')
      + '<div class="navyo"><span class="sub">Estás como <b>' + v.yoNombre + '</b></span></div></nav>';
  },
  vCabecera(v) {
    const st = v.st;
    let s = '<div class="cab"><div><p class="sub fuerte">' + v.t.nombre + ' · ' + v.fechaCorta + (Sync.errorServidor ? ' · <span class="offline">el servidor dice: ' + esc(Sync.errorServidor) + ' Prueba ↻ Actualizar.</span>' : Sync.sinConexion ? ' · <span class="offline">sin conexión a internet: se guardará al volver</span>' : Sync.pendientes.length ? ' · guardando…' : '') + '</p><h1>' + esc(v.tituloPantalla) + '</h1></div>'
      + '<div class="fila"><button class="b2" aria-label="Actualizar" data-c="' + this.h(() => this.actualizar()) + '">↻ Actualizar</button><button class="b2" ' + (v.sinHistorial ? 'disabled' : '') + ' data-c="' + this.h(v.deshacer) + '">↶ Deshacer</button><button class="b1" data-c="' + this.h(() => this.setState({ verForm: true, verEspacio: false, fSeccion: st.pantalla === 'cuidado' ? 'cada' : 'dia' })) + '">+ Añadir tarea</button></div></div>';
    s = '<button class="mihoy' + (v.miHoy.vacio ? ' libre' : '') + (v.miHoy.tregua ? ' tregua' : '') + '" data-c="' + this.h(v.miHoy.ir) + '"><span class="flex1">' + esc(v.miHoy.texto) + '</span><span aria-hidden="true">→</span></button>' + s;
    const ocultoYo = !!(st.ajustes && st.ajustes.ocultarme && st.ajustes.ocultarme[this.yo]);
    if (this.U.socialActivo && this.U.otroEnLinea && !ocultoYo) s += '<div class="presencia"><span class="punto-verde" aria-hidden="true"></span><span class="flex1"><b>' + v.otroNombre + '</b> está en la app ahora</span>' + Object.keys(GUINOS).map((k) => '<button class="guino" aria-label="Mandar ' + GUINOS[k].art + '" data-c="' + this.h(() => this.mandarGuino(k)) + '">' + GUINOS[k].e + '</button>').join('') + '</div>';
    if (this.U.versionNueva) s += '<button class="notabanner version" data-c="' + this.h(() => this.actualizar()) + '"><span>↻</span> Hay una versión nueva de la app. Toca para actualizar.</button>';
    if (st.aviso) s += '<div class="aviso" role="status"><span>' + esc(st.aviso) + '</span>' + (st.deshacible && st.historial.length ? '<button data-c="' + this.h(v.deshacer) + '">Deshacer</button>' : '') + '<button class="x" aria-label="Cerrar aviso" data-c="' + this.h(() => this.setState({ aviso: '', resalte: '' })) + '">×</button></div>';
    if (st.verForm) {
      const dDia = 'Solo el ' + this.nombreDia(st.fecha), dSem = 'Cada ' + new Intl.DateTimeFormat('es-ES', { weekday: 'long', timeZone: 'UTC' }).format(this.d(st.fecha)), sinCada = st.fSeccion === 'dia' || st.fSeccion === 'semanal';
      s += '<div class="card form" style="border:2px solid var(--main)">'
        + '<label class="lab w2">Tarea nueva<input class="inp" placeholder="Ej.: limpiar los cuadros" value="' + esc(st.fNombre) + '" data-in="' + this.h((e) => { this.U.fNombre = e.target.value; }) + '"></label>'
        + sel('Dónde va', 'fSeccion', st.fSeccion, [['dia', dDia], ['semanal', dSem], ['cada', 'Cada cierto tiempo'], ['invisible', 'Tarea invisible']], this)
        + sel('Cada cuánto', 'fCada', st.fCada, [['2', 'Cada 2 días'], ['3', 'Cada 3 días'], ['7', 'Cada semana'], ['10', 'Cada 10 días'], ['14', 'Cada 2 semanas'], ['30', 'Cada mes'], ['90', 'Cada 3 meses'], ['180', 'Cada 6 meses']], this, sinCada)
        + sel('Tiempo', 'fMin', st.fMin, [5, 10, 15, 20, 30, 45, 60].map((m) => [String(m), m + ' min']), this)
        + sel('Quién', 'fQuien', st.fQuien, [['auto', 'Que lo decida la app'], ['S', 'Samuel'], ['P', 'Patricia'], ['J', 'Juntos']], this)
        + '<div class="fila"><button class="b1" data-c="' + this.h(() => this.anadir()) + '">Añadir</button><button class="b3" data-c="' + this.h(() => this.setState({ verForm: false })) + '">Cancelar</button></div></div>';
    }
    return s;
  },
  vHoy(v) {
    const st = v.st, t = v.t;
    let s = '';
    v.props.paraMi.forEach((pr) => { s += '<button class="notabanner prop" data-c="' + this.h(() => { this.ir('nosotros'); setTimeout(() => { const el = document.getElementById('propuestas'); if (el) el.scrollIntoView({ block: 'start' }); }, 50); }) + '"><span>?</span> ' + pr.de + ' te propone algo. Toca para responder.</button>'; });
    v.props.respondidas.forEach((pr) => { s += '<div class="notabanner prop"><span>' + (pr.estado === 'aceptada' ? '✓' : '·') + '</span><span class="flex1">' + v.otroNombre + (pr.estado === 'aceptada' ? ' ha aceptado tu propuesta: ' : ' prefiere que no: ') + esc(pr.texto) + '</span><button class="b3" data-c="' + this.h(pr.entendido) + '">Entendido</button></div>'; });
    if (v.cambios.nuevos) s += '<button class="notabanner cambios" data-c="' + this.h(() => { this.ir('nosotros'); setTimeout(() => { const el = document.getElementById('buzon'); if (el) el.scrollIntoView({ block: 'start' }); }, 50); }) + '"><span>↻</span> ' + v.cambios.de + ' ha hecho ' + v.cambios.nuevos + (v.cambios.nuevos === 1 ? ' cambio' : ' cambios') + ' en la app. Toca para verlos.</button>';
    v.sinLeer.forEach((n) => { s += '<button class="notabanner" data-c="' + this.h(() => { n.abrir(); this.ir('nosotros'); }) + '"><span>♥</span> ' + (n.mano ? n.de + ' te pide una mano' : n.tregua ? n.de + ' va en tregua hoy' : 'Tienes una nota de ' + n.de) + '. Tócala para leerla.</button>'; });
    s += '<div class="g2"><div class="hero">' + (v.fotoUrl ? '<img src="' + v.fotoUrl + '" alt="Foto de la estación">' : '<svg aria-hidden="true" viewBox="0 0 210 190" class="arte">' + t.arte + '</svg>')
      + '<div class="saludo"><b>Hola, ' + v.yoNombre + '</b><span>' + esc(v.saludo) + '</span></div></div>'
      + '<div class="card centro"><span class="tit-ico">' + CORAZON + v.balanceTitulo + '</span><span>Tareas, invisibles incluidas: <b style="color:#2f5fb3">Samuel ' + v.cargaS + '</b> · <b style="color:#be185d">Patricia ' + v.cargaP + '</b></span>'
      + '<span style="color:#1d5c3c">Tiempo propio: Samuel ' + v.propioS + ' · Patricia ' + v.propioP + '</span><button class="b3 vervamos" data-c="' + this.h(() => this.ir('vamos')) + '">Ver cómo vamos →</button><button class="bote-mini" data-c="' + this.h(() => this.ir('nosotros')) + '"><b>♥ ' + v.bote.total + ' puntos en familia</b><span>' + esc(v.bote.siguiente) + '</span></button><button class="b2 verde ancho" data-c="' + this.h(() => this.setState({ verEspacio: true, verForm: false })) + '">' + icono('reloj', 18) + ' Reservar mi tiempo</button></div></div>';
    if (st.verEspacio) {
      s += '<div class="card form" style="border:2px solid #3f8f66">' + sel('Cuándo', 'eCuando', st.eCuando, [['una', 'Solo el ' + this.nombreDia(st.fecha)], ['semanal', 'Cada ' + new Intl.DateTimeFormat('es-ES', { weekday: 'long', timeZone: 'UTC' }).format(this.d(st.fecha))]], this)
        + sel('Desde', 'eDesde', st.eDesde, v.horas.map((h) => [h, h]), this) + sel('Hasta', 'eHasta', st.eHasta, v.horas.map((h) => [h, h]), this)
        + '<label class="lab w2">Para qué (solo lo ves tú)<input class="inp" placeholder="Ej.: leer, caminar, nada" value="' + esc(st.eNota) + '" data-in="' + this.h((e) => { this.U.eNota = e.target.value; }) + '"></label>'
        + '<div class="fila"><button class="b1" style="background:#3f8f66" data-c="' + this.h(() => this.reservar()) + '">Reservar para ' + v.yoNombre + '</button><button class="b3" data-c="' + this.h(() => this.setState({ verEspacio: false })) + '">Cancelar</button></div></div>';
    }
    s += '<div class="franja"><b>Tiempo para cada uno hoy</b>' + (v.espaciosHoy.length ? v.espaciosHoy.map((e) => '<span class="pill" style="color:' + e.color + '">' + esc(e.texto) + (e.mio ? ' <button class="mini" aria-label="Quitar" data-c="' + this.h(e.quitar) + '">×</button>' : '') + '</span>').join('') : '<span>Hoy nadie ha reservado su rato.</span>') + '</div>';
    const difDia = Math.round((this.d(st.fecha) - this.d(hoyReal())) / 864e5), relDia = difDia === 0 ? 'hoy' : difDia === 1 ? 'mañana' : difDia === -1 ? 'ayer' : '';
    const nomDia = this.nombreDia(st.fecha); 
    s += '<div class="dianav' + (difDia ? ' otro' : '') + '"><button class="b2" aria-label="Día anterior" data-c="' + this.h(() => this.setState({ fecha: this.mas(st.fecha, -1) })) + '">‹ Anterior</button>'
      + '<div class="dianav-c"><small class="eti">' + (relDia ? 'Estás viendo ' + relDia : 'Estás viendo otro día') + '</small><b>' + nomDia.charAt(0).toUpperCase() + nomDia.slice(1) + '</b>'
      + (difDia ? '<button class="b3 volverhoy" data-c="' + this.h(() => this.setState({ fecha: hoyReal() })) + '">Volver a hoy</button>' : '') + '</div>'
      + '<button class="b2" aria-label="Día siguiente" data-c="' + this.h(() => this.setState({ fecha: this.mas(st.fecha, 1) })) + '">Siguiente ›</button></div>';
    s += '<div class="g2">' + v.diaCols.map((c) => {
      let x = '<div class="card"><div class="entre"><span class="persona" style="color:' + c.color + '">' + c.nombre + '</span><span class="sub fuerte">' + c.total + ' hoy</span></div>'
        + '<div class="seg" role="group" aria-label="Cómo lo hago hoy">' + c.modos.map((m) => '<button aria-pressed="' + m.activo + '" ' + (c.esYo ? '' : 'disabled ') + 'style="' + (m.activo ? 'color:' + c.color : '') + '" data-c="' + this.h(m.elegir) + '">' + m.n + '</button>').join('') + '</div>'
        + (c.esYo ? '<button class="b2 peq tregua" aria-pressed="' + c.tregua + '" data-c="' + this.h(c.cambiarTregua) + '">' + (c.tregua ? '🕊 En tregua hoy · quitar' : '🕊 Tregua') + '</button>' : (c.tregua ? '<span class="b2 peq tregua" aria-pressed="true">🕊 ' + c.nombre + ' está en tregua hoy</span>' : ''))
        + (c.tregua ? '<div class="consejo" style="background:#eef2f8">' + c.nombre + ' está en tregua: hoy el trabajo manda. Hará sus cosas, pero quizá otro día. Sin prisa y sin pasárselas a nadie.</div>' : '<div class="consejo" style="background:' + c.consejoFondo + '">' + esc(c.consejo) + '</div>');
      if (c.tregua && c.tareas.length) x += '<small class="eti">LO HARÁ CUANDO PUEDA</small>';
      if (c.esPoco && !c.tregua && c.esYo) x += '<div class="fila"><button class="b2 peq" data-c="' + this.h(c.resto) + '">Pasar lo que puede esperar a mañana</button>' + (c.esYo ? '<button class="b2 peq" data-c="' + this.h(c.mano) + '">Pedir una mano a ' + c.otro + '</button>' : '') + '</div>';
      if (c.esRatos && !c.tregua && c.esYo) x += '<button class="b3" style="background:' + c.colorSuave + ';color:' + c.color + ';align-self:flex-start" data-c="' + this.h(c.ratito) + '">¿Tengo 10 minutos? Dime qué hago</button>';
      x += c.tareas.map((tk) => '<div class="tarea' + (tk.resalte ? ' resalte' : '') + '" style="background:' + tk.bg + ';opacity:' + (tk.atenuada || c.tregua ? 0.6 : 1) + '"><div class="fila nw">'
        + (tk.conPasos ? '' : tk.esMia ? '<button class="check" aria-label="Marcar ' + esc(tk.n) + ' como hecha" aria-pressed="' + tk.hecha + '" style="border-color:' + tk.fg + ';background:' + (tk.hecha ? tk.fg : '#fff') + '" data-c="' + this.h(tk.marcar) + '">' + (tk.hecha ? '✓' : '') + '</button>' : '<span class="check solo" aria-hidden="true" style="border-color:' + tk.fg + ';background:' + (tk.hecha ? tk.fg : 'transparent') + '">' + (tk.hecha ? '✓' : '') + '</span>')
        + '<span class="tnom"><b style="text-decoration:' + (tk.hecha ? 'line-through' : 'none') + '">' + esc(tk.n) + '</b><small>' + esc(tk.sub) + '</small></span><b style="color:' + tk.fg + '">' + tk.min + '′</b></div>'
        + (tk.conPasos ? '<div class="fila">' + tk.pasos.map((p) => '<button class="paso" ' + (tk.esMia ? '' : 'disabled ') + 'aria-pressed="' + p.hecho + '" style="' + (p.hecho ? 'background:' + tk.fg + ';border-color:' + tk.fg + ';color:#fff' : '') + '" data-c="' + this.h(p.marcar) + '">' + p.n + '</button>').join('') + '</div><small class="fuerte">' + tk.progreso + '</small>' : '')
        + (tk.esMia ? '<div class="fila">' + (tk.esJ ? (tk.juntosHoy ? '<button class="b3" data-c="' + this.h(tk.separar) + '">Ya no juntos</button>' : '') : '<button class="b3" data-c="' + this.h(tk.mover) + '">Pasar a ' + tk.otro + ' ⇄</button><button class="b3" data-c="' + this.h(tk.juntos) + '">Hacerla juntos</button>') + (tk.puedePosponer ? '<button class="b3" data-c="' + this.h(tk.posponer) + '">Mejor mañana →</button>' : '') + '<button class="b3" data-c="' + this.h(tk.editar) + '">✎ Editar</button></div>'
          : tk.hecha ? '' : '<div class="fila"><button class="b3" data-c="' + this.h(tk.tomar) + '">Lo hago yo</button><button class="b3" data-c="' + this.h(tk.hechoPorMi) + '">Ya lo he hecho yo ♥</button></div>') + '</div>').join('');
      if (c.vacio) x += '<span class="sub">Hoy no tiene nada. A descansar.</span>';
      if (c.pendTregua.length && c.esYo) x += '<small class="eti">PENDIENTE DE LA TREGUA</small>' + c.pendTregua.map((tk) => '<div class="tarea" style="background:' + tk.bg + ';border:2px dashed ' + tk.fg + '55"><div class="fila nw"><button class="check" aria-label="Marcar ' + esc(tk.n) + ' como hecha" aria-pressed="false" style="border-color:' + tk.fg + ';background:#fff" data-c="' + this.h(tk.marcar) + '"></button><span class="tnom"><b>' + esc(tk.n) + '</b><small>Del ' + tk.dia + ' · cuando puedas</small></span><b style="color:' + tk.fg + '">' + tk.min + '′</b></div></div>').join('');
      return x + '</div>';
    }).join('') + '</div>';
    s += '<div class="g2"><div class="card"><div class="entre"><h2>Toca pronto</h2><button class="b3 gris" data-c="' + this.h(() => this.ir('cuidado')) + '">Ver todo →</button></div>'
      + (v.pronto.length ? v.pronto.map((p) => '<div class="pronto"><span><b>' + esc(p.n) + '</b><br><small>' + esc(p.hace) + ' · ' + p.quien + '</small></span><small class="estado">' + p.estado + '</small>' + (p.partes.length ? '' : '<button class="b3 oscuro" data-c="' + this.h(p.hecho) + '">Hecho hoy</button>') + '</div>').join('') : '<span class="sub">Todo al día.</span>')
      + '<div class="form sep"><label class="lab w2">¿Ha surgido algo?<input class="inp" placeholder="Ej.: se ha roto un vaso, hay que barrer" value="' + esc(st.surgeTexto) + '" data-in="' + this.h((e) => { this.U.surgeTexto = e.target.value; }) + '"></label><button class="b1" data-c="' + this.h(() => this.surge()) + '">Apuntar</button></div><span class="sub">Lo que surge va para quien lleve menos esa semana.</span></div>'
      + '<div class="card" style="background:var(--soft)"><small class="eti">CONSEJO DE CORRESPONSABILIDAD</small><b class="grande">' + v.consejo.titulo + '</b><span>' + v.consejo.texto + '</span><small class="sub">' + v.consejo.fuente + '</small>'
      + '<div class="fila"><button class="b3" data-c="' + this.h(() => this.setState({ consejo: st.consejo + 1 })) + '">Otro consejo</button><button class="b3" data-c="' + this.h(() => this.ir('nosotros')) + '">Dejar una nota a ' + v.otroNombre + ' ♥</button></div></div></div>';
    return s;
  },
  reservar() {
    const st = this.full();
    if (this.minEsp({ desde: st.eDesde, hasta: st.eHasta }) <= 0) return this.info('La hora de fin tiene que ser después de la de inicio.');
    const e = { id: nid(), quien: this.yo, desde: st.eDesde, hasta: st.eHasta, nota: (st.eNota || '').trim() };
    if (st.eCuando === 'semanal') e.dow = this.dow(st.fecha); else e.fecha = st.fecha;
    this.guardar({ espacios: st.espacios.concat([e]), verEspacio: false, eNota: '' }, 'Reservado: tiempo de ' + NOM[this.yo] + ' de ' + e.desde + ' a ' + e.hasta + (e.dow !== undefined ? ', cada semana.' : '.'));
  },
  surge() {
    const st = this.full(), n = (st.surgeTexto || '').trim();
    if (!n) return this.info('Escribe qué ha surgido.');
    const q = this.quienAuto(st);
    this.guardar({ extras: st.extras.concat([{ id: nid(), fecha: st.fecha, n: n, min: 15, quien: q, area: 'Ha surgido' }]), surgeTexto: '' }, '«' + n + '» para ' + NOM[q] + ', que esta semana lleva un poco menos.');
  },
  vCal(v) {
    const st = v.st, fD = this.d(st.fecha);
    let s = '<div class="cab2"><div class="seg" role="group" aria-label="Vista">' + [['semana', 'Semana'], ['mes', 'Mes']].map((x) => '<button aria-pressed="' + (st.vistaCal === x[0]) + '" data-c="' + this.h(() => this.setState({ vistaCal: x[0] })) + '">' + x[1] + '</button>').join('') + '</div>'
      + '<div class="fila"><button class="b2 cuad" aria-label="Anterior" data-c="' + this.h(() => this.setState({ fecha: st.vistaCal === 'mes' ? this.k(new Date(Date.UTC(fD.getUTCFullYear(), fD.getUTCMonth() - 1, 1, 12))) : this.mas(st.fecha, -7) })) + '">‹</button><button class="b2" data-c="' + this.h(() => this.setState({ fecha: hoyReal() })) + '">Hoy</button><button class="b2 cuad" aria-label="Siguiente" data-c="' + this.h(() => this.setState({ fecha: st.vistaCal === 'mes' ? this.k(new Date(Date.UTC(fD.getUTCFullYear(), fD.getUTCMonth() + 1, 1, 12))) : this.mas(st.fecha, 7) })) + '">›</button></div>'
      + '<div class="fila"><button class="b2" data-c="' + this.h(() => this.azar()) + '">Repartir al azar</button><button class="b1" data-c="' + this.h(() => this.setState({ exportado: !st.exportado })) + '">Llevar a mi calendario</button></div></div>';
    if (st.exportado) s += '<div class="card"><b>Suscribirse al calendario de la casa</b><span class="sub">Se actualiza solo cada pocas horas. Cada uno lo hace una vez en su teléfono.</span>'
      + '<div class="fila"><a class="b1 enlace" href="' + esc(v.webcal) + '">Añadir al Calendario del iPhone o Mac</a><button class="b2" data-c="' + this.h(() => { copiar(v.icsUrl); this.info('Enlace copiado. En Google Calendar: Otros calendarios → + → Desde URL, y pégalo.'); }) + '">Copiar enlace para Google Calendar</button></div></div>';
    if (st.vistaCal === 'semana') {
      s += '<div class="g7">' + v.semana.map((d) => '<div class="dia' + (d.esHoy ? ' hoy' : '') + '"><button class="diacab" data-c="' + this.h(d.abrir) + '"><b>' + d.nombre + '</b><span class="num">' + d.num + '</span></button><small class="tag">' + esc(d.tag) + '</small>'
        + '<small class="per" style="color:#2f5fb3">SAMUEL · ' + d.mS + '</small>' + d.s.map((tk) => chipH(tk, this)).join('')
        + '<small class="per" style="color:#be185d">PATRICIA · ' + d.mP + '</small>' + d.p.map((tk) => chipH(tk, this)).join('')
        + d.esp.map((e) => '<small class="espchip" style="color:' + e.color + '">' + esc(e.texto) + '</small>').join('') + '</div>').join('') + '</div><span class="sub">Toca una tarea para pasarla al otro. Toca el día para abrirlo.</span>';
    } else {
      s += '<div class="card mesc"><div class="gm cabm">' + ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'].map((x) => '<span>' + x + '</span>').join('') + '</div>'
        + v.mes.map((sem) => '<div class="gm">' + sem.map((d) => '<button class="mcell' + (d.hoy ? ' hoy' : '') + '" style="opacity:' + (d.fuera ? 0.45 : 1) + '" aria-label="' + d.num + ': abrir el día" data-c="' + this.h(d.abrir) + '"><span class="entre"><b>' + d.num + '</b><small class="tag">' + d.tag + '</small></span><small class="mdet s">Samuel · ' + d.mS + '</small><small class="mdet p">Patricia · ' + d.mP + '</small><small class="mdet e">' + d.esp + '</small>' + (d.esp ? '<small class="mdot">♥</small>' : '') + '</button>').join('') + '</div>').join('')
        + '<span class="sub">Toquen un día para abrirlo. En verde, el tiempo propio.</span></div>';
    }
    return s;
  },
  vCuidado(v) {
    return '<p class="sub intro">Lo que no va por días: tiene un contador y avisa cuando toca. Las invisibles son las que no se ven pero cansan: pensar, recordar, tener a la gata limpia.</p>'
      + v.secciones.map((sec) => '<div class="card"><div class="entre"><span><h2>' + sec.titulo + '</h2><p class="sub">' + sec.sub + '</p></span><button class="b2" data-c="' + this.h(sec.anadir) + '">+ Añadir</button></div><div class="g3">'
        + sec.items.map((p) => '<div class="peri" style="background:' + p.fondo + '"><span class="entre"><b>' + esc(p.n) + '</b><button class="quien" style="color:' + p.colQuien + '" data-c="' + this.h(p.mover) + '">' + p.quien + '</button></span>'
          + '<small class="sub">' + esc(p.hace) + ' · ' + esc(p.texto) + '</small><div class="barra"><div style="width:' + p.pct + ';background:' + p.barra + '"></div></div>'
          + p.partes.map((y) => '<span class="entre"><small><b style="color:' + y.color + '">' + esc(y.texto) + '</b> · ' + y.hace + '</small><button class="b3 oscuro" data-c="' + this.h(y.hecho) + '">Hecho</button></span>').join('')
          + '<span class="entre"><small class="fuerte" style="color:' + p.colEstado + '">' + p.estado + '</small><span class="fila nw">' + (p.partes.length ? '' : '<button class="b3 oscuro" data-c="' + this.h(p.hecho) + '">Hecho hoy</button>') + '<button class="b3" data-c="' + this.h(p.editar) + '">✎ Editar</button>' + '</span></span></div>').join('')
        + '</div></div>').join('');
  },
  vDinero(v) {
    const st = v.st, d = v.din, mD = this.d(st.mesDinero + '-15');
    const cambiaMes = (n) => () => this.setState({ mesDinero: this.k(new Date(Date.UTC(mD.getUTCFullYear(), mD.getUTCMonth() + n, 15, 12))).slice(0, 7) });
    let s = '<div class="cab2"><div class="fila"><button class="b2 cuad" aria-label="Mes anterior" data-c="' + this.h(cambiaMes(-1)) + '">‹</button><button class="b2" data-c="' + this.h(() => this.setState({ mesDinero: hoyReal().slice(0, 7) })) + '">Este mes</button><button class="b2 cuad" aria-label="Mes siguiente" data-c="' + this.h(cambiaMes(1)) + '">›</button></div><span class="sub">Solo gastos de casa. Se suma solo.</span></div>';
    s += '<div class="g4"><div class="card kpi"><small class="sub">Gastado este mes</small><b>' + d.total + '</b><small class="sub">fijos + compras</small></div><div class="card kpi"><small class="sub">Compras y casa</small><b>' + d.variables + '</b><small class="sub">' + d.presTexto + '</small></div>'
      + '<div class="card kpi"><small class="sub">Gastos fijos</small><b>' + d.fijos + '</b><small class="sub">cada mes</small></div><div class="card kpi" style="background:#fbeef3"><small class="sub">Entre los dos</small><b class="medio">' + (d.hayGastos ? d.parTitulo : 'Aún no hay gastos este mes') + '</b>' + (d.hayGastos ? '<button class="b3" data-c="' + this.h(() => this.setState({ detalleDinero: !st.detalleDinero })) + '">' + (st.detalleDinero ? 'Ocultar detalle' : 'Ver detalle') + '</button>' : '') + '</div></div>';
    if (st.detalleDinero && d.hayGastos) s += '<div class="card fila"><span>Aportado por Samuel: <b>' + d.aporteS + '</b></span><span>Aportado por Patricia: <b>' + d.aporteP + '</b></span><span>Para quedar a medias, el ajuste es de <b>' + d.ajuste + '</b>. Lo pueden hacer cuando les venga bien.</span></div>';
    s += '<div class="g2"><div class="card"><h2>Apuntar un gasto de casa</h2><div class="form">'
      + '<label class="lab w2">Concepto<input class="inp" placeholder="Ej.: compra del súper" value="' + esc(st.gConcepto) + '" data-in="' + this.h((e) => { this.U.gConcepto = e.target.value; }) + '"></label>'
      + '<label class="lab">Importe (€)<input class="inp" inputmode="decimal" placeholder="0,00" value="' + esc(st.gImporte) + '" data-in="' + this.h((e) => { this.U.gImporte = e.target.value; }) + '"></label>'
      + sel('Tipo', 'gCat', st.gCat, [['sup', 'Lo necesario'], ['ocio', 'Ocio y caprichos'], ['cul', 'Cultura'], ['ext', 'Extras e imprevistos']], this)
      + sel('Pagó', 'gPago', st.gPago, [['S', 'Samuel'], ['P', 'Patricia'], ['J', 'A medias (cuenta común)']], this) + '</div>'
      + '<div class="fila"><label class="b2 archivo">' + (st.gTicketCargando ? 'Subiendo foto…' : st.gTicket ? 'Cambiar la foto del ticket' : 'Foto del ticket (opcional)') + '<input type="file" accept="image/jpeg,image/png,image/webp,image/heic" data-ch="' + this.h((e) => this.subirTicket(e)) + '"></label>'
      + (st.gTicket ? '<img class="miniatura" alt="Ticket" src="' + Fotos.url(st.gTicket) + '">' : '') + '<button class="b1" ' + (st.gTicketCargando ? 'disabled' : '') + ' data-c="' + this.h(() => this.apuntarGasto()) + '">Apuntar</button></div>'
      + '<div class="lista">' + (d.lista.length ? d.lista.map((g) => '<div class="gasto">' + (g.conTicket ? (g.ticket ? '<button class="tk" aria-label="Ver ticket" data-c="' + this.h(() => this.setState({ verTicket: g.ticketId })) + '"><img alt="Ticket de ' + esc(g.concepto) + '" src="' + g.ticket + '"></button>' : '<span class="tk vacio">…</span>') : '<span class="tk sin"></span>')
        + '<span class="flex1"><b>' + esc(g.concepto) + '</b><br><small class="sub">' + g.fecha + ' · ' + g.cat + ' · ' + g.pago + '</small></span><b class="nw">' + g.importe + '</b><button class="b3 gris" aria-label="Quitar gasto" data-c="' + this.h(g.quitar) + '">×</button></div>').join('') : '<span class="sub">Todavía no hay gastos apuntados este mes.</span>') + '</div></div>';
    s += '<div class="col"><div class="card"><h2>Presupuesto del mes</h2><label class="fila nw fuerte"><input type="checkbox" class="chk" ' + (st.presupuesto.activo ? 'checked' : '') + ' data-ch="' + this.h(() => this.guardar({ presupuesto: Object.assign({}, st.presupuesto, { activo: !st.presupuesto.activo }) }, st.presupuesto.activo ? 'Presupuesto desactivado.' : 'Presupuesto activado.')) + '"> Usar presupuesto para compras y casa</label>'
      + (st.presupuesto.activo ? '<label class="lab">Importe al mes (€)<input class="inp" inputmode="decimal" value="' + st.presupuesto.importe + '" data-ch="' + this.h((e) => { const n = Number(String(e.target.value).replace(',', '.')); if (n >= 0) this.guardar({ presupuesto: Object.assign({}, st.presupuesto, { importe: n }) }, 'Presupuesto del mes: ' + v.eur(n) + '.'); }) + '"></label><div class="barra grande"><div style="width:' + d.presPct + ';background:var(--main)"></div></div>' : '')
      + d.cats.map((c) => '<div class="entre"><span><i class="bola" style="background:' + c.color + '"></i>' + c.n + '</span><b>' + c.total + '</b></div>').join('') + '</div>';
    s += '<div class="card"><div class="entre"><h2>Gastos fijos</h2><button class="b2" data-c="' + this.h(() => this.setState({ verFijo: !st.verFijo })) + '">+ Añadir</button></div><span class="sub">Alquiler, luz, agua, internet… Se suman cada mes.</span>'
      + (st.verFijo ? '<div class="form"><label class="lab w2">Concepto<input class="inp" placeholder="Ej.: alquiler" value="' + esc(st.xConcepto) + '" data-in="' + this.h((e) => { this.U.xConcepto = e.target.value; }) + '"></label><label class="lab">Importe (€)<input class="inp" inputmode="decimal" value="' + esc(st.xImporte) + '" data-in="' + this.h((e) => { this.U.xImporte = e.target.value; }) + '"></label>'
        + sel('Quién paga', 'xPago', st.xPago, [['J', 'A medias'], ['S', 'Samuel'], ['P', 'Patricia']], this) + '<button class="b1" data-c="' + this.h(() => this.anadirFijo()) + '">Añadir</button></div>' : '')
      + d.fijosLista.map((f) => '<div class="entre"><span>' + esc(f.n) + ' <small class="sub">· ' + f.pago + '</small></span><span class="fila nw"><b>' + f.importe + '</b><button class="b3 gris" aria-label="Quitar" data-c="' + this.h(f.quitar) + '">×</button></span></div>').join('') + '</div>';
    s += '<div class="card" style="background:var(--soft)"><h2>Cierre de mes, al estilo kakebo</h2><span>· ¿Cuánto pensábamos gastar y cuánto hemos gastado?</span><span>· ¿Qué gasto nos ha compensado de verdad?</span><span>· ¿Qué cambiamos el mes que viene?</span><small class="sub">Diez minutos juntos, sin reproches.</small></div></div></div>';
    if (st.verTicket) s += '<div class="velo" data-c="' + this.h(() => this.setState({ verTicket: '' })) + '"><img alt="Ticket" src="' + Fotos.url(st.verTicket) + '"><span>Toca para cerrar</span></div>';
    return s;
  },
  async subirTicket(e) {
    const f = e.target.files && e.target.files[0];
    if (!f) return;
    this.setState({ gTicketCargando: true });
    try { const id = await Fotos.subir(f, 'ticket'); this.setState({ gTicket: id, gTicketCargando: false }); } catch (err) { this.setState({ gTicketCargando: false, aviso: 'No se ha podido subir la foto. Prueba otra vez.', deshacible: false }); }
  },
  apuntarGasto() {
    const st = this.full(), imp = Math.round(Number(String(st.gImporte).replace(',', '.')) * 100) / 100, c = (st.gConcepto || '').trim();
    if (!c || !(imp > 0)) return this.info('Escribe el concepto y el importe.');
    const fecha = st.mesDinero === hoyReal().slice(0, 7) ? hoyReal() : st.mesDinero + '-01';
    this.guardar({ gastos: st.gastos.concat([{ id: nid(), fecha: fecha, concepto: c, importe: imp, cat: st.gCat, pago: st.gPago, ticket: st.gTicket || '' }]), gConcepto: '', gImporte: '', gTicket: '' }, 'Apuntado: ' + c + ', ' + new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR' }).format(imp) + '. El total se ha actualizado.');
  },
  anadirFijo() {
    const st = this.full(), imp = Math.round(Number(String(st.xImporte).replace(',', '.')) * 100) / 100, c = (st.xConcepto || '').trim();
    if (!c || !(imp > 0)) return this.info('Escribe el concepto y el importe.');
    this.guardar({ fijos: st.fijos.concat([{ id: nid(), n: c, importe: imp, pago: st.xPago }]), xConcepto: '', xImporte: '', verFijo: false }, 'Gasto fijo «' + c + '» añadido.');
  },
  analisis(st, per) {
    // Junta todo lo que se ha hecho en el periodo: tareas del cuadrante (por fecha) y las de cada cierto tiempo (por el bote de puntos).
    const hoy = hoyReal(), lunH = this.lunes(hoy), finSem = this.mas(lunH, 6), ayer = this.mas(hoy, -1);
    const desde = per === 'semana' ? lunH : this.mas(lunH, per === '3m' ? -84 : -21);
    const mesC = (d) => new Intl.DateTimeFormat('es-ES', { month: 'short', timeZone: 'UTC' }).format(this.d(d)).replace('.', '');
    const cubos = [];
    if (per === 'semana') for (let i = 0; i < 7; i++) { const d = this.mas(lunH, i); cubos.push({ desde: d, hasta: d, et: DIAS[i].slice(0, 3), largo: DIAS[i] + ' ' + this.d(d).getUTCDate(), actual: d === hoy, S: 0, P: 0, J: 0 }); }
    else for (let d = desde; d <= finSem; d = this.mas(d, 7)) cubos.push({ desde: d, hasta: this.mas(d, 6), et: this.d(d).getUTCDate() + ' ' + mesC(d), largo: 'Semana del ' + this.d(d).getUTCDate() + ' ' + mesC(d), actual: d === lunH, S: 0, P: 0, J: 0 });
    // Desde cuándo hay datos: así no cuentan como «sin hacer» los días antes de usar la app.
    let inicio = hoy;
    Object.keys(st.hechas || {}).forEach((k) => { const f = k.slice(0, 10); if (/^\d{4}-\d\d-\d\d$/.test(f) && f < inicio) inicio = f; });
    Object.keys(st.puntos || {}).forEach((k) => { const e = st.puntos[k]; if (e && e.f && e.f < inicio) inicio = e.f; });
    const hechos = [], plan = { tot: 0, ok: 0, dow: [0, 1, 2, 3, 4, 5, 6].map(() => ({ tot: 0, ok: 0 })) };
    for (let d = desde; d <= finSem; d = this.mas(d, 1)) {
      this.del(st, d).forEach((x) => {
        const ok = this.hechaYa(st, x);
        if (ok) { const e = (st.puntos || {})['h|' + x.key]; hechos.push({ f: d, q: (e && e.q) || x.quien, n: x.n, m: x.min, a: x.area || 'Una vez', por: e && e.por }); }
        if (d >= inicio && d <= ayer && !(st.treguas || {})[x.quien + '|' + d]) { const w = plan.dow[this.dow(d)]; plan.tot++; w.tot++; if (ok) { plan.ok++; w.ok++; } }
      });
    }
    let puntos = 0;
    Object.keys(st.puntos || {}).forEach((k) => {
      const e = st.puntos[k];
      if (!e || !e.f || e.f < desde || e.f > finSem) return;
      puntos += e.p || 0;
      if (k.slice(0, 2) !== 'c|') return;
      const idp = k.split('|')[1].split('.'), p = st.periodicas.find((x) => String(x.id) === idp[0]), parte = p && p.partes && idp[1] !== undefined ? p.partes[Number(idp[1])] : null;
      hechos.push({ f: e.f, q: e.q, n: e.n, m: e.m || (parte ? parte.min : p ? p.min : (e.p || 1) * 5), a: e.a || (p && p.tipo === 'invisible' ? 'Invisibles' : 'Cuidado de la casa'), por: e.por });
    });
    hechos.sort((a, b) => (a.f < b.f ? 1 : a.f > b.f ? -1 : 0));
    const tot = { S: 0, P: 0, J: 0 }, areas = {};
    hechos.forEach((h) => {
      const q = h.q === 'S' || h.q === 'P' ? h.q : 'J';
      tot[q] += h.m;
      const c = cubos.find((c) => h.f >= c.desde && h.f <= c.hasta); if (c) c[q] += h.m;
      const a = areas[h.a] || (areas[h.a] = { n: h.a, S: 0, P: 0, J: 0, veces: 0 }); a[q] += h.m; a.veces++;
    });
    const total = tot.S + tot.P + tot.J, partS = tot.S + tot.J / 2, partP = tot.P + tot.J / 2;
    const pctS = total ? Math.round(partS / total * 100) : 50, pctP = 100 - pctS;
    const cS = this.cargaSemana(st, hoy, 'S'), cP = this.cargaSemana(st, hoy, 'P'), planS = cS + cP ? Math.round(cS / (cS + cP) * 100) : 50;
    // Lo de cada cierto tiempo que va con retraso
    const dd = (s) => Math.round((this.d(hoy).getTime() - this.d(s).getTime()) / 864e5);
    const atrasadas = st.periodicas.filter((p) => (p.partes ? p.partes.map((y) => y.ultima) : [p.ultima]).some((u) => u && dd(u) > p.cada)).map((p) => p.n);
    // Tiempo propio reservado esta semana
    const descanso = { S: 0, P: 0 };
    for (let i = 0; i < 7; i++) this.espDel(st, this.mas(lunH, i)).forEach((e) => { if (descanso[e.quien] !== undefined) descanso[e.quien] += this.minEsp(e); });
    const manos = hechos.filter((h) => h.por).length;
    // Semáforos
    const semaforos = [];
    const dif = Math.abs(pctS - 50);
    semaforos.push(total < 90 ? { t: 'Reparto', estado: 'gris', etiqueta: 'Aún pocos datos', texto: 'Se verá en cuanto marquen unas cuantas tareas como hechas.' }
      : dif <= 10 ? { t: 'Reparto', estado: 'bien', etiqueta: 'Equilibrado', texto: 'Samuel ' + pctS + ' % · Patricia ' + pctP + ' % de lo hecho.' }
      : dif <= 20 ? { t: 'Reparto', estado: 'ojo', etiqueta: 'Algo desnivelado', texto: 'Samuel ' + pctS + ' % · Patricia ' + pctP + ' % de lo hecho.' }
      : { t: 'Reparto', estado: 'hablar', etiqueta: 'Conviene hablarlo', texto: 'Samuel ' + pctS + ' % · Patricia ' + pctP + ' % de lo hecho.' });
    const ratio = plan.tot ? plan.ok / plan.tot : 0, pctOk = Math.round(ratio * 100);
    semaforos.push(!plan.tot ? { t: 'Al día', estado: 'gris', etiqueta: 'Aún pocos datos', texto: 'Cuenta a partir de mañana, con los días ya pasados.' }
      : ratio >= 0.8 ? { t: 'Al día', estado: 'bien', etiqueta: 'Vamos al día', texto: 'Se ha hecho el ' + pctOk + ' % de lo planeado.' }
      : ratio >= 0.6 ? { t: 'Al día', estado: 'ojo', etiqueta: 'Se quedan cosas', texto: 'Se ha hecho el ' + pctOk + ' % de lo planeado.' }
      : { t: 'Al día', estado: 'hablar', etiqueta: 'El plan pide mucho', texto: 'Se ha hecho el ' + pctOk + ' % de lo planeado.' });
    semaforos.push(!atrasadas.length ? { t: 'Cada cierto tiempo', estado: 'bien', etiqueta: 'Todo a tiempo', texto: 'Invisibles y cuidado de la casa, al día.' }
      : atrasadas.length <= 2 ? { t: 'Cada cierto tiempo', estado: 'ojo', etiqueta: atrasadas.length === 1 ? 'Una con retraso' : 'Dos con retraso', texto: atrasadas.map((x) => '«' + x + '»').join(' y ') + '.' }
      : { t: 'Cada cierto tiempo', estado: 'hablar', etiqueta: atrasadas.length + ' con retraso', texto: 'Échenles un vistazo en «Casa».' });
    const conRato = ['S', 'P'].filter((q) => descanso[q] >= 60);
    semaforos.push(conRato.length === 2 ? { t: 'Tiempo propio', estado: 'bien', etiqueta: 'Los dos tienen su rato', texto: 'Samuel ' + this.hmS(descanso.S) + ' · Patricia ' + this.hmS(descanso.P) + ' esta semana.' }
      : { t: 'Tiempo propio', estado: 'ojo', etiqueta: conRato.length ? 'Falta el rato de ' + NOM[conRato[0] === 'S' ? 'P' : 'S'] : 'Sin rato reservado', texto: 'Una hora a la semana para cada uno, como mínimo.' });
    // Consejos
    const consejos = [];
    const DSP = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábados', 'domingos'];
    if (total < 90) consejos.push({ i: '🌱', t: 'Aún hay pocos datos. Cuantas más tareas marquen como hechas, mejor se verá cómo va la casa.' });
    else if (dif > 10) consejos.push({ i: '⚖️', t: 'En este periodo, ' + NOM[pctS > 50 ? 'S' : 'P'] + ' ha sostenido más (' + Math.max(pctS, pctP) + ' %). A veces es algo puntual: trabajo, cansancio. Si se alarga, una propuesta de cambio o el reparto al azar ayudan a equilibrar.' });
    if (total >= 90 && Math.abs(planS - pctS) >= 15) consejos.push({ i: '🧭', t: 'Lo planeado (Samuel ' + planS + ' %) y lo hecho (Samuel ' + pctS + ' %) no coinciden del todo. Puede que uno esté cubriendo tareas del otro: si es así, quizá toca ajustar el plan.' });
    if (plan.tot && ratio < 0.8) consejos.push({ i: '🪶', t: 'Hay tareas que se quedan sin marcar. Puede que el plan pida demasiado o que se olvide marcarlas: prueben a espaciar alguna (cada dos semanas) o a quitar lo que no haga falta.' });
    const peor = plan.dow.map((w, i) => ({ i: i, r: w.tot >= 3 ? w.ok / w.tot : 1 })).sort((a, b) => a.r - b.r)[0];
    if (peor && peor.r < 0.7) consejos.push({ i: '📅', t: 'Los ' + DSP[peor.i] + ' cuestan más (se hace el ' + Math.round(peor.r * 100) + ' %). ¿Pasar algo de ese día a otro más tranquilo?' });
    const fija = Object.keys(areas).map((k) => areas[k]).filter((a) => a.veces >= 4).map((a) => { const sp = a.S + a.P; return { n: a.n, q: a.S >= a.P ? 'S' : 'P', r: sp ? Math.max(a.S, a.P) / sp : 0 }; }).filter((a) => a.r >= 0.85).sort((a, b) => b.r - a.r)[0];
    if (fija) consejos.push({ i: '🔁', t: '«' + fija.n + '» ha recaído casi siempre en ' + NOM[fija.q] + '. Si les apetece, alternen alguna semana: así los dos saben hacerlo y no pesa siempre en la misma persona.' });
    if (atrasadas.length) consejos.push({ i: '⏰', t: (atrasadas.length === 1 ? '«' + atrasadas[0] + '» lleva' : 'Hay ' + atrasadas.length + ' tareas de cada cierto tiempo que llevan') + ' unos días de retraso. Un rato juntos el fin de semana y quedan al día.' });
    if (conRato.length < 2) consejos.push({ i: '☕', t: 'Descansar también es cuidar la casa. Reserven un rato para cada uno desde «Hoy» → «Reservar mi tiempo».' });
    if (manos) consejos.push({ i: '♥', t: 'Se han echado una mano ' + manos + (manos === 1 ? ' vez' : ' veces') + ' en este periodo. Eso también cuenta.' });
    if (!consejos.length || semaforos.every((x) => x.estado === 'bien')) consejos.unshift({ i: '✨', t: 'Todo va bien encaminado. Si les apetece, celébrenlo con algo del bote de puntos.' });
    const rango = per === 'semana' ? 'Esta semana, del ' + this.d(lunH).getUTCDate() + ' al ' + this.d(finSem).getUTCDate() + ' de ' + new Intl.DateTimeFormat('es-ES', { month: 'long', timeZone: 'UTC' }).format(this.d(finSem))
      : 'Del ' + this.d(desde).getUTCDate() + ' ' + mesC(desde) + ' al ' + this.d(finSem).getUTCDate() + ' ' + mesC(finSem);
    return { cubos, hechos, tot, total, pctS, pctP, planS, areas: Object.keys(areas).map((k) => areas[k]).sort((a, b) => (b.S + b.P + b.J) - (a.S + a.P + a.J)), plan, semaforos, consejos: consejos.slice(0, 4), manos, puntos, rango, atrasadas };
  },
  hmS(m) { m = Math.round(m); return m >= 60 ? Math.floor(m / 60) + ' h' + (m % 60 ? ' ' + pad(m % 60) : '') : m + ' min'; },
  graficaSemanas(A, sel) {
    // Barras agrupadas por persona. Una sola escala, marcas finas con la punta redondeada y un hueco de 2 px entre barras.
    const W = window.innerWidth < 720 ? Math.max(290, window.innerWidth - 60) : 640, H = W < 500 ? 200 : 230, iz = 44, ab = 30, ar = 14, n = A.cubos.length;
    const series = ['S', 'P'].concat(A.tot.J ? ['J'] : []);
    const maxV = Math.max(30, ...A.cubos.map((c) => Math.max(c.S, c.P, c.J)));
    const paso = maxV <= 120 ? 30 : maxV <= 300 ? 60 : maxV <= 720 ? 120 : 240, tope = Math.ceil(maxV / paso) * paso;
    const y = (v) => ar + (H - ab - ar) * (1 - v / tope), anchoG = (W - iz - 6) / n;
    const bw = Math.max(4, Math.min(16, (anchoG * 0.72 - (series.length - 1) * 2) / series.length));
    const barra = (x, v, col) => { if (!v) return ''; const y0 = H - ab, yt = y(v), r = Math.min(4, bw / 2, y0 - yt); return '<path fill="' + col + '" d="M' + x + ' ' + y0 + 'V' + (yt + r) + 'Q' + x + ' ' + yt + ' ' + (x + r) + ' ' + yt + 'H' + (x + bw - r) + 'Q' + (x + bw) + ' ' + yt + ' ' + (x + bw) + ' ' + (yt + r) + 'V' + y0 + 'Z"></path>'; };
    let g = '';
    for (let v = 0; v <= tope; v += paso) g += '<line x1="' + iz + '" x2="' + W + '" y1="' + y(v) + '" y2="' + y(v) + '" stroke="' + (v ? '#e8ecf3' : '#c9d1de') + '" stroke-dasharray="' + (v ? '3 4' : '') + '"></line><text x="' + (iz - 8) + '" y="' + (y(v) + 4) + '" text-anchor="end" font-size="11" fill="#4a5468">' + (v ? this.hmS(v) : '0') + '</text>';
    const saltar = Math.max(1, Math.ceil(n / Math.floor((W - iz) / 46)));
    A.cubos.forEach((c, i) => {
      const x0 = iz + i * anchoG, grupo = series.length * bw + (series.length - 1) * 2, xs = x0 + (anchoG - grupo) / 2, elegido = i === sel;
      g += '<g class="gr-g" data-cubo="' + i + '">' + (elegido ? '<rect x="' + (x0 + 2) + '" y="' + (ar - 6) + '" width="' + (anchoG - 4) + '" height="' + (H - ab - ar + 6) + '" rx="8" fill="#eef2f8"></rect>' : '')
        + series.map((q, j) => barra(xs + j * (bw + 2), c[q], COL[q][1])).join('')
        + ((i % saltar === 0 || elegido) ? '<text x="' + (x0 + anchoG / 2) + '" y="' + (H - 10) + '" text-anchor="middle" font-size="11" font-weight="' + (c.actual || elegido ? 800 : 600) + '" fill="' + (elegido ? '#1c2433' : '#4a5468') + '">' + esc(c.et) + '</text>' : '')
        + '<rect x="' + x0 + '" y="0" width="' + anchoG + '" height="' + H + '" fill="transparent"><title>' + esc(c.largo) + ': ' + series.map((q) => NOM[q] + ' ' + this.hmS(c[q])).join(', ') + '</title></rect></g>';
    });
    return '<svg class="grafica" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Minutos hechos por cada uno: ' + esc(A.cubos.map((c) => c.largo + ', ' + series.map((q) => NOM[q] + ' ' + this.hmS(c[q])).join(', ')).join('; ')) + '">' + g + '</svg>';
  },
  vVamos(v) {
    const st = v.st, per = st.vamosPer || '4s', A = this.analisis(st, per);
    const sel = st.vamosSel != null && st.vamosSel < A.cubos.length ? st.vamosSel : A.cubos.length - 1 - (per === 'semana' ? 6 - this.dow(hoyReal()) : 0);
    const series = ['S', 'P'].concat(A.tot.J ? ['J'] : []);
    const leyenda = '<div class="leyenda">' + series.map((q) => '<span><i style="background:' + COL[q][1] + '"></i>' + NOM[q] + '</span>').join('') + '</div>';
    let s = '<div class="cab2"><div class="seg seg-per" role="group" aria-label="Periodo">' + [['semana', 'Esta semana'], ['4s', '4 semanas'], ['3m', '3 meses']].map((x) => '<button aria-pressed="' + (per === x[0]) + '" data-c="' + this.h(() => this.setState({ vamosPer: x[0], vamosSel: null, vamosN: 30 })) + '">' + x[1] + '</button>').join('') + '</div><span class="sub">' + esc(A.rango) + '</span></div>';
    s += '<div class="g4 semaforos">' + A.semaforos.map((x) => '<div class="card sema ' + x.estado + '"><div class="entre"><small class="eti">' + esc(x.t) + '</small><span class="luces" aria-hidden="true"><i class="r"></i><i class="a"></i><i class="v"></i></span></div><b>' + esc(x.etiqueta) + '</b><span class="sub">' + esc(x.texto) + '</span></div>').join('') + '</div>';
    s += '<div class="g4"><div class="card kpi"><small class="sub">Hecho entre los dos</small><b>' + this.hmS(A.total) + '</b><small class="sub">' + A.hechos.length + (A.hechos.length === 1 ? ' tarea' : ' tareas') + '</small></div>'
      + '<div class="card kpi"><small class="sub">Lo planeado esta semana</small><b class="medio">Samuel ' + A.planS + ' % · Patricia ' + (100 - A.planS) + ' %</b><small class="sub">invisibles incluidas</small></div>'
      + '<div class="card kpi"><small class="sub">Manos echadas</small><b>' + A.manos + '</b><small class="sub">tareas hechas por el otro</small></div>'
      + '<div class="card kpi"><small class="sub">Puntos al bote</small><b>' + A.puntos + '</b><small class="sub">en este periodo</small></div></div>';
    // Quién ha hecho cuánto
    const pct = (m) => (A.total ? m / A.total * 100 : 0);
    s += '<div class="card"><h2>Quién ha hecho cuánto</h2>' + (A.total ? '<div class="barra100" role="img" aria-label="Samuel ' + this.hmS(A.tot.S) + ', juntos ' + this.hmS(A.tot.J) + ', Patricia ' + this.hmS(A.tot.P) + '">' + ['S', 'J', 'P'].filter((q) => A.tot[q]).map((q) => '<i style="flex-basis:' + pct(A.tot[q]) + '%;background:' + COL[q][1] + '"></i>').join('') + '</div>'
      + '<div class="fila reparto-et">' + ['S', 'J', 'P'].filter((q) => A.tot[q] || q !== 'J').map((q) => '<span><i style="background:' + COL[q][1] + '"></i><b>' + NOM[q] + '</b> ' + this.hmS(A.tot[q]) + (q !== 'J' ? ' · ' + Math.round(pct(A.tot[q])) + ' %' : '') + '</span>').join('') + '</div>'
      + '<p class="sub">Lo hecho juntos cuenta a medias para el reparto.</p>' : '<p class="sub">Todavía no hay tareas marcadas como hechas en este periodo.</p>') + '</div>';
    // Tendencia
    const c = A.cubos[sel];
    s += '<div class="card"><div class="entre"><h2>' + (per === 'semana' ? 'Día a día' : 'Semana a semana') + '</h2><button class="b3" data-c="' + this.h(() => this.setState({ vamosTabla: !st.vamosTabla })) + '">' + (st.vamosTabla ? 'Ver gráfica' : 'Ver en tabla') + '</button></div>' + leyenda;
    if (st.vamosTabla) s += '<div class="tabla-caja"><table class="tabla"><thead><tr><th>' + (per === 'semana' ? 'Día' : 'Semana') + '</th>' + series.map((q) => '<th>' + NOM[q] + '</th>').join('') + '</tr></thead><tbody>' + A.cubos.map((x) => '<tr><td>' + esc(x.largo) + '</td>' + series.map((q) => '<td>' + this.hmS(x[q]) + '</td>').join('') + '</tr>').join('') + '</tbody></table></div>';
    else s += '<div class="grafica-caja" data-c="' + this.h((e) => { const g = e.target.closest('[data-cubo]'); if (g) this.setState({ vamosSel: Number(g.getAttribute('data-cubo')) }); }) + '">' + this.graficaSemanas(A, sel) + '</div>'
      + (c ? '<p class="detalle-cubo"><b>' + esc(c.largo) + ':</b> ' + series.map((q) => '<span style="white-space:nowrap"><i style="background:' + COL[q][1] + '"></i>' + NOM[q] + ' ' + this.hmS(c[q]) + '</span>').join(' ') + '</p>' : '') + '<p class="sub">Toca una barra para ver el detalle.</p>';
    s += '</div>';
    // Quién se ocupa de qué
    s += '<div class="g2"><div class="card"><h2>Quién se ocupa de qué</h2>' + leyenda + (A.areas.length ? A.areas.slice(0, 9).map((a) => {
      const t = a.S + a.P + a.J, ps = ['S', 'J', 'P'].filter((q) => a[q]);
      return '<div class="area"><div class="entre"><b>' + esc(a.n) + '</b><span class="sub">' + this.hmS(t) + ' · ' + a.veces + (a.veces === 1 ? ' vez' : ' veces') + '</span></div><div class="barra100 fina">' + ps.map((q) => '<i style="flex-basis:' + (a[q] / t * 100) + '%;background:' + COL[q][1] + '"></i>').join('') + '</div><small class="sub">' + ps.map((q) => NOM[q] + ' ' + Math.round(a[q] / t * 100) + ' %').join(' · ') + '</small></div>';
    }).join('') : '<p class="sub">Aparecerá en cuanto haya tareas hechas.</p>') + '</div>';
    // Día de la semana
    s += '<div class="card"><h2>Cómo va cada día</h2><p class="sub">Qué parte de lo planeado se hace cada día de la semana.</p><div class="dias7">' + A.plan.dow.map((w, i) => { const r = w.tot ? w.ok / w.tot : null; return '<div class="d7" title="' + DIAS[i] + ': ' + (r === null ? 'sin datos' : w.ok + ' de ' + w.tot) + '"><span class="d7-barra"><i style="height:' + (r === null ? 0 : Math.max(4, r * 100)) + '%;opacity:' + (r === null ? 0 : 0.35 + r * 0.65) + '"></i></span><b>' + (r === null ? '–' : Math.round(r * 100) + ' %') + '</b><small>' + DIAS[i].slice(0, 3) + '</small></div>'; }).join('') + '</div>'
      + (A.plan.tot ? '<p class="sub">' + A.plan.ok + ' de ' + A.plan.tot + ' tareas planeadas hechas (sin contar los días de tregua).</p>' : '<p class="sub">Se rellena con los días que ya han pasado.</p>') + '</div></div>';
    // Consejos
    s += '<div class="card"><h2>Para acompañarnos</h2><div class="consejos-v">' + A.consejos.map((x) => '<div class="consejo-v"><span aria-hidden="true">' + x.i + '</span><p>' + esc(x.t) + '</p></div>').join('') + '</div></div>';
    // Registro
    const f = st.vamosFiltro || 'T', lista = A.hechos.filter((h) => f === 'T' || (f === 'J' ? h.q !== 'S' && h.q !== 'P' : h.q === f)), N = st.vamosN || 30;
    s += '<div class="card" id="registro-tareas"><div class="entre"><h2>Registro de lo hecho</h2><span class="sub">' + lista.length + (lista.length === 1 ? ' tarea' : ' tareas') + '</span></div>'
      + '<div class="seg" role="group" aria-label="Quién">' + [['T', 'Todo'], ['S', 'Samuel'], ['P', 'Patricia'], ['J', 'Juntos']].map((x) => '<button aria-pressed="' + (f === x[0]) + '" data-c="' + this.h(() => this.setState({ vamosFiltro: x[0], vamosN: 30 })) + '">' + x[1] + '</button>').join('') + '</div>';
    if (!lista.length) s += '<p class="sub">Aún no hay nada hecho en este periodo.</p>';
    let ultimaF = '';
    lista.slice(0, N).forEach((h) => {
      if (h.f !== ultimaF) { ultimaF = h.f; const nd = this.nombreDia(h.f); const nd2 = nd + ' de ' + new Intl.DateTimeFormat('es-ES', { month: 'long', timeZone: 'UTC' }).format(this.d(h.f)); s += '<small class="eti reg-dia">' + (h.f === hoyReal() ? 'Hoy, ' + nd2 : h.f === this.mas(hoyReal(), -1) ? 'Ayer, ' + nd2 : nd2.charAt(0).toUpperCase() + nd2.slice(1)) + '</small>'; }
      const q = h.q === 'S' || h.q === 'P' ? h.q : 'J';
      s += '<div class="reg-fila"><i style="background:' + COL[q][1] + '" aria-hidden="true"></i><span class="flex1"><b>' + esc(h.n) + '</b><small class="sub">' + NOM[q] + ' · ' + esc(h.a) + (h.por ? ' · una mano a ' + NOM[h.por] + ' ♥' : '') + '</small></span><span class="sub fuerte">' + this.hmS(h.m) + '</span></div>';
    });
    if (lista.length > N) s += '<button class="b2" style="align-self:center" data-c="' + this.h(() => this.setState({ vamosN: N + 30 })) + '">Ver más (' + (lista.length - N) + ')</button>';
    s += '</div>';
    return s;
  },
  vNosotros(v) {
    const st = v.st, papel = v.PAP[st.notaPapel][1], letra = v.LET[st.notaLetra];
    const b = v.bote;
    let s = '<div class="card bote"><div class="entre"><span><small class="eti">PUNTOS EN FAMILIA</small><h2>El bote de los dos</h2></span><span class="bote-num">' + b.total + '<small> puntos</small></span></div>'
      + '<p class="sub">Cada tarea hecha suma puntos al bote común: 1 punto por cada 5 minutos. A ratitos también cuenta, paso a paso. Cuando junten bastantes, los cambian por un plan juntos.</p>'
      + '<div class="barra grande"><div style="width:' + b.pct + ';background:#be185d"></div></div><span class="fuerte">' + esc(b.siguiente) + ' · Esta semana: +' + b.semana + '</span>'
      + '<div class="g3">' + b.premios.map((x) => '<div class="premio' + (x.puede ? ' listo' : '') + '"><b>' + esc(x.n) + '</b><span class="sub">' + x.p + ' puntos' + (x.puede ? '' : ' · faltan ' + x.falta) + '</span><div class="fila nw"><button class="b1 peq"' + (x.puede ? '' : ' disabled') + ' data-c="' + this.h(x.canjear) + '">Canjear</button><button class="b3 gris" aria-label="Quitar premio" data-c="' + this.h(x.quitar) + '">×</button></div></div>').join('') + '</div>'
      + (st.verPremio ? '<div class="form"><label class="lab w2">Premio nuevo<input class="inp" placeholder="Ej.: tarde de playa" value="' + esc(st.rNombre || '') + '" data-in="' + this.h((e) => { this.U.rNombre = e.target.value; }) + '"></label><label class="lab">Puntos<input class="inp" inputmode="numeric" value="' + esc(st.rPuntos || '') + '" data-in="' + this.h((e) => { this.U.rPuntos = e.target.value; }) + '"></label><button class="b1" data-c="' + this.h(() => this.anadirPremio()) + '">Añadir</button></div>' : '<button class="b2" style="align-self:flex-start" data-c="' + this.h(() => this.setState({ verPremio: true })) + '">+ Añadir premio</button>')
      + (b.ultimos.length ? '<div class="ultimos"><small class="eti">ÚLTIMOS PUNTOS</small>' + b.ultimos.map((x) => '<span class="entre"><span>' + esc(x.texto) + ' <small style="color:' + x.color + '">' + x.quien + '</small></span><b>+' + x.p + '</b></span>').join('') + '</div>' : '')
      + (b.canjes.length ? '<div class="ultimos"><small class="eti">CANJEADO</small>' + b.canjes.map((c) => '<span class="entre"><span>' + esc(c.texto) + '</span><b>−' + c.p + '</b></span>').join('') + '</div>' : '')
      + '</div>';
    const pp = v.props;
    s += '<div class="card prop-card" id="propuestas"><small class="eti">PROPUESTAS</small><h2>Lo que nos proponemos</h2><p class="sub">Para cambiar algo del plan que afecta a los dos. Nada cambia hasta que el otro dice que sí.</p>'
      + pp.paraMi.map((x) => '<div class="propuesta para"><b style="color:' + x.color + '">' + x.de + ' te propone</b><span>' + esc(x.texto) + '</span><small class="sub">' + x.fecha + '</small><div class="fila"><button class="b1 peq" data-c="' + this.h(x.aceptar) + '">Me parece bien</button><button class="b2 peq" data-c="' + this.h(x.rechazar) + '">Mejor no, lo hablamos</button></div></div>').join('')
      + pp.mias.map((x) => '<div class="propuesta"><b>Tu propuesta · esperando respuesta</b><span>' + esc(x.texto) + '</span><small class="sub">' + x.fecha + '</small><button class="b3 gris" style="align-self:flex-start" data-c="' + this.h(x.retirar) + '">Retirarla</button></div>').join('')
      + (!pp.paraMi.length && !pp.mias.length ? '<span class="sub">No hay propuestas pendientes.</span>' : '')
      + '<div class="form"><label class="lab w2">Proponer algo<input class="inp" placeholder="Ej.: ¿cenamos antes entre semana?" value="' + esc(st.propTexto || '') + '" data-in="' + this.h((e) => { this.U.propTexto = e.target.value; }) + '"></label><button class="b1" data-c="' + this.h(() => this.proponerLibre()) + '">Proponer</button></div>'
      + (pp.historial.length ? '<div class="ultimos"><small class="eti">YA RESPONDIDAS</small>' + pp.historial.map((x) => '<span><b style="color:' + x.color + '">' + x.de + '</b> · ' + esc(x.texto) + ' <small class="sub">· ' + (x.estado === 'aceptada' ? 'aceptada' : 'mejor no') + '</small></span>').join('') + '</div>' : '') + '</div>';
    const cb = v.cambios;
    s += '<div class="card" id="buzon"><div class="entre"><span><small class="eti">BUZÓN DE CAMBIOS</small><h2>Lo que ha ido cambiando en la app</h2></span>' + (cb.nuevos ? '<button class="b2 peq" data-c="' + this.h(cb.visto) + '">Marcar como visto</button>' : '') + '</div>'
      + '<p class="sub">Cada cambio queda aquí 30 días, con quién lo hizo. Lo nuevo de ' + cb.de + ' sale resaltado.</p>'
      + (cb.lista.length ? '<div class="registro">' + cb.lista.map((r) => '<div class="reg' + (r.nuevo ? ' nuevo' : '') + '"><b style="color:' + r.color + '">' + r.quien + '</b><span>' + esc(r.texto) + '</span><small class="sub">' + r.fecha + '</small></div>').join('') + '</div>' : '<span class="sub">Todavía no hay cambios.</span>') + '</div>';
    s += '<div class="g2"><div class="col"><div class="card"><h2>Una nota para ' + v.otroNombre + '</h2>'
      + '<div class="papel" style="background:' + papel + '"><span id="nota-vista" style="font-family:' + letra + '">' + esc(st.notaTexto || 'Gracias por cuidar tanto la casa esta semana.') + '</span><span style="font-family:' + letra + ';font-size:19px;color:#4a5468">' + v.yoNombre + ' · para ' + v.otroNombre + '</span></div>'
      + '<div class="fila">' + ['Gracias por lo de hoy', 'Hoy descansas tú, yo me encargo', '¿Cena fuera este finde?'].map((x) => '<button class="b3 gris" data-c="' + this.h(() => this.setState({ notaTexto: x + '.', notaEnviada: false })) + '">' + x + '</button>').join('') + '</div>'
      + '<label class="lab">Escribe lo que quieras<textarea class="inp area" maxlength="300" data-in="' + this.h((e) => { this.U.notaTexto = e.target.value; this.U.notaEnviada = false; const el = document.getElementById('nota-vista'); if (el) el.textContent = e.target.value || 'Gracias por cuidar tanto la casa esta semana.'; }) + '">' + esc(st.notaTexto) + '</textarea></label>'
      + '<div class="fila"><span class="sub fuerte">Papel</span>' + v.PAP.map((p, i) => '<button class="color" aria-label="Papel ' + p[0] + '" aria-pressed="' + (st.notaPapel === i) + '" style="background:' + p[1] + '" data-c="' + this.h(() => this.setState({ notaPapel: i })) + '"></button>').join('')
      + '<span class="sub fuerte">Letra</span>' + v.LET.map((f, i) => '<button class="letra" aria-pressed="' + (st.notaLetra === i) + '" style="font-family:' + f + '" data-c="' + this.h(() => this.setState({ notaLetra: i })) + '">Aa</button>').join('') + '</div>'
      + '<button class="b1 rosa" data-c="' + this.h(() => { const tx = (this.U.notaTexto || '').trim() || 'Gracias por cuidar tanto la casa esta semana.'; this.mandarNota(tx); this.setState({ notaEnviada: true, notaTexto: '', aviso: 'Nota enviada a ' + v.otroNombre + '. Le aparecerá al abrir la app.', deshacible: false }); }) + '">' + (st.notaEnviada ? 'Nota enviada a ' + v.otroNombre + ' ♥' : 'Enviar a ' + v.otroNombre + ' ♥') + '</button></div>';
    s += '<div class="card"><h2>Notas que te han dejado</h2>' + (v.misNotas.length ? v.misNotas.map((n) => '<button class="notamini" style="background:' + n.papel + '" data-c="' + this.h(n.abrir) + '"><span style="font-family:' + n.letra + '">' + esc(n.texto) + '</span><small class="sub">' + n.de + ' · ' + n.fecha + (n.leida ? '' : ' · nueva') + '</small></button>').join('') : '<span class="sub">Aún no te han dejado ninguna. Cuando llegue, la verás aquí y en Hoy.</span>') + '</div></div>';
    s += '<div class="col"><div class="card"><h2>Cómo nos organizamos</h2>' + v.consejos.map((c) => '<div class="cons"><b>' + c.titulo + '</b><br><span>' + c.texto + '</span></div>').join('') + '<small class="sub">Fuentes: «Guía práctica de corresponsabilidad familiar» del Govern de les Illes Balears (2018) y el método Fair Play de Eve Rodsky.</small></div>'
      + '<div class="card" style="background:#eaf6ef"><h2 style="color:#1d5c3c">Tiempo para cada uno</h2><span>Esta semana: Samuel ' + v.propioS + ' · Patricia ' + v.propioP + '. Al repartir tareas, este tiempo no se toca.</span>' + v.espaciosSemana.map((e) => '<span class="fuerte" style="color:' + e.color + '">' + esc(e.texto) + '</span>').join('') + '<button class="b2 verde ancho" data-c="' + this.h(() => { this.setState({ pantalla: 'hoy', verEspacio: true, verForm: false }); window.scrollTo(0, 0); }) + '">' + icono('reloj', 18) + ' Reservar mi tiempo</button></div></div></div>';
    if (v.notaAbierta) { const n = v.notaAbierta; s += '<div class="velo" data-c="' + this.h(() => this.setState({ notaAbierta: '' })) + '"><div class="papel grande" style="background:' + v.PAP[n.papel || 0][1] + '"><span style="font-family:' + v.LET[n.letra || 0] + '">' + esc(n.texto) + '</span><span style="font-family:' + v.LET[n.letra || 0] + ';font-size:21px;color:#4a5468">' + NOM[n.de] + ' · para ' + NOM[n.para] + '</span></div><span>Toca para cerrar</span></div>'; }
    return s;
  },
  activarTregua(avisar) {
    const st = this.full(), p = this.yo, o = p === 'S' ? 'P' : 'S', ed = this.U.treguaEd, texto = (ed.texto || '').trim() || TREGUA_TEXTO;
    const tr = Object.assign({}, st.treguas || {}); tr[p + '|' + st.fecha] = true;
    const cambios = { treguas: tr };
    if (ed.recordar) { const aj = clon(st.ajustes || {}); aj.treguaTexto = Object.assign({}, aj.treguaTexto || {}); aj.treguaTexto[p] = texto; cambios.ajustes = aj; }
    if (avisar) cambios.notas = st.notas.concat([{ id: nid(), de: p, para: o, texto: texto, papel: st.notaPapel, letra: st.notaLetra, tipo: 'tregua', fecha: new Date().toISOString(), leida: false }]);
    this.U.treguaEd = null;
    this.guardar(cambios, NOM[p] + ' en tregua hoy: tus tareas quedan para cuando puedas.' + (avisar ? ' Le ha llegado tu nota a ' + NOM[o] + '.' : ''));
  },
  vTreguaEd() {
    const ed = this.U.treguaEd, o = NOM[this.yo === 'S' ? 'P' : 'S'], cerrar = () => { this.U.treguaEd = null; this.render(); };
    return '<div class="tuto-velo" data-c="' + this.h(cerrar) + '"></div><div class="tuto" role="dialog" aria-modal="true" aria-labelledby="tr-t"><div class="entre"><h2 id="tr-t">🕊 Tregua hoy</h2><button class="b3 gris" data-c="' + this.h(cerrar) + '">Cerrar</button></div>'
      + '<p class="sub">Tus tareas de hoy no pasan a ' + o + ': te esperarán los próximos días. Si quieres, le dejas una nota. Escríbela a tu manera.</p>'
      + '<label class="lab">Tu mensaje para ' + o + '<textarea class="inp area" maxlength="300" data-in="' + this.h((e) => { this.U.treguaEd.texto = e.target.value; }) + '">' + esc(ed.texto) + '</textarea></label>'
      + '<label class="fila nw fuerte"><input type="checkbox" class="chk" ' + (ed.recordar ? 'checked' : '') + ' data-ch="' + this.h(() => { this.U.treguaEd.recordar = !this.U.treguaEd.recordar; }) + '"> Guardarlo como mi mensaje de tregua</label>'
      + '<button class="b1" data-c="' + this.h(() => this.activarTregua(true)) + '">Activar tregua y avisar a ' + o + '</button>'
      + '<button class="b2" data-c="' + this.h(() => this.activarTregua(false)) + '">Activar sin avisar</button></div>';
  },
  abrirEditor(x) {
    const st = this.full(), t = x.src === 'tpl' ? st.tpl.find((z) => z.id === x.id) : st.extras.find((z) => z.id === x.id);
    if (!t) return;
    const pend = x.src === 'tpl' ? this.propPendiente(st, 'tpl', x.id) : null;
    this.U.ed = { tipo: x.src, id: x.id, fecha: x.fecha, key: x.key, n: t.n, min: String(t.min), dow: String(t.dow === undefined ? this.dow(x.fecha) : t.dow), cada: String(t.cada || 1), quien: pend && pend.de === this.yo ? pend.a : t.quien, quienOrig: t.quien, dia: x.quien, diaOrig: x.quien, area: t.area || '' };
    this.render();
  },
  abrirEditorPer(p) {
    const st = this.full(), t = st.periodicas.find((z) => z.id === p.id);
    if (!t) return;
    const pend = this.propPendiente(st, 'per', t.id);
    this.U.ed = { tipo: 'per', id: t.id, n: t.n, min: String(t.min), cada: String(t.cada), quien: pend && pend.de === this.yo ? pend.a : t.quien, quienOrig: t.quien, fija: !!t.fija, partes: !!t.partes, perTipo: t.tipo };
    this.render();
  },
  propPendiente(st, tipo, ref) { return (st.propuestas || []).filter((p) => p.tipo === tipo && p.ref === ref && p.estado === 'pendiente').slice(-1)[0] || null; },
  // Cambiar quién la hace para todas las semanas: si ya había una propuesta mía pendiente, se sustituye; si se vuelve a lo de antes, se retira.
  cambiosQuien(st, tipo, orig, nuevo, n, cuando) {
    const pend = this.propPendiente(st, tipo, orig.id), mia = pend && pend.de === this.yo, ahora = new Date().toISOString();
    let props = st.propuestas, nueva = null, retirada = false;
    if (mia && pend.a !== nuevo) { props = props.map((p) => p.id === pend.id ? Object.assign({}, p, { estado: 'retirada', respondida: ahora, avisado: true }) : p); retirada = true; }
    if (nuevo !== orig.quien && !(mia && pend.a === nuevo)) { nueva = this.nuevaPropuesta(tipo, orig.id, n, orig.quien, nuevo, cuando); props = props.concat([nueva]); }
    return { props: props, nueva: nueva, retirada: retirada };
  },
  guardarEdicion() {
    const st = this.full(), e = this.U.ed, n = (e.n || '').trim(), min = Number(e.min);
    if (!n) return this.info('Escribe el nombre de la tarea.');
    const cerrar = () => { this.U.ed = null; };
    if (e.tipo === 'tpl') {
      const orig = st.tpl.find((z) => z.id === e.id);
      if (!orig) { cerrar(); return this.render(); }
      const cambios = { tpl: st.tpl.map((t) => t.id === e.id ? Object.assign({}, t, { n: n, min: min, dow: Number(e.dow), cada: Number(e.cada), area: e.area.trim() || t.area }) : t) };
      const cq = this.cambiosQuien(st, 'tpl', orig, e.quien, n, 'los ' + DIAS[Number(e.dow)].toLowerCase() + (Number(e.dow) >= 5 ? 's' : ''));
      if (cq.props !== st.propuestas) cambios.propuestas = cq.props;
      // Solo este día: se aplica al momento, como «Pasar» o «Hacerla juntos»
      const cambiaDia = e.dia !== e.diaOrig, quienTxt = (q) => q === 'J' ? 'los dos juntos' : NOM[q];
      if (cambiaDia) { const ov = Object.assign({}, st.ov); if (e.dia === orig.quien) delete ov[e.key]; else ov[e.key] = e.dia; cambios.ov = ov; }
      const msg = [];
      if (cambiaDia) msg.push('El ' + this.nombreDia(e.fecha) + ' la hace' + (e.dia === 'J' ? 'n' : '') + ' ' + quienTxt(e.dia) + '.');
      if (cq.nueva) msg.push('Cambiar quién la hace todas las semanas es una propuesta: a ' + NOM[this.yo === 'S' ? 'P' : 'S'] + ' le llega para que diga si le parece bien.');
      else if (cq.retirada) msg.push('Propuesta retirada: todas las semanas sigue como estaba.');
      const reg = [cambiaDia ? '«' + n + '» del ' + this.nombreDia(e.fecha) + ': ahora la hace' + (e.dia === 'J' ? 'n' : '') + ' ' + quienTxt(e.dia) + '.' : '', cq.nueva ? 'Propone que «' + n + '» la haga ' + (e.quien === 'J' ? 'la pareja junta' : NOM[e.quien]) + ' todas las semanas.' : cq.retirada ? 'Ha retirado su propuesta sobre «' + n + '».' : ''].filter(Boolean).join(' ');
      cerrar(); return this.guardar(cambios, '«' + n + '» guardada. ' + (msg.join(' ') || 'Vale para todas las semanas.'), reg || undefined);
    }
    if (e.tipo === 'extra') { const ov = Object.assign({}, st.ov); delete ov['x' + e.id]; cerrar(); return this.guardar({ extras: st.extras.map((t) => t.id === e.id ? Object.assign({}, t, { n: n, min: min, quien: e.quien }) : t), ov: ov }, '«' + n + '» actualizada.'); }
    const textos = { 2: 'cada 2 días', 3: 'cada 3 días', 7: 'cada semana', 10: 'cada semana y media', 14: 'cada dos semanas', 30: 'cada mes', 90: 'cada tres meses', 180: 'cada seis meses', 365: 'cada año' };
    const origP = st.periodicas.find((z) => z.id === e.id);
    if (!origP) { cerrar(); return this.render(); }
    const cambiosP = { periodicas: st.periodicas.map((t) => t.id === e.id ? Object.assign({}, t, { n: n, min: min, cada: Number(e.cada), texto: textos[e.cada] || 'cada ' + e.cada + ' días' }) : t) };
    const cqP = origP.fija || origP.partes ? { props: st.propuestas } : this.cambiosQuien(st, 'per', origP, e.quien, n, textos[e.cada] || 'cada ' + e.cada + ' días');
    if (cqP.props !== st.propuestas) cambiosP.propuestas = cqP.props;
    cerrar(); this.guardar(cambiosP, cqP.nueva ? '«' + n + '» guardada. A ' + NOM[this.yo === 'S' ? 'P' : 'S'] + ' le llega la propuesta de cambiar quién la hace.' : cqP.retirada ? '«' + n + '» guardada. Propuesta retirada: sigue como estaba.' : '«' + n + '» actualizada.', cqP.nueva ? 'Propone que «' + n + '» la haga ' + (e.quien === 'J' ? 'la pareja junta' : NOM[e.quien]) + '.' : cqP.retirada ? 'Ha retirado su propuesta sobre «' + n + '».' : undefined);
  },
  nuevaPropuesta(tipo, ref, n, de, a, cuando) {
    const yo = this.yo, otro = yo === 'S' ? 'P' : 'S', quienTxt = (q) => q === 'J' ? 'los dos juntos' : q === yo ? 'yo' : 'tú';
    const texto = tipo === 'libre' ? n : 'Que «' + n + '» (' + cuando + ') ' + (a === 'J' ? 'la hagamos juntos' : a === yo ? 'la haga yo' + (de === 'J' ? (yo === 'P' ? ' sola' : ' solo') : ' en vez de ti') : 'la hagas tú' + (de === 'J' ? (otro === 'P' ? ' sola' : ' solo') : ' en vez de mí')) + ', todas las semanas.';
    return { id: nid(), de: yo, para: otro, tipo: tipo, ref: ref, a: a, texto: texto, fecha: new Date().toISOString(), estado: 'pendiente', avisado: false };
  },
  responderPropuesta(pr, acepta, retirar) {
    const st = this.full(), cambios = { propuestas: st.propuestas.map((x) => x.id === pr.id ? Object.assign({}, x, { estado: retirar ? 'retirada' : acepta ? 'aceptada' : 'rechazada', respondida: new Date().toISOString(), avisado: !!retirar }) : x) };
    if (acepta && pr.tipo === 'tpl') { cambios.tpl = st.tpl.map((t) => t.id === pr.ref ? Object.assign({}, t, { quien: pr.a }) : t); const ov = Object.assign({}, st.ov); Object.keys(ov).forEach((k) => { if (k.split('|')[1] === String(pr.ref) && ov[k] === pr.a) delete ov[k]; }); cambios.ov = ov; }
    if (acepta && pr.tipo === 'per') cambios.periodicas = st.periodicas.map((t) => t.id === pr.ref ? Object.assign({}, t, { quien: pr.a }) : t);
    const resumen = pr.texto.length > 70 ? pr.texto.slice(0, 67) + '…' : pr.texto;
    this.guardar(cambios, retirar ? 'Propuesta retirada.' : acepta ? 'Propuesta aceptada' + (pr.tipo === 'libre' ? '.' : ': el plan ya está cambiado.') : 'Propuesta respondida con un «mejor no». Lo pueden hablar con calma.', (retirar ? 'Ha retirado la propuesta: ' : acepta ? 'Ha aceptado la propuesta: ' : 'Ha dicho «mejor no» a la propuesta: ') + resumen);
  },
  proponerLibre() {
    const st = this.full(), t = (this.U.propTexto || '').trim();
    if (!t) return this.info('Escribe tu propuesta.');
    this.U.propTexto = '';
    this.guardar({ propuestas: st.propuestas.concat([this.nuevaPropuesta('libre', null, t)]) }, 'Propuesta enviada a ' + NOM[this.yo === 'S' ? 'P' : 'S'] + '.', 'Propone: ' + t);
  },
  quitarEdicion(todas) {
    const st = this.full(), e = this.U.ed; this.U.ed = null;
    if (e.tipo === 'tpl' && todas) return this.guardar({ tpl: st.tpl.filter((t) => t.id !== e.id) }, '«' + e.n + '» quitada de todas las semanas.');
    if (e.tipo === 'tpl') { const oc = Object.assign({}, st.ocultas); oc[e.key] = true; return this.guardar({ ocultas: oc }, '«' + e.n + '» quitada solo el ' + this.nombreDia(e.fecha) + '.'); }
    if (e.tipo === 'extra') return this.guardar({ extras: st.extras.filter((t) => t.id !== e.id) }, '«' + e.n + '» quitada.');
    this.guardar({ periodicas: st.periodicas.filter((t) => t.id !== e.id) }, '«' + e.n + '» quitada.');
  },
  vEditor() {
    const e = this.U.ed, campo = (k) => (ev) => { this.U.ed[k] = ev.target.value; };
    const selE = (et, k, opciones, desact) => '<label class="lab">' + et + '<select class="inp" ' + (desact ? 'disabled' : '') + ' data-ch="' + this.h(campo(k)) + '">' + opciones.map((o) => '<option value="' + esc(o[0]) + '"' + (String(e[k]) === String(o[0]) ? ' selected' : '') + '>' + esc(o[1]) + '</option>').join('') + '</select></label>';
    const mins = [5, 10, 15, 20, 25, 30, 40, 45, 60, 75, 90, 120].map((m) => [String(m), m + ' min']);
    if (mins.every((m) => m[0] !== e.min)) mins.push([e.min, e.min + ' min']);
    let f = '<label class="lab w2">Nombre<input class="inp" value="' + esc(e.n) + '" data-in="' + this.h(campo('n')) + '"></label>' + selE('Tiempo', 'min', mins);
    if (e.tipo === 'tpl') f += selE('Día', 'dow', DIAS.map((d, i) => [String(i), d])) + selE('Cada', 'cada', [['1', 'Todas las semanas'], ['2', 'Cada 2 semanas'], ['3', 'Cada 3 semanas'], ['4', 'Cada 4 semanas']]);
    if (e.tipo === 'per') f += selE('Cada cuánto', 'cada', [['2', 'Cada 2 días'], ['3', 'Cada 3 días'], ['7', 'Cada semana'], ['10', 'Cada semana y media'], ['14', 'Cada 2 semanas'], ['30', 'Cada mes'], ['90', 'Cada 3 meses'], ['180', 'Cada 6 meses'], ['365', 'Cada año']]);
    const QUIEN = [['S', 'Samuel'], ['P', 'Patricia'], ['J', 'Juntos']];
    if (e.tipo === 'tpl') f += selE('Solo el ' + this.nombreDia(e.fecha) + ': quién', 'dia', QUIEN);
    if (!(e.tipo === 'per' && (e.fija || e.partes))) f += selE(e.tipo === 'extra' ? 'Quién' : e.tipo === 'tpl' ? 'Todas las semanas: quién (se propone)' : 'Quién (se propone al otro)', 'quien', QUIEN);
    if (e.tipo === 'tpl') f += '<label class="lab">Zona<input class="inp" value="' + esc(e.area) + '" data-in="' + this.h(campo('area')) + '"></label>';
    const nota = e.tipo === 'tpl' ? 'Lo de «solo el ' + this.nombreDia(e.fecha) + '» se aplica al momento. Lo demás vale para todas las semanas; si cambias quién la hace siempre, le llega al otro como propuesta.' : e.fija ? 'La gata es siempre de Samuel.' : e.partes ? 'Esta va por partes: cada uno hace la suya.' : '';
    return '<div class="tuto-velo" data-c="' + this.h(() => { this.U.ed = null; this.render(); }) + '"></div><div class="tuto" role="dialog" aria-modal="true" aria-labelledby="ed-t"><div class="entre"><h2 id="ed-t">Editar tarea</h2><button class="b3 gris" data-c="' + this.h(() => { this.U.ed = null; this.render(); }) + '">Cerrar</button></div>'
      + (nota ? '<p class="sub">' + nota + '</p>' : '') + this.avisoPropEditor(e) + '<div class="form">' + f + '</div>'
      + '<button class="b1" data-c="' + this.h(() => this.guardarEdicion()) + '">Guardar cambios</button>'
      + '<div class="fila">' + (e.tipo === 'tpl' ? '<button class="b2 peq" data-c="' + this.h(() => this.quitarEdicion(false)) + '">Quitar solo este día</button><button class="b2 peq rojo" data-c="' + this.h(() => this.quitarEdicion(true)) + '">Quitar de todas las semanas</button>' : '<button class="b2 peq rojo" data-c="' + this.h(() => this.quitarEdicion(true)) + '">Quitar esta tarea</button>') + '</div>'
      + '<small class="sub">Todo se puede deshacer con «↶ Deshacer».</small></div>';
  },
  avisoPropEditor(e) {
    if (e.tipo === 'extra') return '';
    const st = this.full(), pr = this.propPendiente(st, e.tipo, e.id);
    if (!pr) return '';
    if (pr.de === this.yo) return '<div class="propuesta"><span><b>Tienes una propuesta pendiente:</b> ' + esc(pr.texto) + '</span><div class="fila"><button class="b2 peq" data-c="' + this.h(() => { this.U.ed = null; this.responderPropuesta(pr, false, true); }) + '">Retirar propuesta</button></div><small class="sub">También puedes cambiar abajo «quién» y guardar.</small></div>';
    return '<div class="propuesta"><span><b>' + NOM[pr.de] + ' propone:</b> ' + esc(pr.texto) + '</span><div class="fila"><button class="b2 peq" data-c="' + this.h(() => { this.U.ed = null; this.responderPropuesta(pr, true); }) + '">Me parece bien</button><button class="b2 peq" data-c="' + this.h(() => { this.U.ed = null; this.responderPropuesta(pr, false); }) + '">Mejor no</button></div></div>';
  },
  async olvidoClave() {
    this.U.olvidoMsg = 'Enviando…'; this.U.olvidoOk = true; this.render();
    try { const j = await Sync.llamar({ api: 'olvido' }, { quien: this.U.loginYo }); this.U.olvidoMsg = 'Listo: te hemos mandado un código a ' + j.correo + '. Vale 30 minutos. Si no lo ves, mira en «Spam».'; this.U.olvidoOk = true; this.U.loginCon = 'codigo'; }
    catch (e) { this.U.olvidoMsg = e.servidor ? e.message : 'No hay conexión con la casa. Prueba en un momento.'; this.U.olvidoOk = false; }
    this.render();
  },
  async codigoParaOtro() {
    try { this.U.codigoOtro = await Sync.llamar({ api: 'restablecer' }, { quien: this.yo, t: this.token }); this.render(); } catch (e) { this.info(e.servidor ? e.message : 'No hay conexión con la casa. Prueba en un momento.'); }
  },
  vAvisosMovil(st) {
    const aj = st.ajustes || {}, manana = !!(aj.avisoManana && aj.avisoManana[this.yo]);
    const sinPush = !('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window);
    const ios = /iPhone|iPad|iPod/.test(navigator.userAgent), instalada = window.matchMedia && window.matchMedia('(display-mode: standalone)').matches;
    const estado = this.U.avisoEstado || (sinPush ? 'no' : Notification.permission === 'denied' ? 'bloqueado' : '');
    let s = '<div class="card"><h2>Avisos en el móvil</h2><span>Te llega un aviso cuando ' + NOM[this.yo === 'S' ? 'P' : 'S'] + ' te deja una nota, te pide una mano o te propone un cambio. Se activa en cada móvil por separado.</span>';
    if (sinPush) s += '<p class="sub">' + (ios && !instalada ? 'En el iPhone, los avisos solo funcionan con la app añadida a la pantalla de inicio (Safari → Compartir → «Añadir a pantalla de inicio»). Ábrela desde ese icono y vuelve aquí.' : 'Este navegador no admite avisos.') + '</p>';
    else if (estado === 'bloqueado') s += '<p class="sub">Los avisos están bloqueados para esta app. Actívalos en los ajustes del móvil (Notificaciones) y vuelve aquí.</p>';
    else s += '<div class="fila">' + (this.U.avisoActivo ? '<span class="pill-ok">✓ Activados en este móvil</span><button class="b3" data-c="' + this.h(() => this.probarAviso()) + '">Mandarme uno de prueba</button><button class="b3 gris" data-c="' + this.h(() => this.desactivarAvisos()) + '">Desactivar</button>' : '<button class="b1" data-c="' + this.h(() => this.activarAvisos()) + '">Activar avisos en este móvil</button>') + '</div>';
    s += '<label class="fila nw fuerte"><input type="checkbox" class="chk" ' + (manana ? 'checked' : '') + ' data-ch="' + this.h(() => { const a = clon(st.ajustes || {}); a.avisoManana = Object.assign({}, a.avisoManana || {}); a.avisoManana[this.yo] = !manana; this.setState({ ajustes: a, aviso: !manana ? 'Cada mañana te llegará lo que te toca.' : 'Ya no te llegará el aviso de la mañana.', deshacible: false }); }) + '"> Cada mañana, un aviso con lo que me toca</label>';
    return s + (this.U.avisoMsg ? '<p class="sub">' + esc(this.U.avisoMsg) + '</p>' : '') + '</div>';
  },
  async regSW() { if (!('serviceWorker' in navigator)) return null; return navigator.serviceWorker.ready; },
  async comprobarAvisos() {
    try { const reg = await this.regSW(); const sub = reg && reg.pushManager ? await reg.pushManager.getSubscription() : null; const antes = this.U.avisoActivo; this.U.avisoActivo = !!sub && Notification.permission === 'granted'; if (sub && this.U.avisoActivo) Sync.llamar({ api: 'avisos' }, { quien: this.yo, t: this.token, sub: sub.toJSON() }).catch(() => {}); if (antes !== this.U.avisoActivo) this.render(); } catch (e) { /* sin avisos */ }
  },
  async activarAvisos() {
    try {
      const permiso = await Notification.requestPermission();
      if (permiso !== 'granted') { this.U.avisoEstado = permiso === 'denied' ? 'bloqueado' : ''; this.U.avisoMsg = 'Sin permiso no se pueden mandar avisos.'; return this.render(); }
      const { clave } = await Sync.llamar({ api: 'vapid' });
      const raw = Uint8Array.from(atob(clave.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((clave.length + 3) % 4)), (c) => c.charCodeAt(0));
      const reg = await this.regSW();
      let sub = await reg.pushManager.getSubscription();
      if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: raw });
      await Sync.llamar({ api: 'avisos' }, { quien: this.yo, t: this.token, sub: sub.toJSON() });
      this.U.avisoActivo = true; this.U.avisoMsg = 'Listo. Prueba a mandarte uno.'; this.render();
    } catch (e) { this.U.avisoMsg = 'No se han podido activar: ' + (e.message || e); this.render(); }
  },
  async desactivarAvisos() {
    try { const reg = await this.regSW(), sub = await reg.pushManager.getSubscription(); if (sub) { await Sync.llamar({ api: 'avisos' }, { quien: this.yo, t: this.token, endpoint: sub.endpoint }).catch(() => {}); await sub.unsubscribe(); } } catch (e) { /* nada */ }
    this.U.avisoActivo = false; this.U.avisoMsg = 'Avisos desactivados en este móvil.'; this.render();
  },
  async probarAviso() {
    try { const j = await Sync.llamar({ api: 'probarAviso' }, { quien: this.yo, t: this.token }); this.U.avisoMsg = j.enviados ? 'Enviado. Debería llegarte en unos segundos.' : 'No se ha podido enviar. Prueba a desactivar y activar otra vez.'; } catch (e) { this.U.avisoMsg = 'No hay conexión con la casa.'; }
    this.render();
  },
  anadirPremio() {
    const st = this.full(), n = (st.rNombre || '').trim(), pt = Math.round(Number(String(st.rPuntos || '').replace(',', '.')));
    if (!n || !(pt > 0)) return this.info('Escribe el premio y cuántos puntos cuesta.');
    this.guardar({ premios: st.premios.concat([{ id: nid(), n: n, p: pt }]), verPremio: false, rNombre: '', rPuntos: '' }, 'Premio «' + n + '» añadido: ' + pt + ' puntos.');
  },
  vAjustes(v) {
    const st = v.st, aj = st.ajustes || { correo: {}, avisoCorreo: {} };
    if (SERVIDOR_CF && !this._avisosMirados) { this._avisosMirados = true; this.comprobarAvisos(); }
    let s = '<div class="card"><h2>Estación y fotos</h2><p class="sub">La casa cambia de colores sola según la fecha. Si prefieren otra estación, la eligen aquí.</p><div class="fila">' + v.temas.map((o) => '<button class="b2" aria-pressed="' + o.activo + '" style="' + (o.activo ? 'border-color:var(--main);background:var(--soft)' : '') + '" data-c="' + this.h(o.elegir) + '">' + o.n + '</button>').join('') + '</div>'
      + '<div class="g4">' + v.fotosEst.map((f) => '<label class="fotoest" style="background:' + f.fondo + ';border-color:' + f.borde + '">' + (f.url ? '<img alt="Foto de ' + f.n + '" src="' + f.url + '">' : '') + '<span>' + f.n + ' · ' + (f.hay ? 'cambiar foto' : 'subir foto') + '</span><input type="file" accept="image/jpeg,image/png,image/webp,image/heic" aria-label="Subir foto de ' + f.n + '" data-ch="' + this.h((e) => this.subirFotoEst(e, f.k)) + '"></label>').join('') + '</div><p class="sub">Mientras una estación no tenga foto, se ve su dibujo.</p></div>';
    const hoyS = hoyReal(), fest = Object.keys(st.festivos || {}).filter((f) => f >= hoyS).sort().slice(0, 14);
    s += '<div class="card"><h2>Festivos</h2><p class="sub">Ya están los nacionales, los de Canarias, el de Tenerife y los dos locales de La Laguna de 2027 (BOC). Añadan los de 2028 cuando salgan, o cualquier día que quieran marcar.</p>'
      + fest.map((f) => '<div class="entre"><span><b>' + new Intl.DateTimeFormat('es-ES', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(this.d(f)) + '</b> · ' + esc(st.festivos[f]) + '</span><button class="b3 gris" aria-label="Quitar festivo" data-c="' + this.h(() => { const fe = Object.assign({}, st.festivos); delete fe[f]; this.guardar({ festivos: fe }, 'Festivo quitado.'); }) + '">×</button></div>').join('')
      + '<div class="form"><label class="lab">Fecha<input class="inp" type="date" value="' + esc(st.fFecha || '') + '" data-in="' + this.h((e) => { this.U.fFecha = e.target.value; }) + '"></label><label class="lab w2">Nombre<input class="inp" placeholder="Ej.: puente que nos cogemos" value="' + esc(st.fFestivo || '') + '" data-in="' + this.h((e) => { this.U.fFestivo = e.target.value; }) + '"></label><button class="b1" data-c="' + this.h(() => { const f = this.U.fFecha, n = (this.U.fFestivo || '').trim() || 'Festivo'; if (!/^\d{4}-\d{2}-\d{2}$/.test(f || '')) return this.info('Elige la fecha del festivo.'); const fe = Object.assign({}, this.full().festivos); fe[f] = n; this.U.fFecha = ''; this.U.fFestivo = ''; this.guardar({ festivos: fe }, 'Festivo añadido: ' + n + '.'); }) + '">Añadir festivo</button></div></div>';
    s += '<div class="card"><h2>Avisos por correo</h2><p class="sub">Las notas siempre llegan a la app' + (SERVIDOR_CF ? ' y, si los activas, como aviso al móvil' : '') + '. Si quieres, también te llegan al correo.</p><div class="form"><label class="lab w2">Mi correo<input class="inp" type="email" autocomplete="email" value="' + esc(aj.correo[this.yo] || '') + '" data-ch="' + this.h((e) => { const a = clon(aj); a.correo[this.yo] = e.target.value.trim(); this.setState({ ajustes: a, aviso: 'Correo guardado.', deshacible: false }); }) + '"></label>'
      + '<label class="fila nw fuerte"><input type="checkbox" class="chk" ' + (aj.avisoCorreo[this.yo] ? 'checked' : '') + ' data-ch="' + this.h(() => { const a = clon(aj); a.avisoCorreo[this.yo] = !a.avisoCorreo[this.yo]; this.setState({ ajustes: a }); }) + '"> Avisarme también por correo</label></div></div>';
    s += '<div class="card"><h2>Instalar en el móvil</h2><span><b>iPhone:</b> abre esta página en Safari, toca Compartir y luego «Añadir a pantalla de inicio».</span><span><b>Android:</b> en Chrome, toca el menú ⋮ y «Instalar aplicación».</span><small class="sub">Versión ' + VERSION_APP + '. Las actualizaciones llegan solas al abrirla.</small></div>';
    const ocu = !!(st.ajustes && st.ajustes.ocultarme && st.ajustes.ocultarme[this.yo]);
    s += '<div class="card"><h2>Estar a la vez en la app</h2><span>Cuando los dos tienen la app abierta, sale un punto verde y pueden mandarse un guiño. No se guarda cuándo entra cada uno.</span><label class="fila nw fuerte"><input type="checkbox" class="chk" ' + (ocu ? '' : 'checked') + ' data-ch="' + this.h(() => { const a = clon(st.ajustes || {}); a.ocultarme = Object.assign({}, a.ocultarme || {}); a.ocultarme[this.yo] = !ocu; this.setState({ ajustes: a, aviso: ocu ? 'Ahora se ve cuando estás en la app.' : 'Ya no se ve cuando estás en la app.', deshacible: false }); setTimeout(() => Sync.consultar(), 300); }) + '"> Mostrar que estoy en la app</label></div>';
    s += '<div class="card"><h2>Tutorial</h2><span>Un recorrido rápido por cada parte de la app.</span><button class="b2" style="align-self:flex-start" data-c="' + this.h(() => { this.U.tutorial = 0; this.U.pantalla = 'hoy'; window.scrollTo(0, 0); this.render(); }) + '">Ver el tutorial</button></div>';
    if (SERVIDOR_CF) s += this.vAvisosMovil(st);
    const otroN = NOM[this.yo === 'S' ? 'P' : 'S'];
    s += '<div class="card"><h2>Mi contraseña</h2><span>Cada uno tiene la suya. Si la cambias, tendrás que volver a entrar en tus otros dispositivos.</span>' + (this.U.verClave ? this.camposClave() : '<button class="b2" style="align-self:flex-start" data-c="' + this.h(() => { this.U.verClave = true; this.U.claveError = ''; this.render(); }) + '">Cambiar mi contraseña</button>')
      + (SERVIDOR_CF ? '<div class="separa"></div><b>¿' + otroN + ' no puede entrar?</b><span class="sub">Si ha olvidado su contraseña, dale un código de un solo uso. Lo escribe como contraseña, entra y elige una nueva. Vale 24 horas.</span>'
        + (this.U.codigoOtro ? '<div class="codigo-otro"><small class="eti">Código para ' + otroN + '</small><b>' + esc(this.U.codigoOtro.codigo) + '</b><small class="sub">Vale hasta ' + new Intl.DateTimeFormat('es-ES', { weekday: 'long', hour: '2-digit', minute: '2-digit' }).format(new Date(this.U.codigoOtro.hasta)) + '. Díselo en persona o mándaselo por mensaje.</small>' + (navigator.share ? '<button class="b2" data-c="' + this.h(() => navigator.share({ text: 'Tu código para entrar en Nuestra casa: ' + this.U.codigoOtro.codigo + ' (escríbelo como contraseña). ' + location.origin + location.pathname }).catch(() => {})) + '">Enviárselo</button>' : '') + '</div>'
          : '<button class="b2" style="align-self:flex-start" data-c="' + this.h(() => this.codigoParaOtro()) + '">Darle un código para entrar</button>') : '')
      + '</div>';
    s += '<div class="card"><h2>Sesión</h2><span>Estás como <b>' + v.yoNombre + '</b>.</span><button class="b2" style="align-self:flex-start" data-c="' + this.h(() => this.salir()) + '">Salir o cambiar de persona</button></div>';
    return s;
  },
  async subirFotoEst(e, k) {
    const f = e.target.files && e.target.files[0];
    if (!f) return;
    this.info('Subiendo la foto…');
    try { const id = await Fotos.subir(f, 'estacion-' + k); const fo = Object.assign({}, this.full().fotos); fo[k] = id; this.guardar({ fotos: fo }, 'Foto guardada.'); } catch (err) { this.info('No se ha podido subir la foto. Prueba otra vez.'); }
  }
};

function sel(et, campo, val, opciones, app, desact) {
  return '<label class="lab">' + et + '<select class="inp" ' + (desact ? 'disabled' : '') + ' data-ch="' + app.h((e) => app.setState({ [campo]: e.target.value })) + '">' + opciones.map((o) => '<option value="' + esc(o[0]) + '"' + (String(val) === String(o[0]) ? ' selected' : '') + '>' + esc(o[1]) + '</option>').join('') + '</select></label>';
}
function chipH(tk, app) { return '<button class="chip" style="background:' + tk.bg + '" aria-label="' + esc(tk.n) + (tk.esMia ? ': tocar para pasarla' : ': tocar para hacerla tú') + '" data-c="' + app.h(tk.mover) + '"><span style="text-decoration:' + (tk.hecha ? 'line-through' : 'none') + '">' + esc(tk.n) + '</span><small style="color:' + tk.fg + '">' + tk.min + '′</small></button>'; }
function copiar(t) { try { navigator.clipboard.writeText(t); } catch (e) { /* nada */ } }
const LOGO_SVG = '<svg aria-hidden="true" viewBox="0 0 336 392" height="ALTO" fill="none" stroke="currentColor"><polygon points="168,12 324,102 324,290 168,380 12,290 12,102" stroke-width="16"></polygon><text x="88" y="240" text-anchor="middle" font-family="Nunito, system-ui, sans-serif" font-weight="800" font-size="124" fill="currentColor" stroke="none">P</text><text x="248" y="240" text-anchor="middle" font-family="Nunito, system-ui, sans-serif" font-weight="800" font-size="124" fill="currentColor" stroke="none">S</text><path transform="translate(168 200) scale(2.6) translate(-12 -12)" d="M19 14c1.5-1.5 3-3.2 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.8 0-3 .5-4.5 2-1.5-1.5-2.7-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4 3 5.5l7 7Z" fill="#be185d" stroke="none"></path></svg>';
const logo = (alto) => LOGO_SVG.replace('ALTO', String(alto));
const ICONOS = {
  hoy: '<circle cx="12" cy="12" r="4"></circle><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"></path>',
  cal: '<rect x="3" y="4.5" width="18" height="17" rx="2.5"></rect><path d="M16 2.5v4M8 2.5v4M3 10h18"></path><path d="M8 14h.01M12 14h.01M16 14h.01M8 17.5h.01M12 17.5h.01"></path>',
  cuidado: '<path d="M3 10.5 12 3l9 7.5"></path><path d="M5 9v11.5h14V9"></path><path d="M10 20.5v-5.5h4v5.5"></path>',
  dinero: '<path d="M19 7V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-3"></path><path d="M21 9h-4.5a2.5 2.5 0 0 0 0 5H21z"></path>',
  nosotros: '<path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"></path>',
  ajustes: '<path d="M21 5h-7M10 5H3M21 12h-9M8 12H3M21 19h-5M12 19H3M14 3v4M8 10v4M16 17v4"></path>',
  vamos: '<path d="M3 20.5h18"></path><rect x="4.5" y="12" width="3.5" height="6" rx="1"></rect><rect x="10.25" y="7.5" width="3.5" height="10.5" rx="1"></rect><rect x="16" y="10" width="3.5" height="8" rx="1"></rect><path d="M5 8.5 11 4l7 3"></path>',
  reloj: '<circle cx="12" cy="12" r="9"></circle><path d="M12 7v5l3 2"></path>'
};
const icono = (k, tam) => '<svg aria-hidden="true" width="' + (tam || 22) + '" height="' + (tam || 22) + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">' + ICONOS[k] + '</svg>';
const CORAZON = '<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="#be185d"><path d="M19 14c1.5-1.5 3-3.2 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.8 0-3 .5-4.5 2-1.5-1.5-2.7-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4 3 5.5l7 7Z"></path></svg>';

// ---------- ayuda abajo al pasar el ratón (en el móvil, manteniendo pulsado) ----------
const AYUDA = [
  [/^navb:Hoy/, 'Lo que toca hoy a cada uno, el tiempo propio y lo que ha surgido.'],
  [/^navb:Calendario/, 'La semana y el mes, el reparto al azar y el calendario del móvil.'],
  [/^navb:Casa/, 'Tareas invisibles y las que van cada cierto tiempo, con su contador.'],
  [/^navb:Cómo vamos/, 'Lo que se ha ido haciendo: semáforos, gráficas, quién se ocupa de qué y consejos.'],
  [/^Ver en tabla|^Ver gráfica/, 'Cambia entre la gráfica y los mismos datos en una tabla.'],
  [/^Esta semana|^4 semanas|^3 meses/, 'El periodo que se analiza.'],
  [/^navb:Dinero/, 'Gastos de casa, tickets, gastos fijos y presupuesto. Se suma solo.'],
  [/^navb:Nosotros/, 'Puntos en familia, notas para el otro, consejos y tiempo propio.'],
  [/^navb:Ajustes/, 'Estación y fotos, correo, contraseña y tutorial.'],
  [/^Hoy te toca|^Hoy ya no te queda|^Hoy estás en tregua/, 'Lo que te queda hoy. Toca para ir a tus tareas.'],
  [/^Mandar /, 'Le llega un guiño al momento, mientras los dos están en la app.'],
  [/Mostrar que estoy en la app/, 'Si lo quitas, el otro no verá el punto verde cuando estés dentro.'],
  [/^↻ Actualizar|^Actualizar$/, 'Trae al momento los cambios del otro y, si hay una versión nueva de la app, la carga.'],
  [/^↶ Deshacer|^Deshacer$/, 'Deshace el último cambio. Puedes deshacer varios seguidos.'],
  [/^\+ Añadir tarea/, 'Crea una tarea: de un día, de cada semana, de cada cierto tiempo o invisible.'],
  [/^Del tirón/, 'Para hoy: todo seguido. Te dice cuánto tardas y a qué hora acabas.'],
  [/^A ratitos/, 'Para hoy: las tareas se parten en pasos pequeños. Cada paso cuenta y suma puntos.'],
  [/^Poco tiempo/, 'Para hoy: te marca lo esencial y te deja mover lo demás a mañana o pedir una mano.'],
  [/^check:/, 'Márcala cuando esté hecha: suma puntos al bote. Si te equivocas, vuelve a tocarla.'],
  [/^paso:/, 'Un paso de la tarea. Cada paso suma puntos aunque no acabes la tarea entera.'],
  [/^Pasar a /, 'Le pasa esta tarea al otro solo por hoy. Se puede deshacer.'],
  [/^🕊/, 'Tregua: para el día que el trabajo te desborda. Harás tus tareas, pero quizá otro día. No pasan al otro: te esperan en «Pendiente de la tregua».'],
  [/^Activar tregua|^Activar sin avisar/, 'Activa la tregua de hoy. Con aviso, a la otra persona le llega tu mensaje.'],
  [/^Lo hago yo/, 'Te encargas tú de esta tarea del otro ese día. Le llega un aviso.'],
  [/^Ya lo he hecho yo/, 'La has hecho tú: pasa a tu nombre, suma tus puntos y al otro le llega un «gracias».'],
  [/^Marcar como visto/, 'Quita el aviso de cambios nuevos.'],
  [/^Hacerla juntos/, 'La hacen los dos ese día: sale en las dos columnas y al otro le llega un aviso.'],
  [/^Ya no juntos/, 'Vuelve a ser solo de quien la tenía.'],
  [/^Me parece bien/, 'Acepta la propuesta: el cambio se aplica al momento.'],
  [/^Mejor no/, 'No se cambia nada. Queda apuntado para hablarlo con calma.'],
  [/^Proponer$/, 'Manda una propuesta al otro. Le saldrá en Hoy para responder.'],
  [/^Retirarla/, 'Anula tu propuesta antes de que responda.'],
  [/^Entendido/, 'Quita el aviso.'],
  [/^Mejor mañana/, 'Mueve esta tarea al día siguiente.'],
  [/Reservar mi tiempo/, 'Aparta un rato solo para ti. El reparto no lo toca y sale en verde en el calendario.'],
  [/^¿Tengo 10 minutos/, 'Te propone el siguiente paso pequeño que puedes hacer ahora.'],
  [/^Pasar lo que puede esperar/, 'Mueve a mañana lo de hoy que no es urgente.'],
  [/^Pedir una mano/, 'Le manda una nota al otro pidiéndole ayuda con algo tuyo.'],
  [/^Repartir al azar/, 'Hace un reparto nuevo y equilibrado de las tareas de cada semana. Se puede deshacer.'],
  [/^Llevar a mi calendario/, 'Suscribe el Calendario del iPhone, del Mac o Google Calendar al de la casa.'],
  [/^Semana$|^Mes$/, 'Cambia la vista del calendario.'],
  [/^chip:/, 'Toca para pasar esta tarea al otro ese día.'],
  [/^dia:/, 'Abre este día.'],
  [/^Hecho hoy|^Hecho$/, 'Apunta que se ha hecho hoy: el contador vuelve a cero y suma puntos.'],
  [/^quien:/, 'Toca para cambiar quién se encarga.'],
  [/^\+ Añadir premio/, 'Añade un plan juntos y cuántos puntos cuesta.'],
  [/^\+ Añadir$/, 'Añade otra a esta sección.'],
  [/^Canjear/, 'Gasta puntos del bote en este plan juntos. Al otro le llega una nota.'],
  [/^♥ .*puntos en familia/, 'El bote de puntos de los dos. Toca para ver los premios.'],
  [/^Foto del ticket|^Cambiar la foto del ticket/, 'Saca o elige una foto del ticket. Se guarda en tu Drive.'],
  [/Usar presupuesto/, 'Pon un tope de gasto al mes para compras y casa.'],
  [/^Ver detalle|^Ocultar detalle/, 'Muestra cuánto ha puesto cada uno y el ajuste para ir a medias.'],
  [/^Apuntar$/, 'Lo guarda en la app para los dos.'],
  [/^Enviar a /, 'Le llega la nota al otro en su app (y al correo, si lo ha activado).'],
  [/^Otro consejo/, 'Enseña otro consejo de corresponsabilidad.'],
  [/^Dejar una nota/, 'Escribe una nota cariñosa con letra a mano.'],
  [/^Hoy$|^Este mes$/, 'Vuelve a hoy.'],
  [/^Día anterior|^Día siguiente/, 'Ves las tareas de otro día. Las de abajo cambian con el día elegido.'],
  [/^Volver a hoy/, 'Vuelve a las tareas de hoy.'],
  [/^Anterior|^Siguiente|^Mes anterior|^Mes siguiente/, 'Cambia de fecha.'],
  [/^✎ Editar/, 'Cambia el nombre, el tiempo, el día, cada cuánto o quién la hace. También puedes quitarla.'],
  [/^Quitar solo este día/, 'La quita solo de este día. Las demás semanas sigue igual.'],
  [/^Quitar de todas las semanas|^Quitar esta tarea/, 'La quita del todo. Se puede deshacer.'],
  [/^Añadir festivo/, 'Marca un día como festivo en el calendario.'],
  [/^Ver el tutorial/, 'Vuelve a ver el recorrido por la app.'],
  [/^Cambiar mi contraseña/, 'Pon una contraseña nueva. Tendrás que volver a entrar en tus otros dispositivos.']
];
function textoAyuda(el) {
  if (!el) return '';
  if (el.dataset && el.dataset.ayuda) return el.dataset.ayuda;
  const c = el.classList || { contains: () => false }, t = ((el.getAttribute && el.getAttribute('aria-label')) || el.textContent || '').trim().replace(/\s+/g, ' ');
  const clave = c.contains('navb') ? 'navb:' + t : c.contains('check') ? 'check:' + t : c.contains('paso') ? 'paso:' + t : c.contains('chip') ? 'chip:' + t : c.contains('diacab') || c.contains('mcell') ? 'dia:' + t : c.contains('quien') ? 'quien:' + t : t;
  const m = AYUDA.find((a) => a[0].test(clave));
  return m ? m[1] : '';
}
let ayudaTimer = null, pulsacionLarga = false, pulsTimer = null;
function mostrarAyuda(txt) {
  let b = document.getElementById('ayuda');
  if (!b) { b = document.createElement('div'); b.id = 'ayuda'; b.setAttribute('role', 'status'); document.body.appendChild(b); }
  if (!txt) { b.classList.remove('ver'); return; }
  b.innerHTML = '<span class="ayuda-i">?</span><span>' + esc(txt) + '</span>'; b.classList.add('ver');
}
const objetivoAyuda = (t) => t && t.closest && t.closest('button, label, select, a, [data-ayuda]');
document.addEventListener('mouseover', (e) => { if (!window.matchMedia('(hover: hover)').matches) return; const el = objetivoAyuda(e.target); clearTimeout(ayudaTimer); const tx = textoAyuda(el); ayudaTimer = setTimeout(() => mostrarAyuda(tx), tx ? 250 : 120); });
document.addEventListener('focusin', (e) => { const tx = textoAyuda(objetivoAyuda(e.target)); if (tx) mostrarAyuda(tx); });
document.addEventListener('pointerdown', (e) => { if (e.pointerType !== 'touch') return; const el = objetivoAyuda(e.target), tx = textoAyuda(el); clearTimeout(pulsTimer); pulsacionLarga = false; if (!tx) return; pulsTimer = setTimeout(() => { pulsacionLarga = true; mostrarAyuda(tx); clearTimeout(ayudaTimer); ayudaTimer = setTimeout(() => mostrarAyuda(''), 4000); }, 550); });
['pointerup', 'pointercancel', 'pointermove'].forEach((ev) => document.addEventListener(ev, (e) => { if (ev === 'pointermove' && Math.abs(e.movementX) + Math.abs(e.movementY) < 6) return; clearTimeout(pulsTimer); }));
document.addEventListener('contextmenu', (e) => { if (pulsacionLarga) e.preventDefault(); });

window.addEventListener('resize', () => App.colocarTutorial(false));
window.addEventListener('scroll', () => App.colocarTutorial(false), { passive: true });
// ---------- arranque ----------
document.addEventListener('click', (e) => { if (pulsacionLarga) { pulsacionLarga = false; e.preventDefault(); e.stopPropagation(); return; } const el = e.target.closest('[data-c]'); if (el && !el.disabled) { const f = App.H[Number(el.dataset.c)]; if (f) { e.preventDefault(); f(e); } } });
document.addEventListener('input', (e) => { const el = e.target.closest('[data-in]'); if (el) { const f = App.H[Number(el.dataset.in)]; if (f) f(e); } });
document.addEventListener('change', (e) => { const el = e.target.closest('[data-ch]'); if (el) { const f = App.H[Number(el.dataset.ch)]; if (f) f(e); } });
document.addEventListener('submit', (e) => { const f = e.target.closest('form[data-s]'); if (!f) return; e.preventDefault(); if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); const fn = App.H[Number(f.dataset.s)]; if (fn) fn(e); });
document.addEventListener('focusout', () => { setTimeout(() => { if (App._renderPendiente) { const a = document.activeElement; if (!(a && a.closest && a.closest('.form-clave') && a.type !== 'checkbox')) App.render(); } }, 0); });

function limpiarFotosViejas() { try { Object.keys(localStorage).filter((k) => k.indexOf('casa.foto.') === 0).forEach((k) => localStorage.removeItem(k)); } catch (e) { /* nada */ } }

function arrancar() {
  limpiarFotosViejas();
  App.U = App.uiInicial();
  if (localStorage.getItem('casa.codigo')) { localStorage.removeItem('casa.codigo'); localStorage.removeItem('casa.almacen'); }
  App.token = localStorage.getItem('casa.t') || '';
  App.cal = localStorage.getItem('casa.cal') || '';
  App.yo = localStorage.getItem('casa.yo') || '';
  App.U.loginYo = App.yo;
  App.U.gPago = App.yo || 'S';
  if (App.token) Sync.cargarLocal();
  if (App.token && App.yo && !localStorage.getItem('casa.tutorial.' + App.yo)) App.U.tutorial = 0;
  App.render();
  if (App.token) { Sync.consultar(); if (Sync.pendientes.length) Sync.enviar(); }
  App.comprobarVersion(); setInterval(() => { if (document.visibilityState === 'visible') App.comprobarVersion(); }, 5 * 60000);
  if (location.hash.length > 1 && ['hoy', 'cal', 'cuidado', 'vamos', 'dinero', 'nosotros', 'ajustes'].includes(location.hash.slice(1))) { App.U.pantalla = location.hash.slice(1); history.replaceState(null, '', location.pathname); App.render(); }
  let vuelta = 0; setInterval(() => { vuelta++; if (!App.token || App.U.ponerClave || document.visibilityState !== 'visible') return; if (SERVIDOR_CF) { Sync.escuchar(); return; } if (App.U.otroEnLinea || vuelta % 3 === 0) Sync.consultar(); }, 5000);
  if (SERVIDOR_CF && App.token) setTimeout(() => Sync.escuchar(), 800);
  if ('serviceWorker' in navigator) navigator.serviceWorker.addEventListener('message', (e) => { if (e.data && e.data.ir) App.ir(e.data.ir); });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') App.comprobarVersion(); if (App.token && !App.U.ponerClave && document.visibilityState === 'visible') { if (App.U.fecha !== hoyReal() && App.U.pantalla === 'hoy') App.U.fecha = hoyReal(); if (SERVIDOR_CF) { Sync.consultar(); Sync.escuchar(); } else Sync.consultar(); } });
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
}
if (typeof module !== 'undefined') module.exports = { App, Sync, semilla, aAlmacen, deAlmacen, diferencias, aplicarOps };
else arrancar();
