# MediaChafa Apps para Android

Aplicación Android independiente para explorar únicamente el apartado **APK / TV Box / Android** de MediaChafa.

- Abre la pantalla web aislada de catálogo, no la biblioteca completa.
- Consulta las tablas públicas `android_apps` y `android_app_categories`.
- Escucha cambios de Supabase Realtime y actualiza el contenido sin cerrar la app, refrescar ni volver a entrar.
- Incluye búsqueda, filtros por apartado, fichas de información y descarga de APK.
- La interfaz usa una galaxia azul y muestra cuatro aplicaciones por fila.
- El APK debug se compila con el workflow `Build MediaChafa TV Box catalog APK`.

URL del catálogo: https://mediachafa-transfer.pages.dev/apk-tv/

El workflow de GitHub Actions crea un APK debug como artefacto durante 30 días. No contiene llaves de firma de producción.
