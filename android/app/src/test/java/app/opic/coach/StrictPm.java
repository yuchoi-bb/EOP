package app.opic.coach;

import android.content.ComponentName;
import android.content.pm.PackageManager;
import org.robolectric.RuntimeEnvironment;
import org.robolectric.annotation.*;
import org.robolectric.shadows.ShadowApplicationPackageManager;

/** 실제 안드로이드처럼, 등록하지 않은 화면을 켜거나 끄면 오류를 낸다. 1.0~1.2가 이 오류로 꺼졌다. */
@Implements(className = "android.app.ApplicationPackageManager", isInAndroidSdk = false)
public class StrictPm extends ShadowApplicationPackageManager {
    static int calls;
    static boolean broken;

    @Implementation protected void setComponentEnabledSetting(ComponentName c, int state, int flags) {
        if (!c.getClassName().endsWith(".ManageDataLauncherActivity")) return; // 화면을 띄우는 테스트 도구의 호출
        calls++;
        if (broken) throw new IllegalStateException("broken");
        try {
            RuntimeEnvironment.getApplication().getPackageManager().getActivityInfo(c, PackageManager.MATCH_DISABLED_COMPONENTS);
        } catch (PackageManager.NameNotFoundException e) {
            throw new IllegalArgumentException("Component class " + c.getClassName() + " does not exist in " + c.getPackageName());
        }
    }
}
