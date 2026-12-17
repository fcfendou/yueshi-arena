package com.umi.arena;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.Context;
import android.content.pm.ActivityInfo;
import android.graphics.Color;
import android.os.Build;
import android.os.Bundle;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.view.View;
import android.view.Window;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.util.HashMap;
import java.util.Locale;
import java.util.Map;

/**
 * 月蚀祭坛 · 离线 WebView 壳（虚拟 https 域 + assets 拦截）：
 * 整个纯 JS 游戏放在 assets/ 里，用 https://arena.local 加载，
 * 不联网、不走 Gradle；横屏沉浸式，硬件加速。
 */
public class MainActivity extends Activity {
  private static final String HOST = "arena.local";
  private static final String START = "https://" + HOST + "/index.html?app=1";
  private WebView web;

  @Override
  protected void onCreate(Bundle state) {
    super.onCreate(state);
    requestWindowFeature(Window.FEATURE_NO_TITLE);
    setRequestedOrientation(ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE);
    getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
    hideBars();

    FrameLayout root = new FrameLayout(this);
    root.setBackgroundColor(Color.rgb(5, 9, 18));
    web = new WebView(this);
    root.addView(web, new FrameLayout.LayoutParams(-1, -1));
    setContentView(root);

    configure(web);
    if (state != null) web.restoreState(state);
    else web.loadUrl(START);
  }

  @SuppressLint("SetJavaScriptEnabled")
  private void configure(WebView view) {
    WebSettings s = view.getSettings();
    s.setJavaScriptEnabled(true);
    s.setDomStorageEnabled(true);
    s.setAllowFileAccess(false);
    s.setAllowContentAccess(false);
    s.setSupportZoom(false);
    s.setBuiltInZoomControls(false);
    s.setDisplayZoomControls(false);
    s.setUseWideViewPort(true);
    s.setLoadWithOverviewMode(false);
    s.setMediaPlaybackRequiresUserGesture(false);
    s.setJavaScriptCanOpenWindowsAutomatically(false);
    s.setCacheMode(WebSettings.LOAD_NO_CACHE);
    s.setTextZoom(100);
    s.setUserAgentString(s.getUserAgentString() + " ArenaApp/1.0");

    view.setBackgroundColor(Color.rgb(5, 9, 18));
    view.setOverScrollMode(View.OVER_SCROLL_NEVER);
    view.setLongClickable(false);
    view.setHapticFeedbackEnabled(false);
    view.setOnLongClickListener(v -> true);
    view.setWebChromeClient(new WebChromeClient());
    view.setWebViewClient(new GameClient(this));
    view.addJavascriptInterface(new Bridge(this), "ArenaNative");
  }

  static String mimeOf(String path) {
    int dot = path.lastIndexOf('.');
    String ext = dot >= 0 ? path.substring(dot + 1).toLowerCase(Locale.ROOT) : "";
    switch (ext) {
      case "html": case "htm": return "text/html";
      case "js": case "mjs": return "application/javascript";
      case "css": return "text/css";
      case "json": case "webmanifest": return "application/json";
      case "png": return "image/png";
      case "jpg": case "jpeg": return "image/jpeg";
      case "webp": return "image/webp";
      case "gif": return "image/gif";
      case "svg": return "image/svg+xml";
      case "ico": return "image/x-icon";
      case "ttf": return "font/ttf";
      case "otf": return "font/otf";
      case "woff": return "font/woff";
      case "woff2": return "font/woff2";
      case "mp3": return "audio/mpeg";
      case "ogg": return "audio/ogg";
      case "wav": return "audio/wav";
      case "mp4": return "video/mp4";
      case "webm": return "video/webm";
      case "wasm": return "application/wasm";
      default: return "application/octet-stream";
    }
  }

  static boolean isText(String mime) {
    return mime.startsWith("text/") || mime.contains("javascript") || mime.contains("json") || mime.contains("svg");
  }

