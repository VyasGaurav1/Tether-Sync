package com.tethersync.plugins;

import android.Manifest;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.pm.PackageManager;
import android.net.NetworkInfo;
import android.net.wifi.p2p.WifiP2pConfig;
import android.net.wifi.p2p.WifiP2pDevice;
import android.net.wifi.p2p.WifiP2pDeviceList;
import android.net.wifi.p2p.WifiP2pInfo;
import android.net.wifi.p2p.WifiP2pManager;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.util.Log;

import androidx.core.content.ContextCompat;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;

import org.json.JSONArray;

import java.io.BufferedReader;
import java.io.IOException;
import java.io.InputStreamReader;
import java.io.PrintWriter;
import java.net.InetSocketAddress;
import java.net.ServerSocket;
import java.net.Socket;
import java.util.ArrayList;
import java.util.Collection;
import java.util.List;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

@CapacitorPlugin(
    name = "WifiDirect",
    permissions = {
        @Permission(
            alias = "location",
            strings = { Manifest.permission.ACCESS_FINE_LOCATION }
        ),
        @Permission(
            alias = "wifi",
            strings = { 
                Manifest.permission.ACCESS_WIFI_STATE,
                Manifest.permission.CHANGE_WIFI_STATE
            }
        ),
        @Permission(
            alias = "nearby",
            strings = { Manifest.permission.NEARBY_WIFI_DEVICES }
        )
    }
)
public class WifiDirectPlugin extends Plugin {
    
    private static final String TAG = "WifiDirectPlugin";
    private static final int SERVER_PORT = 8765;
    private static final int SOCKET_TIMEOUT = 10000;

    private WifiP2pManager manager;
    private WifiP2pManager.Channel channel;
    private BroadcastReceiver receiver;
    private IntentFilter intentFilter;
    private Handler mainHandler;
    
    private boolean isHost = false;
    private String sessionCode = "";
    private WifiP2pInfo connectionInfo;
    private final List<WifiP2pDevice> peers = new ArrayList<>();
    
    // Multi-client support
    private ServerSocket serverSocket;
    private final List<ClientConnection> connectedClients = new ArrayList<>();
    private Socket clientSocket; // For client mode only
    private PrintWriter socketWriter;
    private BufferedReader socketReader;
    private final ExecutorService executor = Executors.newCachedThreadPool();
    
    private volatile boolean isConnected = false;
    private volatile boolean isListening = false;
    private volatile boolean acceptingClients = false;

    // Inner class for managing client connections
    private class ClientConnection {
        Socket socket;
        PrintWriter writer;
        BufferedReader reader;
        String clientId;
        
        ClientConnection(Socket s) throws IOException {
            this.socket = s;
            this.writer = new PrintWriter(s.getOutputStream(), true);
            this.reader = new BufferedReader(new InputStreamReader(s.getInputStream()));
            this.clientId = "client_" + System.currentTimeMillis();
        }
        
        void close() {
            try { if (writer != null) writer.close(); } catch (Exception e) {}
            try { if (reader != null) reader.close(); } catch (Exception e) {}
            try { if (socket != null) socket.close(); } catch (Exception e) {}
        }
    }

    @Override
    public void load() {
        super.load();
        
        mainHandler = new Handler(Looper.getMainLooper());
        
        Context context = getContext();
        if (context == null) {
            Log.e(TAG, "Context is null");
            return;
        }
        
        manager = (WifiP2pManager) context.getSystemService(Context.WIFI_P2P_SERVICE);
        if (manager == null) {
            Log.e(TAG, "Wi-Fi P2P is not supported on this device");
            return;
        }
        
        channel = manager.initialize(context, context.getMainLooper(), new WifiP2pManager.ChannelListener() {
            @Override
            public void onChannelDisconnected() {
                Log.w(TAG, "Wi-Fi P2P channel disconnected");
                notifyListeners("channelDisconnected", new JSObject());
            }
        });
        
        setupIntentFilter();
        registerBroadcastReceiver();
        
        Log.d(TAG, "WifiDirect plugin loaded successfully");
    }

