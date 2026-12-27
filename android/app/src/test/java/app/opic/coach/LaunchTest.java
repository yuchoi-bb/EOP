package app.opic.coach;

import static org.junit.Assert.*;
import static org.robolectric.Shadows.shadowOf;

import android.app.AlertDialog;
import android.content.Intent;
import android.os.*;
import androidx.browser.customtabs.CustomTabsCallback;
import com.google.androidbrowserhelper.trusted.LauncherActivity;
import org.junit.*;
import org.junit.runner.RunWith;
import org.robolectric.*;
import org.robolectric.android.controller.ActivityController;
import org.robolectric.annotation.Config;
import org.robolectric.shadows.ShadowAlertDialog;

/** 앱 아이콘을 눌렀을 때 꺼지지 않고 웹앱을 여는지 확인한다. */
@RunWith(RobolectricTestRunner.class)
@Config(sdk = {30, 34, 36}, shadows = StrictPm.class)
public class LaunchTest {
    private ActivityController<MainActivity> current;

    /** 라이브러리는 살아 있는 실행 화면을 static으로 기억하므로 테스트마다 닫는다. */
    @After public void close() { if (current != null) current.destroy(); current = null; StrictPm.broken = false; }

    private void installBrowser(boolean twa) {
        ShadowPm.install(RuntimeEnvironment.getApplication(), "com.android.chrome", twa);
    }
    private ActivityController<MainActivity> open() {
        Intent i = new Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        var c = Robolectric.buildActivity(MainActivity.class, i).setup();
        shadowOf(Looper.getMainLooper()).idle();
        return current = c;
    }
    private void signal(LauncherActivity a) throws Exception {
        var m = LauncherActivity.class.getDeclaredMethod("getCustomTabsCallback");
        m.setAccessible(true);
        Bundle b = new Bundle();
        b.putString("crash_reason", "Digital asset links verification failed");
        ((CustomTabsCallback) m.invoke(a)).extraCallbackWithResult("quality_enforcement.crash", b);
        shadowOf(Looper.getMainLooper()).idle();
    }

    @Test public void opensInChrome() {
        installBrowser(true);
        StrictPm.calls = 0;
        assertNotNull(shadowOf(open().get()).getNextStartedActivity());
        assertTrue("사이트 설정 화면 등록 단계까지 가야 한다", StrictPm.calls > 0);
    }
    /** 오류 전에 웹앱이 이미 열렸으면 그대로 두고, 열리기 전이면 브라우저로 연다. 어느 쪽이든 한 번만 연다. */
    @Test public void errorAfterLaunchOpensOnce() { assertTrue(failing(true)); }
    @Test public void errorBeforeLaunchOpensBrowser() { assertFalse(failing(false)); }
    private boolean failing(boolean connects) {
        installBrowser(true);
        StrictPm.broken = true;
        shadowOf(RuntimeEnvironment.getApplication()).setBindServiceCallsOnServiceConnectedDirectly(connects);
        var a = open().get();
        assertTrue(a.isFinishing());
        Intent n = shadowOf(a).getNextStartedActivity();
        assertNotNull(n);
        assertNull("중복 실행 없음", shadowOf(a).getNextStartedActivity());
        return n.getDataString().contains("?apk=");
    }
    @Test public void customTabsBrowserGetsTheAppUrl() {
        installBrowser(false);
        Intent n = shadowOf(open().get()).getNextStartedActivity();
        assertNotNull(n);
        assertTrue(String.valueOf(n.getData()), String.valueOf(n.getData()).contains("/EOP/?apk="));
    }
    /** 1.1이 꺼진 경로: 라이브러리 기본 콜백은 Chrome의 신호를 받으면 앱을 종료한다. */
    @Test public void libraryDefaultCrashes() {
        var a = Robolectric.buildActivity(LauncherActivity.class).get();
        assertThrows(RuntimeException.class, () -> signal(a));
    }
    @Test public void survivesChromeQualitySignal() throws Exception {
        installBrowser(true);
        signal(open().get());
    }
    @Test public void showsReasonAfterCrashOnce() {
        installBrowser(false);
        var p = RuntimeEnvironment.getApplication().getSharedPreferences(MainActivity.PREFS, 0);
        p.edit().putString(MainActivity.KEY, "java.lang.Boom").commit();
        var a = open().get();
        assertNull(shadowOf(a).getNextStartedActivity());
        var d = ShadowAlertDialog.getLatestAlertDialog();
        assertTrue(shadowOf(d).getMessage().toString().contains("Boom"));
        assertNull(p.getString(MainActivity.KEY, null));
        d.getButton(AlertDialog.BUTTON_POSITIVE).performClick();
        shadowOf(Looper.getMainLooper()).idle();
        assertNotNull(shadowOf(a).getNextStartedActivity());
    }
}
