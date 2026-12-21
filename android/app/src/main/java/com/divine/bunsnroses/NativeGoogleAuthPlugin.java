package com.divine.bunsnroses;

import android.app.Activity;
import android.os.CancellationSignal;
import androidx.annotation.NonNull;
import androidx.credentials.ClearCredentialStateRequest;
import androidx.credentials.Credential;
import androidx.credentials.CredentialManager;
import androidx.credentials.CredentialManagerCallback;
import androidx.credentials.CustomCredential;
import androidx.credentials.GetCredentialRequest;
import androidx.credentials.GetCredentialResponse;
import androidx.credentials.exceptions.ClearCredentialException;
import androidx.credentials.exceptions.GetCredentialCancellationException;
import androidx.credentials.exceptions.GetCredentialException;
import androidx.credentials.exceptions.NoCredentialException;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.google.android.libraries.identity.googleid.GetGoogleIdOption;
import com.google.android.libraries.identity.googleid.GetSignInWithGoogleOption;
import com.google.android.libraries.identity.googleid.GoogleIdTokenCredential;
import java.util.concurrent.Executor;
import java.util.concurrent.Executors;

@CapacitorPlugin(name = "NativeGoogleAuth")
public class NativeGoogleAuthPlugin extends Plugin {
    private static final String DEFAULT_SERVER_CLIENT_ID =
        "767011919256-nsdpualiaua6p78bpmgmlvgvllgg6shv.apps.googleusercontent.com";
    private final Executor executor = Executors.newSingleThreadExecutor();

    @PluginMethod
    public void signIn(PluginCall call) {
        Activity activity = getActivity();
        if (activity == null) {
            call.reject("Activity unavailable");
            return;
        }

        String serverClientId = call.getString("serverClientId", DEFAULT_SERVER_CLIENT_ID);
        if (serverClientId == null || serverClientId.isEmpty()) {
            serverClientId = DEFAULT_SERVER_CLIENT_ID;
        }

        CredentialManager credentialManager = CredentialManager.create(activity);

        // Use explicit Sign-In with Google dialog (shows native Android account picker every time!)
        GetSignInWithGoogleOption signInOption =
            new GetSignInWithGoogleOption.Builder(serverClientId)
                .build();

        GetCredentialRequest request = new GetCredentialRequest.Builder()
            .addCredentialOption(signInOption)
            .build();

        final String fallbackClientId = serverClientId;
        activity.runOnUiThread(() -> {
            credentialManager.getCredentialAsync(
                activity,
                request,
                new CancellationSignal(),
                executor,
                new CredentialManagerCallback<GetCredentialResponse, GetCredentialException>() {
                    @Override
                    public void onResult(GetCredentialResponse response) {
                        handleCredentialResponse(response, call);
                    }

                    @Override
                    public void onError(@NonNull GetCredentialException e) {
                        if (e instanceof GetCredentialCancellationException) {
                            call.reject("Sign-in cancelled.", "CANCELLED");
                            return;
                        }
                        // Fallback to GetGoogleIdOption for older Play Services versions
                        if (e instanceof NoCredentialException) {
                            tryFallbackGoogleId(activity, credentialManager, fallbackClientId, call);
                            return;
                        }
                        String msg = e.getErrorMessage() != null
                            ? e.getErrorMessage().toString()
                            : e.getMessage();
                        call.reject(
                            msg != null && !msg.isEmpty() ? msg : "Google Sign-In failed.",
                            e.getType()
                        );
                    }
                }
            );
        });
    }

    private void tryFallbackGoogleId(
        Activity activity,
        CredentialManager credentialManager,
        String serverClientId,
        PluginCall call
    ) {
        GetGoogleIdOption googleIdOption = new GetGoogleIdOption.Builder()
            .setFilterByAuthorizedAccounts(false)
            .setServerClientId(serverClientId)
            .setAutoSelectEnabled(false)
            .build();

        GetCredentialRequest fallbackReq = new GetCredentialRequest.Builder()
            .addCredentialOption(googleIdOption)
            .build();

        activity.runOnUiThread(() -> {
            credentialManager.getCredentialAsync(
                activity,
                fallbackReq,
                new CancellationSignal(),
                executor,
                new CredentialManagerCallback<GetCredentialResponse, GetCredentialException>() {
                    @Override
                    public void onResult(GetCredentialResponse response) {
                        handleCredentialResponse(response, call);
                    }

                    @Override
                    public void onError(@NonNull GetCredentialException e) {
                        if (e instanceof GetCredentialCancellationException) {
                            call.reject("Sign-in cancelled.", "CANCELLED");
                            return;
                        }
                        if (e instanceof NoCredentialException) {
                            call.reject(
                                "No Google account found on this device. Add one in Android Settings.",
                                "NO_ACCOUNT"
                            );
                            return;
                        }
                        String msg = e.getErrorMessage() != null
                            ? e.getErrorMessage().toString()
                            : e.getMessage();
                        call.reject(
                            msg != null && !msg.isEmpty() ? msg : "Google Sign-In failed.",
                            e.getType()
                        );
                    }
                }
            );
        });
    }

    private void handleCredentialResponse(GetCredentialResponse response, PluginCall call) {
        try {
            Credential credential = response.getCredential();
            if (credential instanceof CustomCredential &&
                GoogleIdTokenCredential.TYPE_GOOGLE_ID_TOKEN_CREDENTIAL.equals(credential.getType())) {
                GoogleIdTokenCredential googleCred =
                    GoogleIdTokenCredential.createFrom(credential.getData());
                JSObject ret = new JSObject();
                ret.put("idToken", googleCred.getIdToken());
                ret.put("displayName", googleCred.getDisplayName());
                ret.put("email", googleCred.getId());
                if (googleCred.getProfilePictureUri() != null) {
                    ret.put("photoUrl", googleCred.getProfilePictureUri().toString());
                }
                call.resolve(ret);
            } else {
                call.reject("Unexpected credential type returned by Android.");
            }
        } catch (Exception ex) {
            call.reject("Failed to parse Google ID token: " + ex.getMessage());
        }
    }

    @PluginMethod
    public void signOut(PluginCall call) {
        Activity activity = getActivity();
        if (activity == null) {
            call.resolve();
            return;
        }
        CredentialManager credentialManager = CredentialManager.create(activity);
        credentialManager.clearCredentialStateAsync(
            new ClearCredentialStateRequest(),
            new CancellationSignal(),
            executor,
            new CredentialManagerCallback<Void, ClearCredentialException>() {
                @Override
                public void onResult(Void unused) {
                    call.resolve();
                }

                @Override
                public void onError(@NonNull ClearCredentialException e) {
                    call.resolve();
                }
            }
        );
    }
}
