package com.hisaabnow.pos;

import android.Manifest;
import android.annotation.SuppressLint;
import android.app.Activity;
import android.bluetooth.BluetoothAdapter;
import android.bluetooth.BluetoothClass;
import android.bluetooth.BluetoothDevice;
import android.bluetooth.BluetoothManager;
import android.bluetooth.BluetoothSocket;
import android.content.Context;
import android.content.Intent;
import android.database.Cursor;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import android.util.Base64;
import android.print.PrintAttributes;
import android.print.PrintManager;
import android.provider.ContactsContract;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import androidx.activity.result.ActivityResult;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import java.io.IOException;
import java.io.OutputStream;
import java.util.UUID;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

@CapacitorPlugin(
    name = "HNDevice",
    permissions = { @Permission(alias = "bluetooth", strings = { Manifest.permission.BLUETOOTH_CONNECT }) }
)
public class HNDevicePlugin extends Plugin {

    /** The standard Bluetooth serial service that receipt printers offer. */
    private static final UUID SERIAL_PORT = UUID.fromString("00001101-0000-1000-8000-00805F9B34FB");
    private final ExecutorService printQueue = Executors.newSingleThreadExecutor();

    private WebView printView; // held until the print job has read it

    /** Prints the given HTML, or the current screen when no HTML is given. */
    @PluginMethod
    public void print(PluginCall call) {
        String html = call.getString("html", "");
        getActivity().runOnUiThread(() -> {
            if (html == null || html.isEmpty()) {
                send(getBridge().getWebView(), call);
                return;
            }
            printView = new WebView(getContext());
            printView.setWebViewClient(new WebViewClient() {
                private boolean sent;

                @Override
                public void onPageFinished(WebView view, String url) {
                    if (!sent) {
                        sent = true;
                        send(view, call);
                    }
                }
            });
            printView.loadDataWithBaseURL("https://localhost/", html, "text/html", "UTF-8", null);
        });
    }

    private void send(WebView view, PluginCall call) {
        try {
            PrintManager manager = (PrintManager) getActivity().getSystemService(Context.PRINT_SERVICE);
            manager.print("HisaabNow", view.createPrintDocumentAdapter("HisaabNow"), new PrintAttributes.Builder().build());
            call.resolve();
        } catch (Exception e) {
            call.reject(e.getMessage());
        }
    }

    @PluginMethod
    public void pickContact(PluginCall call) {
        Intent intent = new Intent(Intent.ACTION_PICK, ContactsContract.CommonDataKinds.Phone.CONTENT_URI);
        startActivityForResult(call, intent, "contactPicked");
    }

    @ActivityCallback
    private void contactPicked(PluginCall call, ActivityResult result) {
        if (call == null) return;
        JSObject out = new JSObject();
        Intent data = result.getData();
        if (result.getResultCode() == Activity.RESULT_OK && data != null && data.getData() != null) {
            Uri uri = data.getData();
            String[] columns = {
                ContactsContract.CommonDataKinds.Phone.DISPLAY_NAME,
                ContactsContract.CommonDataKinds.Phone.NUMBER,
            };
            try (Cursor c = getContext().getContentResolver().query(uri, columns, null, null, null)) {
                if (c != null && c.moveToFirst()) {
                    out.put("name", c.getString(0));
                    out.put("tel", c.getString(1));
                }
            }
        }
        call.resolve(out);
    }

    // ---- Bluetooth receipt printers (paired in the phone's Bluetooth settings) ----

    private boolean needsBluetoothPermission(PluginCall call) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.S || getPermissionState("bluetooth") == PermissionState.GRANTED) {
            return false;
        }
        requestPermissionForAlias("bluetooth", call, "bluetoothAnswered");
        return true;
    }

    @PermissionCallback
    private void bluetoothAnswered(PluginCall call) {
        if (getPermissionState("bluetooth") != PermissionState.GRANTED) {
            call.reject("bt_permission");
        } else if ("btList".equals(call.getMethodName())) {
            btList(call);
        } else {
            btPrint(call);
        }
    }

    private BluetoothAdapter adapter(PluginCall call) {
        BluetoothManager manager = (BluetoothManager) getContext().getSystemService(Context.BLUETOOTH_SERVICE);
        BluetoothAdapter adapter = manager == null ? null : manager.getAdapter();
        if (adapter == null) {
            call.reject("bt_none");
            return null;
        }
        if (!adapter.isEnabled()) {
            call.reject("bt_off");
            return null;
        }
        return adapter;
    }

    @SuppressLint("MissingPermission") // checked in needsBluetoothPermission
    @PluginMethod
    public void btList(PluginCall call) {
        if (needsBluetoothPermission(call)) return;
        BluetoothAdapter adapter = adapter(call);
        if (adapter == null) return;
        JSArray devices = new JSArray();
        for (BluetoothDevice device : adapter.getBondedDevices()) {
            BluetoothClass type = device.getBluetoothClass();
            JSObject item = new JSObject();
            item.put("name", device.getName() == null ? device.getAddress() : device.getName());
            item.put("address", device.getAddress());
            item.put("printer", type != null && type.getMajorDeviceClass() == BluetoothClass.Device.Major.IMAGING);
            devices.put(item);
        }
        JSObject out = new JSObject();
        out.put("devices", devices);
        call.resolve(out);
    }

    /** Sends printer bytes (base64). With no data it only checks that the printer answers. */
    @SuppressLint("MissingPermission")
    @PluginMethod
    public void btPrint(PluginCall call) {
        if (needsBluetoothPermission(call)) return;
        BluetoothAdapter adapter = adapter(call);
        if (adapter == null) return;
        String address = call.getString("address", "");
        if (!BluetoothAdapter.checkBluetoothAddress(address)) {
            call.reject("bt_address");
            return;
        }
        byte[] data = Base64.decode(call.getString("data", ""), Base64.DEFAULT);
        printQueue.execute(() -> {
            BluetoothDevice device = adapter.getRemoteDevice(address);
            try (BluetoothSocket socket = connect(device)) {
                OutputStream out = socket.getOutputStream();
                // Small pieces with a pause: cheap printers drop data sent all at once.
                for (int from = 0; from < data.length; from += 1024) {
                    out.write(data, from, Math.min(1024, data.length - from));
                    out.flush();
                    Thread.sleep(20);
                }
                // Closing straight away can cut off the end of the slip.
                if (data.length > 0) Thread.sleep(800);
                call.resolve();
            } catch (InterruptedException e) {
                Thread.currentThread().interrupt();
                call.reject("bt_failed");
            } catch (Exception e) {
                call.reject("bt_failed: " + e.getMessage());
            }
        });
    }

    @SuppressLint("MissingPermission")
    private BluetoothSocket connect(BluetoothDevice device) throws IOException {
        BluetoothSocket socket = device.createRfcommSocketToServiceRecord(SERIAL_PORT);
        try {
            socket.connect();
            return socket;
        } catch (IOException first) {
            socket.close();
            // Some printers only accept an unsecured link.
            BluetoothSocket retry = device.createInsecureRfcommSocketToServiceRecord(SERIAL_PORT);
            try {
                retry.connect();
                return retry;
            } catch (IOException second) {
                retry.close();
                throw second;
            }
        }
    }

    @PluginMethod
    public void btSettings(PluginCall call) {
        getActivity().startActivity(new Intent(Settings.ACTION_BLUETOOTH_SETTINGS));
        call.resolve();
    }
}
