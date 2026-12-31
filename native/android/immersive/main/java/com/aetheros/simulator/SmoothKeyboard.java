package com.aetheros.simulator;

import android.app.Activity;
import android.util.Log;
import android.view.View;
import android.view.Window;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsAnimationCompat;
import androidx.core.view.WindowInsetsCompat;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.PluginHandle;
import java.lang.reflect.Method;
import java.util.List;

/**
 * Resizes the WebView frame by frame along with the keyboard animation (Android 11+;
 * older versions resize in one step). It replaces the Keyboard plugin's animation
 * callback, because that one stops the dispatch to child views, and forwards the
 * same four events to the plugin so the web code keeps receiving them.
 */
final class SmoothKeyboard {
    private static final String TAG = "SmoothKeyboard";
    private static boolean animating;

    private SmoothKeyboard() {}

    static void install(Activity activity) {
        Window window = activity.getWindow();
        View decor = window.getDecorView();
        View content = decor.findViewById(android.R.id.content);
        // The system must not resize the window on its own; we do it with padding.
        WindowCompat.setDecorFitsSystemWindows(window, false);
        animating = false;

        ViewCompat.setOnApplyWindowInsetsListener(content, (view, insets) -> {
            if (!animating) pad(view, insets);
            return insets;
        });
        ViewCompat.setWindowInsetsAnimationCallback(decor,
            new WindowInsetsAnimationCompat.Callback(WindowInsetsAnimationCompat.Callback.DISPATCH_MODE_STOP) {
                @Override
                public void onPrepare(WindowInsetsAnimationCompat animation) {
                    if (isKeyboard(animation)) animating = true;
                }

                @Override
                public WindowInsetsAnimationCompat.BoundsCompat onStart(
                        WindowInsetsAnimationCompat animation, WindowInsetsAnimationCompat.BoundsCompat bounds) {
                    if (isKeyboard(animation)) notifyPlugin(activity, decor, "Will");
                    return bounds;
                }

                @Override
                public WindowInsetsCompat onProgress(WindowInsetsCompat insets, List<WindowInsetsAnimationCompat> running) {
                    if (animating) pad(content, insets);
                    return insets;
                }

                @Override
                public void onEnd(WindowInsetsAnimationCompat animation) {
                    if (!isKeyboard(animation)) return;
                    animating = false;
                    WindowInsetsCompat insets = ViewCompat.getRootWindowInsets(decor);
                    if (insets != null) pad(content, insets);
                    notifyPlugin(activity, decor, "Did");
                }
            });
        ViewCompat.requestApplyInsets(content);
    }

    private static boolean isKeyboard(WindowInsetsAnimationCompat animation) {
        return (animation.getTypeMask() & WindowInsetsCompat.Type.ime()) != 0;
    }

    private static void pad(View view, WindowInsetsCompat insets) {
        int bottom = insets.getInsets(WindowInsetsCompat.Type.ime()).bottom;
        if (view.getPaddingBottom() != bottom) view.setPadding(0, 0, 0, bottom);
    }

    private static void notifyPlugin(Activity activity, View decor, String phase) {
        WindowInsetsCompat insets = ViewCompat.getRootWindowInsets(decor);
        if (insets == null) return;
        boolean shown = insets.isVisible(WindowInsetsCompat.Type.ime());
        int height = Math.round(insets.getInsets(WindowInsetsCompat.Type.ime()).bottom
                / activity.getResources().getDisplayMetrics().density);
        try {
            PluginHandle handle = ((BridgeActivity) activity).getBridge().getPlugin("Keyboard");
            Method method = handle.getInstance().getClass().getDeclaredMethod("onKeyboardEvent", String.class, int.class);
            method.setAccessible(true);
            method.invoke(handle.getInstance(), "keyboard" + phase + (shown ? "Show" : "Hide"), shown ? height : 0);
        } catch (Exception error) {
            Log.w(TAG, "Could not forward keyboard event to the Keyboard plugin", error);
        }
    }
}
