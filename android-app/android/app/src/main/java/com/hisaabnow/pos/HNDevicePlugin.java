package com.hisaabnow.pos;

import android.app.Activity;
import android.content.Context;
import android.content.Intent;
import android.database.Cursor;
import android.net.Uri;
import android.print.PrintAttributes;
import android.print.PrintManager;
import android.provider.ContactsContract;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import androidx.activity.result.ActivityResult;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "HNDevice")
public class HNDevicePlugin extends Plugin {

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
}
