# Post de Facebook — beta de RequestLive para amigos DJ

Capturas reales de la app en `docs/marketing/facebook/` (tomadas con datos de demostración: evento «Boda de Sofía & Dani»).

## Archivos

Adjunta las imágenes en este orden:

1. `01-portada.png` — portada de RequestLive.
2. `02-vista-invitado.png` — vista móvil del invitado con la cola en vivo.
3. `03-buscar-cancion.png` — búsqueda de canción con vista previa y marca de contenido explícito.
4. `04-modo-tv.png` — Modo TV para proyector con QR, canción actual y próximos pedidos.
5. `05-registro-beta.png` — registro con el contador de lugares de la beta.

## Copy principal (listo para copiar)

🎧 Amigos DJs: estoy abriendo la beta de **RequestLive** y quiero compartirla primero con ustedes.

La idea es simple: que los invitados pidan canciones desde su celular escaneando un QR, sin instalar ninguna app y sin interrumpirte en la cabina. Ellos buscan la canción, la escuchan antes de pedirla y votan por las de otros; tú desde tu panel apruebas, ordenas y controlas lo que suena.

Así funciona:

1️⃣ **Creas tu evento** en el panel: nombre, fecha, límite de pedidos por persona, aprobación manual de canciones y pausa cuando quieras.

2️⃣ **Compartes el QR o el enlace** con los invitados. Ellos entran desde el navegador, sin descargar nada.

3️⃣ **Los invitados piden y votan.** Buscan en el catálogo de iTunes, escuchan una vista previa antes de pedir, o escriben la canción manualmente si no aparece. Cada pedido puede llevar el nombre de quien lo pide y una dedicatoria.

4️⃣ **Tú diriges la fiesta.** Apruebas o rechazas pedidos, ves la cola ordenada por votos, marcas la canción que está sonando, pausas la recepción y limpias el historial al terminar.

5️⃣ **Modo TV para el proyector.** La canción actual con ecualizador animado, los próximos pedidos, el QR para que entren más invitados y el contador de personas conectadas.

6️⃣ **Aviso para el invitado:** cuando su canción empieza a sonar le aparece un “¡Tu canción está sonando!” con confeti. Y en tu perfil puedes guardar tu nombre artístico y tus redes; el afiche con QR sale listo para imprimir o compartir.

🎟️ **Beta limitada a 20 DJs.** Voy a abrir solo **20 cuentas nuevas** además de la mía (21 en total). Cuando se ocupen esos lugares, el registro se cierra automáticamente.

Si quieres uno de los 20 lugares, comenta **“YO”** o mándame DM y te paso el acceso. Si ya tienes cuenta, entra normal desde el login. 💜

*Datos de las capturas: evento de prueba.*

## Versión corta (opcional)

🎧 Amigos DJs: abrí la beta de **RequestLive**, una app para que tus invitados pidan canciones por QR desde el celular (sin instalar nada), escuchen una vista previa antes de pedir y voten por la cola. Tú apruebas, ordenas y controlas todo desde el panel, y puedes poner el **Modo TV** en el proyector con la canción actual, los próximos pedidos y el QR del evento.

Solo voy a dar **20 cuentas nuevas de DJ** además de la mía. Si quieres una, comenta “YO” o mándame DM. 💜

## Comentario sugerido (con el enlace)

> Aquí está el acceso: **[ENLACE_A_TU_APP]** — el registro está abierto mientras queden lugares de la beta (se ve el contador al elegir “Crear cuenta”). Cualquier duda me escriben por DM.

## Texto alternativo de las imágenes

- `01-portada.png`: Portada de RequestLive con el título “La música de tu evento, en sus manos”.
- `02-vista-invitado.png`: Vista móvil del invitado en el evento Boda de Sofía & Dani, con la cola en vivo y la opción de pedir una canción.
- `03-buscar-cancion.png`: Búsqueda de “Not Like Us” en RequestLive con resultados, vista previa y marca de canción explícita.
- `04-modo-tv.png`: Modo TV de RequestLive mostrando la canción actual, los próximos pedidos y el QR del evento.
- `05-registro-beta.png`: Pantalla de registro de DJ con el aviso “Beta limitada: quedan 20 de 20 lugares para DJs”.

## Antes de publicar

- [ ] Ejecuta `schema.sql` actualizado en Supabase para activar el trigger `enforce_signup_limit` (límite duro de 21 cuentas: la tuya + 20 DJs).
- [ ] Mantén `SIGNUP_EXTRA_USERS=20` en el entorno (por defecto ya es 20). Si lo cambias, actualiza el `21` del trigger y vuelve a ejecutar `schema.sql`.
- [ ] Despliega la app y configura `NEXT_PUBLIC_APP_URL` con tu dominio real; reemplaza `[ENLACE_A_TU_APP]` en el comentario.
- [ ] La captura del Modo TV muestra el QR con la URL de ejemplo `http://requestlive.test/e/evento-prueba`. Si publicas con otro dominio y quieres que el QR sea el real, vuelve a tomar la captura `04-modo-tv.png` con `NEXT_PUBLIC_APP_URL` apuntando a tu dominio.
- [ ] Verifica en `/login` que el aviso muestre “quedan 20 de 20 lugares para DJs” (o los que queden según las cuentas ya creadas).
- [ ] Publica el enlace en el primer comentario para que el alcance del post no dependa de un enlace externo.
