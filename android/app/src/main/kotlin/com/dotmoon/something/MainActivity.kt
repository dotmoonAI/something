package com.dotmoon.something

import android.app.Activity
import android.content.ActivityNotFoundException
import android.content.Intent
import android.graphics.Color
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.view.ViewGroup.LayoutParams.MATCH_PARENT
import android.view.WindowInsets
import android.view.WindowManager
import android.view.inputmethod.InputMethodManager
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.widget.FrameLayout
import android.window.OnBackInvokedDispatcher
import org.json.JSONObject

/** Something's window: one page, from edge to edge. */
class MainActivity : Activity() {
    private var page: Page? = null
    private var picking: ValueCallback<Array<Uri>>? = null

    override fun onCreate(state: Bundle?) {
        super.onCreate(state)
        window.setDecorFitsSystemWindows(false)
        window.attributes = window.attributes.apply { layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_ALWAYS }
        if (Build.VERSION.SDK_INT >= 33) onBackInvokedDispatcher.registerOnBackInvokedCallback(OnBackInvokedDispatcher.PRIORITY_DEFAULT) { tell("back") }
        again()
        if (state == null) Something.given(intent)
    }
    override fun onNewIntent(intent: Intent) { super.onNewIntent(intent); Something.given(intent) }
    fun again() {
        page?.destroy()
        val metrics = windowManager.currentWindowMetrics; val point = resources.displayMetrics.density
        val insets = metrics.windowInsets.getInsetsIgnoringVisibility(WindowInsets.Type.systemBars() or WindowInsets.Type.displayCutout())
        val room = FrameLayout(this).apply { setBackgroundColor(Color.BLACK) }
        page = Page(this, JSONObject().put("top", insets.top / point).put("low", insets.bottom / point).put("high", metrics.bounds.height() / point)).also { room.addView(it, FrameLayout.LayoutParams(MATCH_PARENT, MATCH_PARENT)) }
        // With the keyboard open the page ends where the keyboard begins.
        room.setOnApplyWindowInsetsListener { _, now ->
            val keyboard = now.getInsets(WindowInsets.Type.ime()).bottom; val page = page
            if (page != null) { val at = page.layoutParams as FrameLayout.LayoutParams; if (at.bottomMargin != keyboard) { at.bottomMargin = keyboard; page.layoutParams = at; page.tell("typing", keyboard > 0) } }
            WindowInsets.CONSUMED
        }
        setContentView(room)
    }
    @android.annotation.SuppressLint("GestureBackNavigation") @Deprecated("Android 12 and older still ask it this way") override fun onBackPressed() = tell("back")
    override fun onResume() { super.onResume(); page?.onResume(); Something.seen(this) }
    override fun onPause() { tell("rest"); Something.seen(null); page?.onPause(); super.onPause() }
    override fun onDestroy() { page?.destroy(); page = null; Something.closed(this); super.onDestroy() }
    fun tell(event: String, value: Any? = null) { page?.tell(event, value) }
    fun keyboard() { val page = page ?: return; page.requestFocus(); getSystemService(InputMethodManager::class.java).showSoftInput(page, 0) }

    // ---- a picture or a video of yours
    fun pick(answer: ValueCallback<Array<Uri>>, wish: Intent): Boolean {
        picking?.onReceiveValue(null); picking = answer
        return try { startActivityForResult(wish, 1); true } catch (_: ActivityNotFoundException) { picking = null; false }
    }
    @Deprecated("The way without another library") override fun onActivityResult(request: Int, result: Int, data: Intent?) { picking?.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(result, data)); picking = null }
}
