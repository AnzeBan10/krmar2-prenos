package si.fitpro.ai;

import android.content.Context;
import android.content.SharedPreferences;
import java.util.HashSet;
import java.util.Set;

/** Shranjene nastavitve blokade (deljeno med aplikacijo in storitvijo dostopnosti). */
public final class BlockerPrefs {
    private static final String NAME = "fitpro_blocker";
    private static final String K_ENABLED = "enabled";
    private static final String K_PACKAGES = "packages";
    private static final String K_UNTIL = "unlockedUntil";

    private BlockerPrefs() {}

    private static SharedPreferences sp(Context c) {
        return c.getApplicationContext().getSharedPreferences(NAME, Context.MODE_PRIVATE);
    }

    public static void save(Context c, boolean enabled, Set<String> packages, long unlockedUntil) {
        sp(c).edit()
            .putBoolean(K_ENABLED, enabled)
            .putStringSet(K_PACKAGES, new HashSet<>(packages))
            .putLong(K_UNTIL, unlockedUntil)
            .apply();
    }

    public static boolean isEnabled(Context c) { return sp(c).getBoolean(K_ENABLED, false); }

    public static Set<String> packages(Context c) {
        return new HashSet<>(sp(c).getStringSet(K_PACKAGES, new HashSet<String>()));
    }

    public static long unlockedUntil(Context c) { return sp(c).getLong(K_UNTIL, 0L); }

    public static boolean shouldBlock(Context c, String pkg) {
        if (pkg == null || !isEnabled(c)) return false;
        if (System.currentTimeMillis() < unlockedUntil(c)) return false;
        return packages(c).contains(pkg);
    }
}
