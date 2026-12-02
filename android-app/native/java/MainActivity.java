package io.github.leo88359.kissatalk;

import android.content.Context;
import android.media.AudioManager;
import android.os.Bundle;
import android.view.KeyEvent;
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
        // Volume keys control media volume (not the ringer) while the app is open.
        setVolumeControlStream(AudioManager.STREAM_MUSIC);
    }

    /**
     * Volume keys always change the media volume. During a call the WebView may switch the
     * phone to "communication" mode, where the AI's voice can follow the call volume instead,
     * so in that mode the call volume is moved along with it (silently).
     */
    @Override
    public boolean dispatchKeyEvent(KeyEvent event) {
        int code = event.getKeyCode();
        if (code == KeyEvent.KEYCODE_VOLUME_UP || code == KeyEvent.KEYCODE_VOLUME_DOWN) {
            if (event.getAction() == KeyEvent.ACTION_DOWN) {
                AudioManager am = (AudioManager) getSystemService(Context.AUDIO_SERVICE);
                if (am != null) {
                    int dir = code == KeyEvent.KEYCODE_VOLUME_UP ? AudioManager.ADJUST_RAISE : AudioManager.ADJUST_LOWER;
                    am.adjustStreamVolume(AudioManager.STREAM_MUSIC, dir, AudioManager.FLAG_SHOW_UI);
                    if (am.getMode() == AudioManager.MODE_IN_COMMUNICATION) {
                        try { am.adjustStreamVolume(AudioManager.STREAM_VOICE_CALL, dir, 0); } catch (Exception ignored) { }
                    }
                }
            }
            return true;
        }
        return super.dispatchKeyEvent(event);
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
