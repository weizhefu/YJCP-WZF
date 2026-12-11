package com.imgtk.app;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.ContentResolver;
import android.content.Intent;
import android.database.Cursor;
import android.net.Uri;
import android.os.Build;
import android.provider.MediaStore;
import android.provider.OpenableColumns;
import android.util.Base64;
import android.util.Base64OutputStream;
import androidx.activity.result.ActivityResult;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;

@CapacitorPlugin(name = "ImageImport")
public class ImageImportPlugin extends Plugin {
    private static final int MAX_INPUT_BYTES = 32 * 1024 * 1024;

    @PluginMethod
    public void pick(PluginCall call) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            try {
                startActivityForResult(call, new Intent(MediaStore.ACTION_PICK_IMAGES).setType("image/*"), "onPicked");
                return;
            } catch (ActivityNotFoundException ignored) {
                // Some Android installations provide a documents picker only.
            }
        }
        Intent document = new Intent(Intent.ACTION_OPEN_DOCUMENT)
            .addCategory(Intent.CATEGORY_OPENABLE)
            .setType("image/*")
            .putExtra(Intent.EXTRA_MIME_TYPES, new String[] { "image/jpeg", "image/png", "image/webp" });
        try {
            startActivityForResult(call, document, "onPicked");
        } catch (ActivityNotFoundException error) {
            call.reject("设备无法打开系统选图工具。");
        }
    }

    @ActivityCallback
    private void onPicked(PluginCall call, ActivityResult result) {
        if (call == null) return;
        if (result.getResultCode() != Activity.RESULT_OK) {
            call.resolve(new JSObject().put("cancelled", true));
            return;
        }
        Intent intent = result.getData();
        Uri uri = intent == null ? null : intent.getData();
        if (uri == null || !ContentResolver.SCHEME_CONTENT.equals(uri.getScheme())) {
            call.reject("系统未返回可读取的照片，请重试。");
            return;
        }
        getBridge().execute(() -> readPhoto(call, uri));
    }

    private void readPhoto(PluginCall call, Uri uri) {
        ContentResolver resolver = getContext().getContentResolver();
        try (InputStream input = resolver.openInputStream(uri)) {
            if (input == null) throw new IOException("Unable to open selected photo");
            ByteArrayOutputStream encoded = new ByteArrayOutputStream();
            try (Base64OutputStream output = new Base64OutputStream(encoded, Base64.NO_WRAP)) {
                byte[] buffer = new byte[16 * 1024];
                int total = 0;
                int read;
                while ((read = input.read(buffer)) != -1) {
                    total += read;
                    if (total > MAX_INPUT_BYTES) {
                        call.reject("单张图片最多 32 MB，请选一张较小的图片。");
                        return;
                    }
                    output.write(buffer, 0, read);
                }
            }
            JSObject photo = new JSObject();
            photo.put("name", displayName(resolver, uri));
            photo.put("data", new String(encoded.toByteArray(), StandardCharsets.US_ASCII));
            call.resolve(photo);
        } catch (IOException | RuntimeException error) {
            call.reject("无法读取所选照片。请确认照片已下载到设备，再选择一次。");
        }
    }

    private String displayName(ContentResolver resolver, Uri uri) {
        try (Cursor cursor = resolver.query(uri, new String[] { OpenableColumns.DISPLAY_NAME }, null, null, null)) {
            if (cursor != null && cursor.moveToFirst() && !cursor.isNull(0)) return cursor.getString(0);
        } catch (RuntimeException ignored) {
            // Display names are optional for some document providers.
        }
        return "photo";
    }
}
