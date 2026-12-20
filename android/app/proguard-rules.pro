# Keep JavaScript interface methods callable from WebView
-keepclassmembers class com.standardstitches.qualityhub.MainActivity$DownloadBridge {
    @android.webkit.JavascriptInterface <methods>;
}
