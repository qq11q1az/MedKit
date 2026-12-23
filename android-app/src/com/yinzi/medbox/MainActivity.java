package com.yinzi.medbox;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.view.KeyEvent;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.HashMap;
import java.util.Map;

/**
 * 医疗百宝箱 V8.0 安卓壳：
 * 用 https://appassets.androidplatform.net 作为虚拟源，shouldInterceptRequest 从 assets/www 读网页资源。
 * 这样 localStorage / IndexedDB / fetch 都按标准 https 源工作，无需本地端口或网络服务。
 */
public class MainActivity extends Activity {
    private static final String HOST = "appassets.androidplatform.net";
    private static final String START_URL = "https://" + HOST + "/index.html";
    private static final int REQ_FILE = 1011;
    private static final int REQ_SAVE = 1012;

    private static final Map<String, String> MIME = new HashMap<>();
    static {
        MIME.put("html", "text/html");
        MIME.put("htm", "text/html");
        MIME.put("js", "application/javascript");
        MIME.put("mjs", "application/javascript");
        MIME.put("css", "text/css");
        MIME.put("json", "application/json");
        MIME.put("svg", "image/svg+xml");
        MIME.put("png", "image/png");
        MIME.put("webp", "image/webp");
        MIME.put("jpg", "image/jpeg");
        MIME.put("jpeg", "image/jpeg");
        MIME.put("gif", "image/gif");
        MIME.put("ico", "image/x-icon");
        MIME.put("woff2", "font/woff2");
        MIME.put("woff", "font/woff");
        MIME.put("ttf", "font/ttf");
        MIME.put("txt", "text/plain");
        MIME.put("xml", "application/xml");
        MIME.put("mp3", "audio/mpeg");
        MIME.put("mp4", "video/mp4");
        MIME.put("wasm", "application/wasm");
        MIME.put("doc", "application/msword");
    }

    /* 拦截 <a download> 的 blob: 下载（WebView 原生不支持），转交 AndroidBridge.saveFile 走系统保存对话框 */
    private static final String DL_HOOK =
        "(function(){if(window.__mbDlHook)return;window.__mbDlHook=1;" +
        "var oc=HTMLAnchorElement.prototype.click;" +
        "HTMLAnchorElement.prototype.click=function(){" +
        "try{if(this.download&&this.href&&this.href.indexOf('blob:')===0&&window.AndroidBridge&&window.AndroidBridge.saveFile){" +
        "var nm=this.download;" +
        "fetch(this.href).then(function(r){return r.text()}).then(function(t){window.AndroidBridge.saveFile(nm,t)}).catch(function(){});return}}catch(e){}" +
        "return oc.apply(this,arguments)};})();";

    private WebView web;
    private ValueCallback<Uri[]> fileCallback;
    private String pendingSaveData;

