package io.github.leo88359.kissatalk;

import android.Manifest;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.os.Build;
import android.os.CancellationSignal;

import androidx.core.app.ActivityCompat;
import androidx.core.content.ContextCompat;
import androidx.credentials.Credential;
import androidx.credentials.CredentialManager;
import androidx.credentials.CredentialManagerCallback;
import androidx.credentials.CustomCredential;
import androidx.credentials.GetCredentialRequest;
import androidx.credentials.GetCredentialResponse;
import androidx.credentials.exceptions.GetCredentialException;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.google.android.libraries.identity.googleid.GetSignInWithGoogleOption;
import com.google.android.libraries.identity.googleid.GoogleIdTokenCredential;

/**
 * JS: Capacitor.Plugins.KissaNative
 *  - startBackground({title, text}) / stopBackground(): conversation foreground service
 *  - googleSignIn({serverClientId}) -> {idToken, email}: native Google sign-in
 *    (Google blocks OAuth inside WebViews, so the web layer signs in to Firebase
 *     with this ID token via signInWithCredential)
 *  - info() -> {native: true, version}
 */
@CapacitorPlugin(name = "KissaNative")
public class KissaNativePlugin extends Plugin {

    @PluginMethod
    public void info(PluginCall call) {
        JSObject r = new JSObject();
        r.put("native", true);
        r.put("sdk", Build.VERSION.SDK_INT);
        r.put("backgroundRunning", KissaForegroundService.isRunning);
        call.resolve(r);
    }

    @PluginMethod
    public void startBackground(PluginCall call) {
        Context ctx = getContext();
        if (Build.VERSION.SDK_INT >= 33
                && ContextCompat.checkSelfPermission(ctx, Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED
                && getActivity() != null) {
            ActivityCompat.requestPermissions(getActivity(), new String[]{Manifest.permission.POST_NOTIFICATIONS}, 4301);
        }
        try {
            Intent i = new Intent(ctx, KissaForegroundService.class);
            i.putExtra("title", call.getString("title", "Kissa Talk"));
            i.putExtra("text", call.getString("text", "Conversation in progress"));
            ContextCompat.startForegroundService(ctx, i);
            call.resolve();
        } catch (Exception e) {
            call.reject("Could not start background mode: " + e.getMessage());
        }
    }

    @PluginMethod
    public void stopBackground(PluginCall call) {
        try {
            getContext().stopService(new Intent(getContext(), KissaForegroundService.class));
        } catch (Exception ignored) {
        }
        call.resolve();
    }

    @PluginMethod
    public void googleSignIn(PluginCall call) {
        String clientId = call.getString("serverClientId");
        if (clientId == null || clientId.isEmpty()) {
            call.reject("serverClientId is missing");
            return;
        }
        if (getActivity() == null) {
            call.reject("No activity");
            return;
        }
        GetSignInWithGoogleOption option = new GetSignInWithGoogleOption.Builder(clientId).build();
        GetCredentialRequest request = new GetCredentialRequest.Builder().addCredentialOption(option).build();
        CredentialManager manager = CredentialManager.create(getContext());
        manager.getCredentialAsync(getActivity(), request, new CancellationSignal(),
                ContextCompat.getMainExecutor(getContext()),
                new CredentialManagerCallback<GetCredentialResponse, GetCredentialException>() {
                    @Override
                    public void onResult(GetCredentialResponse result) {
                        Credential c = result.getCredential();
                        if (c instanceof CustomCredential
                                && GoogleIdTokenCredential.TYPE_GOOGLE_ID_TOKEN_CREDENTIAL.equals(c.getType())) {
                            try {
                                GoogleIdTokenCredential g = GoogleIdTokenCredential.createFrom(((CustomCredential) c).getData());
                                JSObject r = new JSObject();
                                r.put("idToken", g.getIdToken());
                                r.put("email", g.getId());
                                call.resolve(r);
                            } catch (Exception e) {
                                call.reject("Could not read the Google credential: " + e.getMessage());
                            }
                        } else {
                            call.reject("Unexpected credential type: " + c.getType());
                        }
                    }

                    @Override
                    public void onError(GetCredentialException e) {
                        call.reject(e.getClass().getSimpleName() + ": " + e.getMessage());
                    }
                });
    }
}
