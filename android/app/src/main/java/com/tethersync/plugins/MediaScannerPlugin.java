package com.tethersync.plugins;

import android.Manifest;
import android.content.ContentResolver;
import android.content.pm.PackageManager;
import android.database.Cursor;
import android.net.Uri;
import android.os.Build;
import android.provider.MediaStore;
import android.util.Base64;

import androidx.core.app.ActivityCompat;
import androidx.core.content.ContextCompat;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.IOException;
import java.util.ArrayList;
import java.util.List;

@CapacitorPlugin(
    name = "MediaScanner",
    permissions = {
        @Permission(
            alias = "storage",
            strings = {
                Manifest.permission.READ_EXTERNAL_STORAGE
            }
        ),
        @Permission(
            alias = "audio",
            strings = {
                Manifest.permission.READ_MEDIA_AUDIO
            }
        )
    }
)
public class MediaScannerPlugin extends Plugin {
    private static final String TAG = "MediaScanner";
    private static final int PERMISSION_REQUEST_CODE = 1002;
    private PluginCall savedCall;

    @PluginMethod
    public void requestPermissions(PluginCall call) {
        if (hasStoragePermission()) {
            JSObject result = new JSObject();
            result.put("granted", true);
            call.resolve(result);
        } else {
            // Save call for later
            savedCall = call;
            
            // Request permission
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                ActivityCompat.requestPermissions(
                    getActivity(),
                    new String[]{ Manifest.permission.READ_MEDIA_AUDIO },
                    PERMISSION_REQUEST_CODE
                );
            } else {
                ActivityCompat.requestPermissions(
                    getActivity(),
                    new String[]{ Manifest.permission.READ_EXTERNAL_STORAGE },
                    PERMISSION_REQUEST_CODE
                );
            }
            
            // Resolve after a short delay to let system permission dialog appear
            getActivity().runOnUiThread(() -> {
                new android.os.Handler().postDelayed(() -> {
                    JSObject result = new JSObject();
                    result.put("granted", hasStoragePermission());
                    call.resolve(result);
                }, 500);
            });
        }
    }

    private boolean hasStoragePermission() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            return ContextCompat.checkSelfPermission(getContext(), Manifest.permission.READ_MEDIA_AUDIO) 
                == PackageManager.PERMISSION_GRANTED;
        } else {
            return ContextCompat.checkSelfPermission(getContext(), Manifest.permission.READ_EXTERNAL_STORAGE) 
                == PackageManager.PERMISSION_GRANTED;
        }
    }

    @PluginMethod
    public void scanMusic(PluginCall call) {
        try {
            List<JSObject> tracks = new ArrayList<>();
            
            ContentResolver contentResolver = getContext().getContentResolver();
            Uri uri = MediaStore.Audio.Media.EXTERNAL_CONTENT_URI;
            
            String[] projection = {
                MediaStore.Audio.Media._ID,
                MediaStore.Audio.Media.TITLE,
                MediaStore.Audio.Media.ARTIST,
                MediaStore.Audio.Media.ALBUM,
                MediaStore.Audio.Media.DURATION,
                MediaStore.Audio.Media.DATA,
                MediaStore.Audio.Media.SIZE,
                MediaStore.Audio.Media.ALBUM_ID
            };
            
            String selection = MediaStore.Audio.Media.IS_MUSIC + " != 0";
            String sortOrder = MediaStore.Audio.Media.TITLE + " ASC";
            
            Cursor cursor = contentResolver.query(uri, projection, selection, null, sortOrder);
            
            if (cursor != null) {
                int idColumn = cursor.getColumnIndexOrThrow(MediaStore.Audio.Media._ID);
                int titleColumn = cursor.getColumnIndexOrThrow(MediaStore.Audio.Media.TITLE);
                int artistColumn = cursor.getColumnIndexOrThrow(MediaStore.Audio.Media.ARTIST);
                int albumColumn = cursor.getColumnIndexOrThrow(MediaStore.Audio.Media.ALBUM);
                int durationColumn = cursor.getColumnIndexOrThrow(MediaStore.Audio.Media.DURATION);
                int dataColumn = cursor.getColumnIndexOrThrow(MediaStore.Audio.Media.DATA);
                int sizeColumn = cursor.getColumnIndexOrThrow(MediaStore.Audio.Media.SIZE);
                
                while (cursor.moveToNext()) {
                    JSObject track = new JSObject();
                    track.put("id", cursor.getString(idColumn));
                    track.put("title", cursor.getString(titleColumn));
                    track.put("artist", cursor.getString(artistColumn));
                    track.put("album", cursor.getString(albumColumn));
                    track.put("duration", cursor.getLong(durationColumn)); // Duration in milliseconds
                    track.put("size", cursor.getLong(sizeColumn)); // File size in bytes
                    track.put("path", cursor.getString(dataColumn));
                    tracks.add(track);
                }
                cursor.close();
            }
            
            JSObject result = new JSObject();
            result.put("tracks", new JSArray(tracks));
            result.put("count", tracks.size());
            call.resolve(result);
            
        } catch (Exception e) {
            call.reject("Failed to scan music: " + e.getMessage());
        }
    }

    @PluginMethod
    public void readAudioFile(PluginCall call) {
        String path = call.getString("path");
        if (path == null || path.isEmpty()) {
            call.reject("Path is required");
            return;
        }

        try {
            File file = new File(path);
            if (!file.exists()) {
                call.reject("File not found: " + path);
                return;
            }

            FileInputStream fis = new FileInputStream(file);
            ByteArrayOutputStream bos = new ByteArrayOutputStream();
            byte[] buffer = new byte[8192];
            int bytesRead;
            
            while ((bytesRead = fis.read(buffer)) != -1) {
                bos.write(buffer, 0, bytesRead);
            }
            
            fis.close();
            byte[] audioBytes = bos.toByteArray();
            String base64Audio = Base64.encodeToString(audioBytes, Base64.NO_WRAP);
            
            JSObject result = new JSObject();
            result.put("audioBase64", base64Audio);
            result.put("size", audioBytes.length);
            call.resolve(result);
            
        } catch (IOException e) {
            call.reject("Failed to read audio file: " + e.getMessage());
        }
    }
}
