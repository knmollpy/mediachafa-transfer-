package com.mediachafa.app;

import android.app.Activity;
import android.app.PendingIntent;
import android.content.ContentValues;
import android.content.Intent;
import android.content.pm.PackageInstaller;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.provider.MediaStore;
import android.provider.Settings;

import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.JSObject;
import androidx.activity.result.ActivityResult;

import java.io.File;
import java.io.FileInputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.net.URLConnection;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

@CapacitorPlugin(name = "ApkInstaller")
public class ApkInstallerPlugin extends Plugin {
    private final ExecutorService executor = Executors.newSingleThreadExecutor();

    @PluginMethod
    public void installFromUrl(PluginCall call) {
        String rawUrl = call.getString("url");
        String fileName = safeApkName(call.getString("fileName", "MediaChafa-app.apk"));

        if (rawUrl == null || !rawUrl.startsWith("https://")) {
            call.reject("El enlace del APK debe ser una URL HTTPS válida.");
            return;
        }

        call.getData().put("apkUrl", rawUrl);
        call.getData().put("apkFileName", fileName);

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O
                && !getContext().getPackageManager().canRequestPackageInstalls()) {
            Intent settings = new Intent(
                    Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                    Uri.parse("package:" + getContext().getPackageName())
            );
            startActivityForResult(call, settings, "unknownSourcesPermissionResult");
            return;
        }

