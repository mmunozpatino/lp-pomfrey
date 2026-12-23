package ar.lp.pomfrey;

import android.app.Activity;
import android.os.Bundle;
import android.widget.ScrollView;
import android.widget.TextView;

/** Qué hace la app con los datos de salud. La abre Health Connect desde su pantalla de permisos (es obligatoria). */
public class PrivacyActivity extends Activity {
    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        setTitle(R.string.privacy_title);
        int space = Math.round(24 * getResources().getDisplayMetrics().density);
        TextView text = new TextView(this);
        text.setText(R.string.privacy_text);
        text.setTextSize(17);
        text.setLineSpacing(0, 1.3f);
        text.setPadding(space, space, space, space);
        text.setTextColor(0xFFF4F4F8);
        ScrollView scroll = new ScrollView(this);
        scroll.setBackgroundColor(0xFF08090D);
        scroll.setFitsSystemWindows(true);
        scroll.addView(text);
        setContentView(scroll);
    }
}
