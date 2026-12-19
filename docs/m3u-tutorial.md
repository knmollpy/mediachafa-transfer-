# Guía de importación M3U de ZenPlay

## Qué hace el sistema

ZenPlay usa un Worker de Cloudflare para guardar las fuentes M3U de forma compartida. El enlace original de cada proveedor queda en el almacenamiento privado del Worker. Los demás dispositivos consultan el catálogo normalizado, no reciben las credenciales originales.

El flujo correcto es:

1. La cuenta propietaria añade el enlace M3U completo.
2. El Worker descarga la lista y sigue hasta ocho redirecciones HTTP(S), validando cada destino para bloquear hosts locales o privados.
3. El analizador lee EXTINF, EXTGRP, EXTVLCOPT, tvg-logo y también enlaces HTTP(S) que no tengan una línea EXTINF.
4. Solo se guarda la fuente si se encontró al menos un enlace de reproducción utilizable.
5. El catálogo se actualiza y muestra cuántas películas, series y señales en vivo encontró cada servidor.
6. Al reproducir un título, ZenPlay permite elegir el servidor que contiene ese contenido.

## Qué enlace se debe pegar

Pegá el enlace M3U/M3U8 completo que entrega el proveedor. Por ejemplo, puede ser una URL get.php que incluya sus parámetros de usuario, contraseña y formato, o un enlace directo a un archivo .m3u/.m3u8.

No pegues solamente la dirección base del panel del proveedor si esa dirección no devuelve una lista M3U. Tampoco pegues una URL de player_api.php si el proveedor requiere una URL get.php para descargar la lista.

## Formatos que admite el analizador

Formato clásico:

    #EXTM3U
    #EXTINF:-1 group-title="Películas",Película de ejemplo
    https://proveedor.example/pelicula.mp4
    #EXTINF:-1 group-title="Series",Serie de ejemplo
    https://proveedor.example/serie/episodio.m3u8

Formato con encabezados de reproducción:

    #EXTM3U
    #EXTINF:-1 group-title="Series",Serie de ejemplo
    #EXTVLCOPT:http-user-agent=MiReproductor/1.0
    #EXTVLCOPT:http-referrer=https://sitio.example/
    https://proveedor.example/serie/episodio.m3u8

También se admiten listas que enumeran enlaces HTTP(S) sin EXTINF; se importan con un nombre genérico y se clasifican como señales en vivo cuando no hay una categoría que indique películas o series.

## Cómo comprobar la importación

Después de guardar, la interfaz muestra el número de enlaces válidos, películas, series y canales. En la pestaña CATÁLOGO, el detalle de cada servidor indica su estado, entradas detectadas, contenidos procesados y errores.

- OK: el servidor respondió y se encontraron enlaces utilizables.
- PARCIAL: se procesó parte de la lista y se omitieron algunas líneas no válidas.
- VACÍO: el enlace respondió, pero no produjo enlaces de reproducción reconocibles.
- ERROR: el proveedor rechazó la solicitud, la URL no devolvió M3U, se agotó el tiempo o hubo otro error de descarga.

Un error HTTP 401/403 significa que el proveedor no autorizó la descarga. Revisá que el enlace sea completo y que la cuenta todavía tenga acceso. Un error de formato indica que el endpoint no devolvió una lista M3U, aunque haya respondido HTTP 200.

## Privacidad y permisos

Solo la cuenta propietaria puede añadir, editar o eliminar las fuentes. El catálogo público contiene títulos, categorías, logos y URLs de reproducción proxy con tokens cifrados temporales; no devuelve el enlace M3U original ni sus credenciales. No compartas capturas que muestren URLs privadas completas.
## Configuración de autenticación del Worker

El binding `SUPABASE_URL` debe apuntar al mismo proyecto Supabase que utiliza MediaChafa y `SUPABASE_PUBLISHABLE_KEY` debe coincidir exactamente con la clave pública `SUPABASE_KEY` del frontend. Si estas claves pertenecen a proyectos distintos o no coinciden, la sesión puede funcionar en la sección Cuentas y fallar únicamente en la administración M3U con un error 401. El binding `OWNER_USER_ID` debe contener el UUID del usuario propietario de ese mismo proyecto; no debe reemplazarse por el nombre visible.
## Respuestas HTTP temporales del proveedor

ZenPlay distingue los errores temporales de los enlaces inválidos. Si el proveedor responde HTTP 429, 5xx (incluido 503), o la conexión expira, el Worker realiza hasta tres intentos, respeta el encabezado `Retry-After` cuando existe y usa una espera breve entre intentos. Si el proveedor sigue sin responder, la fuente queda guardada con estado pendiente/temporal y aparece el diagnóstico en CATÁLOGO. Las demás fuentes se siguen procesando; una M3U caída no bloquea el resto.

- HTTP 503: el servidor del proveedor no está disponible, puede estar saturado o en mantenimiento. La fuente se conserva para volver a intentarlo.
- HTTP 429: el proveedor está limitando solicitudes; revisá el tiempo indicado en `Retry-After`.
- HTTP 502/504: hay un problema temporal de pasarela o del servidor de contenido.
- HTTP 401/403: el proveedor no autorizó la descarga; revisá el enlace y las credenciales.
- HTTP 404: no se encontró el archivo o endpoint M3U.

Un 503 persistente no puede corregirse desde el reproductor si el propio proveedor no entrega la lista; ZenPlay lo identifica, reintenta y conserva la fuente sin confundirlo con un error del analizador.
