# MediaChafa Apps para Android

Catálogo Android independiente conectado únicamente a la sección APK / TV Box / Android de MediaChafa.

- Cuatro apps por fila y fondo de galaxia azul.
- Buscador y filtros por apartados.
- Botones Instalar e Info, sin copiar enlaces ni controles de administración de MediaChafa.
- Descargas mediante Android Download Manager, con porcentaje, notificación y guardado en Descargas.
- Al terminar la descarga se abre el instalador del sistema Android.
- El estado aparece verde si la app está instalada y rojo si no lo está.
- Doble toque en el icono para abrirlo a pantalla completa; la X superior derecha cierra la imagen.
- El catálogo se consulta en vivo desde Supabase Realtime.

La detección se basa en el nombre de paquete Android. Para registros nuevos puede completarse desde MediaChafa al subir o editar una app. Si un registro antiguo todavía no tiene paquete, la aplicación intenta leerlo del APK durante la primera descarga y lo guarda localmente en ese teléfono; para que se sincronice entre teléfonos, completá también el campo Paquete Android desde MediaChafa.

## Compilación

El workflow `Build MediaChafa TV Box catalog APK` compila el proyecto con Gradle 8.9 y Java 17 y publica un APK debug como artefacto de GitHub Actions durante 30 días. Android puede pedir autorizar a MediaChafa Apps como fuente de instalación antes de permitir la instalación de APK.
