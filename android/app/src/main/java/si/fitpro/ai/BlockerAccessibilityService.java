package si.fitpro.ai;

import android.accessibilityservice.AccessibilityService;
import android.content.Intent;
import android.view.accessibility.AccessibilityEvent;

/**
 * Zazna, katera aplikacija je v ospredju. Če je na seznamu blokiranih in uporabnik
 * še ni opravil treninga, ga vrne na začetni zaslon in prikaže zaklepni zaslon FitPro AI.
 * Ne bere vsebine zaslona.
 */
public class BlockerAccessibilityService extends AccessibilityService {
    private long lastBlock = 0;
    private String lastPkg = null;

    @Override
    public void onAccessibilityEvent(AccessibilityEvent event) {
        if (event == null || event.getEventType() != AccessibilityEvent.TYPE_WINDOW_STATE_CHANGED) return;
        CharSequence cs = event.getPackageName();
        if (cs == null) return;
        String pkg = cs.toString();
        if (pkg.equals(getPackageName())) return;
        if (!BlockerPrefs.shouldBlock(this, pkg)) return;
        long now = System.currentTimeMillis();
        if (pkg.equals(lastPkg) && now - lastBlock < 800) return;
        lastPkg = pkg;
        lastBlock = now;
        performGlobalAction(GLOBAL_ACTION_HOME);
        Intent i = new Intent(this, BlockActivity.class);
        i.putExtra(BlockActivity.EXTRA_PKG, pkg);
        i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_NO_ANIMATION);
        try {
            startActivity(i);
        } catch (Exception ignored) {
            // če zagon ni dovoljen, je vrnitev na začetni zaslon dovolj
        }
    }

    @Override
    public void onInterrupt() {}
}