    private void setupIntentFilter() {
        intentFilter = new IntentFilter();
        intentFilter.addAction(WifiP2pManager.WIFI_P2P_STATE_CHANGED_ACTION);
        intentFilter.addAction(WifiP2pManager.WIFI_P2P_PEERS_CHANGED_ACTION);
        intentFilter.addAction(WifiP2pManager.WIFI_P2P_CONNECTION_CHANGED_ACTION);
        intentFilter.addAction(WifiP2pManager.WIFI_P2P_THIS_DEVICE_CHANGED_ACTION);
    }

    private void registerBroadcastReceiver() {
        receiver = new BroadcastReceiver() {
            @Override
            public void onReceive(Context context, Intent intent) {
                if (intent == null || intent.getAction() == null) return;
                
                String action = intent.getAction();
                
                switch (action) {
                    case WifiP2pManager.WIFI_P2P_STATE_CHANGED_ACTION:
                        handleWifiP2pStateChanged(intent);
                        break;
                    case WifiP2pManager.WIFI_P2P_PEERS_CHANGED_ACTION:
                        handlePeersChanged();
                        break;
                    case WifiP2pManager.WIFI_P2P_CONNECTION_CHANGED_ACTION:
                        handleConnectionChanged(intent);
                        break;
                    case WifiP2pManager.WIFI_P2P_THIS_DEVICE_CHANGED_ACTION:
                        handleThisDeviceChanged(intent);
                        break;
                }
            }
        };
        
        Context context = getContext();
        if (context != null) {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                context.registerReceiver(receiver, intentFilter, Context.RECEIVER_NOT_EXPORTED);
            } else {
                context.registerReceiver(receiver, intentFilter);
            }
        }
    }
    
    private void handleWifiP2pStateChanged(Intent intent) {
        int state = intent.getIntExtra(WifiP2pManager.EXTRA_WIFI_STATE, -1);
        boolean enabled = state == WifiP2pManager.WIFI_P2P_STATE_ENABLED;
        
        JSObject data = new JSObject();
        data.put("enabled", enabled);
        notifyListeners("wifiP2pStateChanged", data);
        
        Log.d(TAG, "Wi-Fi P2P state: " + (enabled ? "enabled" : "disabled"));
    }
    
    private void handlePeersChanged() {
        if (manager == null || channel == null) return;
        
        if (!hasWifiDirectPermissions()) {
            Log.w(TAG, "Required permissions not granted for peer discovery");
            return;
        }
        
        try {
            manager.requestPeers(channel, peerListListener);
        } catch (SecurityException e) {
            Log.e(TAG, "SecurityException requesting peers: " + e.getMessage());
        }
    }
    
    private void handleConnectionChanged(Intent intent) {
        if (manager == null || channel == null) return;
        
        NetworkInfo networkInfo = getNetworkInfoFromIntent(intent);
        
        if (networkInfo != null && networkInfo.isConnected()) {
            manager.requestConnectionInfo(channel, connectionInfoListener);
        } else {
            isConnected = false;
            JSObject data = new JSObject();
            data.put("connected", false);
            notifyListeners("connectionChanged", data);
        }
    }
    
    private void handleThisDeviceChanged(Intent intent) {
        WifiP2pDevice device = getDeviceFromIntent(intent);
        if (device != null) {
            JSObject data = new JSObject();
            data.put("deviceName", device.deviceName);
            data.put("deviceAddress", device.deviceAddress);
            data.put("status", device.status);
            notifyListeners("thisDeviceChanged", data);
        }
    }
    
    @SuppressWarnings("deprecation")
    private NetworkInfo getNetworkInfoFromIntent(Intent intent) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            return intent.getParcelableExtra(WifiP2pManager.EXTRA_NETWORK_INFO, NetworkInfo.class);
        } else {
            return intent.getParcelableExtra(WifiP2pManager.EXTRA_NETWORK_INFO);
        }
    }
    
    @SuppressWarnings("deprecation")
    private WifiP2pDevice getDeviceFromIntent(Intent intent) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            return intent.getParcelableExtra(WifiP2pManager.EXTRA_WIFI_P2P_DEVICE, WifiP2pDevice.class);
        } else {
            return intent.getParcelableExtra(WifiP2pManager.EXTRA_WIFI_P2P_DEVICE);
        }
    }

    private final WifiP2pManager.PeerListListener peerListListener = new WifiP2pManager.PeerListListener() {
        @Override
        public void onPeersAvailable(WifiP2pDeviceList peerList) {
            if (peerList == null) return;
            
            Collection<WifiP2pDevice> refreshedPeers = peerList.getDeviceList();
            
            synchronized (peers) {
                peers.clear();
                peers.addAll(refreshedPeers);
            }
            
            JSObject data = new JSObject();
            JSONArray peersArray = new JSONArray();
            
            for (WifiP2pDevice device : refreshedPeers) {
                JSObject peer = new JSObject();
                peer.put("deviceName", device.deviceName != null ? device.deviceName : "Unknown");
                peer.put("deviceAddress", device.deviceAddress);
                peer.put("status", getDeviceStatusString(device.status));
                peersArray.put(peer);
            }
            
            data.put("peers", peersArray);
            data.put("count", refreshedPeers.size());
            notifyListeners("peersDiscovered", data);
            
            Log.d(TAG, "Peers discovered: " + refreshedPeers.size());
        }
    };
    
    private String getDeviceStatusString(int status) {
        switch (status) {
            case WifiP2pDevice.AVAILABLE: return "available";
            case WifiP2pDevice.INVITED: return "invited";
            case WifiP2pDevice.CONNECTED: return "connected";
            case WifiP2pDevice.FAILED: return "failed";
            case WifiP2pDevice.UNAVAILABLE: return "unavailable";
            default: return "unknown";
        }
    }

    private final WifiP2pManager.ConnectionInfoListener connectionInfoListener = new WifiP2pManager.ConnectionInfoListener() {
        @Override
        public void onConnectionInfoAvailable(WifiP2pInfo info) {
            if (info == null) return;
            
            connectionInfo = info;
            isConnected = true;
            
            JSObject data = new JSObject();
            data.put("connected", true);
            data.put("isGroupOwner", info.isGroupOwner);
            data.put("groupFormed", info.groupFormed);
            
            if (info.groupOwnerAddress != null) {
                data.put("groupOwnerAddress", info.groupOwnerAddress.getHostAddress());
            }
            
            notifyListeners("connectionChanged", data);
            
            if (info.groupFormed) {
                if (info.isGroupOwner) {
                    startServer();
                } else if (info.groupOwnerAddress != null) {
                    connectToServer(info.groupOwnerAddress.getHostAddress());
                }
            }
            
            Log.d(TAG, "Connection established. Group owner: " + info.isGroupOwner);
        }
    };
    
    private boolean hasLocationPermission() {
        Context context = getContext();
        if (context == null) return false;
        
        return ContextCompat.checkSelfPermission(context, Manifest.permission.ACCESS_FINE_LOCATION) 
            == PackageManager.PERMISSION_GRANTED;
    }
    
    private boolean hasNearbyPermission() {
        if (Build.VERSION.SDK_INT < 33) {
            // On Android 12 and below, NEARBY_WIFI_DEVICES doesn't exist
            return true;
        }
        Context context = getContext();
        if (context == null) return false;
        
        return ContextCompat.checkSelfPermission(context, Manifest.permission.NEARBY_WIFI_DEVICES) 
            == PackageManager.PERMISSION_GRANTED;
    }
    
    private boolean hasWifiDirectPermissions() {
        // Android 13+ (API 33+) requires NEARBY_WIFI_DEVICES
        // Older versions require ACCESS_FINE_LOCATION
        if (Build.VERSION.SDK_INT >= 33) {
            return hasNearbyPermission();
        } else {
            return hasLocationPermission();
        }
    }

    @PluginMethod
    public void checkPermissions(PluginCall call) {
        JSObject result = new JSObject();
        result.put("location", hasLocationPermission() ? "granted" : "denied");
        result.put("nearby", hasNearbyPermission() ? "granted" : "denied");
        result.put("allGranted", hasWifiDirectPermissions());
        call.resolve(result);
    }
    
    @PluginMethod
    public void requestPermissions(PluginCall call) {
        if (hasWifiDirectPermissions()) {
            JSObject result = new JSObject();
            result.put("location", "granted");
            result.put("nearby", "granted");
            result.put("allGranted", true);
            call.resolve(result);
        } else if (Build.VERSION.SDK_INT >= 33) {
            // On Android 13+, request NEARBY_WIFI_DEVICES
            requestPermissionForAlias("nearby", call, "permissionCallback");
        } else {
            // On older versions, request location
            requestPermissionForAlias("location", call, "permissionCallback");
        }
    }
    
    @PermissionCallback
    private void permissionCallback(PluginCall call) {
        JSObject result = new JSObject();
        result.put("location", hasLocationPermission() ? "granted" : "denied");
        result.put("nearby", hasNearbyPermission() ? "granted" : "denied");
        result.put("allGranted", hasWifiDirectPermissions());
        call.resolve(result);
    }

    @PluginMethod
    public void resetWifiDirect(PluginCall call) {
        Log.d(TAG, "Resetting Wi-Fi Direct state (aggressive cleanup)...");
        
        // Clean up any existing sockets first
        cleanupSockets();
        
        // Reset our state variables
        isHost = false;
        isConnected = false;
        isListening = false;
        
        if (manager != null && channel != null) {
            // Step 1: Cancel any connect operation
            try {
                manager.cancelConnect(channel, new WifiP2pManager.ActionListener() {
                    @Override
                    public void onSuccess() {
                        Log.d(TAG, "Reset: cancelConnect succeeded");
                    }
                    @Override
                    public void onFailure(int reason) {
                        Log.d(TAG, "Reset: cancelConnect failed (expected): " + reason);
                    }
                });
            } catch (Exception e) {
                Log.w(TAG, "Reset: Cancel connect exception: " + e.getMessage());
            }
            
            // Step 2: Stop peer discovery
            try {
                manager.stopPeerDiscovery(channel, new WifiP2pManager.ActionListener() {
                    @Override
                    public void onSuccess() {
                        Log.d(TAG, "Reset: stopPeerDiscovery succeeded");
                    }
                    @Override
                    public void onFailure(int reason) {
                        Log.d(TAG, "Reset: stopPeerDiscovery failed (expected): " + reason);
                    }
                });
            } catch (Exception e) {
                Log.w(TAG, "Reset: Stop discovery exception: " + e.getMessage());
            }
            
            // Step 3: Remove any existing group (delay to let above complete)
            mainHandler.postDelayed(() -> {
                try {
                    manager.removeGroup(channel, new WifiP2pManager.ActionListener() {
                        @Override
                        public void onSuccess() {
                            Log.d(TAG, "Reset: removeGroup succeeded");
                        }
                        @Override
                        public void onFailure(int reason) {
                            Log.d(TAG, "Reset: removeGroup failed (expected): " + reason);
                        }
                    });
                } catch (Exception e) {
                    Log.w(TAG, "Reset: Remove group exception: " + e.getMessage());
                }
            }, 300);
        }
        
        // Wait for cleanup operations to complete
        mainHandler.postDelayed(() -> {
            JSObject result = new JSObject();
            result.put("success", true);
            call.resolve(result);
            Log.d(TAG, "Wi-Fi Direct state reset complete");
        }, 1000);
    }

    @PluginMethod
    public void createGroup(PluginCall call) {
        if (manager == null || channel == null) {
            call.reject("Wi-Fi P2P not initialized - please restart the app");
            return;
        }
        
        if (!hasWifiDirectPermissions()) {
            call.reject("Permissions required. Please grant location/nearby permissions.");
            return;
        }
        
        // Clean up sockets first
        cleanupSockets();
        
        // Cancel any pending connect
        try {
            manager.cancelConnect(channel, null);
        } catch (Exception e) {
            Log.w(TAG, "Cancel connect failed: " + e.getMessage());
        }
        
        // Stop any ongoing discovery first
        try {
            manager.stopPeerDiscovery(channel, null);
        } catch (Exception e) {
            Log.w(TAG, "Could not stop discovery: " + e.getMessage());
        }
        
        // First, remove any existing group to avoid BUSY error
        manager.removeGroup(channel, new WifiP2pManager.ActionListener() {
            @Override
            public void onSuccess() {
                Log.d(TAG, "Removed existing group, creating new one...");
                // Wait longer for the system to clean up
                mainHandler.postDelayed(() -> createGroupWithRetry(call, 5), 1000);
            }

            @Override
            public void onFailure(int reason) {
                // If removal fails (e.g., no existing group), still try to create
                Log.d(TAG, "No existing group to remove (reason: " + reason + "), creating new one...");
                mainHandler.postDelayed(() -> createGroupWithRetry(call, 5), 500);
            }
        });
    }
    
    private void createGroupWithRetry(PluginCall call, int retriesLeft) {
        if (retriesLeft <= 0) {
            isHost = false;
            call.reject("Failed to create group: System is busy. Please turn OFF regular hotspot, toggle WiFi OFF then ON, and try again.");
            return;
        }
        
        Log.d(TAG, "Creating Wi-Fi Direct group, attempt " + (6 - retriesLeft) + "/5");
        
        isHost = true;
        sessionCode = generateSessionCode();
        
        try {
            manager.createGroup(channel, new WifiP2pManager.ActionListener() {
                @Override
                public void onSuccess() {
                    JSObject result = new JSObject();
                    result.put("success", true);
                    result.put("sessionCode", sessionCode);
                    call.resolve(result);
                    Log.d(TAG, "Wi-Fi Direct group created successfully with code: " + sessionCode);
                }

                @Override
                public void onFailure(int reason) {
                    Log.w(TAG, "Create group failed, reason: " + reason + ", retries left: " + (retriesLeft - 1));
                    
                    if (reason == WifiP2pManager.BUSY && retriesLeft > 1) {
                        // Progressive delay: 2s, 2.5s, 3s, 3.5s
                        int delay = 2000 + (5 - retriesLeft) * 500;
                        Log.d(TAG, "System busy, retrying in " + delay + "ms...");
                        mainHandler.postDelayed(() -> createGroupWithRetry(call, retriesLeft - 1), delay);
                    } else {
                        isHost = false;
                        String errorMsg = getErrorMessage(reason);
                        if (reason == WifiP2pManager.BUSY) {
                            call.reject("Failed to create group: system is busy. Make sure regular Hotspot is OFF and WiFi is ON.");
                        } else {
                            call.reject("Failed to create group: " + errorMsg);
                        }
                        Log.e(TAG, "Failed to create group. Reason: " + reason + " - " + errorMsg);
                    }
                }
            });
        } catch (SecurityException e) {
            isHost = false;
            call.reject("Permission denied: " + e.getMessage());
            Log.e(TAG, "Security exception creating group: " + e.getMessage());
        }
    }

    @PluginMethod
    public void discoverPeers(PluginCall call) {
        if (manager == null || channel == null) {
            call.reject("Wi-Fi P2P not initialized - please restart the app");
            return;
        }
        
        if (!hasWifiDirectPermissions()) {
            call.reject("Permissions required. Please grant location/nearby permissions.");
            return;
        }
        
        try {
            manager.discoverPeers(channel, new WifiP2pManager.ActionListener() {
                @Override
                public void onSuccess() {
                    JSObject result = new JSObject();
                    result.put("success", true);
                    call.resolve(result);
                    Log.d(TAG, "Peer discovery started");
                }

                @Override
                public void onFailure(int reason) {
                    call.reject("Failed to discover peers: " + getErrorMessage(reason));
                    Log.e(TAG, "Failed to discover peers: " + reason);
                }
            });
        } catch (SecurityException e) {
            call.reject("Permission denied: " + e.getMessage());
        }
    }
    
    @PluginMethod
    public void stopPeerDiscovery(PluginCall call) {
        if (manager == null || channel == null) {
            call.reject("Wi-Fi P2P not initialized");
            return;
        }
        
        manager.stopPeerDiscovery(channel, new WifiP2pManager.ActionListener() {
            @Override
            public void onSuccess() {
                JSObject result = new JSObject();
                result.put("success", true);
                call.resolve(result);
            }

            @Override
            public void onFailure(int reason) {
                call.reject("Failed to stop discovery: " + getErrorMessage(reason));
            }
        });
    }

    @PluginMethod
    public void connectToPeer(PluginCall call) {
        String deviceAddress = call.getString("deviceAddress");
        
        if (deviceAddress == null || deviceAddress.isEmpty()) {
            call.reject("Device address is required");
            return;
        }
        
        if (manager == null || channel == null) {
            call.reject("Wi-Fi P2P not initialized");
            return;
        }
        
        if (!hasWifiDirectPermissions()) {
            call.reject("Permissions required");
            return;
        }
        
        isHost = false;
        
        WifiP2pConfig config = new WifiP2pConfig();
        config.deviceAddress = deviceAddress;
        
        try {
            manager.connect(channel, config, new WifiP2pManager.ActionListener() {
                @Override
                public void onSuccess() {
                    JSObject result = new JSObject();
                    result.put("success", true);
                    call.resolve(result);
                    Log.d(TAG, "Connection initiated to: " + deviceAddress);
                }

                @Override
                public void onFailure(int reason) {
                    call.reject("Failed to connect: " + getErrorMessage(reason));
                    Log.e(TAG, "Failed to connect: " + reason);
                }
            });
        } catch (SecurityException e) {
            call.reject("Permission denied: " + e.getMessage());
        }
    }

    @PluginMethod
    public void sendMessage(PluginCall call) {
        String message = call.getString("message");
        String type = call.getString("type", "message");
        
        if (message == null) {
            call.reject("Message is required");
            return;
        }
        
        executor.execute(() -> {
            try {
                String formattedMessage = type + "|" + message;
                
                if (isHost) {
                    // Host: broadcast to ALL connected clients
                    int sentCount = 0;
                    synchronized (connectedClients) {
                        for (ClientConnection client : connectedClients) {
                            try {
                                if (client.writer != null) {
                                    client.writer.println(formattedMessage);
                                    client.writer.flush();
                                    sentCount++;
                                }
                            } catch (Exception e) {
                                Log.e(TAG, "Failed to send to client " + client.clientId + ": " + e.getMessage());
                            }
                        }
                    }
                    Log.d(TAG, "Broadcast message to " + sentCount + " clients: " + type);
                    
                    final int finalCount = sentCount;
                    mainHandler.post(() -> {
                        JSObject result = new JSObject();
                        result.put("success", true);
                        result.put("sentCount", finalCount);
                        call.resolve(result);
                    });
                } else {
                    // Client: send to host
                    if (socketWriter == null) {
                        mainHandler.post(() -> call.reject("Not connected to host"));
                        return;
                    }
                    socketWriter.println(formattedMessage);
                    socketWriter.flush();
                    
                    mainHandler.post(() -> {
                        JSObject result = new JSObject();
                        result.put("success", true);
                        call.resolve(result);
                    });
                }
            } catch (Exception e) {
                mainHandler.post(() -> call.reject("Failed to send message: " + e.getMessage()));
            }
        });
    }

    @PluginMethod
    public void disconnect(PluginCall call) {
        if (manager == null || channel == null) {
            call.reject("Wi-Fi P2P not initialized");
            return;
        }
        
        manager.removeGroup(channel, new WifiP2pManager.ActionListener() {
            @Override
            public void onSuccess() {
                cleanupSockets();
                isConnected = false;
                isHost = false;
                
                JSObject result = new JSObject();
                result.put("success", true);
                call.resolve(result);
                Log.d(TAG, "Disconnected successfully");
            }

            @Override
            public void onFailure(int reason) {
                cleanupSockets();
                call.reject("Failed to disconnect: " + getErrorMessage(reason));
            }
        });
    }

    @PluginMethod
    public void getConnectionInfo(PluginCall call) {
        JSObject result = new JSObject();
        result.put("isConnected", isConnected);
        result.put("isHost", isHost);
        result.put("sessionCode", sessionCode);
        
        if (connectionInfo != null) {
            result.put("isGroupOwner", connectionInfo.isGroupOwner);
            result.put("groupFormed", connectionInfo.groupFormed);
            if (connectionInfo.groupOwnerAddress != null) {
                result.put("groupOwnerAddress", connectionInfo.groupOwnerAddress.getHostAddress());
            }
        }
        
        call.resolve(result);
    }
    
    @PluginMethod
    public void getPeers(PluginCall call) {
        JSObject result = new JSObject();
        JSONArray peersArray = new JSONArray();
        
        synchronized (peers) {
            for (WifiP2pDevice device : peers) {
                JSObject peer = new JSObject();
                peer.put("deviceName", device.deviceName != null ? device.deviceName : "Unknown");
                peer.put("deviceAddress", device.deviceAddress);
                peer.put("status", getDeviceStatusString(device.status));
                peersArray.put(peer);
            }
        }
        
        result.put("peers", peersArray);
        call.resolve(result);
    }

    private void startServer() {
        if (isListening) return;
        isListening = true;
        acceptingClients = true;
        
        executor.execute(() -> {
            try {
                if (serverSocket != null && !serverSocket.isClosed()) {
                    serverSocket.close();
                }
                
                serverSocket = new ServerSocket(SERVER_PORT);
                serverSocket.setReuseAddress(true);
                Log.d(TAG, "Server started on port " + SERVER_PORT + " - accepting multiple clients");
                
                // Keep accepting clients in a loop
                while (acceptingClients && !serverSocket.isClosed()) {
                    try {
                        Socket newClient = serverSocket.accept();
                        Log.d(TAG, "New client connected from: " + newClient.getInetAddress());
                        
                        ClientConnection clientConn = new ClientConnection(newClient);
                        synchronized (connectedClients) {
                            connectedClients.add(clientConn);
                        }
                        
                        // Notify JS about new client
                        mainHandler.post(() -> {
                            JSObject data = new JSObject();
                            data.put("type", "clientConnected");
                            data.put("clientId", clientConn.clientId);
                            data.put("clientCount", connectedClients.size());
                            notifyListeners("socketEvent", data);
                        });
                        
                        // Start listening for messages from this client
                        listenForClientMessages(clientConn);
                        
                    } catch (IOException e) {
                        if (acceptingClients) {
                            Log.e(TAG, "Error accepting client: " + e.getMessage());
                        }
                    }
                }
                
            } catch (IOException e) {
                Log.e(TAG, "Server error: " + e.getMessage());
                isListening = false;
                
                mainHandler.post(() -> {
                    JSObject data = new JSObject();
                    data.put("type", "serverError");
                    data.put("error", e.getMessage());
                    notifyListeners("socketEvent", data);
                });
            }
        });
    }
    
    private void listenForClientMessages(ClientConnection client) {
        executor.execute(() -> {
            try {
                String line;
                while (client.socket != null && !client.socket.isClosed() && 
                       client.reader != null && (line = client.reader.readLine()) != null) {
                    
                    String[] parts = line.split("\\|", 2);
                    final String type = parts[0];
                    final String data = parts.length > 1 ? parts[1] : "";
                    
                    mainHandler.post(() -> {
                        JSObject message = new JSObject();
                        message.put("type", type);
                        message.put("data", data);
                        message.put("clientId", client.clientId);
                        notifyListeners("messageReceived", message);
                    });
                    
                    Log.d(TAG, "Message from " + client.clientId + ": " + type);
                }
            } catch (IOException e) {
                Log.e(TAG, "Client message error: " + e.getMessage());
            } finally {
                // Remove disconnected client
                synchronized (connectedClients) {
                    connectedClients.remove(client);
                }
                client.close();
                
                mainHandler.post(() -> {
                    JSObject data = new JSObject();
                    data.put("type", "clientDisconnected");
                    data.put("clientId", client.clientId);
                    data.put("clientCount", connectedClients.size());
                    notifyListeners("socketEvent", data);
                });
            }
        });
    }

    private void connectToServer(String hostAddress) {
        executor.execute(() -> {
            int retries = 3;
            
            while (retries > 0) {
                try {
                    Thread.sleep(1500);
                    
                    clientSocket = new Socket();
                    clientSocket.connect(new InetSocketAddress(hostAddress, SERVER_PORT), SOCKET_TIMEOUT);
                    setupSocketStreams();
                    
                    mainHandler.post(() -> {
                        JSObject data = new JSObject();
                        data.put("type", "connectedToHost");
                        notifyListeners("socketEvent", data);
                    });
                    
                    listenForMessages();
                    return;
                    
                } catch (Exception e) {
                    retries--;
                    Log.w(TAG, "Connection attempt failed, retries left: " + retries);
                    
                    if (retries == 0) {
                        Log.e(TAG, "Client connection error: " + e.getMessage());
                        
                        mainHandler.post(() -> {
                            JSObject data = new JSObject();
                            data.put("type", "connectionError");
                            data.put("error", e.getMessage());
                            notifyListeners("socketEvent", data);
                        });
                    }
                }
            }
        });
    }

    private void setupSocketStreams() throws IOException {
        if (clientSocket == null) {
            throw new IOException("Client socket is null");
        }
        socketWriter = new PrintWriter(clientSocket.getOutputStream(), true);
        socketReader = new BufferedReader(new InputStreamReader(clientSocket.getInputStream()));
    }

    private void listenForMessages() {
        executor.execute(() -> {
            try {
                String line;
                while (clientSocket != null && !clientSocket.isClosed() && 
                       socketReader != null && (line = socketReader.readLine()) != null) {
                    
                    String[] parts = line.split("\\|", 2);
                    final String type = parts[0];
                    final String data = parts.length > 1 ? parts[1] : "";
                    
                    mainHandler.post(() -> {
                        JSObject message = new JSObject();
                        message.put("type", type);
                        message.put("data", data);
                        notifyListeners("messageReceived", message);
                    });
                    
                    Log.d(TAG, "Message received: " + type);
                }
            } catch (IOException e) {
                Log.e(TAG, "Message listening error: " + e.getMessage());
            } finally {
                isListening = false;
                
                mainHandler.post(() -> {
                    JSObject data = new JSObject();
                    data.put("type", "disconnected");
                    notifyListeners("socketEvent", data);
                });
            }
        });
    }

    private void cleanupSockets() {
        isListening = false;
        acceptingClients = false;
        
        executor.execute(() -> {
            // Close all connected clients (host mode)
            synchronized (connectedClients) {
                for (ClientConnection client : connectedClients) {
                    client.close();
                }
                connectedClients.clear();
            }
            
            // Close client mode connections
            try {
                if (socketWriter != null) {
                    socketWriter.close();
                    socketWriter = null;
                }
            } catch (Exception e) {
                Log.e(TAG, "Error closing writer: " + e.getMessage());
            }
            
            try {
                if (socketReader != null) {
                    socketReader.close();
                    socketReader = null;
                }
            } catch (Exception e) {
                Log.e(TAG, "Error closing reader: " + e.getMessage());
            }
            
            try {
                if (clientSocket != null) {
                    clientSocket.close();
                    clientSocket = null;
                }
            } catch (Exception e) {
                Log.e(TAG, "Error closing client socket: " + e.getMessage());
            }
            
            try {
                if (serverSocket != null) {
                    serverSocket.close();
                    serverSocket = null;
                }
            } catch (Exception e) {
                Log.e(TAG, "Error closing server socket: " + e.getMessage());
            }
            
            Log.d(TAG, "All sockets cleaned up");
        });
    }

    private String generateSessionCode() {
        String chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
        StringBuilder code = new StringBuilder();
        for (int i = 0; i < 6; i++) {
            int index = (int) (Math.random() * chars.length());
            code.append(chars.charAt(index));
        }
        return code.toString();
    }

    private String getErrorMessage(int reason) {
        switch (reason) {
            case WifiP2pManager.P2P_UNSUPPORTED:
                return "Wi-Fi Direct is not supported on this device";
            case WifiP2pManager.ERROR:
                return "Internal error occurred";
            case WifiP2pManager.BUSY:
                return "System is busy, please try again";
            default:
                return "Unknown error (code: " + reason + ")";
        }
    }

    @Override
    protected void handleOnDestroy() {
        cleanupSockets();
        
        if (receiver != null) {
            try {
                Context context = getContext();
                if (context != null) {
                    context.unregisterReceiver(receiver);
                }
            } catch (IllegalArgumentException e) {
                Log.w(TAG, "Receiver was not registered");
            }
            receiver = null;
        }
        
        if (manager != null && channel != null) {
            try {
                manager.removeGroup(channel, null);
            } catch (Exception e) {
                Log.e(TAG, "Error removing group: " + e.getMessage());
            }
        }
        
        executor.shutdownNow();
        
        super.handleOnDestroy();
    }
}
