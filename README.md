# Tarjetas de Fin de Año · Cápsula Infinita (2026 — 2027)

Aplicación web estacional para crear un **muro/cápsula con movimiento infinito** de Fin de Año en segundos —sin registro ni correos—, eligiendo tu propia clave privada para obtener un **enlace corto de 4 caracteres** (`/{slug}`), compartirlo por WhatsApp para recibir tarjetas selladas y desbloquearlas juntas el **31 de diciembre al sonar el cañonazo (`2027-01-01T00:00:00-04:00`)**.

Hecho y mantenido por **José Herrera**.

---

## Características principales

- **Enlaces cortos de 4 caracteres (`/{slug}`):** Al crear un mural en `/` escribes **Tu nombre**, eliges la atmósfera visual (cambiando toda la pantalla en vivo con vista previa), defines tu **clave privada** (4–64 caracteres) y obtienes un enlace corto sin ambiguos (`0/o/1/i/l`), además de guardarse localmente en el dispositivo para autocompletarse en **«Abrir mi mural»**.
- **Muro Infinito (`/` y `/{slug}`):** Lienzo espacial interactivo a 60 fps con deriva continua, arrastre infinito, zoom, botón para recentrar, soporte `prefers-reduced-motion` y **Vista Cuadrícula** accesible.
- **Privacidad estricta hasta el cañonazo del 31 de diciembre y solo para el propietario:** Todas las tarjetas permanecen selladas hasta el **31 de diciembre al sonar el cañonazo** (`2027-01-01T00:00:00-04:00`, `DEFAULT_UNLOCK_MS`), incluso para el dueño. Una vez abiertas, **únicamente el propietario** (con su clave privada) puede leer los mensajes; los visitantes externos nunca ven los textos de otro mural.
- **Modal «Abrir mi mural» + «Este es mi mural» + `/abrir`:** El botón **«Abrir mi mural»** autocompleta el enlace creado desde ese dispositivo (solo pide la contraseña y, si es incorrecta, muestra los murales creados desde ese teléfono/navegador). Dentro del mural también está **«Este es mi mural»**, y el propietario no puede enviarse tarjetas a sí mismo.
- **Previsualización de paleta y animación 3D al enviar (`LeaveCardModal`):** Al elegir entre los 6 diseños de tarjeta toda la hoja cambia de paleta en vivo, y al enviar se ejecuta un plegado 3D (`idle → folding → sent`, GPU-only con `perspective: 1100px`, destello dorado y respaldo automático si falla la red).
- **Sobres 3D interactivos y «Abrir todas» (`EnvelopeCard3D`):** Al desbloquearse el 31 de diciembre en `/abrir`, en «Abrir mi mural» y en `/{slug}`, cada tarjeta comienza como un sobre sellado con solapa triangular 3D (`sealed → opening → revealed`, con apertura escalonada en «Abrir todas», soporte de teclado `Enter`/`Space` y reducción a `fade` de `150 ms` con `prefers-reduced-motion: reduce`).
- **Hoja escrita para Estados de WhatsApp (9:16) e invitaciones verticales:** Al abrir sus cartas el 31 de diciembre, el propietario puede exportar cada mensaje como una **hoja escrita elegante** (con el escrito, la firma destacada y `https://fin2026-2027.vercel.app/` en pequeño al pie) en formato **Estado de WhatsApp (`1080×1920`)** o **PNG (`1080×1350`)**, además de imágenes verticales 9:16 para invitar a dejar mensajes.
- **Open Graph vertical llamativo (`/opengraph-image` y `/{slug}/opengraph-image`):** Ilustración vertical festiva exclusiva para la portada (`CREA TU MURO DE MENSAJES DE FIN DE AÑO`) y para cada mural (`DÉJALE UN MENSAJE A [NOMBRE]`).
- **Apoyo en modal y página (`/cafe`, alias `/apoyar`):** **«Invítame un café»** abre un modal festivo inmediato con copia en un clic para **Pago Móvil (Venezuela)** y **USDT Internacional (ERC-20)** (también disponible en `/cafe`).
- **Panel Superadmin (`/admin`):** Consola privada protegida por cookie `HttpOnly` firmada con HMAC-SHA256 (`USERSUPERADMIN` / `CLAVESUPERADMIN`) con CRUD completo de murales/tarjetas, herramienta de purga (`expired`, `rate_limits`, `all`) y módulo de **Filtro de Ofensas Venezolanas**: detecta insultos automáticamente, los reemplaza al desbloquear por el aviso en rojo *(En este espacio usaron una palabra detectada como ofensa y el espacio no fue creado para eso)* seguido de un deseo aleatorio de 2027 distinto por tarjeta, e incluye **«Habilitar todos los filtros»** y excepciones individuales por palabra u oración (p. ej. expresiones venezolanas afectivas sin intención ofensiva).

---

## Stack tecnológico

- **Framework:** Next.js 16 (App Router) + React 19 + TypeScript
- **Estilos:** Tailwind CSS v4 (mobile-first)
- **Base de datos:** Turso (libSQL) mediante `@libsql/client`
- **Validación e iconos:** `zod` + `lucide-react`
- **Despliegue y cron:** Vercel (Serverless + Vercel Cron)

---

## Estructura relevante

