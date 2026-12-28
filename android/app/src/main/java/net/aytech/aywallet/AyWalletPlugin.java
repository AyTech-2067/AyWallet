package net.aytech.aywallet;

import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Context;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.os.PersistableBundle;
import android.os.SystemClock;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import android.util.Base64;
import android.view.WindowManager;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.security.KeyStore;
import javax.crypto.KeyGenerator;
import javax.crypto.Mac;
import javax.crypto.SecretKey;

/**
 * Gerätefunktionen für den Tresor (deviceMac, wipe, brightness wie in AySafe).
 *
 * deviceMac: HMAC-SHA256 mit einem Schlüssel aus dem Android Keystore (Hardware, nicht exportierbar). Ohne dieses
 *            Gerät lässt sich die PIN aus kopierten App-Dateien nicht durchprobieren.
 * clipCopy:  Geheimes kopieren, als vertraulich markiert, und nach ms wieder leeren.
 */
@CapacitorPlugin(name = "AyWallet")
public class AyWalletPlugin extends Plugin {

    private static final String KS = "AndroidKeyStore";
    private static final String DEV_KEY = "aywallet_device_hmac_v1";
    private final Handler main = new Handler(Looper.getMainLooper());
    private Runnable clear;

    private static KeyStore ks() throws Exception {
        KeyStore k = KeyStore.getInstance(KS);
        k.load(null);
        return k;
    }

    private static SecretKey deviceKey() throws Exception {
        KeyStore k = ks();
        if (k.containsAlias(DEV_KEY)) return (SecretKey) k.getKey(DEV_KEY, null);
        try {
            return genHmac(true);
        } catch (Exception strongBoxFehlt) {
            return genHmac(false);
        }
    }

    private static SecretKey genHmac(boolean strongBox) throws Exception {
        KeyGenParameterSpec.Builder b = new KeyGenParameterSpec.Builder(DEV_KEY, KeyProperties.PURPOSE_SIGN);
        if (strongBox && Build.VERSION.SDK_INT >= 28) b.setIsStrongBoxBacked(true);
        KeyGenerator g = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_HMAC_SHA256, KS);
        g.init(b.build());
        return g.generateKey();
    }

    @PluginMethod
    public void deviceMac(PluginCall call) {
        String data = call.getString("data");
        if (data == null) { call.reject("data fehlt"); return; }
        try {
            Mac m = Mac.getInstance("HmacSHA256");
            m.init(deviceKey());
            JSObject r = new JSObject();
            r.put("mac", Base64.encodeToString(m.doFinal(Base64.decode(data, Base64.NO_WRAP)), Base64.NO_WRAP));
            call.resolve(r);
        } catch (Exception e) {
            call.reject("Geräteschlüssel nicht verfügbar: " + e.getMessage());
        }
    }

    @PluginMethod
    public void wipe(PluginCall call) {
        try {
            ks().deleteEntry(DEV_KEY);
            call.resolve();
        } catch (Exception e) {
            call.reject("Geräteschlüssel nicht gelöscht: " + e.getMessage());
        }
    }

    @PluginMethod
    public void brightness(PluginCall call) {
        float v = call.getFloat("level", -1f);
        getActivity().runOnUiThread(() -> {
            WindowManager.LayoutParams lp = getActivity().getWindow().getAttributes();
            lp.screenBrightness = v < 0 ? WindowManager.LayoutParams.BRIGHTNESS_OVERRIDE_NONE : Math.min(1f, v);
            getActivity().getWindow().setAttributes(lp);
            call.resolve();
        });
    }

    @PluginMethod
    public void clipCopy(PluginCall call) {
        String text = call.getString("text", "");
        long ms = call.getInt("ms", 30000);
        main.post(() -> {
            try {
                ClipboardManager cm = (ClipboardManager) getContext().getSystemService(Context.CLIPBOARD_SERVICE);
                ClipData c = ClipData.newPlainText("AyWallet", text);
                PersistableBundle x = new PersistableBundle();
                x.putBoolean("android.content.extra.IS_SENSITIVE", true); // ClipDescription.EXTRA_IS_SENSITIVE ab API 33
                c.getDescription().setExtras(x);
                cm.setPrimaryClip(c);
                if (clear != null) main.removeCallbacks(clear);
                long due = SystemClock.elapsedRealtime() + ms;
                clear = new Runnable() {
                    @Override
                    public void run() {
                        try {
                            if (getActivity().hasWindowFocus()) {
                                // Lesen erlaubt: nur leeren, wenn dort noch genau dieser Text liegt
                                ClipData now = cm.getPrimaryClip();
                                if (now != null && now.getItemCount() > 0 && text.contentEquals(now.getItemAt(0).coerceToText(getContext()))) empty(cm);
                            } else if (SystemClock.elapsedRealtime() - due < 5000) {
                                // Im Hintergrund darf die App nicht lesen: pünktlich immer leeren
                                empty(cm);
                            } else {
                                // Android hatte die App angehalten: bis zur Rückkehr warten, sonst träfe es fremde Kopien
                                main.postDelayed(this, 1000);
                                return;
                            }
                        } catch (Exception ignored) { }
                        clear = null;
                    }
                };
                main.postDelayed(clear, ms);
                call.resolve();
            } catch (Exception e) {
                call.reject("Kopieren nicht möglich");
            }
        });
    }

    private static void empty(ClipboardManager cm) {
        if (Build.VERSION.SDK_INT >= 28) cm.clearPrimaryClip();
        else cm.setPrimaryClip(ClipData.newPlainText("", ""));
    }
}
