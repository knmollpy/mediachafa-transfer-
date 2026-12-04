# knmollpy para Android

Aplicación Android nativa e independiente. No abre la web de MediaChafa, no contiene su interfaz y no solicita inicio de sesión.

- Al abrir entra directamente al catálogo.
- Solo lee las tablas públicas `android_apps` y `android_app_categories` de Supabase.
- Actualiza el catálogo automáticamente cada 12 segundos para reflejar publicaciones, ediciones y eliminaciones hechas desde MediaChafa.
- Cuatro aplicaciones por fila, búsqueda, apartados y paginación.
- Solo muestra los botones Instalar e Info.
- Descarga APK con Android Download Manager, barra y porcentaje; al finalizar abre el instalador oficial de Android.
- El nombre visible es knmollpy y el icono es una moneda dorada sobre fondo rojo.

La administración y publicación siguen estando en MediaChafa. La app solo consume los registros y archivos publicados; no incluye ninguna pantalla de administración. Android puede pedir autorizar la instalación de aplicaciones desde knmollpy y siempre requiere confirmar la instalación.

## Compilación

El workflow `Build knmollpy Android catalog APK` compila con Java 17 y Android API 35 y publica un APK debug como artefacto de GitHub Actions durante 30 días.