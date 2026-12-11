package com.imgtk.app;

import android.app.Activity;
import android.content.ContentResolver;
import android.content.ContentValues;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.provider.MediaStore;
import android.util.Base64;
import androidx.activity.result.ActivityResult;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.IOException;
import java.io.OutputStream;

@CapacitorPlugin(name = "ImageExport")
public class ImageExportPlugin extends Plugin {
    static final String ALBUM = Environment.DIRECTORY_PICTURES + "/一键修图";
    private static final int MAX_BASE64_CHARS = 72_000_000;

    @PluginMethod
    public void save(PluginCall call) {
        String filename = call.getString("filename", "");
        String mime = call.getString("mime", "");
        String data = call.getString("data", "");
        if (filename.length() > 120 || filename.isEmpty() || filename.matches(".*[\\\\/].*")
            || !("image/jpeg".equals(mime) || "image/png".equals(mime) || "image/webp".equals(mime))
            || data.isEmpty() || data.length() > MAX_BASE64_CHARS) {
            call.reject("图片格式、文件名或大小不符合保存要求。");
            return;
        }

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            saveToGallery(call, filename, mime);
        } else {
            Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT)
                .addCategory(Intent.CATEGORY_OPENABLE)
                .setType(mime)
                .putExtra(Intent.EXTRA_TITLE, filename);
            try {
                startActivityForResult(call, intent, "onDocumentSelected");
            } catch (RuntimeException error) {
                call.reject("无法打开系统文件选择器。");
            }
        }
    }

    private void saveToGallery(PluginCall call, String filename, String mime) {
        ContentResolver resolver = getContext().getContentResolver();
        ContentValues metadata = new ContentValues();
        metadata.put(MediaStore.Images.Media.DISPLAY_NAME, filename);
        metadata.put(MediaStore.Images.Media.MIME_TYPE, mime);
        metadata.put(MediaStore.Images.Media.RELATIVE_PATH, ALBUM);
        metadata.put(MediaStore.Images.Media.IS_PENDING, 1);

        Uri destination = null;
        try {
            destination = resolver.insert(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, metadata);
            if (destination == null) throw new IOException("Unable to reserve image");
            writeImage(resolver, destination, call);
            ContentValues ready = new ContentValues();
            ready.put(MediaStore.Images.Media.IS_PENDING, 0);
            if (resolver.update(destination, ready, null, null) != 1) {
                throw new IOException("Unable to publish image");
            }
            resolve(call, "gallery");
        } catch (IOException | RuntimeException error) {
            deleteIncomplete(resolver, destination);
            call.reject("无法写入相册，请检查剩余存储空间后重试。");
        }
    }

    @ActivityCallback
    private void onDocumentSelected(PluginCall call, ActivityResult result) {
        if (call == null) return;
        if (result.getResultCode() != Activity.RESULT_OK) {
            resolve(call, "cancelled");
            return;
        }
        Intent intent = result.getData();
        Uri destination = intent == null ? null : intent.getData();
        if (destination == null) {
            call.reject("系统未返回保存位置，请重试。");
            return;
        }
        getBridge().execute(() -> {
            ContentResolver resolver = getContext().getContentResolver();
            try {
                writeImage(resolver, destination, call);
                resolve(call, "document");
            } catch (IOException | RuntimeException error) {
                deleteIncomplete(resolver, destination);
                call.reject("无法保存到所选位置，请换个文件夹后重试。");
            }
        });
    }

    private static void writeImage(ContentResolver resolver, Uri destination, PluginCall call) throws IOException {
        byte[] bytes = Base64.decode(call.getString("data", ""), Base64.DEFAULT);
        try (OutputStream stream = resolver.openOutputStream(destination, "w")) {
            if (stream == null) throw new IOException("Unable to open output");
            stream.write(bytes);
        }
    }

    private static void deleteIncomplete(ContentResolver resolver, Uri destination) {
        if (destination == null) return;
        try {
            resolver.delete(destination, null, null);
        } catch (RuntimeException ignored) {
            // A document provider may not allow removing a failed write.
        }
    }

    private static void resolve(PluginCall call, String location) {
        JSObject result = new JSObject();
        result.put("location", location);
        call.resolve(result);
    }
}
