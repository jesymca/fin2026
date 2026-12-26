# AGENT.md — Plataforma de Tarjetas de Fin de Año (`fin2026`)

## 1. Objetivo del Proyecto
Construir una aplicación web estacional y viral para **Fin de Año** donde cualquier persona puede crear un **Muro/Cápsula con movimiento infinito de Fin de Año** en segundos (sin registro ni correos), eligiendo su propia clave privada para obtener un **enlace corto de 4 caracteres** (`/{slug}`), recibir **tarjetas con mensajes** y desbloquearlas juntas el **31 de diciembre al sonar el cañonazo** (`2027-01-01T00:00:00-04:00`).

El proyecto está firmado y mantenido por **José Herrera**, e incluye una invitación cálida a «invitar un café» que lleva a una vista de apoyo (`/cafe`, alias `/apoyar`) con **dos opciones de pago con copia en un clic**:
1. **Pago Móvil (solo Venezuela)**
2. **USDT Internacional (red ERC-20)**

Además, incorpora un **panel Superadmin (`/admin`)** protegido por sesión HMAC `HttpOnly` para administración CRUD completa de murales y tarjetas, así como purga de datos de prueba antes de producción.

## 2. Stack Tecnológico Obligatorio
- **Runtime / Framework:** Next.js 16 (App Router) con React 19 y TypeScript (SSR y Open Graph dinámicos para WhatsApp/Instagram).
- **Base de datos:** Turso (libSQL) usando `@libsql/client`.
- **Estilos:** Tailwind CSS v4 (mobile-first, rápido y limpio).
- **Despliegue:** Vercel (compatible con `npm run build`, Serverless runtime y Vercel Cron).
- **Seguridad:** Hash SHA-256 con salt (`CODE_SALT`) para claves privadas, comparación en tiempo constante (`timingSafeEqual`), sesión Superadmin firmada con HMAC-SHA256 (`HttpOnly`), validación de entradas con `zod`, sanitización de salida (sin `dangerouslySetInnerHTML`), rate limiting diario por hash de IP.

## 3. Variables de Entorno (`.env.example`)
> **Nota de seguridad:** Nunca subas tokens ni credenciales reales (`TURSO_AUTH_TOKEN`, `CODE_SALT`, `CRON_SECRET`, `USERSUPERADMIN`, `CLAVESUPERADMIN`) al repositorio Git. Configúralos directamente en Vercel Environment Variables o en tu archivo `.env.local` (ignorado por Git).

```env
TURSO_DATABASE_URL=libsql://2026-herrejose.aws-ap-northeast-1.turso.io
TURSO_AUTH_TOKEN=REEMPLAZA_CON_TU_TURSO_AUTH_TOKEN
CODE_SALT=cadena-aleatoria-larga-para-hash
APP_BASE_URL=https://fin2026-2027.vercel.app
CRON_SECRET=cadena-secreta-para-purga
USERSUPERADMIN=reemplaza-con-tu-usuario-superadmin
CLAVESUPERADMIN=reemplaza-con-tu-clave-superadmin
```

## 4. Esquema de Base de Datos (Turso / libSQL)
Definido en `db/schema.sql` con inicialización idempotente (`IF NOT EXISTS`) tanto en `npm run db:init` (`scripts/init-db.ts`) como automática en tiempo de ejecución (`ensureSchema()`):

```sql
CREATE TABLE IF NOT EXISTS boards (
  id TEXT PRIMARY KEY,
  slug TEXT UNIQUE NOT NULL,
  owner_hash TEXT NOT NULL,
  title TEXT NOT NULL,
  theme TEXT NOT NULL DEFAULT 'gold-night',
  unlock_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL,
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS cards (
  id TEXT PRIMARY KEY,
  board_id TEXT NOT NULL REFERENCES boards(id) ON DELETE CASCADE,
  sender_name TEXT,
  message TEXT NOT NULL,
  style TEXT NOT NULL DEFAULT 'classic',
  is_hidden INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_cards_board ON cards(board_id, created_at DESC);

CREATE TABLE IF NOT EXISTS rate_limits (
  key TEXT PRIMARY KEY,
  count INTEGER NOT NULL DEFAULT 0,
  expires_at INTEGER NOT NULL
);
```

