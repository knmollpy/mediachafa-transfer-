package com.mediachafa.catalogoapps;

import android.app.Activity;
import android.app.DownloadManager;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.provider.Settings;
import android.view.View;
import android.webkit.CookieManager;
import android.webkit.JavascriptInterface;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;

import org.json.JSONObject;

import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.util.Locale;
import java.util.regex.Pattern;

public class MainActivity extends Activity {
    private static final String CATALOG_URL = "https://mediachafa-transfer.pages.dev/apk-tv/";
    private static final String STORAGE_HOST = "mediachafa-storage.nxmollpy.workers.dev";
    private static final Pattern UUID_PATTERN = Pattern.compile("^[0-9a-fA-F-]{36}$");
    private static final Pattern PACKAGE_PATTERN = Pattern.compile("^[A-Za-z0-9_]+(\\.[A-Za-z0-9_]+)+$");
    private static final String PREFS_NAME = "mediachafa_apps_state";

    private WebView webView;
    private DownloadManager downloadManager;
    private SharedPreferences prefs;
    private String pendingInstallerAppId;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        getWindow().setStatusBarColor(Color.rgb(5, 17, 42));
        getWindow().setNavigationBarColor(Color.rgb(3, 11, 27));
        getWindow().getDecorView().setSystemUiVisibility(0);

        downloadManager = (DownloadManager) getSystemService(Context.DOWNLOAD_SERVICE);
        prefs = getSharedPreferences(PREFS_NAME, MODE_PRIVATE);

        webView = new WebView(this);
        webView.setBackgroundColor(Color.rgb(4, 13, 32));
        webView.setOverScrollMode(View.OVER_SCROLL_NEVER);