    @SuppressLint({"SetJavaScriptEnabled", "AddJavascriptInterface"})
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        web = new WebView(this);
        web.setBackgroundColor(0xFF0A1730);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setAllowFileAccess(true);
        s.setAllowContentAccess(true);
        s.setLoadsImagesAutomatically(true);
        s.setSupportZoom(false);
        s.setBuiltInZoomControls(false);
        s.setDisplayZoomControls(false);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setTextZoom(100);
        s.setCacheMode(WebSettings.LOAD_DEFAULT);
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_COMPATIBILITY_MODE);

        web.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                Uri u = request.getUrl();
                if (u != null && HOST.equals(u.getHost())) {
                    return assetResponse(u.getPath());
                }
                return null;
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                Uri u = request.getUrl();
                if (u != null && HOST.equals(u.getHost())) return false;
                try {
                    startActivity(new Intent(Intent.ACTION_VIEW, u));
                } catch (Throwable ignored) { }
                return true;
            }

            @Override
            public void onPageFinished(WebView view, String url) {
                if (url != null && url.startsWith("https://" + HOST)) {
                    view.evaluateJavascript(DL_HOOK, null);
                }
            }
        });

        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback, FileChooserParams params) {
                if (fileCallback != null) fileCallback.onReceiveValue(null);
                fileCallback = callback;
                try {
                    Intent i = new Intent(Intent.ACTION_GET_CONTENT);
                    i.addCategory(Intent.CATEGORY_OPENABLE);
                    i.setType("*/*");
                    startActivityForResult(Intent.createChooser(i, "选择文件"), REQ_FILE);
                    return true;
                } catch (Throwable t) {
                    fileCallback = null;
                    return false;
                }
            }
        });

        web.addJavascriptInterface(new Bridge(), "AndroidBridge");
        setContentView(web);

        if (savedInstanceState != null) {
            web.restoreState(savedInstanceState);
        } else {
            web.loadUrl(START_URL);
        }
    }

    private WebResourceResponse assetResponse(String path) {
        String name = path == null ? "" : path;
        if (name.isEmpty() || name.equals("/")) name = "/index.html";
        if (name.startsWith("/")) name = name.substring(1);
        if (name.contains("..")) return emptyResp();
        try {
            InputStream in = getAssets().open("www/" + name);
            return new WebResourceResponse(mimeOf(name), "utf-8", in);
        } catch (IOException e) {
            return emptyResp();
        }
    }

    private static WebResourceResponse emptyResp() {
        return new WebResourceResponse("text/plain", "utf-8", new ByteArrayInputStream(new byte[0]));
    }

    private static String mimeOf(String name) {
        int i = name.lastIndexOf('.');
        if (i >= 0) {
            String m = MIME.get(name.substring(i + 1).toLowerCase());
            if (m != null) return m;
        }
        return "application/octet-stream";
    }

    private class Bridge {
        @JavascriptInterface
        public void saveFile(String name, String content) {
            if (name == null || name.isEmpty()) name = "导出.txt";
            pendingSaveData = content == null ? "" : content;
            final String fname = name;
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    try {
                        Intent i = new Intent(Intent.ACTION_CREATE_DOCUMENT);
                        i.addCategory(Intent.CATEGORY_OPENABLE);
                        i.setType(mimeOf(fname));
                        i.putExtra(Intent.EXTRA_TITLE, fname);
                        startActivityForResult(i, REQ_SAVE);
                    } catch (Throwable t) {
                        Toast.makeText(MainActivity.this, "无法打开保存对话框", Toast.LENGTH_SHORT).show();
                    }
                }
            });
        }
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        if (requestCode == REQ_FILE) {
            Uri[] out = null;
            if (resultCode == RESULT_OK && data != null && data.getData() != null) {
                out = new Uri[]{ data.getData() };
            }
            if (fileCallback != null) {
                fileCallback.onReceiveValue(out);
                fileCallback = null;
            }
            return;
        }
        if (requestCode == REQ_SAVE) {
            if (resultCode == RESULT_OK && data != null && data.getData() != null) {
                try (OutputStream os = getContentResolver().openOutputStream(data.getData())) {
                    if (os != null) {
                        os.write((pendingSaveData == null ? "" : pendingSaveData).getBytes(StandardCharsets.UTF_8));
                        os.flush();
                        Toast.makeText(this, "已保存", Toast.LENGTH_SHORT).show();
                    }
                } catch (Throwable t) {
                    Toast.makeText(this, "保存失败", Toast.LENGTH_SHORT).show();
                }
            }
            pendingSaveData = null;
            return;
        }
        super.onActivityResult(requestCode, resultCode, data);
    }

    /* 返回键：先交给页面做逐级返回（弹层 → 详情 → 列表 → 速查搜索结果 → 速查首页），
     * 页面返回 false 才退出应用，避免子菜单点返回直接回到桌面。 */
    private static final String BACK_JS =
        "(function(){try{return !!(window.__mbBack&&window.__mbBack())}catch(e){return false}})()";

    @Override
    public boolean onKeyDown(int keyCode, KeyEvent event) {
        if (keyCode == KeyEvent.KEYCODE_BACK) {
            if (event != null && event.getAction() == KeyEvent.ACTION_UP) {
                return true;
            }
            if (web != null) {
                try {
                    web.evaluateJavascript(BACK_JS, new ValueCallback<String>() {
                        @Override
                        public void onReceiveValue(String value) {
                            if (!"true".equals(value)) {
                                finish();
                            }
                        }
                    });
                    return true;
                } catch (Throwable ignored) {
                }
            }
            return super.onKeyDown(keyCode, event);
        }
        return super.onKeyDown(keyCode, event);
    }

    @Override
    protected void onSaveInstanceState(Bundle outState) {
        super.onSaveInstanceState(outState);
        if (web != null) web.saveState(outState);
    }

    @Override
    protected void onDestroy() {
        if (web != null) {
            web.destroy();
            web = null;
        }
        super.onDestroy();
    }
}
