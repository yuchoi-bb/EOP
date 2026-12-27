package app.opic.coach;

import android.app.AlertDialog;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.util.Log;
import android.widget.Toast;
import androidx.browser.customtabs.CustomTabsCallback;
import com.google.androidbrowserhelper.trusted.LauncherActivity;
import com.google.androidbrowserhelper.trusted.TwaLauncher;

/** 웹앱을 Chrome 전체 화면으로 연다. */
public class MainActivity extends LauncherActivity {
    static final String PREFS = "crash", KEY = "trace";
    private String crash;
    private TwaLauncher launcher;

    @Override protected void onCreate(Bundle state) {
        var prefs = getSharedPreferences(PREFS, MODE_PRIVATE);
        crash = prefs.getString(KEY, null);
        var next = Thread.getDefaultUncaughtExceptionHandler();
        if (!(next instanceof Saver)) Thread.setDefaultUncaughtExceptionHandler(new Saver(getApplicationContext(), next));
        super.onCreate(state);
        if (crash != null && !isFinishing()) {
            prefs.edit().remove(KEY).commit();
            showCrash();
        }
    }

    /** 지난번에 꺼졌으면 바로 열지 않고 원인부터 보여 준다. */
    @Override protected boolean shouldLaunchImmediately() { return crash == null; }

    /**
     * 기본 콜백(QualityEnforcer)은 도메인 인증 실패, 404, 오프라인을 Chrome이 알리면 앱을 일부러 종료한다.
     * 인증이 안 돼도 주소창이 보일 뿐 쓸 수 있으므로 종료하지 않는다.
     */
    @Override protected CustomTabsCallback getCustomTabsCallback() {
        return new CustomTabsCallback() {
            @Override public Bundle extraCallbackWithResult(String name, Bundle args) {
                Log.w("OPIc", name + " " + (args == null ? "" : args.getString("crash_reason")));
                return Bundle.EMPTY;
            }
        };
    }

    /** 전체 화면으로 여는 데 실패하면 앱을 끄지 않고 브라우저로 연다. */
    @Override protected void launchTwa() {
        try {
            super.launchTwa();
        } catch (RuntimeException e) {
            Log.e("OPIc", "전체 화면 실행 실패", e);
            if (isFinishing()) return; // 웹앱은 이미 열렸다
            if (launcher != null) launcher.destroy(); // 앞선 요청이 뒤늦게 열려 두 번 뜨지 않게
            openBrowser();
        }
    }

    @Override protected TwaLauncher createTwaLauncher() { return launcher = super.createTwaLauncher(); }

    private void openBrowser() {
        Intent i = new Intent(Intent.ACTION_VIEW, Uri.parse(getString(R.string.app_url))).addCategory(Intent.CATEGORY_BROWSABLE);
        try {
            startActivity(new Intent(i).setPackage("com.android.chrome"));
        } catch (ActivityNotFoundException noChrome) {
            try { startActivity(i); } catch (ActivityNotFoundException e) { Toast.makeText(this, "Chrome을 설치한 뒤 다시 열어 주세요.", Toast.LENGTH_LONG).show(); }
        }
        finish();
    }

    private void showCrash() {
        String info = "Android " + Build.VERSION.RELEASE + " · " + Build.MANUFACTURER + " " + Build.MODEL + "\n" + crash;
        new AlertDialog.Builder(this, android.R.style.Theme_DeviceDefault_Light_Dialog_Alert)
            .setTitle("지난번에 앱이 꺼졌어요")
            .setMessage(info)
            .setPositiveButton("다시 열기", (d, w) -> launchTwa())
            .setNegativeButton("브라우저로 열기", (d, w) -> {
                openBrowser();
            })
            .setNeutralButton("오류 내용 보내기", (d, w) -> {
                startActivity(Intent.createChooser(new Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, info), null));
                finish();
            })
            .setOnCancelListener((d) -> finish())
            .show();
    }

    /** 오류 내용을 이 기기에만 저장한다. 사용자가 직접 보내지 않는 한 밖으로 나가지 않는다. */
    private record Saver(android.content.Context ctx, Thread.UncaughtExceptionHandler next) implements Thread.UncaughtExceptionHandler {
        @Override public void uncaughtException(Thread t, Throwable e) {
            Throwable root = e;
            while (root.getCause() != null && root.getCause() != root) root = root.getCause();
            String s = Log.getStackTraceString(root); // 바깥쪽 오류는 안드로이드 내부 줄뿐이라 진짜 원인만 남긴다
            ctx.getSharedPreferences(PREFS, MODE_PRIVATE).edit().putString(KEY, s.substring(0, Math.min(1500, s.length()))).commit();
            if (next != null) next.uncaughtException(t, e);
        }
    }
}
