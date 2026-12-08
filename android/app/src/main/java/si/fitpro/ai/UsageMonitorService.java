package si.fitpro.ai;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.app.usage.UsageEvents;
import android.app.usage.UsageStatsManager;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.graphics.PixelFormat;
import android.os.Build;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.provider.Settings;
import android.view.View;
import android.view.WindowManager;

/**
 * Blokada brez storitve dostopnosti: vsako sekundo preveri aplikacijo v ospredju
 * (»Dostop do podatkov o uporabi«) in čeznjo pokaže zaklepni zaslon (»Prikaz čez druge aplikacije«).
 */
public class UsageMonitorService extends Service {
    private static final String CHANNEL = "fitpro_blocker";
    private static final int NOTIF_ID = 4242;

    private final Handler handler = new Handler(Looper.getMainLooper());
    private WindowManager wm;
    private View overlay;
    private String lastFg;
    private long suppressUntil = 0;

    private final Runnable tick = new Runnable() {
        @Override
        public void run() {
            try { check(); } catch (Exception ignored) {}
            handler.postDelayed(this, 700);
        }
    };

    public static void sync(Context c) {
        Context app = c.getApplicationContext();
        Intent i = new Intent(app, UsageMonitorService.class);
        boolean run = BlockerPrefs.isEnabled(app) && Perms.usageAccess(app) && Perms.canOverlay(app) && !Perms.accessibilityEnabled(app);
        try {
            if (run) {
                if (Build.VERSION.SDK_INT >= 26) app.startForegroundService(i); else app.startService(i);
            } else {
                app.stopService(i);
            }
        } catch (Exception ignored) {}
    }

    @Override
    public void onCreate() {
        super.onCreate();
        wm = (WindowManager) getSystemService(WINDOW_SERVICE);
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        goForeground();
        handler.removeCallbacks(tick);
        handler.post(tick);
        return START_STICKY;
    }

    private void goForeground() {
        NotificationManager nm = (NotificationManager) getSystemService(NOTIFICATION_SERVICE);
        if (Build.VERSION.SDK_INT >= 26 && nm != null) {
            NotificationChannel ch = new NotificationChannel(CHANNEL, "Blokada omrežij", NotificationManager.IMPORTANCE_MIN);
            ch.setShowBadge(false);
            nm.createNotificationChannel(ch);
        }
        Intent open = new Intent(this, MainActivity.class);
        int piFlags = Build.VERSION.SDK_INT >= 23 ? PendingIntent.FLAG_IMMUTABLE : 0;
        PendingIntent pi = PendingIntent.getActivity(this, 0, open, piFlags);
        Notification.Builder b = Build.VERSION.SDK_INT >= 26 ? new Notification.Builder(this, CHANNEL) : new Notification.Builder(this);
        Notification n = b.setContentTitle("FitPro AI blokada je vklopljena")
            .setContentText("Družbena omrežja se odklenejo po pravilnem treningu 💪")
            .setSmallIcon(getApplicationInfo().icon)
            .setContentIntent(pi)
            .setOngoing(true)
            .build();
        if (Build.VERSION.SDK_INT >= 34) {
            startForeground(NOTIF_ID, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE);
        } else {
            startForeground(NOTIF_ID, n);
        }
    }

    private String foregroundPackage() {
        UsageStatsManager usm = (UsageStatsManager) getSystemService(Context.USAGE_STATS_SERVICE);
        if (usm == null) return null;
        long now = System.currentTimeMillis();
        UsageEvents ev = usm.queryEvents(now - 10000, now);
        UsageEvents.Event e = new UsageEvents.Event();
        String pkg = null;
        while (ev.hasNextEvent()) {
            ev.getNextEvent(e);
            if (e.getEventType() == UsageEvents.Event.MOVE_TO_FOREGROUND) pkg = e.getPackageName();
        }
        return pkg;
    }

    private void check() {
        if (!BlockerPrefs.isEnabled(this) || Perms.accessibilityEnabled(this)) {
            hideOverlay();
            stopSelf();
            return;
        }
        String fg = foregroundPackage();
        if (fg != null) lastFg = fg;
        if (System.currentTimeMillis() < suppressUntil) return;
        if (lastFg != null && !lastFg.equals(getPackageName()) && BlockerPrefs.shouldBlock(this, lastFg)) showOverlay(lastFg);
        else hideOverlay();
    }

    private void showOverlay(String pkg) {
        if (overlay != null) return;
        if (!Perms.canOverlay(this)) return;
        overlay = BlockUi.build(this, pkg, () -> {
            leave();
            Intent i = new Intent(this, MainActivity.class);
            i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
            startActivity(i);
        }, () -> {
            leave();
            Intent h = new Intent(Intent.ACTION_MAIN);
            h.addCategory(Intent.CATEGORY_HOME);
            h.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            startActivity(h);
        });
        int type = Build.VERSION.SDK_INT >= 26 ? WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY : WindowManager.LayoutParams.TYPE_PHONE;
        WindowManager.LayoutParams lp = new WindowManager.LayoutParams(
            WindowManager.LayoutParams.MATCH_PARENT, WindowManager.LayoutParams.MATCH_PARENT, type,
            WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN | WindowManager.LayoutParams.FLAG_FULLSCREEN,
            PixelFormat.OPAQUE);
        try { wm.addView(overlay, lp); } catch (Exception e) { overlay = null; }
    }

    private void leave() {
        hideOverlay();
        lastFg = null;
        suppressUntil = System.currentTimeMillis() + 2000;
    }

    private void hideOverlay() {
        if (overlay != null) {
            try { wm.removeView(overlay); } catch (Exception ignored) {}
            overlay = null;
        }
    }

    @Override
    public void onDestroy() {
        handler.removeCallbacks(tick);
        hideOverlay();
        super.onDestroy();
    }

    @Override
    public IBinder onBind(Intent intent) { return null; }
}
