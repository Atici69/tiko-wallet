package com.tikowallet.app;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.view.KeyEvent;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import androidx.biometric.BiometricManager;
import androidx.biometric.BiometricPrompt;
import androidx.core.content.ContextCompat;
import androidx.fragment.app.FragmentActivity;

import java.util.concurrent.Executor;

public class MainActivity extends FragmentActivity {

    private static final String START_URL =
            "https://tiko-wallet-abkect.freebuff.site/";
    private static final String SITE_HOST = "tiko-wallet-abkect.freebuff.site";
    private static final int FILE_CHOOSER_REQUEST = 4312;

    private WebView webView;
    private BiometricPrompt biometricPrompt;
    private boolean bioPending = false;
    private ValueCallback<Uri[]> filePathCallback;

    @SuppressLint("SetJavaScriptEnabled")
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        webView = new WebView(this);
        WebSettings settings = webView.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setDatabaseEnabled(true);
        settings.setAllowFileAccess(false);
        // Galeriden secilen fotograf content:// adresiyle gelir; WebView bu adresi okuyabilmelidir.
        settings.setAllowContentAccess(true);
        settings.setSupportZoom(false);
        settings.setBuiltInZoomControls(false);

        webView.setWebViewClient(new TikoWebViewClient());
        webView.setWebChromeClient(new TikoChromeClient());
        webView.addJavascriptInterface(new TikoBridge(), "TikoNative");

        setContentView(webView);

        if (savedInstanceState == null) {
            webView.loadUrl(START_URL);
        } else {
            webView.restoreState(savedInstanceState);
        }

        setupBiometric();
    }

    private class TikoWebViewClient extends WebViewClient {
        @Override
        public boolean shouldOverrideUrlLoading(WebView view, android.webkit.WebResourceRequest request) {
            Uri uri = request.getUrl();
            if (uri == null) return false;
            String host = uri.getHost() == null ? "" : uri.getHost();
            if (host.equals(SITE_HOST) || host.endsWith(".freebuff.site") || "about".equals(uri.getScheme())
                    || "data".equals(uri.getScheme()) || "blob".equals(uri.getScheme())) {
                return false;
            }
            // X, Telegram, WhatsApp ve diger dis baglantilar telefonda kendi uygulamasinda acilsin.
            openExternalUrl(uri.toString());
            return true;
        }
    }

    private class TikoChromeClient extends WebChromeClient {
        @Override
        public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback,
                                         FileChooserParams params) {
            if (filePathCallback != null) {
                filePathCallback.onReceiveValue(null);
            }
            filePathCallback = callback;
            try {
                Intent intent = params.createIntent();
                intent.addCategory(Intent.CATEGORY_OPENABLE);
                startActivityForResult(intent, FILE_CHOOSER_REQUEST);
                return true;
            } catch (Exception e) {
                // createIntent bazi cihazlarda bos doner; galeriden fotograf secmeye dus.
                try {
                    Intent fallback = new Intent(Intent.ACTION_GET_CONTENT);
                    fallback.addCategory(Intent.CATEGORY_OPENABLE);
                    fallback.setType("image/*");
                    startActivityForResult(fallback, FILE_CHOOSER_REQUEST);
                    return true;
                } catch (Exception inner) {
                    filePathCallback = null;
                    return false;
                }
            }
        }
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        if (requestCode == FILE_CHOOSER_REQUEST) {
            if (filePathCallback != null) {
                Uri[] result = null;
                if (resultCode == Activity.RESULT_OK && data != null) {
                    result = WebChromeClient.FileChooserParams.parseResult(resultCode, data);
                }
                filePathCallback.onReceiveValue(result);
                filePathCallback = null;
            }
            return;
        }
        super.onActivityResult(requestCode, resultCode, data);
    }

    private void openExternalUrl(String url) {
        try {
            Intent intent = new Intent(Intent.ACTION_VIEW, Uri.parse(url));
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            startActivity(intent);
        } catch (Exception ignored) {
            // Uygun uygulama yoksa sessizce gec.
        }
    }

    private void setupBiometric() {
        Executor executor = ContextCompat.getMainExecutor(this);
        biometricPrompt = new BiometricPrompt(this, executor,
                new BiometricPrompt.AuthenticationCallback() {
                    @Override
                    public void onAuthenticationSucceeded(BiometricPrompt.AuthenticationResult result) {
                        if (bioPending) {
                            bioPending = false;
                            webView.evaluateJavascript("window.onNativeBiometricResult(true)", null);
                        }
                    }
                    @Override
                    public void onAuthenticationError(int errorCode, CharSequence errString) {
                        if (bioPending) {
                            bioPending = false;
                            webView.evaluateJavascript("window.onNativeBiometricResult(false)", null);
                        }
                    }
                    @Override
                    public void onAuthenticationFailed() {
                        // user can retry; do nothing
                    }
                });
    }

    public class TikoBridge {
        @JavascriptInterface
        public boolean isBiometricAvailable() {
            BiometricManager bm = BiometricManager.from(MainActivity.this);
            int res = bm.canAuthenticate(BiometricManager.Authenticators.BIOMETRIC_STRONG
                    | BiometricManager.Authenticators.DEVICE_CREDENTIAL);
            return res == BiometricManager.BIOMETRIC_SUCCESS;
        }

        @JavascriptInterface
        public void authenticate() {
            runOnUiThread(() -> {
                bioPending = true;
                BiometricPrompt.PromptInfo info = new BiometricPrompt.PromptInfo.Builder()
                        .setTitle("Tiko Wallet")
                        .setSubtitle("Parmak izi veya yuz tanima ile ac")
                        .setAllowedAuthenticators(BiometricManager.Authenticators.BIOMETRIC_STRONG
                                | BiometricManager.Authenticators.DEVICE_CREDENTIAL)
                        .build();
                biometricPrompt.authenticate(info);
            });
        }

        // Paylasim ve dis baglantilar: X, Telegram, WhatsApp uygulamalarinda acilir.
        @JavascriptInterface
        public void openExternal(String url) {
            runOnUiThread(() -> {
                if (url == null) return;
                String trimmed = url.trim();
                if (trimmed.startsWith("https://") || trimmed.startsWith("http://")) {
                    openExternalUrl(trimmed);
                }
            });
        }

        // Pano erisimi WebView'da kisitli olabildigi icin baglanti kopyalama buradan yapilir.
        @JavascriptInterface
        public void copyText(String value) {
            runOnUiThread(() -> {
                ClipboardManager clipboard =
                        (ClipboardManager) getSystemService(Context.CLIPBOARD_SERVICE);
                if (clipboard == null || value == null) return;
                clipboard.setPrimaryClip(ClipData.newPlainText("Tiko Wallet", value));
            });
        }
    }

    @Override
    protected void onSaveInstanceState(Bundle outState) {
        super.onSaveInstanceState(outState);
        if (webView != null) webView.saveState(outState);
    }

    @Override
    public boolean onKeyDown(int keyCode, KeyEvent event) {
        if (keyCode == KeyEvent.KEYCODE_BACK && webView != null && webView.canGoBack()) {
            webView.goBack();
            return true;
        }
        return super.onKeyDown(keyCode, event);
    }
}
