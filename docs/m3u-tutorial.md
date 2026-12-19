# Tutorial M3U de ZenPlay

Este archivo conserva el procedimiento de la integración M3U que funciona en ZenPlay. Esta copia está guardada en la rama `backup/m3u-tutorial`.

## Resultado

- ZenPlay obtiene una lista M3U a través de Cloudflare, sin depender de que el proveedor permita CORS en el navegador.
- El enlace M3U (incluidas sus credenciales de consulta) se guarda en el KV privado de Cloudflare, no en el almacenamiento local del navegador.
- La descarga de la lista compartida está disponible para cualquier dispositivo que abra ZenPlay. No hace falta iniciar sesión para ver el catálogo.
- Solo la cuenta propietaria definida por `OWNER_USER_ID` puede consultar o cambiar el enlace global.
- El límite de importación de esta configuración es 32 MB.
- La dirección del proveedor no se muestra a los usuarios de solo lectura.

## Archivos de la integración

| Archivo | Función |
|---|---|
| `app-source/xupertv/catalog.js` | Interfaz de Cuentas, permisos, sincronización y carga inicial de la lista. |
| `app-source/xupertv/tv.css` | Estilos de la tarjeta de administración M3U y su versión móvil. |
| `cloudflare/zenplay-global-m3u/worker.js` | API central: almacena la URL, valida el enlace y sirve la lista a los usuarios. |
| `cloudflare/zenplay-m3u-proxy/worker.js` | Proxy CORS auxiliar usado por el flujo de importación M3U anterior/local. |

## Cómo se usa

1. Entrar en ZenPlay con la cuenta propietaria de MediaChafa.
2. Abrir la pestaña **Cuentas**.
3. En **Lista M3U global**, pegar el enlace completo M3U/M3U8 del proveedor.
4. Pulsar **Guardar y publicar para todos**.
5. El servidor valida que responda HTTP correctamente, que el cuerpo no supere 32 MB y que empiece con `#EXTM3U`.
6. Una vez guardada, los dispositivos con sesión registrada de MediaChafa consultan `/playlist` y cargan el mismo catálogo.

Los demás usuarios ven una tarjeta de solo lectura: no se les devuelve el enlace administrativo ni pueden guardarlo o cambiarlo.

## API del Worker global

Base URL: `https://zenplay-global-m3u.nxmollpy.workers.dev`

- `GET /`: requiere sesión Bearer y solo la cuenta propietaria recibe la configuración URL.
- `PUT /`: requiere sesión Bearer y propietario; valida y guarda la nueva URL.
- `GET /playlist`: entrega públicamente el texto M3U para que cualquier dispositivo que abre ZenPlay pueda importarlo. El enlace administrativo original sigue oculto.
- `GET /health`: comprobación básica de disponibilidad, sin mostrar configuración.

La clave KV utilizada es `zenplay-global-m3u:v1`. El Worker usa el binding `GLOBAL_CONFIG`.

## Seguridad y credenciales

- Nunca pegar el enlace M3U con usuario/contraseña en este tutorial, en commits, capturas públicas o incidencias.
- La URL completa se conserva únicamente en el KV privado de Cloudflare.
- `OWNER_USER_ID`, `SUPABASE_URL` y `SUPABASE_PUBLISHABLE_KEY` se configuran como bindings del Worker; no se guardan valores privados en GitHub.
- La autorización de escritura se comprueba en el Worker, no solo ocultando botones en la interfaz.
- La lista se entrega a los visitantes de ZenPlay para poder reproducirla. Por eso las entradas de streaming quedan accesibles desde el navegador y pueden inspeccionarse desde el dispositivo. El enlace administrativo completo, en cambio, no se entrega.

## Migración de una M3U anterior

Al abrir ZenPlay, el código intenta cargar primero la M3U global. Si todavía no hay una configuración global, el propietario puede migrar automáticamente la dirección local que se guardaba bajo la clave `mediachafa-zenplay-m3u-source`: el código la envía al Worker global, que la valida y la conserva en KV. Después elimina esa copia local.

Si no existe una URL local en el dispositivo del propietario, entrar en **Cuentas → Lista M3U global**, pegar el enlace completo y guardarlo una sola vez. No es necesario volver a configurarlo en los demás dispositivos.

## Actualizaciones y recuperación

- La integración de administración M3U se mantiene en el Worker independiente `zenplay-global-m3u`; así no depende de que un despliegue del Worker general `mediachafa-storage` reemplace código no relacionado.
- El proxy auxiliar se mantiene en `zenplay-m3u-proxy`.
- Antes de cambiar la lógica, comparar el código de los Workers desplegados con las copias incluidas en esta rama.
- Para revertir cambios del frontend, restaurar `app-source/xupertv/catalog.js` y `app-source/xupertv/tv.css` desde la misma rama.
- Para recuperar Workers, volver a desplegar el contenido de los archivos bajo `cloudflare/` y comprobar bindings y subdominio `workers.dev`. No publicar secretos ni reemplazar los bindings con valores inventados.

## Límites conocidos

La lista se vuelve a descargar desde el proveedor para entregar la versión actualizada y el Worker aplica caché temporal breve. Un proveedor puede rechazar la petición, modificar el formato, expirar una cuenta o entregar una lista mayor de 32 MB. La disponibilidad real de películas, series y canales depende del contenido que entregue el proveedor.
