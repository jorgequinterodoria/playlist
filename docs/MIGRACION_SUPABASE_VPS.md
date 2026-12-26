# Migrar RequestLive a un Supabase propio en el VPS

Guía para pasar la aplicación del Supabase alojado actual al Supabase self-hosted del VPS y activar el panel `/admin` con su historial de actividad.

## 1. Requisitos en el Supabase del VPS

Antes de cambiar la aplicación, comprueba en el VPS:

1. **URL pública con HTTPS.** El navegador de los invitados y el servidor de Next.js deben poder llegar a la API de Supabase. Si la app está en HTTPS, la URL de Supabase también debe serlo (por ejemplo `https://supabase.tudominio.com`); de lo contrario el navegador bloquea las peticiones mixtas y Realtime (WebSocket) no conecta.
2. **Claves API.** En Supabase Studio del VPS → **Project Settings → API** (o **API Keys**) copia:
   - Project URL.
   - Publishable key o anon key (clave pública).
   - Secret key o service_role key (clave privada, solo servidor).
3. **Auth → Providers → Email** activado. Decide si la confirmación por correo estará activa:
   - Si la dejas activa, configura **SMTP propio** (Resend, Brevo, SendGrid, etc.). El SMTP por defecto del self-hosted (Inbucket) no entrega correos a Gmail.
   - Si la desactivas, el registro inicia sesión al instante y no se envían correos de confirmación.
4. **Auth → URL Configuration**:
   - Site URL: `https://tu-app.com` (o `http://localhost:3000` en local).
   - Redirect URLs: `https://tu-app.com/auth/callback` y `http://localhost:3000/auth/callback`.
5. **Realtime** activo (viene habilitado por defecto en el stack self-hosted). `schema.sql` publica `song_requests` y `events` en la publicación `supabase_realtime`.
6. **Acceso a Postgres o SSH al VPS** para ejecutar `schema.sql` y, si hace falta, copiar datos. El puerto de Postgres normalmente no está expuesto a internet: usa el SQL Editor de Studio, `docker compose exec db psql`, o un túnel SSH.

## 2. Crear el esquema en la base nueva

Ejecuta el `schema.sql` completo en el Supabase del VPS. Cualquiera de estas dos opciones sirve:

- **Studio**: SQL Editor → pega el contenido de `schema.sql` → Run.
- **Terminal en el VPS** (desde la carpeta del docker compose de Supabase):

  ```bash
  docker compose exec -T db psql -U postgres -d postgres -v ON_ERROR_STOP=1 < schema.sql
  ```

- **Desde tu máquina con túnel SSH**:

  ```bash
  ssh -L 54322:127.0.0.1:5432 usuario@tu-vps
  # en otra terminal
  psql "postgresql://postgres:TU_PASSWORD@127.0.0.1:54322/postgres" -v ON_ERROR_STOP=1 -f schema.sql
  ```

El script es idempotente. Crea todas las tablas, RLS, funciones RPC, el límite de registro (`enforce_signup_limit`, 21 cuentas por defecto), la tabla `activity_log` y los triggers que alimentan el panel `/admin`.

## 3. Datos y usuarios actuales

Estado actual de la base alojada: **1 usuario confirmado** (`jquintedori@gmail.com`) y **1 evento** (`evento-prueba`). Para ese volumen lo más rápido y seguro es:

1. En el Supabase del VPS crea la cuenta propietaria con el mismo correo (`jquintedori@gmail.com`) desde **Authentication → Users → Add user** (marca el correo como confirmado) o regístrate desde `/login` en la app ya apuntando a la base nueva.
2. Inicia sesión en la app y crea de nuevo el evento (o copia solo las filas de datos si quieres conservarlo tal cual).

### Copiar datos públicos conservando el evento

Si quieres conservar el evento existente y cualquier otro dato público (`dj_profiles`, `events`, `event_secrets`, `song_requests`, `request_private`, `request_votes`), necesitas que el usuario propietario tenga en la base nueva **el mismo UUID** o remapear `owner_id` y `user_id`.

