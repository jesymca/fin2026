# AGENT.md — Plataforma de Tarjetas de Fin de Año (Estilo `abeto.app`)

## 1. Objetivo del Proyecto
Construir una aplicación web estacional y viral para **Fin de Año** donde cualquier persona puede crear un **Muro/Cápsula con movimiento infinito de Fin de Año muy lindo** en segundos (sin registro, correo ni contraseñas), compartir un enlace público para recibir **tarjetas con mensajes** y desbloquearlas con un **código privado** en la fecha programada (por defecto: 31 de diciembre a las 00:00).

El proyecto está firmado y mantenido por **José Herrera**, e incluye una invitación cálida a «invitar un café» que lleva a una vista de apoyo (`/cafe`) muy simple, festiva y de Fin de Año con **dos opciones de pago con copia en un clic**:
1. **Pago Móvil (solo Venezuela)**
2. **USDT Internacional (red ERC-20)**

## 2. Stack Tecnológico Obligatorio
- **Runtime / Framework:** Next.js (App Router) con TypeScript (preferido por SSR y Open Graph dinámicos para WhatsApp/Instagram).
- **Base de datos:** Turso (libSQL) usando `@libsql/client`.
- **Estilos:** Tailwind CSS (mobile-first, rápido y limpio).
- **Despliegue:** Vercel (compatible con `npm run build` y Serverless runtime).
- **Seguridad:** Hash SHA-256 con salt para códigos privados, validación de entradas con `zod`, sanitización de salida (sin `dangerouslySetInnerHTML`), rate limiting básico por hash de IP diaria.

## 3. Variables de Entorno (`.env.example`)
> **Nota de seguridad:** Nunca subas tokens reales (`TURSO_AUTH_TOKEN`, `CODE_SALT`, `CRON_SECRET`) al repositorio Git. Configúralos directamente en Vercel Environment Variables o en tu archivo `.env.local` (ignorado por Git).

```env
TURSO_DATABASE_URL=libsql://2026-herrejose.aws-ap-northeast-1.turso.io
TURSO_AUTH_TOKEN=REEMPLAZA_CON_TU_TURSO_AUTH_TOKEN
CODE_SALT=cadena-aleatoria-larga-para-hash
APP_BASE_URL=https://fin2026-2027.vercel.app
CRON_SECRET=cadena-secreta-para-purga
```

## 4. Esquema de Base de Datos (Turso / libSQL)
Definido en `db/schema.sql` con inicialización idempotente (`IF NOT EXISTS`) tanto en script como automática en tiempo de ejecución (`ensureSchema()`):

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
   - Formulario mínimo: Título del mural, selector de tema visual (`gold-night`, `midnight-blue`, `warm-spark`, `minimal-white`), selector de hora de apertura (por defecto `2026-12-31T00:00:00-04:00` o configurable según zona horaria del navegador).
   - Al crear: mostrar pantalla de éxito con:
     - **Enlace público** para compartir (`/m/[slug]`) + botón de copiar / compartir por WhatsApp.
     - **Código privado** (10 caracteres alfanuméricos sin ambiguos como `0/O`, `1/I/L`) con advertencia clara de guardarlo porque **no se puede recuperar**.
   - Bloque de cierre firmado por **José Herrera** con botón **«Invítame un café»** que navega a `/cafe`.

2. **`/m/[slug]` — Vista Pública del Mural:**
   - Muestra el título, tema, cuenta regresiva hasta `unlock_at`, contador de tarjetas recibidas y **Muro Infinito** interactivo (movimiento fluido, arrastre/paneo infinito, zoom y alternativa de vista en cuadrícula accesible).
   - Formulario para dejar una tarjeta nueva:
     - Nombre/firma (opcional; si queda vacío, se muestra como "Anónimo").
     - Mensaje (máximo 400 caracteres, contador visible).
     - Estilo visual de la tarjeta (6 diseños festivos de Fin de Año).
     - Campo *honeypot* oculto para frenar bots.
   - Si ya pasó `unlock_at`, permite ver las tarjetas públicas (`is_hidden = 0`) y descargarlas como imagen. Antes de `unlock_at`, solo muestra sobres/tarjetas cerradas con contador y la firma (sin el texto del mensaje).
   - Enlace discreto y festivo: *«Hecho por José Herrera · Invítame un café»* -> `/cafe`.

