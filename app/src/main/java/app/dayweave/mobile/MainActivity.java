package app.dayweave.mobile;

import android.Manifest;
import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.provider.Settings;
import android.view.View;
import android.view.WindowInsets;
import android.webkit.CookieManager;
import android.webkit.JavascriptInterface;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;

import org.json.JSONObject;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.util.HashMap;
import java.util.Map;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.atomic.AtomicReference;

/** Only packaged HTML runs in this view. There is deliberately no INTERNET permission. */
public final class MainActivity extends Activity {
    private static final String HOST = "appassets.androidplatform.net";
    private static final int OPEN = 10, SAVE = 11, NOTICE = 12;
    private final ExecutorService io = Executors.newSingleThreadExecutor();
    private WebView web;
    private LocalStore store;
    private MediaBridge media;
    private CoachSignals coach;
    private volatile boolean alive;
    private final AtomicReference<String> pendingImport = new AtomicReference<>("");

    @SuppressLint("SetJavaScriptEnabled")
    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        alive = true;
        store = new LocalStore(this);
        media = new MediaBridge(this,io);
        media.receive(getIntent());
        coach = new CoachSignals(this);
        Reminders.prepare(this);
        FrameLayout root = new FrameLayout(this);
        root.setBackgroundColor(Color.rgb(247, 248, 243));
        WebView.setWebContentsDebuggingEnabled(BuildConfig.DEBUG);
        web = new WebView(this);
        web.setBackgroundColor(Color.TRANSPARENT);
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        web.setVerticalScrollBarEnabled(false);
        WebSettings options = web.getSettings();
        options.setAllowFileAccess(false);
        options.setAllowContentAccess(false);
        options.setBlockNetworkLoads(true);
        options.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        options.setCacheMode(WebSettings.LOAD_NO_CACHE);
        options.setJavaScriptEnabled(true);
        options.setSupportMultipleWindows(false);
        CookieManager.getInstance().setAcceptCookie(false);
        web.setWebViewClient(new PackagedClient());
        web.addJavascriptInterface(new Bridge(), "NativeDay");
        web.addJavascriptInterface(media, "NativeMedia");
        web.addJavascriptInterface(coach, "NativeCoach");
        root.addView(web);
        if (Build.VERSION.SDK_INT >= 30) {
            getWindow().setDecorFitsSystemWindows(false);
            root.setOnApplyWindowInsetsListener((view, insets) -> {
                android.graphics.Insets safe = insets.getInsets(WindowInsets.Type.systemBars()
                        | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
                view.setPadding(safe.left, safe.top, safe.right, safe.bottom);
                return WindowInsets.CONSUMED;
            });
        }
        setContentView(root);
        if (Build.VERSION.SDK_INT >= 33)
            getOnBackInvokedDispatcher().registerOnBackInvokedCallback(
                    android.window.OnBackInvokedDispatcher.PRIORITY_DEFAULT, this::handleBack);
        web.loadUrl("https://" + HOST + "/index.html");
    }

    @Override protected void onResume() {
        super.onResume();
        web.onResume();
        emit("resume", "");
    }

    @Override protected void onPause() {
        web.onPause();
        super.onPause();
    }