  static WebResourceResponse assetResponse(Activity host, String path) {
    String rel = path == null || path.isEmpty() ? "index.html" : path.substring(1);
    if (rel.isEmpty() || rel.endsWith("/")) rel += "index.html";
    if (rel.contains("..")) rel = "index.html";

    Map<String, String> headers = new HashMap<>();
    headers.put("Access-Control-Allow-Origin", "*");
    headers.put("Cache-Control", "no-cache");
    String mime = mimeOf(rel);
    String enc = isText(mime) ? "utf-8" : null;
    try {
      InputStream in = host.getAssets().open(rel);
      return new WebResourceResponse(mime, enc, 200, "OK", headers, in);
    } catch (IOException missing) {
      return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found", headers,
          new ByteArrayInputStream(new byte[0]));
    }
  }

  static final class GameClient extends WebViewClient {
    private final MainActivity host;

    GameClient(MainActivity activity) {
      host = activity;
    }

    @Override
    public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
      if (request == null || request.getUrl() == null) return null;
      if (!HOST.equals(request.getUrl().getHost())) return null;
      return assetResponse(host, request.getUrl().getPath());
    }

    @Override
    public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
      return request == null || request.getUrl() == null || !HOST.equals(request.getUrl().getHost());
    }
  }

  static final class Bridge {
    private final MainActivity host;

    Bridge(MainActivity activity) {
      host = activity;
    }

    @JavascriptInterface
    public String platform() {
      return "android";
    }

    @JavascriptInterface
    public void vibrate(int ms) {
      host.runOnUiThread(() -> host.doVibrate(ms));
    }

    @JavascriptInterface
    public void quit() {
      host.runOnUiThread(() -> host.moveTaskToBack(true));
    }
  }

  void doVibrate(int ms) {
    try {
      Vibrator v = (Vibrator) getSystemService(Context.VIBRATOR_SERVICE);
      if (v == null || !v.hasVibrator()) return;
      int dur = Math.max(6, Math.min(90, ms));
      if (Build.VERSION.SDK_INT >= 26) {
        v.vibrate(VibrationEffect.createOneShot(dur, VibrationEffect.DEFAULT_AMPLITUDE));
      } else {
        v.vibrate(dur);
      }
    } catch (Exception ignored) {
      // 某些设备/省电模式可能禁用手势震动，忽略即可
    }
  }

  @Override
  public void onWindowFocusChanged(boolean focused) {
    super.onWindowFocusChanged(focused);
    if (focused) hideBars();
  }

  private void hideBars() {
    Window window = getWindow();
    window.setStatusBarColor(Color.TRANSPARENT);
    window.setNavigationBarColor(Color.TRANSPARENT);
    View decor = window.getDecorView();
    decor.setSystemUiVisibility(View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
        | View.SYSTEM_UI_FLAG_LAYOUT_STABLE
        | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION
        | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
        | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
        | View.SYSTEM_UI_FLAG_FULLSCREEN);
    if (Build.VERSION.SDK_INT >= 28) {
      WindowManager.LayoutParams lp = window.getAttributes();
      lp.layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_DEFAULT;
      window.setAttributes(lp);
    }
  }

  @Override
  public void onBackPressed() {
    if (web == null) {
      moveTaskToBack(true);
      return;
    }
    // 开场中按返回 → 由页面跳过开场；否则通过桥接退到后台（保留对局，不杀进程）
    web.evaluateJavascript(
        "(function(){try{var s=window.__arena&&window.__arena.state;" +
            "if(s&&!s.introDone){var b=document.getElementById('btn-skip-intro');if(b){b.click();return;}}" +
            "if(window.ArenaNative&&ArenaNative.quit){ArenaNative.quit();}" +
            "}catch(e){}})()",
        null);
  }

  @Override
  protected void onSaveInstanceState(Bundle out) {
    super.onSaveInstanceState(out);
    if (web != null) web.saveState(out);
  }

  @Override
  protected void onPause() {
    super.onPause();
    if (web != null) web.onPause();
  }

  @Override
  protected void onResume() {
    super.onResume();
    if (web != null) web.onResume();
    hideBars();
  }

  @Override
  protected void onDestroy() {
    if (web != null) {
      web.loadUrl("about:blank");
      web.destroy();
      web = null;
    }
    super.onDestroy();
  }
}
