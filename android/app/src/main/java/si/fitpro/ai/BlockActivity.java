package si.fitpro.ai;

import android.app.Activity;
import android.content.Intent;
import android.content.pm.ApplicationInfo;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.os.Bundle;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.ViewGroup;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.TextView;

/** Zaklepni zaslon, ki se prikaže ob odprtju blokirane aplikacije. */
public class BlockActivity extends Activity {
    public static final String EXTRA_PKG = "pkg";

    private int dp(float v) {
        return (int) TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_DIP, v, getResources().getDisplayMetrics());
    }

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        String pkg = getIntent().getStringExtra(EXTRA_PKG);
        String label = pkg == null ? "Ta aplikacija" : pkg;
        try {
            PackageManager pm = getPackageManager();
            ApplicationInfo ai = pm.getApplicationInfo(pkg, 0);
            label = pm.getApplicationLabel(ai).toString();
        } catch (Exception ignored) {}

        LinearLayout root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setGravity(Gravity.CENTER);
        root.setPadding(dp(28), dp(28), dp(28), dp(28));
        root.setBackgroundColor(Color.parseColor("#0B0D12"));

        TextView icon = new TextView(this);
        icon.setText("🔒");
        icon.setTextSize(72);
        icon.setGravity(Gravity.CENTER);
        root.addView(icon);

        TextView title = new TextView(this);
        title.setText(label + " je zaklenjen");
        title.setTextColor(Color.WHITE);
        title.setTextSize(26);
        title.setTypeface(Typeface.DEFAULT_BOLD);
        title.setGravity(Gravity.CENTER);
        title.setPadding(0, dp(16), 0, dp(8));
        root.addView(title);

        TextView msg = new TextView(this);
        msg.setText("Najprej opravi trening s pravilno tehniko (preverjeno s kamero). 💪\nPotem se družbena omrežja odklenejo.");
        msg.setTextColor(Color.parseColor("#8A93A6"));
        msg.setTextSize(16);
        msg.setGravity(Gravity.CENTER);
        msg.setPadding(0, 0, 0, dp(28));
        root.addView(msg);

        Button go = new Button(this);
        go.setText("▶  Začni trening");
        go.setAllCaps(false);
        go.setTextSize(18);
        go.setTypeface(Typeface.DEFAULT_BOLD);
        go.setTextColor(Color.parseColor("#0B0D12"));
        GradientDrawable bg = new GradientDrawable();
        bg.setColor(Color.parseColor("#C6FF3D"));
        bg.setCornerRadius(dp(16));
        go.setBackground(bg);
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(58));
        go.setLayoutParams(lp);
        go.setOnClickListener(v -> {
            Intent i = new Intent(this, MainActivity.class);
            i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
            startActivity(i);
            finish();
        });
        root.addView(go);

        Button back = new Button(this);
        back.setText("Zapri");
        back.setAllCaps(false);
        back.setTextColor(Color.parseColor("#8A93A6"));
        back.setBackgroundColor(Color.TRANSPARENT);
        back.setOnClickListener(v -> goHome());
        root.addView(back);

        setContentView(root);
    }

    private void goHome() {
        Intent h = new Intent(Intent.ACTION_MAIN);
        h.addCategory(Intent.CATEGORY_HOME);
        h.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        startActivity(h);
        finish();
    }

    @Override
    public void onBackPressed() {
        goHome();
    }
}