    @Override protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        media.receive(intent);
        if (intent.getBooleanExtra("today", false)) emit("today", "");
    }

    private void handleBack() {
        web.evaluateJavascript("Boolean(window.dayBack && window.dayBack())", result -> {
            if (!"true".equals(result) && alive) moveTaskToBack(true);
        });
    }

    @SuppressWarnings("deprecation")
    @Override public void onBackPressed() { handleBack(); }

    @Override protected void onDestroy() {
        alive = false;
        io.shutdown();
        coach.release();
        web.removeJavascriptInterface("NativeMedia");
        web.removeJavascriptInterface("NativeCoach");
        web.removeJavascriptInterface("NativeDay");
        ((FrameLayout) web.getParent()).removeView(web);
        web.destroy();
        super.onDestroy();
    }

    void emit(String type, String data) {
        runOnUiThread(() -> {
            if (!alive) return;
            String payload = JSONObject.quote(data).replace("\u2028", "\\u2028").replace("\u2029", "\\u2029");
            web.evaluateJavascript("window.dayEvent && window.dayEvent("
                    + JSONObject.quote(type) + "," + payload + ")", null);
        });
    }

    private final class PackagedClient extends WebViewClient {
        @Override public void onPageFinished(WebView view,String url) {
            if (("https://"+HOST+"/index.html").equals(url)) media.ready();
        }
        @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
            return true;
        }
        @Override public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
            Uri uri = request.getUrl();
            String path = uri.getPath();
            if ("https".equals(uri.getScheme()) && HOST.equals(uri.getAuthority())
                    && "GET".equals(request.getMethod()) && path!=null &&
                    (path.startsWith("/media/") || path.startsWith("/thumb/"))) {
                try {
                    Map<String,String> headers = new HashMap<>();
                    headers.put("Cache-Control","private, no-store");
                    headers.put("X-Content-Type-Options","nosniff");
                    return new WebResourceResponse("image/jpeg",null,200,"OK",headers,
                            media.images.open(path.substring(7),path.startsWith("/thumb/")));
                } catch(IOException ignored) { }
            }
            if ("https".equals(uri.getScheme()) && HOST.equals(uri.getAuthority())
                    && "GET".equals(request.getMethod()) && path != null
                    && path.matches("/[a-z0-9-]+\\.(html|js|css|svg)")) {
                String mime = path.endsWith(".html") ? "text/html" : path.endsWith(".css")
                        ? "text/css" : path.endsWith(".svg") ? "image/svg+xml" : "application/javascript";
                try {
                    Map<String, String> headers = new HashMap<>();
                    headers.put("Cache-Control", "no-store");
                    headers.put("X-Content-Type-Options", "nosniff");
                    return new WebResourceResponse(mime, "UTF-8", 200, "OK", headers,
                            getAssets().open(path.substring(1)));
                } catch (IOException ignored) { }
            }
            return new WebResourceResponse("text/plain", "UTF-8", 404, "Not found", null,
                    new ByteArrayInputStream(new byte[0]));
        }
    }

    public final class Bridge {
        @JavascriptInterface public String read() { return store.load(); }
        @JavascriptInterface public String takeImport() { return pendingImport.getAndSet(""); }
        @JavascriptInterface public boolean write(String data) { return store.save(data); }
        @JavascriptInterface public String version() { return BuildConfig.VERSION_NAME; }
        // Android 13+ already displays a copy confirmation. No clipboard reads.
        @JavascriptInterface public int copyOrder(String text) {
            return copyText("日循点单", text, 100);
        }

        @JavascriptInterface public int copyShopping(String text) {
            return copyText("日循采购清单", text, 4096);
        }

        private int copyText(String label, String text, int max) {
            if (!alive || text == null || text.isEmpty() || text.length() > max) return 0;
            try {
                ClipboardManager clipboard = getSystemService(ClipboardManager.class);
                if (clipboard == null) return 0;
                clipboard.setPrimaryClip(ClipData.newPlainText(label, text));
                return Build.VERSION.SDK_INT >= 33 ? 2 : 1;
            } catch (RuntimeException unavailable) {
                return 0;
            }
        }

        @JavascriptInterface public String repository() { return BuildConfig.REPOSITORY; }
        @JavascriptInterface public boolean notificationsAllowed() { return Reminders.allowed(MainActivity.this); }
        @JavascriptInterface public boolean schedule(String queue) {
            return Reminders.replace(MainActivity.this, queue);
        }
        @JavascriptInterface public void requestNotifications() {
            runOnUiThread(() -> {
                if (Build.VERSION.SDK_INT >= 33 &&
                        checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS)
                                != android.content.pm.PackageManager.PERMISSION_GRANTED &&
                        !getPreferences(MODE_PRIVATE).getBoolean("asked", false)) {
                    getPreferences(MODE_PRIVATE).edit().putBoolean("asked", true).apply();
                    requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS}, NOTICE);
                } else {
                    try {
                        startActivity(new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS)
                                .putExtra(Settings.EXTRA_APP_PACKAGE, getPackageName()));
                    } catch (ActivityNotFoundException ignored) {
                        emit("error", "请在系统设置中允许日循发送通知");
                    }
                }
            });
        }

        @JavascriptInterface public void pickFile() {
            runOnUiThread(() -> document(new Intent(Intent.ACTION_OPEN_DOCUMENT).setType("*/*"), OPEN));
        }

        @JavascriptInterface public void exportFile() {
            runOnUiThread(() -> document(new Intent(Intent.ACTION_CREATE_DOCUMENT)
                    .setType("application/json").putExtra(Intent.EXTRA_TITLE,
                            "dayweave-" + LocalDate.now() + ".json"), SAVE));
        }

        @JavascriptInterface public void releases(String repo) {
            if (repo == null || !repo.matches("[A-Za-z0-9][A-Za-z0-9-]{0,38}/[A-Za-z0-9_][A-Za-z0-9_.-]{0,99}"))
                return;
            runOnUiThread(() -> {
                Uri url = Uri.parse("https://github.com/" + repo + "/releases/latest");
                try {
                    startActivity(new Intent(Intent.ACTION_VIEW, url).addCategory(Intent.CATEGORY_BROWSABLE));
                } catch (ActivityNotFoundException e) {
                    emit("error", "没有可用的浏览器，请在其他设备上访问该仓库的 Releases");
                }
            });
        }
    }

    @Override public void onRequestPermissionsResult(int request, String[] permissions, int[] grantResults) {
        super.onRequestPermissionsResult(request, permissions, grantResults);
        if (request == NOTICE) emit("permission", Reminders.allowed(this) ? "yes" : "no");
    }

    private void document(Intent intent, int id) {
        try {
            startActivityForResult(intent.addCategory(Intent.CATEGORY_OPENABLE), id);
        } catch (ActivityNotFoundException e) {
            emit("error", "请启用系统文件选择器后重试");
        }
    }

    @Override protected void onActivityResult(int request, int result, Intent data) {
        super.onActivityResult(request, result, data);
        if (media.result(request,result,data)) return;
        if (result != RESULT_OK || data == null || data.getData() == null) return;
        Uri uri = data.getData();
        if (!"content".equals(uri.getScheme())) {
            emit("error", "请选择本机文档");
            return;
        }
        io.execute(() -> {
            try {
                if (request == OPEN) {
                    try (InputStream in = getContentResolver().openInputStream(uri)) {
                        // A long diary should not be escaped and compiled as a JavaScript program.
                        String text = LocalStore.readText(in);
                        if (!pendingImport.compareAndSet("", text)) throw new IOException("Import pending");
                        emit("import", "");
                    }
                } else if (request == SAVE) {
                    String doc = store.load();
                    if (doc.isEmpty() || doc.equals("!unreadable!")) throw new IOException("No data");
                    try (OutputStream out = getContentResolver().openOutputStream(uri, "wt")) {
                        if (out == null) throw new IOException("Missing output");
                        out.write(doc.getBytes(StandardCharsets.UTF_8));
                    }
                    emit("export", "");
                }
            } catch (Exception e) {
                emit("error", request == OPEN ? "读取失败，请选择 32 MB 以内的日循 JSON 文件" : "导出失败，请检查可用空间");
            }
        });
    }
}