## 5. Arquitectura de Rutas y API

### Páginas (Frontend)
1. **`/` — Crear Muro:**
   - Formulario mínimo: Título del mural (2–80 caracteres), **clave privada elegida por el usuario** (`ownerPassword`, 4–64 caracteres sensibles a mayúsculas/minúsculas) y selector de tema visual (`gold-night`, `midnight-blue`, `warm-spark`, `minimal-white`). La fecha de apertura se fija automáticamente al `31 de diciembre a medianoche` (`DEFAULT_UNLOCK_MS`).
   - Al crear: genera un slug corto aleatorio de 4 caracteres sin ambiguos (`SLUG_ALPHABET`, excluyendo `RESERVED_SLUGS`) y muestra:
     - **Enlace público corto** (`/{slug}`) + botones **«Copiar enlace»**, **«Compartir por WhatsApp»** y **«Guardar enlace en mi WhatsApp»**, con advertencia destacada para guardar el link.
   - Bloque de cierre firmado por **José Herrera** con botón **«Invítame un café»** (`/cafe`).

2. **`/[slug]` (con redirección legado desde `/m/[slug]`) — Vista Pública del Mural:**
   - Muestra el título, tema, cuenta regresiva hasta `unlock_at`, contador de tarjetas recibidas y **Muro Infinito** interactivo (movimiento fluido a 60 fps, arrastre/paneo infinito, zoom y alternativa de vista en cuadrícula accesible).
   - Botón inline **«Este es mi mural»** que abre un modal de acceso con la clave privada (mantenida solo en memoria) para moderar sobres y, a partir del 31 de diciembre a las 00:00, leer en privado los mensajes recibidos. El propietario no puede dejarse tarjetas a sí mismo (ocultado en UI y bloqueado con HTTP `403` en la API).
   - Formulario para dejar una tarjeta nueva (`LeaveCardModal`) con **previsualización en vivo de la paleta de colores** al elegir entre los 6 diseños festivos de Fin de Año:
     - Firma (`placeholder="Para que sepa de quién es la tarjeta"`, si queda vacío se guarda como `"Anónimo"`).
     - Mensaje (máximo 400 caracteres, contador visible).
     - Campo *honeypot* oculto (`website`) para frenar bots.
   - `CardModal`, `OpenMyBoardModal` y `OwnerPortalClient` permiten al propietario (una vez alcanzada la medianoche del 31 de diciembre) exportar cada carta como una **hoja escrita elegante** con el mensaje, la firma y `https://fin2026-2027.vercel.app/` en pequeño al pie en formato **«Compartir en Estado de WhatsApp»** (`1080×1920`, 9:16) y **«Descargar PNG»** (`1080×1350`).
   - **Open Graph vertical (`405×720`, optimizado <320 KB para WhatsApp) e invitaciones 9:16 Full HD (`1080×1920`):** Ilustración festiva original (`/images/new-year-backdrop.jpg`) usada en `/opengraph-image` («CREA TU MURO DE MENSAJES DE FIN DE AÑO») y `/[slug]/opengraph-image` («DÉJALE UN MENSAJE A [NOMBRE]»).
   - **Privacidad estricta:** Antes de `unlock_at` nadie (ni el propietario en la vista pública/owner) recibe `message`; tras `unlock_at`, únicamente el propietario autenticado con `x-owner-code` puede leer `message`. Visitantes externos nunca ven textos ajenos.

