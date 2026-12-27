package app.opic.coach;

import android.content.*;
import android.content.pm.*;
import android.net.Uri;
import org.robolectric.Shadows;

final class ShadowPm {
    static void install(Context ctx, String pkg, boolean twa) {
        var pm = Shadows.shadowOf(ctx.getPackageManager());
        PackageInfo p = new PackageInfo();
        p.packageName = pkg; p.versionCode = 700000000; p.versionName = "140";
        p.applicationInfo = new ApplicationInfo(); p.applicationInfo.packageName = pkg; p.applicationInfo.enabled = true;
        pm.installPackage(p);
        ComponentName a = new ComponentName(pkg, pkg + ".Main"), s = new ComponentName(pkg, pkg + ".Tabs");
        pm.addActivityIfNotPresent(a); pm.addServiceIfNotPresent(s);
        IntentFilter v = new IntentFilter(Intent.ACTION_VIEW);
        v.addCategory(Intent.CATEGORY_BROWSABLE); v.addCategory(Intent.CATEGORY_DEFAULT); v.addDataScheme("https"); v.addDataScheme("http");
        IntentFilter t = new IntentFilter("android.support.customtabs.action.CustomTabsService");
        if (twa) {
            t.addCategory("androidx.browser.trusted.category.TrustedWebActivities");
            t.addCategory("androidx.browser.trusted.category.LaunchSiteSettings");
        }
        pm.addIntentFilterForActivity(a, v); pm.addIntentFilterForService(s, t);
    }
}
