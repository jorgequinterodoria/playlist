# RequestLive

Aplicación para pedir canciones durante eventos: Next.js App Router, TypeScript, Tailwind CSS, Supabase Realtime y búsqueda en iTunes Search.

## Desarrollo local

1. Crea un proyecto en [Supabase](https://supabase.com/), abre **SQL Editor** y ejecuta el contenido completo de [`schema.sql`](./schema.sql).
2. En **Project Settings → API** copia la Project URL, la publishable key y la service_role key.
3. Copia `.env.example` a `.env.local` y completa las variables. `APP_SECRET` debe ser un secreto aleatorio de al menos 32 caracteres. No expongas `SUPABASE_SERVICE_ROLE_KEY` ni `APP_SECRET` en variables `NEXT_PUBLIC_*`.
4. Ejecuta:

   ```bash
   npm install
   npm run dev
   ```

5. Habilita **Email** en **Authentication → Providers** de Supabase. El registro usa el flujo estándar de Supabase Auth con verificación por correo: tras crear la cuenta, el usuario recibe un enlace de confirmación que lo lleva a `/auth/callback` y luego inicia sesión. Configura en **Authentication → URL Configuration → Redirect URLs** tanto `http://localhost:3000/auth/callback` como `${NEXT_PUBLIC_APP_URL}/auth/callback` en producción. Si tu proyecto tiene desactivada la confirmación por correo, Supabase iniciará sesión directamente tras el registro. Opcionalmente, añade `NEXT_PUBLIC_TURNSTILE_SITE_KEY` y configura el secreto de Cloudflare Turnstile en **Authentication → Attack Protection** para proteger el registro con CAPTCHA.
6. Abre `http://localhost:3000/dashboard` o `http://localhost:3000/login` para registrarte o iniciar sesión.
7. Crea eventos después de iniciar sesión. Se guardarán vinculados a tu usuario y aparecerán en **Mis eventos** al volver a entrar. La llave privada de anfitrión sigue disponible como acceso alternativo para eventos antiguos o recuperación.
8. En **Perfil**, guarda tu nombre artístico y tus enlaces de Instagram/Facebook. En cada evento, **Afiche PNG** descarga la plantilla con el QR del evento y solo los datos de perfil que hayas completado; **QR SVG** descarga el código sin el afiche.

Si ya tenías una base de datos configurada, vuelve a ejecutar `schema.sql` para crear la tabla de perfiles del DJ, la tabla `rate_limits` del limitador compartido, la tabla `activity_log` y sus triggers de auditoría, la columna `song_requests.is_explicit`, el trigger `enforce_signup_limit`, la función transaccional `create_event`, la función actualizada `submit_song_request`, las funciones de rate limit, el trigger atómico de votos (`vote_count + 1` / `- 1`), los índices parciales de cola activa e historial y las políticas RLS actualizadas (los invitados solo leen pedidos aprobados/sonando/reproducidos y el propietario lee todos los de sus eventos). El script es idempotente, endurece las funciones con `search_path` fijo y revoca su ejecución pública cuando son triggers. Las políticas RLS usan las funciones `security definer` `is_event_public` / `is_event_owner` para comprobar visibilidad y propiedad sin necesitar privilegios SELECT sobre columnas privadas como `events.owner_id`; sin esta actualización, Realtime y REST devuelven `permission denied for table events` a usuarios autenticados y los pedidos no pueden guardar la marca de contenido explícito.

## Realtime de Supabase

El SQL agrega `public.song_requests` a `supabase_realtime` con:

```sql
ALTER PUBLICATION supabase_realtime ADD TABLE song_requests;
```

Si tu proyecto ya tenía esa tabla publicada, el script lo detecta y no intenta añadirla dos veces. También puedes verificar/activar la tabla desde **Database → Publications → supabase_realtime** en el Dashboard de Supabase. Las políticas RLS dejan lectura pública solo de pedidos visibles (`approved`, `playing`, `played`) de eventos públicos, y lectura completa al propietario de sus propios eventos; las escrituras las hacen los Route Handlers con la service role key, después de validar límites, PIN y llave de anfitrión.

El navegador crea un canal por evento y suscribe `INSERT`, `UPDATE` y `DELETE` de `song_requests` con filtro por `event_id`; también escucha `UPDATE` en `events` y fusiona todos los campos públicos del evento (nombre, límite, aprobación, PIN, pausa y fecha) para reflejar cambios en vivo. Antes de suscribirse, el cliente sincroniza el token de sesión con `syncRealtimeAuth`: tras una recarga completa Supabase inicializa la sesión de forma asíncrona y unirse antes de tiempo haría que el canal entrara como `anon`, ocultando pedidos pendientes al anfitrión por RLS. El cleanup de cada efecto llama a `removeChannel`, de modo que React Strict Mode no deja listeners activos duplicados. El mismo canal usa Presence para estimar invitados conectados. Los paneles abiertos con llave de anfitrión (sin ser propietario) o con el socket caído hacen polling de respaldo cada 8 s o 5 s respectivamente, y reconcilian la cola sin perder páginas antiguas del historial. El SQL publica ambas tablas; si alguna ya estaba publicada, omite su correspondiente `ALTER PUBLICATION`.

## Rutas y estructura

```text
public/
  request-poster-template.png   plantilla para descargar el afiche con QR
src/
  app/
    api/auth/capacity/          cupos disponibles de la beta de registro
    api/events/                 creación y lectura del evento
    api/profile/                lectura y actualización del perfil del DJ
    api/events/[slug]/          lectura pública, cola, votos y gestión
    api/search/                 proxy de iTunes Search
    admin/                      panel de superadmin (solo SUPERADMIN_EMAILS)
    dashboard/                  panel autenticado del anfitrión/DJ
    login/                      registro e inicio de sesión por email y contraseña
    auth/callback/              callback de verificación de Supabase Auth
    e/[slug]/                   experiencia móvil del invitado (SSR + metadata/OG)
    e/[slug]/tv/                Modo TV: pantalla de fiesta para proyector/TV
    error.tsx, not-found.tsx    boundaries y páginas de error
    robots.ts                   bloquea rutas privadas para buscadores
  components/
    admin/                      panel de superadmin: usuarios, eventos, listas y actividad
    host/                       panel del anfitrión, cola, ajustes y onboarding
    guest/                      experiencia del invitado, formulario, cola y Realtime
    tv/                         pantalla y tablero del Modo TV
    party-visuals.tsx           ecualizador animado y efecto boom reutilizables
    use-event-realtime.ts       canal Realtime de invitados y Modo TV
    login-form.tsx              formulario cliente de acceso/registro
  instrumentation.ts            registro estructurado de errores de petición
  lib/
    client/                     id de dispositivo, votos/pedidos locales y lectura JSON segura
    server/                     hashes, autorización, datos de evento, logs y rate limit
    supabase/                   cliente público, sincronización Realtime y cliente server-side
tests/
  unit/                         pruebas Vitest de helpers puros y seguridad
  e2e/                          pruebas Playwright de páginas públicas
docs/ROADMAP.md                 paquetes premium implementados y pendientes
docs/MIGRACION_SUPABASE_VPS.md  guía para migrar a un Supabase self-hosted en VPS
.github/workflows/ci.yml        lint, typecheck, tests y build en CI
schema.sql                      esquema, propiedad de eventos, RLS y triggers
```

La service role key solo se usa en servidor. Los hashes de PIN/anfitrión y los identificadores seudónimos de dispositivo se guardan en tablas privadas sin políticas de lectura pública. El cliente de navegador y el helper de servidor usan `@supabase/ssr`; `src/proxy.ts` renueva sesiones solo en `/dashboard`, `/admin`, `/login` y `/auth/*` (Next.js 16 denomina `proxy` al punto de entrada que antes se llamaba `middleware`). La búsqueda usa el endpoint del servidor para evitar CORS y no necesita una API key. Cada resultado incluye el `previewUrl` de iTunes para escuchar una vista previa con un solo reproductor activo, y la marca `explicit` derivada de `trackExplicitness`. Como la búsqueda de iTunes suele devolver la versión limpia (`cleaned`) de las canciones explícitas, el servidor consulta `/lookup` para reemplazarla por su versión `explicit` equivalente antes de responder; al elegir una canción, la marca `is_explicit` se guarda con el pedido y el panel del DJ muestra la insignia **E** en la cola y en “Sonando ahora”.

La página `/e/<slug>` se renderiza en servidor con el evento y la cola inicial (sin spinner inicial ni fetch extra al montar) y genera metadata canónica, Open Graph/Twitter e imagen OG dinámica en `/e/<slug]/opengraph-image`. `NEXT_PUBLIC_APP_URL` se usa como `metadataBase` para las URLs absolutas. La API del evento separa siempre la cola activa del historial (los pedidos activos nunca quedan ocultos por el límite de 60) y pagina el historial del anfitrión con un cursor keyset `historyBefore` + `historyBeforeId`, de modo que los pedidos con la misma marca de tiempo no se saltan; el panel muestra “Cargar pedidos anteriores”. Las peticiones de gestión reutilizan la misma consulta del evento y `getAuthenticatedUser` valida con `getUser()` una sola vez.

## Paquete Fiesta Visual y Modo TV

- La canción en estado `playing` muestra un **ecualizador animado** y un efecto **boom** en el panel del DJ (“Sonando ahora” y cola) y en la cola del invitado; con `prefers-reduced-motion` queda un ecualizador estático.
- Cuando empieza a sonar una canción pedida por el invitado, aparece el aviso **“¡Tu canción está sonando!”** con confeti y se oculta solo o al cerrarlo. El navegador guarda los IDs de pedidos propios por evento en `localStorage` (con respaldo en memoria), de modo que funciona tras recargar y con pedidos pendientes de aprobación.
- **Modo TV** (`/e/[slug]/tv`) ofrece una pantalla oscura a tamaño completo para proyector o TV: canción actual con ecualizador/boom y marca `E`, próximos 4 pedidos aprobados, QR del evento, contador de invitados, estado de pausa/conexión y botón de pantalla completa. Se abre desde **Modo TV** en el panel del DJ. Escucha Realtime y, si el socket no está conectado, hace polling de respaldo cada 8 s. El Presence excluye las claves `host:` y `tv:` para que el contador de invitados no cuente al DJ ni a las pantallas.
- El detalle del Paquete Fiesta Visual y el contexto de los paquetes pendientes (**DJ Pro** y **Marca y Comunidad**) están en [`docs/ROADMAP.md`](./docs/ROADMAP.md).

## Límite de registro beta

El registro está limitado por defecto a **20 DJs adicionales** además de la cuenta propietaria (21 cuentas en total). `SIGNUP_EXTRA_USERS` permite cambiar ese número (valor por defecto `20`).

- `/api/auth/capacity` consulta con la service role key cuántas cuentas existen y devuelve `{ limit, used, remaining, open }`.
- La pantalla de acceso muestra los lugares restantes al elegir **Crear cuenta** y bloquea el envío cuando el cupo está lleno. Antes de llamar a `supabase.auth.signUp` se vuelve a consultar la capacidad para evitar usar un dato viejo.
- `schema.sql` incluye el trigger `enforce_signup_limit` sobre `auth.users`, que rechaza inserciones cuando ya existen 21 cuentas. Es el candado definitivo ante registros simultáneos o llamadas directas a la API de Supabase. Si cambias `SIGNUP_EXTRA_USERS`, actualiza también el `21` del trigger y vuelve a ejecutar `schema.sql` (o al menos el bloque del trigger) en Supabase.
- Las cuentas sin confirmar también ocupan cupo; si necesitas liberar un lugar, elimina el usuario desde **Authentication → Users** en Supabase.

## Panel de superadmin

El panel `/admin` muestra una vista completa de la aplicación y solo es accesible para las cuentas indicadas en `SUPERADMIN_EMAILS` (por defecto `jquintedori@gmail.com`). La autorización se valida en servidor con `getAuthenticatedUser()` + `isSuperAdminEmail()`: si no hay sesión redirige a `/login` y si la cuenta no es superadmin redirige a `/dashboard`. El enlace **Superadmin** aparece en la cabecera del panel del DJ solo para esas cuentas.

- **Usuarios**: todas las cuentas de Supabase Auth con correo, alta, último acceso, verificación de correo, proveedor, perfil de DJ, eventos, pedidos y votos acumulados.
- **Eventos y listas**: todos los eventos con su dueño, ajustes (pausa, aprobación manual, visibilidad, PIN), fechas, contadores por estado y la lista completa de canciones pedidas (título, artista, quién pidió, dedicatoria, contenido explícito, votos y fechas).
- **Actividad**: cronología de acciones registrada por triggers de Postgres en `public.activity_log`: registros, confirmaciones de correo, inicios de sesión, cambios de perfil, creación/edición/pausa/eliminación de eventos, pedidos nuevos, cambios de estado, ediciones/eliminaciones de pedidos y votos. Los triggers se ejecutan con `security definer` y la tabla solo es legible por `service_role`; nunca se muestran hashes de PIN/llave de anfitrión, hashes de dispositivos/votantes ni tokens.
- Para activar el historial de actividad debes volver a ejecutar `schema.sql` en Supabase. Sin esa actualización el panel funciona igual, pero muestra un aviso indicando que la actividad aún no está activa. Las acciones previas a la actualización no se registran retroactivamente; los usuarios, eventos y listas existentes sí aparecen de inmediato.
- `/admin` está bloqueado en `robots.txt`, es `noindex, nofollow` y `src/proxy.ts` renueva la sesión también en esa ruta.

El panel `/dashboard` también carga en servidor el correo, los eventos y el perfil del DJ y los pasa como datos iniciales al componente cliente: al montar no se llama a `/api/events` ni `/api/profile`, desaparece el parpadeo de onboarding/carga y el evento activo solo se restaura desde `sessionStorage`. `/dashboard` y `/login` declaran metadata privada `noindex, nofollow`, `/login` separa la página servidor (metadata) del formulario cliente y `/robots.txt` bloquea `/dashboard`, `/admin`, `/login`, `/auth/` y `/api/`. Los componentes grandes se dividieron en `components/host/*` y `components/guest/*`, con reducers de Realtime puros en `src/lib/realtime.ts` cubiertos por pruebas unitarias. `src/instrumentation.ts` implementa `onRequestError` para registrar errores no controlados como JSON estructurado con método, ruta sin query y contexto de render, sin incluir cabeceras ni tokens.

Los errores de servidor se registran como JSON estructurado (`scope`, `message`, `error`, `timestamp` y campos seguros como `slug` o `requestId`) mediante `src/lib/server/logger.ts`, sin incluir tokens, PINs ni cuerpos de petición. Las rutas cliente leen respuestas con un helper que evita mostrar errores técnicos en inglés cuando un proxy devuelve HTML. Hay `error.tsx`, `global-error.tsx`, `not-found.tsx` y `loading.tsx`, además de foco visible, contraste mejorado, etiquetas ARIA en botones de icono, regiones `aria-live` y respeto por `prefers-reduced-motion`.

Los invitados se identifican mediante una cookie `HttpOnly` firmada con HMAC (`rl_device`) emitida por el servidor; el `deviceId` del cliente ya no se confía para cuotas de pedidos, votos únicos ni rate limits. El limitador de frecuencia usa funciones atómicas en Postgres (`consume_rate_limit` / `check_rate_limit`) con claves hasheadas, por lo que funciona entre instancias serverless; si las funciones no están disponibles hace fallback al limitador en memoria. Los límites por IP usan `x-forwarded-for`/`x-real-ip`, así que despliega detrás de un proxy de confianza (Vercel/Netlify los establecen). La cabecera `next.config.ts` aplica CSP, HSTS, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy` y `X-Content-Type-Options`.

El límite de intentos de PIN es independiente por IP y dispositivo. Para producción se recomienda configurar Turnstile en el registro y valorar un CAPTCHA o rate limit más estricto en los endpoints públicos si el evento es de gran tamaño.

## Despliegue

1. Sube el repositorio a GitHub e impórtalo en Vercel (framework Next.js detectado automáticamente).
2. Añade las mismas variables de `.env.example` en **Project Settings → Environment Variables** para Preview y Production. Usa `NEXT_PUBLIC_APP_URL` con el dominio HTTPS de producción.
3. Ejecuta `npm run build` localmente o deja que Vercel construya y despliegue.
4. En Supabase, comprueba que la tabla `song_requests` está en la publicación Realtime y que RLS sigue activado.
5. Comparte el QR PNG/SVG generado en el panel o imprime el enlace `/e/<slug>`.

Para migrar la app a un Supabase propio en un VPS (esquema, datos, Auth, variables de entorno y verificación), consulta [`docs/MIGRACION_SUPABASE_VPS.md`](./docs/MIGRACION_SUPABASE_VPS.md).

Para Netlify, [`netlify.toml`](./netlify.toml) excluye del secrets scan solo `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` y `NEXT_PUBLIC_TURNSTILE_SITE_KEY`, porque son públicas y se incluyen intencionalmente en el cliente. `SUPABASE_SERVICE_ROLE_KEY` y `APP_SECRET` siguen bajo escaneo y no deben añadirse a la lista de exclusión.

## Prueba de concurrencia manual

1. En una ventana abre `/dashboard`, crea el evento y deja el panel visible.
2. En una segunda pestaña o ventana privada abre el enlace del evento `/e/<slug>`. Busca una canción o usa el formulario manual y envía el pedido.
3. Comprueba que aparece en el panel y en el feed del invitado sin recargar; apruébalo y verifica el nuevo estado en ambas pantallas.
4. Vota una vez en la segunda pestaña. El contador debe aumentar optimistamente y reconciliarse con el cambio Realtime; vuelve a pulsar para confirmar que no acepta un segundo voto del mismo dispositivo.
5. Abre una tercera pestaña como otro invitado, manda otro pedido y observa cómo se reordena la cola. Prueba también “Sonando”, pausar/reanudar, rechazar y limpiar historial.
6. Para una prueba real de concurrencia, abre dos sesiones de invitado independientes antes de enviar el mismo título/artista: la restricción única parcial de Postgres debe aceptar solo una solicitud activa.

## Tests y CI

```bash
npm run typecheck
npm run test          # Vitest: cola, formulario, auth, seguridad, dispositivos, Realtime y logs
npm run test:e2e      # Playwright: portada, login y, opcionalmente, un evento real
```

Para probar un evento real con Playwright define `E2E_EVENT_SLUG=<slug>` (por ejemplo `E2E_EVENT_SLUG=boda-ana-luis npm run test:e2e`). La primera vez instala el navegador con `npx playwright install chromium`. El workflow `.github/workflows/ci.yml` ejecuta lint, typecheck, tests unitarios y build en cada push/PR a `main`, y Playwright en un job aparte con variables de entorno de prueba.

## Comandos

```bash
npm run dev
npm run lint
npm run typecheck
npm run test
npm run test:e2e
npm run build
```
