package com.divine.bunsnroses;

import android.graphics.Color;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.view.Window;
import android.view.WindowManager;
import android.webkit.WebSettings;
import android.webkit.WebView;
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.BridgeActivity;
import com.google.android.gms.games.PlayGamesSdk;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(PlayGamesPlugin.class);
        registerPlugin(NativeGoogleAuthPlugin.class);
        super.onCreate(savedInstanceState);
        PlayGamesSdk.initialize(this);

        // True edge-to-edge: 3D game world fills 100% behind status bar, notch & navigation bar!
        Window window = getWindow();
        WindowCompat.setDecorFitsSystemWindows(window, false);
        window.setStatusBarColor(Color.TRANSPARENT);
        window.setNavigationBarColor(Color.TRANSPARENT);

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            WindowManager.LayoutParams lp = window.getAttributes();
            lp.layoutInDisplayCutoutMode =
                WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
            window.setAttributes(lp);
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            window.setStatusBarContrastEnforced(false);
            window.setNavigationBarContrastEnforced(false);
        }

        WindowInsetsControllerCompat controller =
            WindowCompat.getInsetsController(window, window.getDecorView());
        if (controller != null) {
            controller.setAppearanceLightStatusBars(false);
            controller.setAppearanceLightNavigationBars(false);
        }

        // Keep ZERO padding on root so WebView bleeds edge-to-edge; pass exact inset dp to CSS vars!
        View root = findViewById(android.R.id.content);
        if (root != null) {
            root.setPadding(0, 0, 0, 0);
            ViewCompat.setOnApplyWindowInsetsListener(root, (v, insets) -> {
                v.setPadding(0, 0, 0, 0);
                Insets bars = insets.getInsets(
                    WindowInsetsCompat.Type.systemBars() | WindowInsetsCompat.Type.displayCutout()
                );
                float density = getResources().getDisplayMetrics().density;
                int topDp = Math.round(bars.top / density);
                int bottomDp = Math.round(bars.bottom / density);
                int leftDp = Math.round(bars.left / density);
                int rightDp = Math.round(bars.right / density);
                if (bridge != null && bridge.getWebView() != null) {
                    WebView wv = bridge.getWebView();
                    String js = String.format(
                        "document.documentElement.style.setProperty('--safe-top','%dpx');" +
                        "document.documentElement.style.setProperty('--safe-bottom','%dpx');" +
                        "document.documentElement.style.setProperty('--safe-left','%dpx');" +
                        "document.documentElement.style.setProperty('--safe-right','%dpx');",
                        topDp, bottomDp, leftDp, rightDp
                    );
                    wv.post(() -> wv.evaluateJavascript(js, null));
                }
                return insets;
            });
            ViewCompat.requestApplyInsets(root);
        }

        // Allow Firebase Google OAuth popups/redirects cleanly inside WebView settings
        if (bridge != null && bridge.getWebView() != null) {
            WebSettings settings = bridge.getWebView().getSettings();
            settings.setJavaScriptCanOpenWindowsAutomatically(true);
            settings.setDomStorageEnabled(true);
        }
    }
}