- Exporta solo datos públicos desde la base actual (necesitas la cadena de conexión Postgres de Supabase alojado, p. ej. la de **Connect → Session pooler**):

  ```bash
  pg_dump "$OLD_DB_URL" --data-only --schema=public \
    --exclude-table=public.rate_limits \
    --exclude-table=public.activity_log \
    --exclude-table=public.activity_log_id_seq \
    -f datos_publicos.sql
  ```

- Importa en la base nueva:

  ```bash
  psql "$NEW_DB_URL" -v ON_ERROR_STOP=1 -f datos_publicos.sql
  ```

- Si el UUID del propietario cambió, actualiza las referencias antes o después de importar:

  ```sql
  update public.events set owner_id = '<uuid-nuevo>' where owner_id = '<uuid-viejo>';
  update public.dj_profiles set user_id = '<uuid-nuevo>' where user_id = '<uuid-viejo>';
  ```

- No copies `rate_limits` ni `activity_log` de la base vieja; se regeneran solos. Los triggers de actividad se dispararán con los cambios nuevos.
- Si vas a migrar más de 21 usuarios de Auth, amplía temporalmente `SIGNUP_EXTRA_USERS` y el límite del trigger `enforce_signup_limit` en `schema.sql` antes de ejecutarlo, o crea los usuarios por separado.

### Alternativa: migrar también las cuentas de Auth

Las contraseñas de Supabase Auth se guardan como hashes bcrypt (`encrypted_password`) en `auth.users`; se pueden conservar copiando las tablas `auth.users` y `auth.identities` con `pg_dump --data-only --schema=auth`. Es más delicado porque el esquema de GoTrue cambia entre versiones y la base alojada y el VPS pueden no estar en la misma versión. Con una sola cuenta no compensa; solo tiene sentido si hay varios DJs registrados y se prueba antes en un entorno de staging. La alternativa sin tocar `auth` es recrear las cuentas en el Supabase nuevo y avisar a los usuarios (o enviarles recuperación de contraseña).

## 4. Cambiar las variables de entorno de la app

Actualiza `.env.local` (y las variables del despliegue en Vercel/Netlify/servidor):

```dotenv
NEXT_PUBLIC_SUPABASE_URL=https://supabase.tudominio.com
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=<publishable-o-anon-key-del-vps>
SUPABASE_SERVICE_ROLE_KEY=<secret-o-service_role-key-del-vps>
NEXT_PUBLIC_APP_URL=https://tu-app.com
APP_SECRET=<se mantiene el secreto actual>
SIGNUP_EXTRA_USERS=20
SUPERADMIN_EMAILS=jquintedori@gmail.com
```

Notas:

- No cambies `APP_SECRET` si ya tienes invitados con cookies `rl_device` activas; si se cambia, los dispositivos pierden sus cuotas/votos previos (no afecta a los datos guardados).
- Las variables `NEXT_PUBLIC_*` se incrustan en el build: después de cambiarlas hay que **reiniciar `npm run dev`** o **volver a desplegar/construir** en producción.
- `SUPABASE_SERVICE_ROLE_KEY` admite tanto la service_role key clásica como la secret key nueva del self-hosted; nunca debe llevar el prefijo `NEXT_PUBLIC_`.
- El deploy de la app debe poder alcanzar la URL del Supabase del VPS (firewall/reverse proxy/DNS) y esta debe tener certificado TLS válido.

## 5. Verificación después del cambio

1. Abre `/login` e inicia sesión con `jquintedori@gmail.com`.
2. Debe aparecer el botón **Superadmin** en el panel; abre `/admin` y revisa Usuarios, Eventos y listas y Actividad.
3. Crea o abre un evento, entra a `/e/<slug>` como invitado, envía un pedido y vota.
4. Comprueba que el pedido y el voto aparecen en vivo (Realtime) en el panel del DJ, en la vista del invitado y en Modo TV.
5. Vuelve a `/admin` y confirma que en **Actividad** aparecen las acciones nuevas (pedido, voto, sesión, evento...).
6. Prueba el registro desde `/login` si la confirmación por correo está activa (debe llegar el correo y `/auth/callback` debe funcionar).

## 6. Rollback

Si algo falla, restaura las variables de entorno anteriores (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SERVICE_ROLE_KEY`) y vuelve a desplegar. La base alojada no se modifica durante la migración, así que sigue disponible tal cual.
