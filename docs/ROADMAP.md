# Paquetes premium y roadmap

Este documento conserva el contexto de los paquetes premium acordados para RequestLive. El **Paquete Fiesta Visual** ya está implementado; los otros dos quedan documentados como backlog para retomarlos sin perder alcance.

## Paquete Fiesta Visual (implementado)

- **Ecualizador animado + efecto boom** sobre el icono de la canción que está sonando en el panel del DJ (“Sonando ahora” y cola) y en la cola del invitado. Respeta `prefers-reduced-motion` mostrando un ecualizador estático.
- **Aviso “¡Tu canción está sonando!” + confeti** para el invitado que pidió la canción. El cliente recuerda sus IDs de pedido por evento en `localStorage` (con respaldo en memoria) y detecta la transición a `playing` por Realtime.
- **Modo TV** en `/e/[slug]/tv`: pantalla a tamaño completo para proyector o TV con la canción actual, ecualizador y efecto boom, próximos 4 pedidos aprobados, QR del evento, contador de invitados conectados, estado en vivo/pausa y botón de pantalla completa. Se abre desde el botón **Modo TV** del panel del DJ. Usa Realtime y polling de respaldo cada 8 s si se cae el socket.

## Paquete DJ Pro (pendiente)

Enfoque operativo para el DJ:

- **Alertas de nuevos pedidos**: sonido, vibración o notificación opcional al entrar un pedido o requerir aprobación, sin tener que vigilar la pantalla.
- **Auto-avance / siguiente sugerido**: al marcar una canción como terminada, promover automáticamente el pedido aprobado con más votos o proponerlo como siguiente.
- **Filtros y modo operativo del DJ**: búsqueda, orden por votos/hora, ocultar explícitas y accesos rápidos a pendientes/en cola.
- **Recap e insights del evento**: top de canciones y artistas, votos, participación y setlist exportable o compartible al terminar.

Consideraciones técnicas: las alertas requieren permisos del navegador (Notifications API / Web Audio); el auto-avance puede resolverse en cliente o con una acción extra del endpoint `manage`; las estadísticas se derivan de `song_requests` (activas + historial paginado) y la exportación puede ser CSV/JSON.

## Paquete Marca y Comunidad (pendiente)

Enfoque en participación y identidad del evento:

- **Reacciones en vivo** (🔥 ❤️ 🎉) sobre la cola o la canción actual, con contadores y animaciones; requiere almacenamiento/eventos Realtime y rate limit.
- **Mensajes del DJ en vivo**: banner o toast para invitados (“Pausa de 5 min”, “Última ronda”, dedicatorias), mediante campos/eventos nuevos y Realtime.
- **Personalización visual del evento**: color de acento, logo, mensaje de bienvenida y afiche QR con marca; se aplica en la experiencia del invitado, Modo TV, metadata/OG y afiche.
- **Recap compartible del evento** para el público al finalizar.

Consideraciones técnicas: probables cambios de esquema en Supabase (`schema.sql`), nuevas políticas RLS/Realtime y migraciones idempotentes. Modo TV debería reflejar la personalización visual.

## Planes sugeridos

- **Gratis**: experiencia actual y animación básica.
- **Premium DJ**: Modo TV, alertas, auto-avance, estadísticas y personalización.
- **Premium Fiesta**: reacciones, mensajes en vivo y recap compartible.
