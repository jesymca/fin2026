# Checklist de Despliegue en Producción (Turso + Vercel)

Guía rápida paso a paso para llevar **Tarjetas de Fin de Año (`fin2026`)** a producción de forma segura.

> **Regla de seguridad:** Nunca guardes valores reales de `TURSO_AUTH_TOKEN`, `CODE_SALT` o `CRON_SECRET` en `.env.example`, `README.md`, `DEPLOY.md` ni en ningún archivo rastreado por Git.

---

## 1. Base de datos en Turso

1. Inicia sesión y crea la base de datos:
   ```bash
   turso auth login
   turso db create fin2026
   ```
2. Obtén la URL y un token de escritura:
   ```bash
   turso db show --url fin2026
   turso db tokens create fin2026
   ```
3. Inicializa el esquema desde `db/schema.sql`:
   ```bash
   turso db shell fin2026 < db/schema.sql
   ```
   *(Alternativa: exportar `TURSO_DATABASE_URL` y `TURSO_AUTH_TOKEN` temporalmente en tu shell y ejecutar `npm run db:init`.)*
4. Verifica que existan las 3 tablas (`boards`, `cards`, `rate_limits`):
   ```bash
   turso db shell fin2026 ".tables"
   ```

---

## 2. Generación de secretos

Genera dos cadenas aleatorias independientes para producción:

```bash
openssl rand -hex 32   # Para CODE_SALT
openssl rand -hex 32   # Para CRON_SECRET
```

---

## 3. Configuración en Vercel

1. Importa el repositorio en Vercel (Framework Preset: **Next.js**).
2. En **Settings → Environment Variables** (entorno *Production* y *Preview* si corresponde), agrega:
   - `TURSO_DATABASE_URL` = URL `libsql://...` de Turso
   - `TURSO_AUTH_TOKEN` = Token generado con `turso db tokens create`
   - `CODE_SALT` = Primer secreto generado con `openssl rand -hex 32`
   - `APP_BASE_URL` = Dominio público final (ej. `https://fin2026-2027.vercel.app`, sin `/` final)
   - `CRON_SECRET` = Segundo secreto generado con `openssl rand -hex 32`
3. Verifica que **Framework Preset** sea **Next.js**, deja **Build Command** y **Output Directory** con los valores por defecto (sin overrides a `public`) y usa **Node.js Version** `20.x` o `22.x`.
   *(Si conectaste el repositorio cuando solo tenía `README.md`, Vercel pudo dejar guardado `Other` y pedir una carpeta `public`; cámbialo a `Next.js` en **Settings → Build and Deployment** aunque [`vercel.json`](./vercel.json) ya incluye `"framework": "nextjs"`.)*
4. Ejecuta el despliegue (`git push` o `vercel --prod`).

---

## 4. Verificación del Cron de limpieza (`/api/cron/cleanup`)

`vercel.json` configura el cron diario a las `05:00 UTC` (`0 5 * * *`). En Vercel, cuando `CRON_SECRET` está configurado, las invocaciones de Cron envían automáticamente `Authorization: Bearer <CRON_SECRET>`.

Después del despliegue, valida que el endpoint rechace peticiones no autorizadas y acepte la autorizada:

```bash
# 1. Debe responder HTTP 401
curl -i "https://TU_DOMINIO/api/cron/cleanup"

# 2. Debe responder HTTP 200 con {"ok":true,"deletedBoards":...,"deletedCards":...,"deletedRateLimits":...}
curl -i -H "Authorization: Bearer TU_CRON_SECRET" \
  "https://TU_DOMINIO/api/cron/cleanup"
```

También soporta `POST` con `Authorization: Bearer ...` o cabecera `x-cron-secret`.

---

## 5. Pruebas de humo post-despliegue

- [ ] **Crear mural (`/`):** Crea un mural con fecha futura, guarda el código privado de 10 caracteres y confirma que el enlace público `/m/[slug]` abre correctamente.
- [ ] **Privacidad antes de medianoche:** Envía una tarjeta en `/m/[slug]`, inspecciona `GET /api/boards/[slug]` y confirma que el JSON público muestra `isUnlocked: false` y **no** incluye la propiedad `message`.
- [ ] **Portal de propietario (`/abrir`):** Entra con `slug` + código privado, confirma que puedes leer el mensaje antes de medianoche, prueba **Ocultar** y verifica que la tarjeta desaparece del muro público.
- [ ] **Open Graph:** Comprueba `/m/[slug]/opengraph-image` en el navegador y valida la vista previa en WhatsApp.
- [ ] **Vista `/cafe` en móvil:** Verifica en un ancho móvil (~360px) que no exista scroll horizontal y que los botones de copia de Pago Móvil (`0102`, `15949430`, `04141448515`) y USDT ERC-20 (`0x3556f3157068ea5287244a1c13276873c29af0d3`) funcionen en un clic.
- [ ] **Cabeceras HTTP:** Verifica con `curl -I https://TU_DOMINIO/` que lleguen `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY` y `Referrer-Policy: strict-origin-when-cross-origin`.
