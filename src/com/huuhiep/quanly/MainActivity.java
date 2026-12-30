package com.huuhiep.quanly;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

public class MainActivity extends Activity {
    private WebView web;
    private ValueCallback<Uri[]> chooser;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        web = new WebView(this);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setTextZoom(100);
        web.addJavascriptInterface(new Bridge(), "Android");
        web.setWebViewClient(new WebViewClient());
        // WebChromeClient: hop thoai confirm/prompt va chon anh nen
        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> callback,
                    FileChooserParams params) {
                if (chooser != null) chooser.onReceiveValue(null);
                chooser = callback;
                Intent pick = new Intent(Intent.ACTION_GET_CONTENT);
                pick.addCategory(Intent.CATEGORY_OPENABLE);
                pick.setType("image/*");
                try {
                    startActivityForResult(Intent.createChooser(pick, "Chọn ảnh"), 1);
                } catch (Exception e) {
                    chooser = null;
                    return false;
                }
                return true;
            }
        });
        setContentView(web);
        Alarms.restore(getApplicationContext());
        web.loadUrl("file:///android_asset/index.html");
        if (Build.VERSION.SDK_INT >= 33)
            requestPermissions(new String[] {"android.permission.POST_NOTIFICATIONS"}, 2);
    }

    @Override
    protected void onActivityResult(int request, int result, Intent data) {
        if (request != 1 || chooser == null) return;
        Uri uri = result == RESULT_OK && data != null ? data.getData() : null;
        chooser.onReceiveValue(uri == null ? null : new Uri[] {uri});
        chooser = null;
    }

    @Override
    public void onBackPressed() {
        if (web.canGoBack()) web.goBack();
        else moveTaskToBack(true);
    }

    private class Bridge {
        @JavascriptInterface
        public int version() {
            try {
                return getPackageManager().getPackageInfo(getPackageName(), 0).versionCode;
            } catch (Exception e) {
                return 0;
            }
        }

        @JavascriptInterface
        public int bankStatus() {
            return BankListener.status(getApplicationContext());
        }

        @JavascriptInterface
        public void bankSet(boolean on) {
            BankListener.setOn(getApplicationContext(), on);
        }

        @JavascriptInterface
        public String bankList() {
            return BankListener.list(getApplicationContext());
        }

        @JavascriptInterface
        public void bankDone(String id) {
            BankListener.done(getApplicationContext(), id);
        }

        @JavascriptInterface
        public void bankSettings(boolean appInfo) {
            try {
                startActivity(appInfo
                        ? new Intent("android.settings.APPLICATION_DETAILS_SETTINGS",
                                Uri.parse("package:" + getPackageName()))
                        : new Intent("android.settings.ACTION_NOTIFICATION_LISTENER_SETTINGS"));
            } catch (Exception e) {
                android.util.Log.e("QuanLy", "Khong mo duoc cai dat", e);
            }
        }

        // Chi mo link tai ban moi tu kho cua app
        @JavascriptInterface
        public void open(String url) {
            if (!url.startsWith("https://github.com/hiep060105-prog/")) return;
            try {
                startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(url)));
            } catch (Exception e) {
                android.util.Log.e("QuanLy", "Khong mo duoc link", e);
            }
        }

        @JavascriptInterface
        public void schedule(String json) {
            Alarms.replace(getApplicationContext(), json);
        }
    }
}