        downloadAndInstall(call);
    }

    @ActivityCallback
    private void unknownSourcesPermissionResult(PluginCall call, ActivityResult result) {
        if (call == null) return;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O
                && !getContext().getPackageManager().canRequestPackageInstalls()) {
            call.reject("Permití a MediaChafa instalar aplicaciones desconocidas y volvé a tocar Instalar APK.");
            return;
        }
        downloadAndInstall(call);
    }

    private String safeApkName(String value) {
        String name = value == null ? "MediaChafa-app.apk" : value;
        name = name.replaceAll("[\\\\/:*?\\\"<>|]", "_").trim();
        if (name.isEmpty()) name = "MediaChafa-app.apk";
        if (!name.toLowerCase(java.util.Locale.ROOT).endsWith(".apk")) name += ".apk";
        return name;
    }

    private void downloadAndInstall(PluginCall call) {
        final String rawUrl = call.getString("apkUrl");
        final String fileName = call.getString("apkFileName", "MediaChafa-app.apk");

        executor.execute(() -> {
            HttpURLConnection connection = null;
            Uri mediaUri = null;
            File legacyFile = null;
            int sessionId = -1;

            try {
                URLConnection opened = new URL(rawUrl).openConnection();
                opened.setConnectTimeout(30000);
                opened.setReadTimeout(180000);
                if (!(opened instanceof HttpURLConnection)) {
                    throw new IllegalArgumentException("El servidor no permite descargar el APK por HTTP.");
                }
                connection = (HttpURLConnection) opened;
                connection.setInstanceFollowRedirects(true);
                int responseCode = connection.getResponseCode();
                if (responseCode < 200 || responseCode >= 300) {
                    throw new IllegalStateException("El servidor respondió con error " + responseCode + ".");
                }

                long expectedSize = connection.getContentLengthLong();
                String relativePath = Environment.DIRECTORY_DOWNLOADS + "/MediaChafa";

                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                    ContentValues values = new ContentValues();
                    values.put(MediaStore.MediaColumns.DISPLAY_NAME, fileName);
                    values.put(MediaStore.MediaColumns.MIME_TYPE, "application/vnd.android.package-archive");
                    values.put(MediaStore.MediaColumns.RELATIVE_PATH, relativePath);
                    values.put(MediaStore.MediaColumns.IS_PENDING, 1);
                    mediaUri = getContext().getContentResolver().insert(
                            MediaStore.Downloads.EXTERNAL_CONTENT_URI, values
                    );
                    if (mediaUri == null) throw new IllegalStateException("No se pudo crear el archivo en Descargas.");

                    try (InputStream input = connection.getInputStream();
                         OutputStream output = getContext().getContentResolver().openOutputStream(mediaUri, "w")) {
                        if (output == null) throw new IllegalStateException("No se pudo guardar el APK.");
                        copy(input, output);
                        output.flush();
                    }
                    ContentValues ready = new ContentValues();
                    ready.put(MediaStore.MediaColumns.IS_PENDING, 0);
                    getContext().getContentResolver().update(mediaUri, ready, null, null);
                } else {
                    File base = getContext().getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS);
                    File folder = new File(base == null ? getContext().getFilesDir() : base, "MediaChafa");
                    if (!folder.exists() && !folder.mkdirs()) {
                        throw new IllegalStateException("No se pudo crear la carpeta de descargas.");
                    }
                    legacyFile = new File(folder, fileName);
                    try (InputStream input = connection.getInputStream();
                         OutputStream output = new java.io.FileOutputStream(legacyFile)) {
                        copy(input, output);
                        output.flush();
                    }
                }

                long downloadedSize = mediaUri != null
                        ? querySize(mediaUri)
                        : (legacyFile == null ? 0 : legacyFile.length());
                if (downloadedSize <= 0 || (expectedSize > 0 && downloadedSize != expectedSize)) {
                    throw new IllegalStateException("La descarga del APK quedó incompleta.");
                }

                PackageInstaller installer = getContext().getPackageManager().getPackageInstaller();
                PackageInstaller.SessionParams params =
                        new PackageInstaller.SessionParams(PackageInstaller.SessionParams.MODE_FULL_INSTALL);
                params.setSize(downloadedSize);
                sessionId = installer.createSession(params);

                try (PackageInstaller.Session session = installer.openSession(sessionId);
                     InputStream source = mediaUri != null
                             ? getContext().getContentResolver().openInputStream(mediaUri)
                             : new FileInputStream(legacyFile);
                     OutputStream target = session.openWrite("base.apk", 0, downloadedSize)) {
                    if (source == null) throw new IllegalStateException("No se pudo leer el APK descargado.");
                    copy(source, target);
                    session.fsync(target);

                    Intent statusIntent = new Intent(getContext(), ApkInstallResultReceiver.class);
                    statusIntent.setAction(getContext().getPackageName() + ".APK_INSTALL_RESULT");
                    statusIntent.putExtra("downloadLocation",
                            Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q
                                    ? "Descargas/MediaChafa/" + fileName
                                    : "Android/data/" + getContext().getPackageName() + "/files/Download/MediaChafa/" + fileName);
                    int flags = PendingIntent.FLAG_UPDATE_CURRENT;
                    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) flags |= PendingIntent.FLAG_MUTABLE;
                    PendingIntent pendingIntent = PendingIntent.getBroadcast(
                            getContext(), sessionId, statusIntent, flags
                    );
                    session.commit(pendingIntent.getIntentSender());
                }

                JSObject result = new JSObject();
                result.put("started", true);
                result.put("fileName", fileName);
                result.put("location", Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q
                        ? "Descargas/MediaChafa/" + fileName
                        : "Android/data/" + getContext().getPackageName() + "/files/Download/MediaChafa/" + fileName);
                call.resolve(result);
            } catch (Exception error) {
                if (sessionId >= 0) {
                    try {
                        getContext().getPackageManager().getPackageInstaller().abandonSession(sessionId);
                    } catch (Exception ignored) { }
                }
                if (mediaUri != null) {
                    try { getContext().getContentResolver().delete(mediaUri, null, null); }
                    catch (Exception ignored) { }
                }
                if (legacyFile != null && legacyFile.exists()) legacyFile.delete();
                call.reject("No se pudo preparar la instalación: " + error.getMessage(), error);
            } finally {
                if (connection != null) connection.disconnect();
            }
        });
    }

    private long querySize(Uri uri) {
        try (android.database.Cursor cursor = getContext().getContentResolver()
                .query(uri, new String[]{MediaStore.MediaColumns.SIZE}, null, null, null)) {
            if (cursor != null && cursor.moveToFirst()) return cursor.getLong(0);
        } catch (Exception ignored) { }
        return 0;
    }

    private void copy(InputStream input, OutputStream output) throws Exception {
        byte[] buffer = new byte[64 * 1024];
        int count;
        while ((count = input.read(buffer)) != -1) output.write(buffer, 0, count);
    }
}
