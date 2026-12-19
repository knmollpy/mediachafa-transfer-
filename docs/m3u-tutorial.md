# Tutorial M3U de ZenPlay

Este archivo conserva la integración de listas M3U compartidas y el selector de servidores por contenido. La copia de recuperación está en la rama `backup/m3u-tutorial`.

## Funcionamiento

- Solo la cuenta propietaria definida por `OWNER_USER_ID` puede añadir, editar o eliminar fuentes M3U.
- Se pueden guardar múltiples listas, sin un límite fijo impuesto por la interfaz.
- Todos los dispositivos consultan el catálogo compartido mediante Cloudflare; los usuarios normales no reciben las URL originales de las listas.
- ZenPlay combina los títulos repetidos. Al tocar **Reproducir**, si el contenido existe en más de una M3U aparece un selector con únicamente esas fuentes. Con una sola fuente, inicia directamente.
- Los canales en vivo también agregan sus servidores coincidentes.
- Las listas se validan en el Worker y se limita cada lista individual a 32 MB.

## Archivos

| Archivo | Función |
|---|---|
| `app-source/xupertv/catalog.js` | Administración de fuentes, sincronización, combinación por título y selector de reproducción. |
| `app-source/xupertv/tv.css` | Estilos del administrador y selector adaptable a móvil. |
| `app-source/e2e/zenplay-refresh.spec.js` | Pruebas de permisos, altas de fuentes y selector por título. |
| `cloudflare/zenplay-global-m3u/worker.js` | API de fuentes, catálogo público saneado y proxy cifrado de reproducción. |
| `cloudflare/zenplay-m3u-proxy/worker.js` | Proxy CORS auxiliar del flujo local anterior. |

## Pantalla de catálogo y estado

La información de totales, estado de carga, recuentos por categoría y errores por servidor está dentro de la opción **CATÁLOGO**, al final del menú lateral de ZenPlay. No se muestra en la pantalla principal ni en otras secciones. Al entrar en **CATÁLOGO**, ZenPlay actualiza la información compartida y muestra el detalle por fuente.

## Cómo administrar las listas

1. Iniciar sesión en ZenPlay con la cuenta propietaria de MediaChafa.
2. Abrir **Cuentas → Mis servidores M3U**.
3. Escribir un nombre identificable y pegar la URL M3U/M3U8.
4. Pulsar **Añadir servidor**. El Worker comprueba que la URL responda y que el cuerpo sea una M3U válida.
5. Para cambiar una fuente, editar su nombre o enlace en su tarjeta y pulsar **Guardar cambios**. Para quitarla, pulsar **Eliminar**.

Los demás usuarios solo ven la tarjeta informativa. No tienen campos para guardar, editar o eliminar fuentes ni reciben sus URL originales.

## Selección al reproducir

Las entradas se agrupan por título y tipo. El selector no se muestra en las fichas ni en el catálogo: aparece al pulsar **Reproducir** y solo incluye las fuentes que devuelven ese título. Al existir una sola coincidencia, ZenPlay reproduce directamente.

Los títulos, categorías y logos proceden de la M3U del proveedor. La identificación de películas, series y canales usa los grupos y rutas entregados por esa lista; si un proveedor clasifica mal sus grupos, también puede ser necesario ajustar esa clasificación.

## Estado de carga y diagnóstico

El catálogo de ZenPlay muestra un panel compartido en sus pantallas con:

- Cantidad de contenidos únicos ya incorporados, separada en películas, series/anime y canales.
- Número de entradas brutas detectadas en las listas y cantidad de servidores consultados.
- Estado de actualización: cargando, actualizado, carga parcial, sin contenido o error.
- Resultado por servidor: entradas encontradas, entradas procesadas, clasificación por tipo y duración de consulta.
- Errores concretos y avisos de enlaces omitidos, sin exponer las URL privadas ni las credenciales.

El Worker devuelve `sourceStats`, `totalCount`, `counts`, `fetchedAt` y `errors` desde `GET /catalog`. Una lista que responda como M3U pero no contenga entradas `#EXTINF`, o cuyos enlaces no se puedan procesar, ya no se muestra como un catálogo vacío sin explicación. El importador registra el motivo para que se pueda corregir el formato o el proveedor.

El panel tiene un botón **Actualizar catálogo** desde las pantallas de ZenPlay. Durante la consulta se muestra un indicador de carga; al terminar, los recuentos distinguen contenidos únicos de entradas repetidas en varios servidores. El total de películas, series/anime y canales cuenta títulos únicos por categoría; la cifra **Entradas de listas** conserva el número de entradas procesadas antes de quitar duplicados.