3. **`/abrir` — Acceso de Propietario:**
   - Formulario para introducir `slug` + `código privado`.
   - Si el código coincide: desbloquea la vista de gestión del mural (leer todas las tarjetas incluso antes de medianoche, ocultar/mostrar tarjetas inapropiadas, y descargar/compartir captura PNG de cualquier tarjeta).

4. **`/cafe` (alias `/apoyar`) — Apoyar a José Herrera:**
   - Diseño limpio, cálido y festivo de Fin de Año (luces sutiles, destellos dorados, copos/partículas ligeras con soporte para `prefers-reduced-motion`).
   - Encabezado breve agradeciendo el apoyo y firmado por **José Herrera**.
   - **Exactamente 2 tarjetas de pago** lado a lado en escritorio y apiladas en móvil:
     - **Opción 1 — Pago Móvil (solo Venezuela):** `0102`, `15949430`, `04141448515`, copia individual y «Copiar todo».
     - **Opción 2 — USDT Internacional (ERC-20):** `Ethereum (ERC-20)`, `0x3556f3157068ea5287244a1c13276873c29af0d3`, copia directa.
   - Feedback visual inmediato al copiar (`¡Copiado!`) y botones para volver a crear (`/`) o abrir (`/abrir`) un muro.

### Endpoints Serverless (API)
1. **`POST /api/boards`** — Crea el mural con `zod`, UUID, slug único, código privado y `owner_hash` (SHA-256 + `CODE_SALT`).
2. **`GET /api/boards/[slug]`** — Devuelve metadatos y tarjetas; oculta `message` y tarjetas `is_hidden = 1` si no es propietario antes de `unlock_at`.
3. **`POST /api/cards`** — Valida tarjeta + honeypot + rate limit diario por hash de IP e inserta en `cards`.
4. **`PATCH /api/cards/[id]`** — Requiere `x-owner-code` válido para alternar `is_hidden`.
5. **`POST /api/cron/cleanup`** (y `GET` para Vercel Cron, protegido con `CRON_SECRET`) — Purga muros expirados (`expires_at < now`) y registros antiguos de rate limit.

## 6. Dirección Estética y UX
- Estética **navideña y de Fin de Año** cuidada y simple al abrir: tonos noche profunda, dorado cálido, rojo/pino sutil y destellos ligeros sin saturar la lectura.
- **100% responsive (mobile-first):** optimizado para tráfico desde WhatsApp e Instagram Stories.
- **Open Graph (`/m/[slug]`):** metadatos dinámicos (`og:title`, `og:description` e imagen OG generada dinámicamente).

## 7. Controles de Seguridad
- Prohibido `dangerouslySetInnerHTML`, `innerHTML` o `eval`.
- Consultas SQL **parametrizadas** (`args: [...]`) con `@libsql/client`.
- Cabeceras de seguridad: `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`.
- Nunca exponer `owner_hash`, `CODE_SALT`, `CRON_SECRET` ni `TURSO_AUTH_TOKEN` al cliente.

## 8. Criterios de Aceptación y Verificación
1. `npm run build` compila sin errores de TypeScript ni lint.
2. Flujo completo probado: crear mural -> copiar código -> enviar tarjeta -> verificar que antes de `unlock_at` no se filtra `message` en el JSON público -> abrir con código privado -> ocultar tarjeta -> comprobar que desaparece del público.
3. En `/cafe`, verificar que `0102`, `15949430`, `04141448515` y `0x3556f3157068ea5287244a1c13276873c29af0d3` se copian con un clic y se visualizan sin desbordes en móvil.
4. `README.md` claro con pasos exactos para Turso, variables en Vercel y despliegue.
