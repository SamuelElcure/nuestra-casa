# Puerta de entrada en Vercel

La app habla con esta dirección de Vercel y Vercel reenvía cada petición al servidor de Cloudflare (`servidor-cf/`).
Así la conexión de casa no toca las direcciones de Cloudflare, que algunas operadoras españolas cortan los días de partido.
Aquí no hay código ni datos: solo la regla de reenvío de `vercel.json`.
