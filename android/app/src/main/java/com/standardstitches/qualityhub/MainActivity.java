package com.standardstitches.qualityhub;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.app.DownloadManager;
import android.content.ContentResolver;
import android.content.ContentValues;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.graphics.drawable.GradientDrawable;
import android.net.ConnectivityManager;
import android.net.Network;
import android.net.NetworkCapabilities;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.os.Handler;
import android.os.Looper;
import android.provider.MediaStore;
import android.util.Base64;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.webkit.CookieManager;
import android.webkit.DownloadListener;
import android.webkit.JavascriptInterface;
import android.webkit.URLUtil;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.TextView;
import android.widget.Toast;
import android.window.OnBackInvokedDispatcher;

import org.json.JSONObject;

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

public class MainActivity extends Activity {

    private static final String SITE_HOST = "hasanur39.github.io";
    private static final String BASE_PATH = "/QualityHub/";
    private static final String BASE_URL = "https://" + SITE_HOST + BASE_PATH;
    private static final String BUNDLED_ASSET_ROOT = "www";

    private static final String PREFS_NAME = "qh_ota_prefs";
    private static final String PREF_APK_STAMP = "apk_stamp";
    private static final String PREF_ACTIVE_HASH = "active_hash";
    private static final String PREF_ACTIVE_VERSION = "active_version";

    private static final long RESUME_CHECK_COOLDOWN_MS = 5L * 60L * 1000L;
    private static final int FILE_CHOOSER_REQUEST = 4001;
    private static final int MAX_DOWNLOAD_BYTES = 20 * 1024 * 1024;
    private static final int CONNECT_TIMEOUT_MS = 8000;
    private static final int READ_TIMEOUT_MS = 15000;

    private static final String NOOP_SW_JS =
            "self.addEventListener('install',function(){self.skipWaiting();});"
                    + "self.addEventListener('activate',function(e){e.waitUntil(self.registration.unregister());});";

    private static final Pattern HTML_REF_PATTERN = Pattern.compile(
            "(?:src|href)\\s*=\\s*[\"']([^\"'#?]+)(?:[?#][^\"']*)?[\"']",
            Pattern.CASE_INSENSITIVE);
    private static final Pattern ASSET_REF_PATTERN = Pattern.compile(
            "(?:\\./|/)?(assets/[A-Za-z0-9._-]+\\.(?:js|css|png|jpg|jpeg|svg|webp|woff2?|ico))",
            Pattern.CASE_INSENSITIVE);
    private static final Pattern RELATIVE_ASSET_IN_BUNDLE_PATTERN = Pattern.compile(
            "new\\s+URL\\s*\\(\\s*[\"'`]([A-Za-z0-9._-]+\\.(?:js|css|png|jpg|jpeg|svg|webp|woff2?|ico))[\"'`]\\s*,\\s*import\\.meta\\.url\\s*\\)"
                    + "|url\\(\\s*[\"'`]?\\.?/?([A-Za-z0-9._-]+\\.(?:png|jpg|jpeg|svg|webp|woff2?|ico))[\"'`]?\\s*\\)",
            Pattern.CASE_INSENSITIVE);

    private static final String[] CORE_STATIC_FILES = new String[]{
            "manifest.webmanifest",
            "version.json",
            "pwa-192x192.png",
            "pwa-512x512.png",
            "pwa-maskable-512x512.png",
            "apple-touch-icon.png",
            "icon.svg"
    };

    private WebView webView;
    private TextView updateBanner;
    private ValueCallback<Uri[]> filePathCallback;

    private File otaRootDir;
    private File otaCurrentDir;
    private File otaStagingDir;
    private File otaPrevDir;

    private SharedPreferences prefs;
    private final Handler mainHandler = new Handler(Looper.getMainLooper());
    private final ExecutorService otaExecutor = Executors.newSingleThreadExecutor();
    private final AtomicBoolean updateRunning = new AtomicBoolean(false);

    private long lastUpdateCheckMs = 0L;
    private long lastBackPressMs = 0L;
    private volatile boolean updateReadyPendingReload = false;
    private volatile boolean currentPageTrusted = false;

    @SuppressLint({"SetJavaScriptEnabled", "AddJavascriptInterface"})
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        otaRootDir = new File(getFilesDir(), "ota_www");
        otaCurrentDir = new File(otaRootDir, "current");
        otaStagingDir = new File(otaRootDir, "staging");
        otaPrevDir = new File(otaRootDir, "prev");
        prefs = getSharedPreferences(PREFS_NAME, MODE_PRIVATE);