## API del Worker

Base URL: `https://zenplay-global-m3u.nxmollpy.workers.dev`

| Ruta | Acceso | Uso |
|---|---|---|
| `GET /catalog` | Público | Devuelve títulos, etiquetas de origen y enlaces de reproducción cifrados; no devuelve las URL M3U originales. |
| `GET /sources` | Propietario | Devuelve nombres, URL y configuración privada de las fuentes. |
| `POST /sources` | Propietario | Añade una fuente M3U tras validarla. |
| `PUT /sources/:id` | Propietario | Actualiza el nombre o URL de una fuente. |
| `DELETE /sources/:id` | Propietario | Elimina una fuente. |
| `GET /stream?token=...` | Token temporal | Intermedia la reproducción y las solicitudes Range. Reescribe los recursos de listas HLS para conservar el proxy. |
| `GET /playlist` | Público | Compatibilidad con versiones anteriores; genera una lista combinada con URL de proxy, no enlaces originales. |
| `GET /health` | Público | Comprueba que el Worker responde. |

Las fuentes se conservan en KV bajo `zenplay-global-m3u:v1`, binding `GLOBAL_CONFIG`. La configuración anterior de una sola URL se migra al formato de fuentes cuando el Worker la lee por primera vez.

## Seguridad

- No poner URL reales, nombres de usuario, contraseñas ni tokens en GitHub, documentación, capturas públicas o incidencias.
- La URL original de cada M3U permanece en el KV privado de Cloudflare.
- `M3U_STREAM_SECRET` es un secreto del Worker. No debe aparecer en el repositorio ni en commits.
- `OWNER_USER_ID`, `SUPABASE_URL` y `SUPABASE_PUBLISHABLE_KEY` permanecen como bindings del Worker; la autorización se comprueba contra Supabase en el servidor.
- **La variable `SUPABASE_PUBLISHABLE_KEY` del Worker debe coincidir exactamente con `SUPABASE_KEY` del frontend (`index.html`) y pertenecer al mismo proyecto.** Un solo carácter distinto impide validar la sesión y hace que el dueño aparezca como usuario sin permisos. No se debe copiar a mano sin comparar ambos valores.
- `OWNER_USER_ID` debe ser el UUID real del usuario propietario en `auth.users.id`; no es el nombre visible ni el correo.
- Cada URL de reproducción del catálogo contiene un token AES-GCM temporal cifrado. El Worker es quien recupera la URL del proveedor y transmite los datos al reproductor.
- Los manifiestos HLS se reescriben para que variantes, segmentos y recursos URI continúen pasando por el proxy.
- Los enlaces temporales pueden ser compartidos mientras sigan vigentes. La capa proxy evita revelar la URL de origen y sus credenciales, pero no reemplaza los límites de conexión simultánea ni los controles propios del proveedor.
- Se bloquean destinos locales/privados y redirecciones de la lista M3U hacia otro origen. Si un proveedor exige una redirección externa legítima, puede ser necesario revisar esa regla de seguridad.

## Recuperación

- El Worker global es independiente de `mediachafa-storage`; no mezclar su código con el Worker principal.
- Antes de restaurar un Worker, comprobar que siguen presentes los bindings `GLOBAL_CONFIG`, `OWNER_USER_ID`, `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY` y el secreto `M3U_STREAM_SECRET`.
- Comparar `SUPABASE_PUBLISHABLE_KEY` del Worker con `SUPABASE_KEY` del frontend antes de probar permisos de propietario.
- Confirmar que `OWNER_USER_ID` sea el UUID de la cuenta dueña de Supabase y que el binding `GLOBAL_CONFIG` mantenga el namespace correcto.
- Para restaurar el frontend, recuperar los archivos `catalog.js` y `tv.css` de esta rama.
- Tras una recuperación, comprobar `/health`, el acceso de propietario a `/sources` y la lectura pública de `/catalog`.

## Límites conocidos

No existe un máximo fijo de listas en la interfaz, aunque KV, CPU/tiempo del Worker y tamaño de las respuestas son recursos finitos. Cada M3U se limita a 32 MB. Listas muy grandes o demasiadas fuentes pueden tardar más, agotar el presupuesto de ejecución del Worker o ser rechazadas por el proveedor. La cantidad de conexiones simultáneas a un mismo proveedor depende del plan y de las reglas de ese proveedor.
