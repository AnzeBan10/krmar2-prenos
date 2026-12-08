package si.fitpro.ai;

import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.content.pm.ResolveInfo;
import android.content.pm.ServiceInfo;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.drawable.Drawable;
import android.net.Uri;
import android.provider.Settings;
import android.speech.tts.TextToSpeech;
import android.text.TextUtils;
import android.util.Base64;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.ByteArrayOutputStream;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import org.json.JSONArray;

@CapacitorPlugin(name = "AppBlocker")
public class AppBlockerPlugin extends Plugin {
    private TextToSpeech tts;
    private boolean ttsReady = false;
    private String ttsLang = "sl";

    @Override
    public void load() {
        try {
            tts = new TextToSpeech(getContext(), status -> {
                if (status == TextToSpeech.SUCCESS) {
                    int r = tts.setLanguage(new Locale("sl", "SI"));
                    if (r == TextToSpeech.LANG_MISSING_DATA || r == TextToSpeech.LANG_NOT_SUPPORTED) {
                        r = tts.setLanguage(new Locale("hr", "HR"));
                        if (r == TextToSpeech.LANG_MISSING_DATA || r == TextToSpeech.LANG_NOT_SUPPORTED) tts.setLanguage(Locale.getDefault());
                    }
                    ttsReady = true;
                }
            });
        } catch (Exception ignored) {}
    }

    @Override
    protected void handleOnDestroy() {
        if (tts != null) tts.shutdown();
    }

    private boolean accessibilityEnabled() {
        return Perms.accessibilityEnabled(getContext());
    }

    private boolean serviceDeclared() {
        try {
            Context c = getContext();
            PackageInfo pi = c.getPackageManager().getPackageInfo(c.getPackageName(), PackageManager.GET_SERVICES);
            if (pi.services != null) {
                for (ServiceInfo si : pi.services) {
                    if (si.name != null && si.name.endsWith("BlockerAccessibilityService")) return true;
                }
            }
        } catch (Exception ignored) {}
        return false;
    }

    @PluginMethod
    public void isAccessibilityEnabled(PluginCall call) {
        JSObject r = new JSObject();
        r.put("enabled", accessibilityEnabled());
        r.put("available", serviceDeclared());
        r.put("usage", Perms.usageAccess(getContext()));
        r.put("overlay", Perms.canOverlay(getContext()));
        call.resolve(r);
    }

    @PluginMethod
    public void openAccessibilitySettings(PluginCall call) {
        Intent i = new Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS);
        i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        getContext().startActivity(i);
        call.resolve();
    }

    private void openSettings(PluginCall call, Intent i) {
        i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        try {
            getContext().startActivity(i);
        } catch (Exception e) {
            Intent f = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + getContext().getPackageName()));
            f.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(f);
        }
        call.resolve();
    }

    @PluginMethod
    public void openUsageSettings(PluginCall call) {
        openSettings(call, new Intent(Settings.ACTION_USAGE_ACCESS_SETTINGS));
    }

    @PluginMethod
    public void openOverlaySettings(PluginCall call) {
        openSettings(call, new Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION, Uri.parse("package:" + getContext().getPackageName())));
    }

    @PluginMethod
    public void openAppSettings(PluginCall call) {
        openSettings(call, new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + getContext().getPackageName())));
    }

    @PluginMethod
    public void getInstalledApps(PluginCall call) {
        new Thread(() -> {
            try {
                PackageManager pm = getContext().getPackageManager();
                Intent main = new Intent(Intent.ACTION_MAIN);
                main.addCategory(Intent.CATEGORY_LAUNCHER);
                List<ResolveInfo> list = pm.queryIntentActivities(main, 0);
                JSArray apps = new JSArray();
                Set<String> seen = new HashSet<>();
                String self = getContext().getPackageName();
                for (ResolveInfo ri : list) {
                    String pkg = ri.activityInfo.packageName;
                    if (pkg.equals(self) || !seen.add(pkg)) continue;
                    JSObject o = new JSObject();
                    o.put("packageName", pkg);
                    o.put("label", ri.loadLabel(pm).toString());
                    try { o.put("icon", iconB64(ri.loadIcon(pm))); } catch (Exception ignored) {}
                    apps.put(o);
                }
                JSObject r = new JSObject();
                r.put("apps", apps);
                call.resolve(r);
            } catch (Exception e) {
                call.reject("Napaka pri branju aplikacij: " + e.getMessage());
            }
        }).start();
    }

    private String iconB64(Drawable d) {
        int s = 72;
        Bitmap b = Bitmap.createBitmap(s, s, Bitmap.Config.ARGB_8888);
        Canvas c = new Canvas(b);
        d.setBounds(0, 0, s, s);
        d.draw(c);
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        b.compress(Bitmap.CompressFormat.PNG, 90, out);
        return Base64.encodeToString(out.toByteArray(), Base64.NO_WRAP);
    }

    @PluginMethod
    public void configure(PluginCall call) {
        JSObject data = call.getData();
        boolean enabled = data.optBoolean("enabled", false);
        long until = data.optLong("unlockedUntil", 0L);
        Set<String> pk = new HashSet<>();
        JSONArray arr = data.optJSONArray("packages");
        if (arr != null) {
            for (int i = 0; i < arr.length(); i++) {
                String p = arr.optString(i, null);
                if (p != null && !p.isEmpty()) pk.add(p);
            }
        }
        BlockerPrefs.save(getContext(), enabled, pk, until);
        UsageMonitorService.sync(getContext());
        call.resolve();
    }

    @PluginMethod
    public void getStatus(PluginCall call) {
        Context c = getContext();
        JSObject r = new JSObject();
        r.put("enabled", BlockerPrefs.isEnabled(c));
        r.put("accessibility", accessibilityEnabled());
        r.put("unlockedUntil", BlockerPrefs.unlockedUntil(c));
        JSArray pk = new JSArray();
        for (String p : BlockerPrefs.packages(c)) pk.put(p);
        r.put("packages", pk);
        call.resolve(r);
    }

    @PluginMethod
    public void speak(PluginCall call) {
        String text = call.getString("text", "");
        String lang = call.getString("lang", "sl");
        if (tts != null && ttsReady && lang != null && !lang.equals(ttsLang)) {
            ttsLang = lang;
            if ("en".equals(lang)) tts.setLanguage(Locale.US);
            else {
                int r = tts.setLanguage(new Locale("sl", "SI"));
                if (r == TextToSpeech.LANG_MISSING_DATA || r == TextToSpeech.LANG_NOT_SUPPORTED) tts.setLanguage(new Locale("hr", "HR"));
            }
        }
        if (tts != null && ttsReady && text != null && !text.isEmpty()) {
            tts.speak(text, TextToSpeech.QUEUE_FLUSH, null, "fitpro");
        }
        call.resolve();
    }
}
