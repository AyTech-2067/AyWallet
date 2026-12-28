package net.aytech.aywallet;

import android.os.Bundle;
import android.view.View;
import android.view.WindowManager;
import android.webkit.WebView;
import androidx.activity.EdgeToEdge;
import androidx.activity.OnBackPressedCallback;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        registerPlugin(AyWalletPlugin.class);
        super.onCreate(savedInstanceState);
        // Keine Screenshots, Inhalt in "Zuletzt verwendet" verdeckt
        getWindow().setFlags(WindowManager.LayoutParams.FLAG_SECURE, WindowManager.LayoutParams.FLAG_SECURE);
        // Kein Autofill-Dienst soll Karten- oder Ausweisdaten zum Speichern anbieten
        getWindow().getDecorView().setImportantForAutofill(View.IMPORTANT_FOR_AUTOFILL_NO_EXCLUDE_DESCENDANTS);
        EdgeToEdge.enable(this);
        // Zurueck-Taste: eine Seite zurueck, auf der Startseite in den Hintergrund
        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                WebView w = getBridge().getWebView();
                if (w.canGoBack()) w.goBack(); else moveTaskToBack(true);
            }
        });
    }
}
