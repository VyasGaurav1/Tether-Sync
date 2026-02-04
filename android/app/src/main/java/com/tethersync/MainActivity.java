package com.tethersync;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;
import com.tethersync.plugins.WifiDirectPlugin;
import com.tethersync.plugins.MediaScannerPlugin;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(WifiDirectPlugin.class);
        registerPlugin(MediaScannerPlugin.class);
        super.onCreate(savedInstanceState);
    }
}
