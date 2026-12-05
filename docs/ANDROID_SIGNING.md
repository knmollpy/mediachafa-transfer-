# Firma Android permanente de knmollpy

La versión 2.13 (versionCode 16) estrena una identidad de firma persistente. No volver a firmar futuras versiones con el keystore efímero de GitHub Actions ni generar otra identidad para actualizaciones.

- Paquete: `com.mediachafa.catalogoapps`
- Alias: `knmollpy`
- Tipo de almacén: PKCS12
- Archivo privado: `knmollpy-android-release.p12`
- Huella SHA-256 del certificado: `1055FEA97EC70EA5E260AF7D04024A2D148ED09352408A1AF25DEA6FBD293FF0`
- Vencimiento del certificado: 2054-04-22

## Dónde recuperar la clave

La clave privada y sus instrucciones/credenciales están guardadas en la Biblioteca privada de ChatGPT, carpeta:

`/MediaChafa/Android-Signing/`

Archivos:
- `knmollpy-android-release.p12`
- `MediaChafa-Android-Signing-Recovery.txt`
- `MediaChafa-Android-Signing-Kit-2.13.zip`

No guardar el keystore ni la contraseña en este repositorio, porque es público. No usar el certificado de una ejecución de Actions para las siguientes versiones.

## Firma de futuras APK

1. Recuperar el archivo PKCS12 y los datos desde la carpeta privada anterior.
2. Construir la APK sin depender de la firma efímera del runner.
3. Firmar la APK final con alias `knmollpy` y el mismo PKCS12 mediante Android Build Tools `apksigner`.
4. Verificar con `apksigner verify --verbose --print-certs` y confirmar exactamente la huella SHA-256 indicada arriba.
5. No publicar el keystore ni sus credenciales en logs, artefactos públicos o commits.

Android exige la misma firma para actualizar una instalación existente. Como la 2.13 inicia esta identidad nueva, una instalación previa firmada con otra clave puede requerir desinstalación antes de instalar 2.13.
