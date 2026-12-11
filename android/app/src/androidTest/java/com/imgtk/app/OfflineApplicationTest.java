package com.imgtk.app;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;

import android.Manifest;
import android.content.Context;
import android.content.pm.ApplicationInfo;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import androidx.test.ext.junit.runners.AndroidJUnit4;
import androidx.test.platform.app.InstrumentationRegistry;
import java.util.Arrays;
import java.util.List;
import org.junit.Test;
import org.junit.runner.RunWith;

@RunWith(AndroidJUnit4.class)
public class OfflineApplicationTest {
    @Test
    public void photoEditorUsesNoNetworkOrBroadStoragePermission() throws Exception {
        Context context = InstrumentationRegistry.getInstrumentation().getTargetContext();
        assertEquals("com.imgtk.app", context.getPackageName());

        PackageInfo info = context.getPackageManager().getPackageInfo(context.getPackageName(), PackageManager.GET_PERMISSIONS);
        List<String> permissions = info.requestedPermissions == null
            ? java.util.Collections.emptyList()
            : Arrays.asList(info.requestedPermissions);
        assertFalse(permissions.contains(Manifest.permission.INTERNET));
        assertFalse(permissions.contains(Manifest.permission.READ_EXTERNAL_STORAGE));
        assertFalse(permissions.contains(Manifest.permission.WRITE_EXTERNAL_STORAGE));
        assertFalse(permissions.contains(Manifest.permission.READ_MEDIA_IMAGES));
        assertFalse((context.getApplicationInfo().flags & ApplicationInfo.FLAG_ALLOW_BACKUP) != 0);
    }
}
