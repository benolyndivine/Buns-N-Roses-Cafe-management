package com.divine.bunsnroses;

import android.app.Activity;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.google.android.gms.common.api.ApiException;
import com.google.android.gms.games.GamesSignInClient;
import com.google.android.gms.games.PlayGames;
import com.google.android.gms.games.PlayersClient;
import com.google.android.gms.games.SnapshotsClient;
import com.google.android.gms.games.snapshot.Snapshot;
import com.google.android.gms.games.snapshot.SnapshotMetadataChange;
import java.io.IOException;
import java.nio.charset.StandardCharsets;

@CapacitorPlugin(name = "PlayGames")
public class PlayGamesPlugin extends Plugin {
    private static final String SNAPSHOT_NAME = "buns_n_roses_save_v1";

    private void resolveSignedInPlayer(Activity activity, PluginCall call) {
        JSObject ret = new JSObject();
        ret.put("signedIn", true);
        PlayersClient players = PlayGames.getPlayersClient(activity);
        players.getCurrentPlayer().addOnCompleteListener(pt -> {
            if (pt.isSuccessful() && pt.getResult() != null) {
                ret.put("playerName", pt.getResult().getDisplayName());
                ret.put("playerId", pt.getResult().getPlayerId());
            }
            call.resolve(ret);
        });
    }

    private void attachErrorDetails(JSObject ret, Exception ex) {
        if (ex == null) return;
        if (ex instanceof ApiException) {
            int code = ((ApiException) ex).getStatusCode();
            ret.put("errorCode", code);
            ret.put("errorMessage", ex.getMessage());
        } else {
            ret.put("errorMessage", ex.getMessage());
        }
    }

    @PluginMethod
    public void isSignedIn(PluginCall call) {
        Activity activity = getActivity();
        if (activity == null) {
            call.reject("Activity unavailable");
            return;
        }
        GamesSignInClient signInClient = PlayGames.getGamesSignInClient(activity);
        signInClient.isAuthenticated().addOnCompleteListener(task -> {
            if (task.isSuccessful() && task.getResult() != null && task.getResult().isAuthenticated()) {
                resolveSignedInPlayer(activity, call);
            } else {
                JSObject ret = new JSObject();
                ret.put("signedIn", false);
                attachErrorDetails(ret, task.getException());
                call.resolve(ret);
            }
        });
    }

    @PluginMethod
    public void signIn(PluginCall call) {
        Activity activity = getActivity();
        if (activity == null) {
            call.reject("Activity unavailable");
            return;
        }
        GamesSignInClient signInClient = PlayGames.getGamesSignInClient(activity);
        signInClient.isAuthenticated().addOnCompleteListener(authTask -> {
            if (authTask.isSuccessful() && authTask.getResult() != null && authTask.getResult().isAuthenticated()) {
                resolveSignedInPlayer(activity, call);
                return;
            }
            signInClient.signIn().addOnCompleteListener(task -> {
                if (task.isSuccessful() && task.getResult() != null && task.getResult().isAuthenticated()) {
                    resolveSignedInPlayer(activity, call);
                } else {
                    JSObject ret = new JSObject();
                    ret.put("signedIn", false);
                    attachErrorDetails(ret, task.getException());
                    call.resolve(ret);
                }
            });
        });
    }

    @PluginMethod
    public void saveGame(PluginCall call) {
        Activity activity = getActivity();
        String data = call.getString("data");
        String description = call.getString("description", "Buns N Roses Cafe Save");
        if (activity == null || data == null) {
            call.reject("Missing activity or save data");
            return;
        }

        SnapshotsClient snapshotsClient = PlayGames.getSnapshotsClient(activity);
        snapshotsClient.open(
            SNAPSHOT_NAME,
            true,
            SnapshotsClient.RESOLUTION_POLICY_MOST_RECENTLY_MODIFIED
        ).addOnCompleteListener(task -> {
            if (!task.isSuccessful() || task.getResult() == null || task.getResult().getData() == null) {
                Exception ex = task.getException();
                String codeInfo = ex instanceof ApiException ? " (code " + ((ApiException) ex).getStatusCode() + ")" : "";
                call.reject("Failed to open Play Games snapshot" + codeInfo + (ex != null ? ": " + ex.getMessage() : ""));
                return;
            }
            Snapshot snapshot = task.getResult().getData();
            byte[] bytes = data.getBytes(StandardCharsets.UTF_8);
            snapshot.getSnapshotContents().writeBytes(bytes);

            SnapshotMetadataChange metadataChange = new SnapshotMetadataChange.Builder()
                .setDescription(description)
                .build();

            snapshotsClient.commitAndClose(snapshot, metadataChange)
                .addOnCompleteListener(commitTask -> {
                    if (commitTask.isSuccessful()) {
                        JSObject ret = new JSObject();
                        ret.put("ok", true);
                        call.resolve(ret);
                    } else {
                        Exception ex = commitTask.getException();
                        call.reject("Failed to commit Play Games snapshot" + (ex != null ? ": " + ex.getMessage() : ""));
                    }
                });
        });
    }

    @PluginMethod
    public void loadGame(PluginCall call) {
        Activity activity = getActivity();
        if (activity == null) {
            call.reject("Activity unavailable");
            return;
        }

        SnapshotsClient snapshotsClient = PlayGames.getSnapshotsClient(activity);
        snapshotsClient.open(
            SNAPSHOT_NAME,
            false,
            SnapshotsClient.RESOLUTION_POLICY_MOST_RECENTLY_MODIFIED
        ).addOnCompleteListener(task -> {
            if (!task.isSuccessful() || task.getResult() == null || task.getResult().getData() == null) {
                Exception ex = task.getException();
                String codeInfo = ex instanceof ApiException ? " (code " + ((ApiException) ex).getStatusCode() + ")" : "";
                call.reject("No Play Games save found yet" + codeInfo);
                return;
            }
            Snapshot snapshot = task.getResult().getData();
            try {
                byte[] bytes = snapshot.getSnapshotContents().readFully();
                String json = new String(bytes, StandardCharsets.UTF_8);
                snapshotsClient.discardAndClose(snapshot);
                JSObject ret = new JSObject();
                ret.put("data", json);
                call.resolve(ret);
            } catch (IOException e) {
                snapshotsClient.discardAndClose(snapshot);
                call.reject("Error reading Google Play Games save: " + e.getMessage());
            }
        });
    }
}