- `db/schema.sql` — Esquema SQL (`boards`, `cards`, `rate_limits`) con `ON DELETE CASCADE`.
- `scripts/init-db.ts` — Script CLI (`npm run db:init`) para inicializar el esquema.
- `src/lib/boards.ts` — Lógica de creación, consulta, moderación, purga y operaciones Superadmin.
- `src/lib/crypto.ts` — Slugs cortos, SHA-256 + `timingSafeEqual` y tokens HMAC para `/admin`.
- `src/lib/admin-auth.ts` — Autenticación Superadmin mediante cookie `HttpOnly` (`fin2026_admin_session`).
- `src/lib/rate-limit.ts` — Límite diario por hash de IP (`30` tarjetas/día, `15` murales/día).
- `src/app/api/*` — Endpoints públicos (`/api/boards`, `/api/boards/[slug]`, `/api/cards`, `/api/cards/[id]`, `/api/cron/cleanup`) y administrativos (`/api/admin/*`).
- `vercel.json` — Cron diario (`0 5 * * *`) apuntando a `/api/cron/cleanup`.

---

## Desarrollo local

1. **Instala dependencias:**

   ```bash
   npm install
   ```

2. **Configura variables locales:**

   ```bash
   cp .env.example .env.local
   ```

   Si no defines `TURSO_DATABASE_URL` en desarrollo, `src/lib/env.ts` utiliza automáticamente SQLite local en `file:./local-dev.db` y un `CODE_SALT` de desarrollo. Para usar almacenamiento local y habilitar `/admin` en local, configura en `.env.local` (ignorado por Git):

   ```env
   TURSO_DATABASE_URL=file:./local-dev.db
   CODE_SALT=tu-salt-local-aleatorio
   APP_BASE_URL=http://localhost:3000
   CRON_SECRET=tu-secreto-cron-local
   USERSUPERADMIN=tu-usuario-admin-local
   CLAVESUPERADMIN=tu-clave-admin-segura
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

O mediante el script del proyecto (con `TURSO_DATABASE_URL` y `TURSO_AUTH_TOKEN` definidos en `.env.local` o en tu entorno):

```bash
npm run db:init
```

> Nota: `ensureSchema()` en `src/lib/db.ts` también ejecuta `CREATE TABLE IF NOT EXISTS` de forma idempotente en tiempo de ejecución.

### 2. Variables de entorno en Vercel

Configura estas variables en **Project Settings → Environment Variables** (nunca subas valores reales al repositorio Git):

| Variable | Descripción | Ejemplo |
| --- | --- | --- |
| `TURSO_DATABASE_URL` | URL `libsql://` de tu base Turso | `libsql://fin2026-usuario.turso.io` |
| `TURSO_AUTH_TOKEN` | Token de lectura/escritura generado con `turso db tokens create` | *(secreto en Vercel)* |
| `CODE_SALT` | Cadena aleatoria larga para hashear claves privadas e IPs diarias | *(generar con `openssl rand -hex 32`)* |
| `APP_BASE_URL` | URL pública canónica para enlaces cortos y Open Graph | `https://fin2026-2027.vercel.app` |
| `CRON_SECRET` | Secreto Bearer utilizado por Vercel Cron para `/api/cron/cleanup` | *(generar con `openssl rand -hex 32`)* |
| `USERSUPERADMIN` | Usuario para acceder al panel `/admin` | `tu-usuario-superadmin` |
| `CLAVESUPERADMIN` | Clave secreta para iniciar sesión en `/admin` | *(clave fuerte en Vercel)* |

### 3. Despliegue y limpieza previa al lanzamiento

Conecta el repositorio en Vercel o ejecuta `vercel --prod`. Antes de abrir el sitio al público tras tus pruebas de humo en producción, entra a **`/admin`** con `USERSUPERADMIN` y `CLAVESUPERADMIN`, abre la sección de purga total y confirma **`BORRAR TODO`** para dejar `0` murales, `0` tarjetas y `0` rate limits de prueba. Consulta la guía paso a paso en [DEPLOY.md](./DEPLOY.md).

---

## Seguridad implementada

- **Claves privadas hasheadas:** Solo se almacena `owner_hash` (`SHA-256(clave_recortada + CODE_SALT)` sensible a mayúsculas/minúsculas) y se valida con `crypto.timingSafeEqual`. Nunca se devuelve `owner_hash` ni la clave en JSON.
- **Sin filtración de mensajes privados:** `GET /api/boards/[slug]` solo consulta e incluye la columna `message` cuando **ambas** condiciones se cumplen: `now >= unlock_at` **y** la cabecera `x-owner-code` coincide con `owner_hash`. Visitantes externos nunca reciben `message` (ni antes ni después del 31/12). `/admin` mantiene acceso completo mediante sesión Superadmin.
- **Moderación estricta:** Las tarjetas ocultas (`is_hidden = 1`) se excluyen completamente de `GET /api/boards/[slug]` público y `PATCH /api/cards/[id]` exige `x-owner-code` válido.
- **Panel Superadmin aislado:** Todas las rutas `/api/admin/*` verifican una cookie `HttpOnly`, `SameSite=Lax` (`Secure` en producción) firmada con HMAC-SHA256 derivada de `CODE_SALT` y `CLAVESUPERADMIN`, y `/admin` lleva `robots: { index: false, follow: false }`.
- **Anti-spam y SQL segura:** Validación con `zod`, *honeypot* (`website`), límite diario por hash SHA-256 de IP (`rate_limits`) y consultas SQL parametrizadas con `@libsql/client`.
- **Sin XSS ni cabeceras débiles:** Cero usos de `dangerouslySetInnerHTML`, `innerHTML` o `eval`; `next.config.ts` envía `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin` y `Permissions-Policy`.

---

Con cariño, **José Herrera** · [Invítame un café](/cafe)
