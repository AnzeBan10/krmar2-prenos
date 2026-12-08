package si.fitpro.ai;

import android.content.Context;
import android.content.pm.ApplicationInfo;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.TextView;

/** Zaklepni zaslon (uporablja ga BlockActivity in prekrivni sloj UsageMonitorService). */
public final class BlockUi {
    private BlockUi() {}

    private static int dp(Context c, float v) {
        return (int) TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_DIP, v, c.getResources().getDisplayMetrics());
    }

    public static String label(Context c, String pkg) {
        if (pkg == null) return "Ta aplikacija";
        try {
            PackageManager pm = c.getPackageManager();
            ApplicationInfo ai = pm.getApplicationInfo(pkg, 0);
            return pm.getApplicationLabel(ai).toString();
        } catch (Exception e) {
            return pkg;
        }
    }

    public static View build(Context c, String pkg, Runnable onTrain, Runnable onClose) {
        LinearLayout root = new LinearLayout(c);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setGravity(Gravity.CENTER);
        root.setPadding(dp(c, 28), dp(c, 28), dp(c, 28), dp(c, 28));
        root.setBackgroundColor(Color.parseColor("#0B0D12"));
        root.setClickable(true);

        TextView icon = new TextView(c);
        icon.setText("🔒");
        icon.setTextSize(72);
        icon.setGravity(Gravity.CENTER);
        root.addView(icon);

        TextView title = new TextView(c);
        title.setText(label(c, pkg) + " je zaklenjen");
        title.setTextColor(Color.WHITE);
        title.setTextSize(26);
        title.setTypeface(Typeface.DEFAULT_BOLD);
        title.setGravity(Gravity.CENTER);
        title.setPadding(0, dp(c, 16), 0, dp(c, 8));
        root.addView(title);

        TextView msg = new TextView(c);
        msg.setText("Najprej opravi današnji trening s pravilno tehniko (preverjeno s kamero). 💪\nNa dan počitka zadostuje kratek izziv, npr. 50 sklec.");
        msg.setTextColor(Color.parseColor("#8A93A6"));
        msg.setTextSize(16);
        msg.setGravity(Gravity.CENTER);
        msg.setPadding(0, 0, 0, dp(c, 28));
        root.addView(msg);

        Button go = new Button(c);
        go.setText("▶  Začni trening");
        go.setAllCaps(false);
        go.setTextSize(18);
        go.setTypeface(Typeface.DEFAULT_BOLD);
        go.setTextColor(Color.parseColor("#0B0D12"));
        GradientDrawable bg = new GradientDrawable();
        bg.setColor(Color.parseColor("#C6FF3D"));
        bg.setCornerRadius(dp(c, 16));
        go.setBackground(bg);
        go.setLayoutParams(new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(c, 58)));
        go.setOnClickListener(v -> onTrain.run());
        root.addView(go);

        Button close = new Button(c);
        close.setText("Zapri");
        close.setAllCaps(false);
        close.setTextColor(Color.parseColor("#8A93A6"));
        close.setBackgroundColor(Color.TRANSPARENT);
        close.setOnClickListener(v -> onClose.run());
        root.addView(close);
        return root;
    }
}
