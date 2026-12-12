# Servidor de Nuestra casa en Cloudflare

Sustituye al servidor de Google Apps Script (`servidor/Codigo.gs`). Habla el mismo idioma, así que la app apenas cambia:
las sesiones, las contraseñas, el enlace del calendario y las fotos pasan tal cual.

- **Un Durable Object (`Casa`)** con SQLite: datos de la casa, fotos, contraseñas (cifradas), suscripciones a avisos.
- **Tiempo real con espera larga**: la app pregunta «¿hay algo nuevo?» y el servidor contesta en cuanto hay un cambio,
  un guiño o la otra persona entra o sale (o a los 25 s si no pasa nada). Pasa sin problemas por la puerta de Vercel.
- **Avisos al móvil (Web Push)** con claves VAPID propias, sin Firebase: notas, peticiones de mano, propuestas
  y, a quien lo active, «hoy te toca» cada mañana (cron 08:00 UTC).
- **Código de un solo uso** para volver a entrar: quien está dentro se lo da al otro desde Ajustes (vale 24 h).
- **«He olvidado mi contraseña»**: un código de un solo uso al correo guardado en Ajustes (vale 30 min, uno cada 10 min).
- **Correo**: las notas por correo siguen saliendo desde Google (mismo diseño y cuota), con un secreto compartido.
- Sin secretos que configurar: el secreto de las sesiones y las claves VAPID viven dentro de la casa.
  (Opcional: `CODIGO_CASA` como secreto, solo para una casa nueva sin contraseñas.)

## Pruebas en local
```
npm install
npx wrangler dev --local --port 8787 --var APPS_SCRIPT:http://127.0.0.1:8799/exec --var ORIGENES:http://localhost:8765 --var URL_PUERTA:https://ejemplo.vercel.app
python3 test/google_simulado.py &   # Google simulado para la mudanza
node --no-warnings test/pruebas.mjs
```

## Mudanza (una sola vez, desde el Mac)
1. **Cloudflare** → Workers & Pages → Crear → Importar un repositorio → `SamuelElcure/nuestra-casa`,
   carpeta raíz `servidor-cf`. Nombre: `nuestra-casa`. Desde entonces, cada cambio en `main` se despliega solo.
   Comprobar: `https://nuestra-casa.samuel-baf.workers.dev/?api=vapid` responde con una clave.
2. **Vercel** → Nuevo proyecto → `SamuelElcure/nuestra-casa`, carpeta raíz `puerta`, sin framework.
   Anotar su dirección (`https://….vercel.app`) y ponerla en `URL_PUERTA` de `wrangler.jsonc` (se despliega solo).
3. **Google Apps Script**: pegar el `Codigo.gs` nuevo (con el código de la casa), guardar,
   ejecutar `prepararMudanza` (pide permiso para conectar con servicios externos) y copiar el token del registro.
   Implementar → Gestionar implementaciones → Versión nueva.
4. **Traer los datos**: `POST <puerta>/admin/importar` con `{"token":"…"}`. Responde cuántas cosas ha traído y
   cierra Google (que desde ese momento manda a la app a la casa nueva).
5. **La app**: cambiar `API` en `app.js` por la dirección de la puerta y subir versión. Al abrirla, cada móvil se
   actualiza solo; Samuel sigue dentro sin volver a escribir la contraseña.
6. Patricia: Samuel le da un código desde Ajustes → Mi contraseña.
7. Cada uno activa los avisos en su móvil (Ajustes → Avisos en el móvil). En iPhone, con la app en la pantalla de inicio.

Para volver atrás: en Apps Script, ejecutar `deshacerMudanza` y devolver `API` a la dirección de Google.