        WebSettings settings = webView.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setDatabaseEnabled(true);
        settings.setSupportZoom(false);
        settings.setBuiltInZoomControls(false);
        settings.setDisplayZoomControls(false);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setCacheMode(WebSettings.LOAD_DEFAULT);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) settings.setSafeBrowsingEnabled(true);

        CookieManager.getInstance().setAcceptCookie(true);
        webView.addJavascriptInterface(new AndroidBridge(), "MediaChafaNative");
        webView.setWebChromeClient(new WebChromeClient());
        webView.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                Uri uri = request.getUrl();
                String scheme = uri.getScheme() == null ? "" : uri.getScheme().toLowerCase(Locale.ROOT);
                String host = uri.getHost() == null ? "" : uri.getHost().toLowerCase(Locale.ROOT);
                if ("https".equals(scheme) && "mediachafa-transfer.pages.dev".equals(host)) return false;
                if ("http".equals(scheme) || "https".equals(scheme)) {
                    try {
                        startActivity(new Intent(Intent.ACTION_VIEW, uri));
                    } catch (Exception ignored) {
                        Toast.makeText(MainActivity.this, "No se pudo abrir ese enlace.", Toast.LENGTH_SHORT).show();
                    }
                    return true;
                }
                try {
                    startActivity(new Intent(Intent.ACTION_VIEW, uri));
                } catch (Exception ignored) {
                    Toast.makeText(MainActivity.this, "No se pudo abrir ese enlace.", Toast.LENGTH_SHORT).show();
                }
                return true;
            }

            @Override
            public void onReceivedError(WebView view, WebResourceRequest request, WebResourceError error) {
                super.onReceivedError(view, request, error);
                if (request.isForMainFrame()) {
                    String retryPage = "<html><body style='background:#06142f;color:#eef5ff;font-family:sans-serif;padding:32px;text-align:center'>"
                            + "<h2>No se pudo conectar</h2><p>Revisá tu conexión y volvé a intentar.</p>"
                            + "<button onclick='location.reload()' style='padding:12px 18px;border-radius:10px;border:0;background:#267bd7;color:white'>Reintentar</button>"
                            + "</body></html>";
                    view.loadDataWithBaseURL(CATALOG_URL, retryPage, "text/html", "UTF-8", null);
                }
            }
        });

        setContentView(webView);
        if (savedInstanceState == null) webView.loadUrl(CATALOG_URL);
        else webView.restoreState(savedInstanceState);
    }

    private final class AndroidBridge {
        @JavascriptInterface
        public String startApkDownload(String appId, String url, String appName) {
            try {
                if (appId == null || !UUID_PATTERN.matcher(appId).matches()) return jsonError("Identificador de aplicación inválido.");
                Uri uri = Uri.parse(url == null ? "" : url);
                if (!"https".equalsIgnoreCase(uri.getScheme())
                        || !STORAGE_HOST.equalsIgnoreCase(uri.getHost())
                        || uri.getPath() == null
                        || !uri.getPath().equals("/apps/file/" + appId)
                        || !"apk".equals(uri.getQueryParameter("kind"))) {
                    return jsonError("El enlace del APK no pertenece al catálogo de MediaChafa.");
                }

                long previousId = prefs.getLong("download." + appId, -1L);
                if (previousId > 0 && isDownloadActive(previousId)) {
                    JSONObject current = new JSONObject();
                    current.put("ok", true);
                    current.put("downloadId", previousId);
                    current.put("existing", true);
                    return current.toString();
                }

                String safeName = sanitizeFileName(appName);
                String filename = "MediaChafa_" + safeName + "_" + System.currentTimeMillis() + ".apk";
                DownloadManager.Request request = new DownloadManager.Request(uri);
                request.setTitle("Descargando " + safeName);
                request.setDescription("Preparando instalación desde MediaChafa Apps");
                request.setMimeType("application/vnd.android.package-archive");
                request.setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED);
                request.setAllowedOverMetered(true);
                request.setAllowedOverRoaming(false);
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                    request.setDestinationInExternalPublicDir(Environment.DIRECTORY_DOWNLOADS, filename);
                } else {
                    request.setDestinationInExternalFilesDir(MainActivity.this, Environment.DIRECTORY_DOWNLOADS, filename);
                }

                long requestId = downloadManager.enqueue(request);
                prefs.edit().putLong("download." + appId, requestId)
                        .putString("download.name." + appId, safeName).apply();
                JSONObject result = new JSONObject();
                result.put("ok", true);
                result.put("downloadId", requestId);
                result.put("existing", false);
                return result.toString();
            } catch (Exception error) {
                return jsonError(error.getMessage() == null ? "No se pudo iniciar la descarga." : error.getMessage());
            }
        }

        @JavascriptInterface
        public String getDownloadStatus(String appId) {
            try {
                if (appId == null || !UUID_PATTERN.matcher(appId).matches()) return jsonError("Identificador de aplicación inválido.");
                long requestId = prefs.getLong("download." + appId, -1L);
                if (requestId <= 0) return statusJson("idle", 0, 0, "Sin descarga", "");

                DownloadManager.Query query = new DownloadManager.Query().setFilterById(requestId);
                android.database.Cursor cursor = downloadManager.query(query);
                if (cursor == null) return statusJson("error", 0, 0, "No se pudo consultar la descarga.", "");
                try {
                    if (!cursor.moveToFirst()) return statusJson("idle", 0, 0, "No se encontró la descarga.", "");
                    int statusIndex = cursor.getColumnIndex(DownloadManager.COLUMN_STATUS);
                    int reasonIndex = cursor.getColumnIndex(DownloadManager.COLUMN_REASON);
                    int bytesIndex = cursor.getColumnIndex(DownloadManager.COLUMN_BYTES_DOWNLOADED_SO_FAR);
                    int totalIndex = cursor.getColumnIndex(DownloadManager.COLUMN_TOTAL_SIZE_BYTES);
                    int status = statusIndex >= 0 ? cursor.getInt(statusIndex) : -1;
                    int reason = reasonIndex >= 0 ? cursor.getInt(reasonIndex) : 0;
                    long downloaded = bytesIndex >= 0 ? cursor.getLong(bytesIndex) : 0L;
                    long total = totalIndex >= 0 ? cursor.getLong(totalIndex) : -1L;

                    if (status == DownloadManager.STATUS_SUCCESSFUL) {
                        String packageName = resolveDownloadedPackage(appId, requestId);
                        return statusJson("complete", downloaded, total, "Descarga terminada.", packageName);
                    }
                    if (status == DownloadManager.STATUS_FAILED) return statusJson("failed", downloaded, total, downloadFailure(reason), "");
                    if (status == DownloadManager.STATUS_PAUSED) return statusJson("pending", downloaded, total, "Descarga pausada por Android.", "");
                    return statusJson(status == DownloadManager.STATUS_PENDING ? "pending" : "running",
                            downloaded, total, "Descargando…", "");
                } finally {
                    cursor.close();
                }
            } catch (Exception error) {
                return jsonError(error.getMessage() == null ? "No se pudo leer el progreso." : error.getMessage());
            }
        }

        @JavascriptInterface
        public String installApkDownload(String appId) {
            if (appId == null || !UUID_PATTERN.matcher(appId).matches()) return "error";
            long requestId = prefs.getLong("download." + appId, -1L);
            if (requestId <= 0 || downloadManager.getUriForDownloadedFile(requestId) == null) return "download_not_ready";
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && !getPackageManager().canRequestPackageInstalls()) {
                pendingInstallerAppId = appId;
                try {
                    Intent settings = new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                            Uri.parse("package:" + getPackageName()));
                    startActivity(settings);
                    return "permission_required";
                } catch (Exception error) {
                    pendingInstallerAppId = null;
                    return "permission_error";
                }
            }
            return openInstaller(appId) ? "opened" : "error";
        }

        @JavascriptInterface
        public String getDetectedPackageName(String appId) {
            if (appId == null || !UUID_PATTERN.matcher(appId).matches()) return "";
            return prefs.getString("package." + appId, "");
        }

        @JavascriptInterface
        public String isPackageInstalled(String packageName, String appName) {
            if (packageName != null && PACKAGE_PATTERN.matcher(packageName).matches()) {
                try {
                    getPackageManager().getPackageInfo(packageName, 0);
                    return "true";
                } catch (PackageManager.NameNotFoundException ignored) {
                } catch (Exception ignored) {
                }
            }
            return isInstalledByVisibleName(appName) ? "true" : "false";
        }
    }

    private boolean isInstalledByVisibleName(String appName) {
        String target = normalizeAppLabel(appName);
        if (target.isEmpty()) return false;
        try {
            for (android.content.pm.ApplicationInfo info : getPackageManager().getInstalledApplications(0)) {
                CharSequence label = info.loadLabel(getPackageManager());
                if (label != null && target.equals(normalizeAppLabel(label.toString()))) return true;
            }
        } catch (Exception ignored) {
        }
        return false;
    }

    private String normalizeAppLabel(String value) {
        if (value == null) return "";
        String cleaned = value.trim().toLowerCase(Locale.ROOT);
        cleaned = cleaned.replaceAll("\\bv?\\d+(?:\\.\\d+)+\\b", " ");
        cleaned = cleaned.replaceAll("\\s*[\\[(].*$", " ");
        return cleaned.replaceAll("[^a-z0-9]+", "");
    }

    private boolean openInstaller(String appId) {
        try {
            long requestId = prefs.getLong("download." + appId, -1L);
            Uri apkUri = requestId > 0 ? downloadManager.getUriForDownloadedFile(requestId) : null;
            if (apkUri == null) return false;
            Intent install = new Intent(Intent.ACTION_VIEW);
            install.setDataAndType(apkUri, "application/vnd.android.package-archive");
            install.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
            startActivity(install);
            pendingInstallerAppId = null;
            return true;
        } catch (Exception error) {
            Toast.makeText(this, "No se pudo abrir el instalador: " + error.getMessage(), Toast.LENGTH_LONG).show();
            return false;
        }
    }

    private boolean isDownloadActive(long requestId) {
        DownloadManager.Query query = new DownloadManager.Query().setFilterById(requestId);
        android.database.Cursor cursor = downloadManager.query(query);
        if (cursor == null) return false;
        try {
            if (!cursor.moveToFirst()) return false;
            int index = cursor.getColumnIndex(DownloadManager.COLUMN_STATUS);
            if (index < 0) return false;
            int status = cursor.getInt(index);
            return status == DownloadManager.STATUS_PENDING
                    || status == DownloadManager.STATUS_RUNNING
                    || status == DownloadManager.STATUS_PAUSED;
        } finally {
            cursor.close();
        }
    }

    private String resolveDownloadedPackage(String appId, long requestId) {
        String existing = prefs.getString("package." + appId, "");
        if (!existing.isEmpty()) return existing;
        Uri apkUri = downloadManager.getUriForDownloadedFile(requestId);
        if (apkUri == null) return "";
        File temporary = null;
        try (InputStream input = getContentResolver().openInputStream(apkUri)) {
            if (input == null) return "";
            temporary = File.createTempFile("mediachafa-" + appId, ".apk", getCacheDir());
            try (FileOutputStream output = new FileOutputStream(temporary)) {
                byte[] buffer = new byte[64 * 1024];
                int read;
                while ((read = input.read(buffer)) != -1) output.write(buffer, 0, read);
                output.flush();
            }
            PackageInfo info = getPackageManager().getPackageArchiveInfo(temporary.getAbsolutePath(), 0);
            if (info == null || info.packageName == null || !PACKAGE_PATTERN.matcher(info.packageName).matches()) return "";
            String packageName = info.packageName;
            prefs.edit().putString("package." + appId, packageName).apply();
            return packageName;
        } catch (Exception ignored) {
            return "";
        } finally {
            if (temporary != null) temporary.delete();
        }
    }

    private String sanitizeFileName(String value) {
        String name = value == null ? "aplicacion" : value.trim();
        name = name.replaceAll("[^a-zA-Z0-9._ -]", "_").replaceAll("\\s+", "_");
        if (name.isEmpty()) name = "aplicacion";
        return name.length() > 60 ? name.substring(0, 60) : name;
    }

    private String downloadFailure(int reason) {
        switch (reason) {
            case DownloadManager.ERROR_CANNOT_RESUME: return "Android no pudo reanudar la descarga.";
            case DownloadManager.ERROR_DEVICE_NOT_FOUND: return "No se encontró el almacenamiento del teléfono.";
            case DownloadManager.ERROR_FILE_ALREADY_EXISTS: return "Ya existe un archivo con ese nombre.";
            case DownloadManager.ERROR_FILE_ERROR: return "Error al guardar el APK.";
            case DownloadManager.ERROR_HTTP_DATA_ERROR: return "Error de datos durante la descarga.";
            case DownloadManager.ERROR_INSUFFICIENT_SPACE: return "No hay espacio suficiente en el teléfono.";
            case DownloadManager.ERROR_TOO_MANY_REDIRECTS: return "El servidor redirigió demasiadas veces.";
            case DownloadManager.ERROR_UNHANDLED_HTTP_CODE: return "El servidor rechazó la descarga.";
            case DownloadManager.ERROR_UNKNOWN: return "Error desconocido de Android Download Manager.";
            default: return "La descarga falló (código " + reason + ").";
        }
    }

    private String statusJson(String status, long downloaded, long total, String message, String packageName) {
        try {
            JSONObject result = new JSONObject();
            result.put("status", status);
            result.put("downloaded", downloaded);
            result.put("total", total);
            result.put("message", message);
            result.put("packageName", packageName == null ? "" : packageName);
            return result.toString();
        } catch (Exception ignored) {
            return "{\"status\":\"error\"}";
        }
    }

    private String jsonError(String message) {
        try {
            JSONObject result = new JSONObject();
            result.put("ok", false);
            result.put("status", "error");
            result.put("message", message == null ? "Error inesperado." : message);
            return result.toString();
        } catch (Exception ignored) {
            return "{\"ok\":false,\"status\":\"error\"}";
        }
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (pendingInstallerAppId != null && Build.VERSION.SDK_INT >= Build.VERSION_CODES.O
                && getPackageManager().canRequestPackageInstalls()) {
            String appId = pendingInstallerAppId;
            webView.postDelayed(() -> openInstaller(appId), 350);
        }
        if (webView != null) {
            webView.postDelayed(() ->
                    webView.evaluateJavascript("window.MediaChafaNativeRefreshInstalled && window.MediaChafaNativeRefreshInstalled()", null),
                    600);
        }
    }

    @Override
    public void onBackPressed() {
        if (webView != null && webView.canGoBack()) webView.goBack();
        else super.onBackPressed();
    }

    @Override
    protected void onSaveInstanceState(Bundle outState) {
        super.onSaveInstanceState(outState);
        if (webView != null) webView.saveState(outState);
    }

    @Override
    protected void onDestroy() {
        if (webView != null) {
            webView.stopLoading();
            webView.loadUrl("about:blank");
            webView.removeJavascriptInterface("MediaChafaNative");
            webView.destroy();
            webView = null;
        }
        super.onDestroy();
    }
}
