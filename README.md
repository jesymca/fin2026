# Tarjetas de Fin de Año · Cápsula Infinita (2026 — 2027)

Aplicación web estacional para crear un **muro/cápsula con movimiento infinito** de Fin de Año en segundos —sin registro, correos ni contraseñas—, compartir un enlace público por WhatsApp o Instagram para recibir tarjetas con mensajes y desbloquearlas juntos en la fecha programada (por defecto: **31 de diciembre de 2026 a las 00:00 VET**).

Hecho y mantenido por **José Herrera**.

---

## Características principales

- **Muro Infinito (`/` y `/m/[slug]`):** Lienzo espacial interactivo con deriva continua a 60 fps, arrastre/paneo infinito, zoom con rueda o controles, botón para recentrar, respeto a `prefers-reduced-motion` y alternativa accesible en **Vista Cuadrícula**.
- **Cápsula temporal privada:** Antes de `unlock_at`, el muro público solo muestra sobres sellados con la firma y fecha de envío; el texto de los mensajes permanece bloqueado en servidor.
- **Acceso de propietario (`/abrir`):** Al crear un mural se genera un **código privado de 10 caracteres** sin caracteres ambiguos (`0`, `O`, `1`, `I`, `L`). Con el código puedes leer tarjetas antes de medianoche y ocultar o mostrar tarjetas (`PATCH /api/cards/[id]`).
- **Descarga de tarjetas en PNG:** Exportación client-side en alta resolución (`1080×1350`) mediante `<canvas>` (`renderCardToPngBlob`) y botón de compartir archivos cuando el navegador lo soporta.
- **Open Graph dinámico (`/m/[slug]/opengraph-image`):** Tarjeta de vista previa generada automáticamente para compartir en WhatsApp e Instagram.
- **Vista de apoyo (`/cafe`, alias `/apoyar`):** Página festiva simple con copia en un clic para **Pago Móvil (Venezuela)** y **USDT Internacional (red ERC-20)**.

---

## Stack tecnológico

- **Framework:** Next.js 16 (App Router) + React 19 + TypeScript
- **Estilos:** Tailwind CSS v4 (mobile-first)
- **Base de datos:** Turso (libSQL) mediante `@libsql/client`
- **Validación e iconos:** `zod` + `lucide-react`
- **Despliegue y tareas programadas:** Vercel (Serverless + Vercel Cron)

---

## Estructura relevante

- `db/schema.sql` — Esquema SQL (`boards`, `cards`, `rate_limits`) con `ON DELETE CASCADE`.
- `scripts/init-db.ts` — Script CLI (`npm run db:init`) para inicializar el esquema.
- `src/lib/boards.ts` — Lógica de creación, consulta, moderación y purga de cápsulas.
- `src/lib/crypto.ts` — Códigos sin ambiguos, slugs normalizados y SHA-256 + `timingSafeEqual`.
- `src/lib/rate-limit.ts` — Límite diario por hash de IP (`30` tarjetas/día, `15` murales/día).
- `src/app/api/*` — Endpoints Serverless (`/api/boards`, `/api/boards/[slug]`, `/api/cards`, `/api/cards/[id]`, `/api/cron/cleanup`).
- `vercel.json` — Cron diario (`0 5 * * *`) apuntando a `/api/cron/cleanup`.

---

## Desarrollo local

1. **Instala dependencias:**

   ```bash
   npm install
   ```

2. **Configura variables locales (opcional para desarrollo offline):**

   ```bash
   cp .env.example .env.local
   ```

   Si no defines `TURSO_DATABASE_URL` en desarrollo, `src/lib/env.ts` utiliza automáticamente SQLite local en `file:./local-dev.db` y un `CODE_SALT` de desarrollo. Para usar un archivo local explícito en `.env.local`:

   ```env
   TURSO_DATABASE_URL=file:./local-dev.db
   CODE_SALT=tu-salt-local-aleatorio
   APP_BASE_URL=http://localhost:3000
   CRON_SECRET=tu-secreto-cron-local
   ```

3. **Inicializa la base de datos y arranca el servidor:**

   ```bash
   npm run db:init
   npm run dev
   ```

   Abre [http://localhost:3000](http://localhost:3000).

4. **Verificación y pruebas:**

   ```bash
   npm run typecheck
   npm run lint
   npm test
   npm run build
   ```

---

## Configuración de Turso y despliegue en Vercel

### 1. Crear e inicializar la base de datos en Turso

```bash
turso auth login
turso db create fin2026
turso db show --url fin2026
turso db tokens create fin2026
```

Aplica `db/schema.sql` directamente con la CLI de Turso:

```bash
turso db shell fin2026 < db/schema.sql
```

O usando el script del proyecto (con `TURSO_DATABASE_URL` y `TURSO_AUTH_TOKEN` definidos en `.env.local` o en tu entorno):

```bash
npm run db:init
```

> Nota: `ensureSchema()` en `src/lib/db.ts` también ejecuta `CREATE TABLE IF NOT EXISTS` de forma idempotente en el arranque, aunque inicializar con `db/schema.sql` o `npm run db:init` deja las tablas listas antes del primer tráfico.

### 2. Variables de entorno en Vercel

Configura las siguientes variables en **Project Settings → Environment Variables** (nunca subas tokens reales a Git):

| Variable | Descripción | Ejemplo |
| --- | --- | --- |
| `TURSO_DATABASE_URL` | URL `libsql://` de tu base Turso | `libsql://fin2026-usuario.turso.io` |
| `TURSO_AUTH_TOKEN` | Token de lectura/escritura generado con `turso db tokens create` | *(secreto en Vercel)* |
| `CODE_SALT` | Cadena aleatoria larga para hashear códigos privados e IPs diarias | *(generar con `openssl rand -hex 32`)* |
| `APP_BASE_URL` | URL pública canónica para enlaces compartidos y Open Graph | `https://fin2026-2027.vercel.app` |
| `CRON_SECRET` | Secreto Bearer utilizado por Vercel Cron para `/api/cron/cleanup` | *(generar con `openssl rand -hex 32`)* |

### 3. Despliegue

Conecta el repositorio en Vercel o usa `vercel --prod`. El comando de build estándar es `npm run build`, y `vercel.json` registra automáticamente la tarea diaria `/api/cron/cleanup` (`0 5 * * *`). Para la lista completa de verificación en producción, consulta [DEPLOY.md](./DEPLOY.md).

---

## Seguridad implementada

- **Códigos privados hasheados:** Solo se almacena `owner_hash` (`SHA-256(código_normalizado + CODE_SALT)`) y se verifica con `crypto.timingSafeEqual`. `owner_hash` nunca se devuelve al cliente.
- **Sin filtración de mensajes sellados:** Antes de `unlock_at` y sin cabecera `x-owner-code` válida, `GET /api/boards/[slug]` ni siquiera consulta la columna `message` ni la incluye en el JSON.
- **Moderación estricta:** Las tarjetas ocultas (`is_hidden = 1`) se excluyen completamente de `GET /api/boards/[slug]` público y `PATCH /api/cards/[id]` exige `x-owner-code` válido.
- **Protección anti-spam y SQL segura:** Validación con `zod`, campo *honeypot* (`website`), límite diario por hash SHA-256 de IP (`rate_limits`) y consultas SQL parametrizadas con `@libsql/client`.
- **Sin XSS ni cabeceras débiles:** Cero usos de `dangerouslySetInnerHTML`, `innerHTML` o `eval`; `next.config.ts` envía `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin` y `Permissions-Policy`.

---

Con cariño, **José Herrera** · [Invítame un café](/cafe)
