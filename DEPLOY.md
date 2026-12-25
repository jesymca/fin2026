# Checklist de Despliegue en Producción (Turso + Vercel)

Guía paso a paso para llevar **Tarjetas de Fin de Año (`fin2026`)** a producción, verificar el panel `/admin` y purgar datos de prueba antes de lanzar.

> **Regla de seguridad:** Nunca guardes valores reales de `TURSO_AUTH_TOKEN`, `CODE_SALT`, `CRON_SECRET`, `USERSUPERADMIN` o `CLAVESUPERADMIN` en `.env.example`, `README.md`, `DEPLOY.md`, `AGENT.md` ni en ningún archivo rastreado por Git.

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

Genera secretos aleatorios independientes para producción:

```bash
openssl rand -hex 32   # Para CODE_SALT
openssl rand -hex 32   # Para CRON_SECRET
openssl rand -base64 24 # Sugerencia para CLAVESUPERADMIN
```

---

## 3. Configuración en Vercel

1. Importa el repositorio en Vercel (Framework Preset: **Next.js**).
2. En **Settings → Environment Variables** (*Production*, y *Preview* si aplica), agrega todas las variables requeridas:
   - `TURSO_DATABASE_URL` = URL `libsql://...` de Turso
   - `TURSO_AUTH_TOKEN` = Token generado con `turso db tokens create`
   - `CODE_SALT` = Secreto aleatorio (`openssl rand -hex 32`)
   - `APP_BASE_URL` = Dominio público final (ej. `https://fin2026-2027.vercel.app`, sin `/` final)
   - `CRON_SECRET` = Secreto aleatorio para `/api/cron/cleanup`
   - `USERSUPERADMIN` = Tu usuario administrador para `/admin` (ej. `tu-usuario-admin`)
   - `CLAVESUPERADMIN` = Tu clave fuerte para `/admin` (nunca la subas al repo)
3. Verifica que **Build Command** sea `npm run build` y **Node.js Version** sea `20.x` o `22.x`.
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

- [ ] **Crear mural (`/`):** Crea un mural eligiendo título, tema y tu clave privada; verifica que genera un enlace corto de 4 caracteres (`https://TU_DOMINIO/{slug}`) y muestra las opciones de WhatsApp y el aviso de guardar el enlace.
- [ ] **Privacidad antes de medianoche:** Envía una tarjeta en `/{slug}`, inspecciona `GET /api/boards/{slug}` y confirma que el JSON público devuelve `isUnlocked: false` y **no** incluye la propiedad `message`.
- [ ] **Acceso «Este es mi mural» y `/abrir`:** Pulsa **«Este es mi mural»** en `/{slug}` (o usa `/abrir`), introduce tu clave privada, comprueba lectura anticipada, oculta una tarjeta y verifica que desaparece del muro público.
- [ ] **Estado de WhatsApp y PNG:** Abre una tarjeta como propietario y verifica que **«Compartir en Estado de WhatsApp»** genera/descarga la imagen 9:16 (`1080×1920`) y **«Descargar PNG»** descarga la tarjeta (`1080×1350`).
- [ ] **Open Graph:** Comprueba `/{slug}/opengraph-image` y valida la vista previa en WhatsApp.
- [ ] **Vista `/cafe` en móvil:** Verifica en un ancho móvil (~360px) que no exista scroll horizontal y que los botones de copia de Pago Móvil (`0102`, `15949430`, `04141448515`) y USDT ERC-20 (`0x3556f3157068ea5287244a1c13276873c29af0d3`) funcionen en un clic.
- [ ] **Cabeceras HTTP:** Verifica con `curl -I https://TU_DOMINIO/` que lleguen `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY` y `Referrer-Policy: strict-origin-when-cross-origin`.

---

## 6. Purga de datos de prueba en `/admin` antes de abrir al público

Justo después de completar las pruebas de humo anteriores:

1. Visita `https://TU_DOMINIO/admin` e inicia sesión con tus variables `USERSUPERADMIN` y `CLAVESUPERADMIN`.
2. Revisa que los murales y tarjetas de prueba aparezcan en el resumen y prueba editar/moderar si lo deseas.
3. Abre la acción de purga total (**«Purgar todo»** -> `POST /api/admin/purge` con `mode: "all"`), escribe exactamente **`BORRAR TODO`** y confirma.
4. Verifica que los contadores del panel queden en **`0` murales / `0` tarjetas / `0` rate limits**, y cierra sesión (**Salir**).
