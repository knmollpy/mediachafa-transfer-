package com.mediachafa.app;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageInstaller;
import android.os.Build;
import android.widget.Toast;

public class ApkInstallResultReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context context, Intent intent) {
        if (intent == null) return;

        int status = intent.getIntExtra(PackageInstaller.EXTRA_STATUS, PackageInstaller.STATUS_FAILURE);
        if (status == PackageInstaller.STATUS_PENDING_USER_ACTION) {
            Intent confirmation;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                confirmation = intent.getParcelableExtra(Intent.EXTRA_INTENT, Intent.class);
            } else {
                confirmation = intent.getParcelableExtra(Intent.EXTRA_INTENT);
            }
            if (confirmation != null) {
                confirmation.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                context.startActivity(confirmation);
            }
            return;
        }

        if (status == PackageInstaller.STATUS_SUCCESS) {
            String location = intent.getStringExtra("downloadLocation");
            if (location == null || location.isEmpty()) location = "Descargas/MediaChafa";
            Toast.makeText(context, "APK instalado. Archivo en: " + location, Toast.LENGTH_LONG).show();
        } else {
            String details = intent.getStringExtra(PackageInstaller.EXTRA_STATUS_MESSAGE);
            String message = "No se pudo instalar el APK";
            if (details != null && !details.isEmpty()) message += ": " + details;
            Toast.makeText(context, message, Toast.LENGTH_LONG).show();
        }
    }
}
