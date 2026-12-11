package com.imgtk.app;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(ImageImportPlugin.class);
        registerPlugin(ImageExportPlugin.class);
        super.onCreate(savedInstanceState);
    }
}