3. **`/abrir` — Acceso Alternativo de Propietario:**
   - Formulario para introducir enlace o `slug` + clave privada del mural, con detección de murales creados en el dispositivo, moderación (ocultar/mostrar) y exportación de hojas escritas a partir del 31 de diciembre.

4. **`/cafe` (alias `/apoyar`) — Apoyar a José Herrera:**
   - Diseño festivo de Fin de Año con soporte `prefers-reduced-motion` y guardas contra desbordes móviles (`overflow-x-hidden`, `min-w-0`, `break-all`).
   - **Exactamente 2 tarjetas de pago:**
     - **Opción 1 — Pago Móvil (solo Venezuela):** `0102`, `15949430`, `04141448515`, copia individual y «Copiar todo».
     - **Opción 2 — USDT Internacional (ERC-20):** `Ethereum (ERC-20)`, `0x3556f3157068ea5287244a1c13276873c29af0d3`, copia directa.

5. **`/admin` — Panel Superadmin (`noindex, nofollow`):**
   - Autenticación mediante `USERSUPERADMIN` y `CLAVESUPERADMIN` con cookie `HttpOnly` (`fin2026_admin_session`) firmada con HMAC-SHA256.
   - Estadísticas del sistema, creación/edición/eliminación de murales (slug personalizado o aleatorio, cambio de fecha de apertura/expiración, reseteo de clave privada), creación/edición/moderación/eliminación de tarjetas y purga (`expired`, `rate_limits`, o `all` con confirmación explícita `BORRAR TODO`).

### Endpoints Serverless (API)
1. **`POST /api/boards`** — Valida `{ title, theme, ownerPassword }` con `zod`, asigna slug corto de 4 caracteres y `unlockAt = DEFAULT_UNLOCK_MS`, almacena `owner_hash` (`SHA-256` + `CODE_SALT`) y devuelve `{ slug, publicUrl, unlockAt, expiresAt, title, theme }` sin exponer secretos.
2. **`GET /api/boards/[slug]`** — Devuelve metadatos y sobres; solo consulta e incluye `message` cuando `isOwner && isUnlocked` (`now >= unlock_at` con `x-owner-code` válido). Visitantes externos nunca reciben `message` ni tarjetas `is_hidden = 1`.
3. **`POST /api/cards`** — Valida tarjeta + honeypot + rate limit diario por hash de IP (`DAILY_CARD_LIMIT = 30`) e inserta en `cards`.
4. **`PATCH /api/cards/[id]`** — Requiere `x-owner-code` válido (verificado con `timingSafeEqual`) para alternar `is_hidden`.
5. **`GET` / `POST /api/cron/cleanup`** — Protegido con `CRON_SECRET` (`Authorization: Bearer` o `x-cron-secret`); purga muros expirados (`expires_at < now`), tarjetas asociadas y `rate_limits` expirados.
6. **`/api/admin/*`** — Endpoints administrativos protegidos por `requireAdmin`:
   - `GET /api/admin/session`, `POST /api/admin/login`, `POST /api/admin/logout`
   - `GET /api/admin/overview`
   - `POST /api/admin/boards`, `GET / PATCH / DELETE /api/admin/boards/[id]`
   - `POST /api/admin/cards`, `PATCH / DELETE /api/admin/cards/[id]`
   - `POST /api/admin/purge` (`mode: 'expired' | 'rate_limits' | 'all'`)

## 6. Controles de Seguridad
- Prohibido `dangerouslySetInnerHTML`, `innerHTML`, `outerHTML` o `eval`.
- Consultas SQL **parametrizadas** (`args: [...]`) con `@libsql/client`.
- Cabeceras de seguridad en `next.config.ts`: `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy: camera=(), microphone=(), geolocation=()`.
- Nunca exponer `owner_hash`, `ownerPassword`, `CODE_SALT`, `CRON_SECRET`, `TURSO_AUTH_TOKEN`, `USERSUPERADMIN` ni `CLAVESUPERADMIN` al cliente ni al repositorio Git.
