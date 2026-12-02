package io.github.leo88359.kissatalk;

import android.os.Bundle;
import android.webkit.WebView;

import com.getcapacitor.BridgeActivity;

/**
 * Kissa Talk main activity.
 * While a conversation is running (foreground service active), keep the WebView
 * running when the screen turns off or the user switches apps, so the microphone
 * and the AI's voice keep working.
 */
public class MainActivity extends BridgeActivity {

    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(KissaNativePlugin.class);
        super.onCreate(savedInstanceState);
    }

    private void keepWebViewRunning() {
        if (!KissaForegroundService.isRunning) return;
        try {
            if (getBridge() == null) return;
            WebView wv = getBridge().getWebView();
            if (wv != null) {
                wv.onResume();
                wv.resumeTimers();
            }
        } catch (Exception ignored) {
        }
    }

    @Override
    public void onPause() {
        super.onPause();
        keepWebViewRunning();
    }

    @Override
    public void onStop() {
        super.onStop();
        keepWebViewRunning();
    }
}