        syncApkBaseline();

        FrameLayout root = new FrameLayout(this);
        root.setBackgroundColor(Color.parseColor("#131A3E"));
        root.setFitsSystemWindows(true);

        webView = new WebView(this);
        webView.setBackgroundColor(Color.parseColor("#131A3E"));
        webView.setOverScrollMode(View.OVER_SCROLL_NEVER);
        root.addView(webView, new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT));

        updateBanner = createUpdateBanner();
        FrameLayout.LayoutParams bannerParams = new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.WRAP_CONTENT,
                Gravity.BOTTOM | Gravity.CENTER_HORIZONTAL);
        int margin = dp(14);
        bannerParams.setMargins(margin, margin, margin, margin);
        root.addView(updateBanner, bannerParams);

        setContentView(root);

        configureWebView(webView);

        if (savedInstanceState != null) {
            webView.restoreState(savedInstanceState);
        } else {
            webView.loadUrl(BASE_URL);
        }

        // Support Android 13-16+ predictive back while preserving Android 7-12 behavior
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            getOnBackInvokedDispatcher().registerOnBackInvokedCallback(
                    OnBackInvokedDispatcher.PRIORITY_DEFAULT,
                    this::handleBackNavigation);
        }

        // Check GitHub Pages for newer web bundle right after launch if online
        scheduleUpdateCheck(true);
    }

    private TextView createUpdateBanner() {
        TextView tv = new TextView(this);
        tv.setVisibility(View.GONE);
        tv.setText("New update ready · Tap to reload");
        tv.setTextColor(Color.WHITE);
        tv.setTextSize(TypedValue.COMPLEX_UNIT_SP, 13f);
        tv.setGravity(Gravity.CENTER);
        tv.setPadding(dp(16), dp(12), dp(16), dp(12));

        GradientDrawable bg = new GradientDrawable();
        bg.setColor(Color.parseColor("#131A3E"));
        bg.setStroke(dp(2), Color.parseColor("#FFB224"));
        bg.setCornerRadius(dp(16));
        tv.setBackground(bg);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
            tv.setElevation(dp(8));
        }
        tv.setOnClickListener(v -> {
            updateReadyPendingReload = false;
            updateBanner.setVisibility(View.GONE);
            webView.loadUrl(BASE_URL);
        });
        return tv;
    }

    @SuppressLint({"SetJavaScriptEnabled", "AddJavascriptInterface"})
    private void configureWebView(WebView wv) {
        WebSettings s = wv.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setCacheMode(WebSettings.LOAD_DEFAULT);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(true);
        s.setAllowFileAccessFromFileURLs(false);
        s.setAllowUniversalAccessFromFileURLs(false);
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        s.setMediaPlaybackRequiresUserGesture(true);
        s.setSupportZoom(false);
        s.setBuiltInZoomControls(false);
        s.setDisplayZoomControls(false);
        s.setLoadWithOverviewMode(true);
        s.setUseWideViewPort(true);
        s.setJavaScriptCanOpenWindowsAutomatically(false);
        s.setTextZoom(100);

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.KITKAT) {
            WebView.setWebContentsDebuggingEnabled(false);
        }
        CookieManager.getInstance().setAcceptCookie(true);
        CookieManager.getInstance().setAcceptThirdPartyCookies(wv, false);

        wv.addJavascriptInterface(new DownloadBridge(), "QHDownloadBridge");

        wv.setDownloadListener(new DownloadListener() {
            @Override
            public void onDownloadStart(String url, String userAgent, String contentDisposition, String mimeType, long contentLength) {
                if (url == null || url.isEmpty()) return;
                if (url.startsWith("blob:") || url.startsWith("data:")) {
                    String guess = URLUtil.guessFileName(url, contentDisposition, mimeType);
                    if (guess == null || guess.isEmpty() || "downloadfile.bin".equals(guess)) {
                        guess = "qualityhub-backup.json";
                    }
                    String safeMime = (mimeType == null || mimeType.isEmpty()) ? "application/octet-stream" : mimeType;
                    String safeName = sanitizeFileName(guess);
                    String js = "(function(){var u=" + JSONObject.quote(url) + ";"
                            + "fetch(u).then(function(r){return r.blob();}).then(function(b){"
                            + "var fr=new FileReader();fr.onloadend=function(){"
                            + "if(window.QHDownloadBridge){window.QHDownloadBridge.saveDataUrl(String(fr.result||''),"
                            + JSONObject.quote(safeName) + "," + JSONObject.quote(safeMime) + ");}};"
                            + "fr.readAsDataURL(b);}).catch(function(){});})();";
                    webView.evaluateJavascript(js, null);
                    return;
                }
                if (url.startsWith("https://")) {
                    try {
                        DownloadManager.Request req = new DownloadManager.Request(Uri.parse(url));
                        if (mimeType != null && !mimeType.isEmpty()) {
                            req.setMimeType(mimeType);
                        }
                        String fileName = sanitizeFileName(URLUtil.guessFileName(url, contentDisposition, mimeType));
                        req.setTitle(fileName);
                        req.setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED);
                        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                            req.setDestinationInExternalPublicDir(Environment.DIRECTORY_DOWNLOADS, fileName);
                        } else {
                            req.setDestinationInExternalFilesDir(MainActivity.this, Environment.DIRECTORY_DOWNLOADS, fileName);
                        }
                        DownloadManager dm = (DownloadManager) getSystemService(Context.DOWNLOAD_SERVICE);
                        if (dm != null) {
                            dm.enqueue(req);
                            Toast.makeText(MainActivity.this, "Downloading " + fileName, Toast.LENGTH_SHORT).show();
                        }
                    } catch (Exception e) {
                        openExternalUrl(url);
                    }
                }
            }
        });

        wv.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onShowFileChooser(
                    WebView webView,
                    ValueCallback<Uri[]> filePathCallback,
                    FileChooserParams fileChooserParams) {
                if (MainActivity.this.filePathCallback != null) {
                    MainActivity.this.filePathCallback.onReceiveValue(null);
                }
                MainActivity.this.filePathCallback = filePathCallback;
                try {
                    Intent intent = fileChooserParams.createIntent();
                    startActivityForResult(intent, FILE_CHOOSER_REQUEST);
                    return true;
                } catch (Exception e) {
                    MainActivity.this.filePathCallback = null;
                    Toast.makeText(MainActivity.this, "Unable to open file picker", Toast.LENGTH_SHORT).show();
                    return false;
                }
            }
        });

        wv.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                if (request == null || request.getUrl() == null) {
                    return null;
                }
                if (!"GET".equalsIgnoreCase(request.getMethod())) {
                    return null;
                }
                Uri uri = request.getUrl();
                if (!"https".equalsIgnoreCase(uri.getScheme()) || !SITE_HOST.equalsIgnoreCase(uri.getHost())) {
                    return null;
                }

                String rawPath = uri.getPath();
                if (rawPath == null) {
                    return null;
                }
                if (rawPath.equals("/QualityHub")) {
                    return serveLocalFile("index.html");
                }
                if (!rawPath.startsWith(BASE_PATH)) {
                    return null;
                }

                String rel = decodeAndSanitizeRelPath(rawPath.substring(BASE_PATH.length()));
                if (rel == null) {
                    return null;
                }
                if (rel.isEmpty() || rel.endsWith("/")) {
                    rel = "index.html";
                }

                // Disable Service Worker inside APK so native atomic OTA updater owns offline cache cleanly
                if ("sw.js".equals(rel)) {
                    return new WebResourceResponse(
                            "application/javascript",
                            "utf-8",
                            200,
                            "OK",
                            noCacheHeaders(),
                            new ByteArrayInputStream(NOOP_SW_JS.getBytes(StandardCharsets.UTF_8)));
                }
                if (rel.startsWith("workbox-") && rel.endsWith(".js")) {
                    return new WebResourceResponse(
                            "application/javascript",
                            "utf-8",
                            200,
                            "OK",
                            noCacheHeaders(),
                            new ByteArrayInputStream(new byte[0]));
                }

                // Let version.json hit live network when online so in-app update indicator stays accurate
                if ("version.json".equals(rel) && isOnline()) {
                    return null;
                }

                WebResourceResponse localResp = serveLocalFile(rel);
                if (localResp != null) {
                    return localResp;
                }

                // For SPA routes without file extension, fall back to index.html
                String lastSegment = rel.contains("/") ? rel.substring(rel.lastIndexOf('/') + 1) : rel;
                if (!lastSegment.contains(".")) {
                    return serveLocalFile("index.html");
                }

                // Unknown asset (e.g., added in a newer push before OTA finishes): let WebView fetch online
                return null;
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                Uri uri = request.getUrl();
                if (uri == null) return false;
                String scheme = uri.getScheme() == null ? "" : uri.getScheme().toLowerCase(Locale.US);
                String host = uri.getHost() == null ? "" : uri.getHost().toLowerCase(Locale.US);

                if (("https".equals(scheme) || "http".equals(scheme)) && SITE_HOST.equals(host)) {
                    return false;
                }
                if ("https".equals(scheme) || "http".equals(scheme)
                        || "mailto".equals(scheme) || "tel".equals(scheme)
                        || "sms".equals(scheme) || "whatsapp".equals(scheme)) {
                    openExternalUrl(uri.toString());
                    return true;
                }
                return true;
            }

            @Override
            public void onPageFinished(WebView view, String url) {
                super.onPageFinished(view, url);
                try {
                    Uri u = url == null ? null : Uri.parse(url);
                    currentPageTrusted = u != null
                            && "https".equalsIgnoreCase(u.getScheme())
                            && SITE_HOST.equalsIgnoreCase(u.getHost())
                            && u.getPath() != null
                            && (u.getPath().equals("/QualityHub") || u.getPath().startsWith(BASE_PATH));
                } catch (Exception e) {
                    currentPageTrusted = false;
                }
                if (updateReadyPendingReload && updateBanner != null) {
                    updateBanner.setVisibility(View.VISIBLE);
                }
            }
        });
    }

    private void syncApkBaseline() {
        try {
            PackageInfo pi = getPackageManager().getPackageInfo(getPackageName(), 0);
            long versionCode = Build.VERSION.SDK_INT >= Build.VERSION_CODES.P
                    ? pi.getLongVersionCode()
                    : pi.versionCode;
            String currentStamp = versionCode + ":" + pi.lastUpdateTime;
            String savedStamp = prefs.getString(PREF_APK_STAMP, "");
            if (!currentStamp.equals(savedStamp)) {
                deleteRecursively(otaCurrentDir);
                deleteRecursively(otaStagingDir);
                deleteRecursively(otaPrevDir);
                String bundledHash = sha256Hex(readBundledAssetBytes("index.html"));
                prefs.edit()
                        .putString(PREF_APK_STAMP, currentStamp)
                        .putString(PREF_ACTIVE_HASH, bundledHash == null ? "" : bundledHash)
                        .putString(PREF_ACTIVE_VERSION, readVersionFromBytes(readBundledAssetBytes("version.json")))
                        .apply();
            }
        } catch (Exception ignored) {
            // Keep existing baseline safely
        }
    }

    private WebResourceResponse serveLocalFile(String relPath) {
        String mime = guessMimeType(relPath);
        String encoding = isTextMime(mime) ? "utf-8" : null;

        File otaFile = resolveSafeOtaFile(otaCurrentDir, relPath);
        if (otaFile != null && otaFile.isFile() && otaFile.length() > 0) {
            try {
                return new WebResourceResponse(
                        mime,
                        encoding,
                        200,
                        "OK",
                        noCacheHeaders(),
                        new FileInputStream(otaFile));
            } catch (IOException ignored) {
                // Fall back to bundled APK asset
            }
        }

        try {
            InputStream assetStream = getAssets().open(BUNDLED_ASSET_ROOT + "/" + relPath);
            return new WebResourceResponse(
                    mime,
                    encoding,
                    200,
                    "OK",
                    noCacheHeaders(),
                    assetStream);
        } catch (IOException ignored) {
            return null;
        }
    }

    private File resolveSafeOtaFile(File rootDir, String relPath) {
        if (rootDir == null || relPath == null || relPath.isEmpty()) return null;
        try {
            String canonicalRoot = rootDir.getCanonicalPath();
            File candidate = new File(rootDir, relPath);
            String canonicalTarget = candidate.getCanonicalPath();
            if (!canonicalTarget.equals(canonicalRoot) && !canonicalTarget.startsWith(canonicalRoot + File.separator)) {
                return null;
            }
            return candidate;
        } catch (IOException e) {
            return null;
        }
    }

    private void scheduleUpdateCheck(boolean force) {
        long now = System.currentTimeMillis();
        if (!force && (now - lastUpdateCheckMs) < RESUME_CHECK_COOLDOWN_MS) {
            return;
        }
        if (!isOnline()) {
            return;
        }
        if (!updateRunning.compareAndSet(false, true)) {
            return;
        }
        lastUpdateCheckMs = now;
        otaExecutor.execute(() -> {
            try {
                checkAndStageRemoteUpdate();
            } finally {
                updateRunning.set(false);
            }
        });
    }

    private void checkAndStageRemoteUpdate() {
        if (!isOnline()) return;

        long cacheBust = System.currentTimeMillis();
        byte[] remoteIndexBytes = downloadBytes(BASE_URL + "index.html?_=" + cacheBust);
        if (remoteIndexBytes == null || remoteIndexBytes.length == 0) return;

        String remoteIndexHtml = new String(remoteIndexBytes, StandardCharsets.UTF_8);
        if (!remoteIndexHtml.contains("id=\"root\"") && !remoteIndexHtml.contains("id='root'")) {
            return;
        }

        String remoteHash = sha256Hex(remoteIndexBytes);
        String activeHash = prefs.getString(PREF_ACTIVE_HASH, "");
        if (remoteHash == null || remoteHash.equals(activeHash)) {
            return;
        }

        byte[] remoteVersionBytes = downloadBytes(BASE_URL + "version.json?_=" + cacheBust);
        String remoteVersion = readVersionFromBytes(remoteVersionBytes);

        // Prepare clean staging folder
        deleteRecursively(otaStagingDir);
        if (!otaStagingDir.mkdirs() && !otaStagingDir.isDirectory()) {
            return;
        }

        // Write index.html + version.json into staging
        if (!writeFile(new File(otaStagingDir, "index.html"), remoteIndexBytes)) {
            deleteRecursively(otaStagingDir);
            return;
        }
        if (remoteVersionBytes != null && remoteVersionBytes.length > 0) {
            writeFile(new File(otaStagingDir, "version.json"), remoteVersionBytes);
        }

        Set<String> requiredAssets = extractRelativeRefs(remoteIndexHtml, HTML_REF_PATTERN);
        Set<String> downloadedAssets = new LinkedHashSet<>();
        List<String> queue = new ArrayList<>(requiredAssets);

        // Download HTML-referenced JS/CSS/images and recursively fetch hashed Vite assets referenced in JS/CSS
        while (!queue.isEmpty()) {
            String rawRel = queue.remove(0);
            String rel = decodeAndSanitizeRelPath(rawRel);
            if (rel == null || rel.isEmpty() || downloadedAssets.contains(rel)) continue;
            if ("sw.js".equals(rel) || rel.startsWith("workbox-") || "version.json".equals(rel)) continue;
            downloadedAssets.add(rel);

            byte[] assetBytes = downloadBytes(BASE_URL + rel);
            if (assetBytes == null || assetBytes.length == 0) {
                // Critical HTML-referenced asset failed; abort update atomically without touching active app
                if (requiredAssets.contains(rawRel)) {
                    deleteRecursively(otaStagingDir);
                    return;
                }
                continue;
            }
            File target = resolveSafeOtaFile(otaStagingDir, rel);
            if (target == null || !writeFile(target, assetBytes)) {
                deleteRecursively(otaStagingDir);
                return;
            }

            if (rel.endsWith(".js") || rel.endsWith(".css")) {
                String text = new String(assetBytes, StandardCharsets.UTF_8);
                for (String nested : extractRelativeRefs(text, ASSET_REF_PATTERN)) {
                    String cleanNested = decodeAndSanitizeRelPath(nested);
                    if (cleanNested != null && !downloadedAssets.contains(cleanNested)) {
                        queue.add(cleanNested);
                    }
                }
                String baseDir = rel.contains("/") ? rel.substring(0, rel.lastIndexOf('/') + 1) : "";
                Matcher relMatcher = RELATIVE_ASSET_IN_BUNDLE_PATTERN.matcher(text);
                while (relMatcher.find()) {
                    String name = relMatcher.group(1) != null ? relMatcher.group(1) : relMatcher.group(2);
                    if (name == null || name.isEmpty()) continue;
                    String resolved = decodeAndSanitizeRelPath(baseDir + name);
                    if (resolved != null && !downloadedAssets.contains(resolved)) {
                        queue.add(resolved);
                    }
                }
            }
        }

        // Carry over static icons/wallpaper/manifest so the updated offline bundle stays complete
        for (String staticFile : CORE_STATIC_FILES) {
            if ("version.json".equals(staticFile)) continue;
            File stagedFile = new File(otaStagingDir, staticFile);
            if (stagedFile.isFile() && stagedFile.length() > 0) continue;

            if ("manifest.webmanifest".equals(staticFile)) {
                byte[] remoteManifest = downloadBytes(BASE_URL + staticFile + "?_=" + cacheBust);
                if (remoteManifest != null && remoteManifest.length > 0) {
                    writeFile(stagedFile, remoteManifest);
                    continue;
                }
            }
            byte[] existingLocal = readCurrentOrBundledBytes(staticFile);
            if (existingLocal != null && existingLocal.length > 0) {
                writeFile(stagedFile, existingLocal);
            } else {
                byte[] fetched = downloadBytes(BASE_URL + staticFile);
                if (fetched != null && fetched.length > 0) {
                    writeFile(stagedFile, fetched);
                }
            }
        }

        // Atomic swap: staging -> current
        deleteRecursively(otaPrevDir);
        boolean movedOld = false;
        if (otaCurrentDir.exists()) {
            movedOld = otaCurrentDir.renameTo(otaPrevDir);
            if (!movedOld) {
                deleteRecursively(otaCurrentDir);
            }
        }
        if (!otaStagingDir.renameTo(otaCurrentDir)) {
            if (movedOld && otaPrevDir.exists()) {
                otaPrevDir.renameTo(otaCurrentDir);
            }
            deleteRecursively(otaStagingDir);
            return;
        }
        deleteRecursively(otaPrevDir);

        prefs.edit()
                .putString(PREF_ACTIVE_HASH, remoteHash)
                .putString(PREF_ACTIVE_VERSION, remoteVersion)
                .apply();

        updateReadyPendingReload = true;
        final String label = remoteVersion.isEmpty()
                ? "New update ready · Tap to reload"
                : "Update v" + remoteVersion + " ready · Tap to reload";
        mainHandler.post(() -> {
            if (!isFinishing() && updateBanner != null) {
                updateBanner.setText(label);
                updateBanner.setVisibility(View.VISIBLE);
            }
        });
    }

    private Set<String> extractRelativeRefs(String content, Pattern pattern) {
        Set<String> refs = new LinkedHashSet<>();
        Matcher m = pattern.matcher(content);
        while (m.find()) {
            String raw = m.group(1);
            if (raw == null) continue;
            raw = raw.trim();
            if (raw.isEmpty()
                    || raw.startsWith("http://")
                    || raw.startsWith("https://")
                    || raw.startsWith("//")
                    || raw.startsWith("data:")
                    || raw.startsWith("mailto:")
                    || raw.startsWith("tel:")
                    || raw.startsWith("javascript:")) {
                continue;
            }
            if (raw.startsWith("./")) {
                raw = raw.substring(2);
            } else if (raw.startsWith("/")) {
                raw = raw.substring(1);
            }
            if (!raw.isEmpty()) {
                refs.add(raw);
            }
        }
        return refs;
    }

    private byte[] readCurrentOrBundledBytes(String relPath) {
        File existing = resolveSafeOtaFile(otaCurrentDir, relPath);
        if (existing != null && existing.isFile() && existing.length() > 0) {
            try (FileInputStream fis = new FileInputStream(existing)) {
                return readAllBytes(fis, MAX_DOWNLOAD_BYTES);
            } catch (IOException ignored) {
                // Fall back to bundled APK asset
            }
        }
        return readBundledAssetBytes(relPath);
    }

    private byte[] readBundledAssetBytes(String relPath) {
        try (InputStream is = getAssets().open(BUNDLED_ASSET_ROOT + "/" + relPath)) {
            return readAllBytes(is, MAX_DOWNLOAD_BYTES);
        } catch (IOException e) {
            return null;
        }
    }

    private byte[] downloadBytes(String urlStr) {
        HttpURLConnection conn = null;
        try {
            URL url = new URL(urlStr);
            if (!"https".equalsIgnoreCase(url.getProtocol()) || !SITE_HOST.equalsIgnoreCase(url.getHost())) {
                return null;
            }
            conn = (HttpURLConnection) url.openConnection();
            conn.setRequestMethod("GET");
            conn.setConnectTimeout(CONNECT_TIMEOUT_MS);
            conn.setReadTimeout(READ_TIMEOUT_MS);
            conn.setInstanceFollowRedirects(false);
            conn.setUseCaches(false);
            conn.setRequestProperty("Cache-Control", "no-cache");
            int code = conn.getResponseCode();
            if (code != HttpURLConnection.HTTP_OK) {
                return null;
            }
            try (InputStream is = conn.getInputStream()) {
                return readAllBytes(is, MAX_DOWNLOAD_BYTES);
            }
        } catch (Exception e) {
            return null;
        } finally {
            if (conn != null) {
                conn.disconnect();
            }
        }
    }

    private boolean writeFile(File target, byte[] data) {
        try {
            File parent = target.getParentFile();
            if (parent != null && !parent.exists() && !parent.mkdirs()) {
                return false;
            }
            try (FileOutputStream fos = new FileOutputStream(target)) {
                fos.write(data);
                fos.flush();
            }
            return true;
        } catch (IOException e) {
            return false;
        }
    }

    private void deleteRecursively(File file) {
        if (file == null || !file.exists()) return;
        if (file.isDirectory()) {
            File[] children = file.listFiles();
            if (children != null) {
                for (File child : children) {
                    deleteRecursively(child);
                }
            }
        }
        //noinspection ResultOfMethodCallIgnored
        file.delete();
    }

    private static byte[] readAllBytes(InputStream is, int maxBytes) throws IOException {
        ByteArrayOutputStream bos = new ByteArrayOutputStream();
        byte[] buf = new byte[8192];
        int total = 0;
        int n;
        while ((n = is.read(buf)) != -1) {
            total += n;
            if (total > maxBytes) {
                throw new IOException("Asset too large");
            }
            bos.write(buf, 0, n);
        }
        return bos.toByteArray();
    }

    private static String sha256Hex(byte[] data) {
        if (data == null || data.length == 0) return null;
        try {
            MessageDigest md = MessageDigest.getInstance("SHA-256");
            byte[] digest = md.digest(data);
            StringBuilder sb = new StringBuilder(digest.length * 2);
            for (byte b : digest) {
                sb.append(String.format(Locale.US, "%02x", b & 0xff));
            }
            return sb.toString();
        } catch (Exception e) {
            return null;
        }
    }

    private static String readVersionFromBytes(byte[] bytes) {
        if (bytes == null || bytes.length == 0) return "";
        try {
            JSONObject obj = new JSONObject(new String(bytes, StandardCharsets.UTF_8));
            return obj.optString("version", "").trim();
        } catch (Exception e) {
            return "";
        }
    }

    private static String decodeAndSanitizeRelPath(String raw) {
        if (raw == null) return null;
        String decoded;
        try {
            decoded = URLDecoder.decode(raw, "UTF-8");
        } catch (Exception e) {
            decoded = raw;
        }
        if (decoded.contains("\\") || decoded.contains("..") || decoded.indexOf('\0') >= 0) {
            return null;
        }
        while (decoded.startsWith("/")) {
            decoded = decoded.substring(1);
        }
        return decoded;
    }

    private static String sanitizeFileName(String raw) {
        if (raw == null || raw.trim().isEmpty()) {
            return "qualityhub-backup.json";
        }
        String cleaned = raw.replaceAll("[^A-Za-z0-9._-]", "_");
        if (cleaned.startsWith(".")) {
            cleaned = "file" + cleaned;
        }
        return cleaned.length() > 100 ? cleaned.substring(0, 100) : cleaned;
    }

    private static String sanitizeAllowedMime(String raw) {
        if (raw == null) return "application/octet-stream";
        String clean = raw.toLowerCase(Locale.US).split(";")[0].trim();
        if ("application/json".equals(clean)
                || "text/plain".equals(clean)
                || "text/html".equals(clean)
                || "image/png".equals(clean)
                || "application/octet-stream".equals(clean)) {
            return clean;
        }
        return "application/octet-stream";
    }

    private static Map<String, String> noCacheHeaders() {
        Map<String, String> headers = new HashMap<>();
        headers.put("Cache-Control", "no-store, no-cache, must-revalidate");
        return headers;
    }

    private static String guessMimeType(String path) {
        String lower = path.toLowerCase(Locale.US);
        if (lower.endsWith(".html") || lower.endsWith(".htm")) return "text/html";
        if (lower.endsWith(".js") || lower.endsWith(".mjs")) return "application/javascript";
        if (lower.endsWith(".css")) return "text/css";
        if (lower.endsWith(".json")) return "application/json";
        if (lower.endsWith(".webmanifest")) return "application/manifest+json";
        if (lower.endsWith(".png")) return "image/png";
        if (lower.endsWith(".jpg") || lower.endsWith(".jpeg")) return "image/jpeg";
        if (lower.endsWith(".svg")) return "image/svg+xml";
        if (lower.endsWith(".webp")) return "image/webp";
        if (lower.endsWith(".ico")) return "image/x-icon";
        if (lower.endsWith(".woff2")) return "font/woff2";
        if (lower.endsWith(".woff")) return "font/woff";
        return "application/octet-stream";
    }

    private static boolean isTextMime(String mime) {
        return mime.startsWith("text/")
                || "application/javascript".equals(mime)
                || "application/json".equals(mime)
                || "application/manifest+json".equals(mime)
                || "image/svg+xml".equals(mime);
    }

    private boolean isOnline() {
        try {
            ConnectivityManager cm = (ConnectivityManager) getSystemService(Context.CONNECTIVITY_SERVICE);
            if (cm == null) return false;
            Network net = cm.getActiveNetwork();
            if (net == null) return false;
            NetworkCapabilities caps = cm.getNetworkCapabilities(net);
            return caps != null && caps.hasCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET);
        } catch (Exception e) {
            return false;
        }
    }

    private void openExternalUrl(String url) {
        try {
            Intent intent = new Intent(Intent.ACTION_VIEW, Uri.parse(url));
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            startActivity(intent);
        } catch (Exception e) {
            Toast.makeText(this, "No app found to open link", Toast.LENGTH_SHORT).show();
        }
    }

    private int dp(int value) {
        return Math.round(TypedValue.applyDimension(
                TypedValue.COMPLEX_UNIT_DIP,
                value,
                getResources().getDisplayMetrics()));
    }

    private class DownloadBridge {
        @JavascriptInterface
        public void saveDataUrl(String dataUrl, String rawFileName, String mimeType) {
            if (!currentPageTrusted) {
                return;
            }
            if (dataUrl == null || !dataUrl.startsWith("data:") || dataUrl.length() > MAX_DOWNLOAD_BYTES * 2) {
                return;
            }
            int commaIdx = dataUrl.indexOf(',');
            if (commaIdx <= 0) return;
            String meta = dataUrl.substring(5, commaIdx);
            String payload = dataUrl.substring(commaIdx + 1);
            byte[] bytes;
            try {
                if (meta.endsWith(";base64")) {
                    bytes = Base64.decode(payload, Base64.DEFAULT);
                } else {
                    bytes = URLDecoder.decode(payload, "UTF-8").getBytes(StandardCharsets.UTF_8);
                }
            } catch (Exception e) {
                return;
            }
            if (bytes == null || bytes.length == 0 || bytes.length > MAX_DOWNLOAD_BYTES) {
                return;
            }
            String fileName = sanitizeFileName(rawFileName);
            String safeMime = sanitizeAllowedMime(mimeType);

            boolean saved = false;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                try {
                    ContentValues values = new ContentValues();
                    values.put(MediaStore.Downloads.DISPLAY_NAME, fileName);
                    values.put(MediaStore.Downloads.MIME_TYPE, safeMime);
                    values.put(MediaStore.Downloads.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS);
                    ContentResolver resolver = getContentResolver();
                    Uri uri = resolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values);
                    if (uri != null) {
                        try (OutputStream os = resolver.openOutputStream(uri)) {
                            if (os != null) {
                                os.write(bytes);
                                os.flush();
                                saved = true;
                            }
                        }
                    }
                } catch (Exception ignored) {
                    saved = false;
                }
            } else {
                File dir = getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS);
                if (dir != null) {
                    saved = writeFile(new File(dir, fileName), bytes);
                }
            }

            final boolean ok = saved;
            mainHandler.post(() -> Toast.makeText(
                    MainActivity.this,
                    ok ? "Saved " + fileName : "Could not save file",
                    Toast.LENGTH_SHORT).show());
        }
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode == FILE_CHOOSER_REQUEST && filePathCallback != null) {
            Uri[] results = null;
            if (resultCode == RESULT_OK && data != null) {
                results = WebChromeClient.FileChooserParams.parseResult(resultCode, data);
            }
            filePathCallback.onReceiveValue(results);
            filePathCallback = null;
        }
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (webView != null) {
            webView.onResume();
        }
        scheduleUpdateCheck(false);
    }

    @Override
    protected void onPause() {
        if (webView != null) {
            webView.onPause();
        }
        super.onPause();
    }

    @Override
    protected void onSaveInstanceState(Bundle outState) {
        super.onSaveInstanceState(outState);
        if (webView != null) {
            webView.saveState(outState);
        }
    }

    private void handleBackNavigation() {
        if (webView != null && webView.canGoBack()) {
            webView.goBack();
            return;
        }
        long now = System.currentTimeMillis();
        if (now - lastBackPressMs < 2000L) {
            finish();
        } else {
            lastBackPressMs = now;
            Toast.makeText(this, "Press back again to exit", Toast.LENGTH_SHORT).show();
        }
    }

    @Override
    @SuppressWarnings("deprecation")
    public void onBackPressed() {
        handleBackNavigation();
    }

    @Override
    protected void onDestroy() {
        otaExecutor.shutdownNow();
        if (webView != null) {
            webView.destroy();
            webView = null;
        }
        super.onDestroy();
    }
}
