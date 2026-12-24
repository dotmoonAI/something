package com.dotmoon.something

import android.annotation.SuppressLint
import android.graphics.Color
import android.net.Uri
import android.webkit.*
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.launch
import org.json.JSONArray
import org.json.JSONException
import org.json.JSONObject
import java.io.ByteArrayInputStream
import java.io.File
import java.io.IOException
import java.io.InputStream

/** The page the computer shows too, with a phone's layout. It only loads our own files, and GIFs from GIPHY. */
@SuppressLint("SetJavaScriptEnabled", "ViewConstructor")
class Page(private val window: MainActivity, facts: JSONObject) : WebView(window) {
    private val facts = facts.toString()

    inner class Native {
        /** What the page has to know before it draws anything. */
        @JavascriptInterface fun facts() = this@Page.facts
        @JavascriptInterface fun call(id: Int, name: String, args: String) {
            Something.scope.launch {
                val (worked, value) = try { true to Something.invoke(window, name, JSONObject(args)) }
                catch (e: Problem) { false to e.text }
                catch (e: CancellationException) { throw e }
                catch (_: JSONException) { false to FAILED }
                catch (_: IOException) { false to FAILED }
                catch (_: SecurityException) { false to "I’m not allowed to do that here." }
                val result = when (value) { null, is Unit -> "null"; is JSONObject, is JSONArray, is Number, is Boolean -> value.toString(); else -> JSONObject.quote(value.toString()) }
                evaluateJavascript("phoneReply($id,$worked,$result)", null)
            }
        }
    }

    init {
        setBackgroundColor(Color.BLACK)
        overScrollMode = OVER_SCROLL_NEVER
        isVerticalScrollBarEnabled = false
        isHorizontalScrollBarEnabled = false
        settings.apply { javaScriptEnabled = true; allowFileAccess = false; allowContentAccess = false; textZoom = 100; useWideViewPort = true; mediaPlaybackRequiresUserGesture = false; cacheMode = WebSettings.LOAD_DEFAULT }
        setWebContentsDebuggingEnabled(BuildConfig.DEBUG)
        addJavascriptInterface(Native(), "Native")
        webChromeClient = object : WebChromeClient() {
            override fun onShowFileChooser(view: WebView, answer: ValueCallback<Array<Uri>>, wish: FileChooserParams) = window.pick(answer, wish.createIntent())
        }
        webViewClient = object : WebViewClient() {
            override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest) = true
            override fun shouldInterceptRequest(view: WebView, request: WebResourceRequest): WebResourceResponse? {
                val path = request.url.path.orEmpty().trimStart('/'); val host = request.url.host.orEmpty()
                return if (host.endsWith(".giphy.com") && request.url.scheme == "https") null else if (host != HOME) nothing() else if (path.startsWith("${Notes.PICTURES}/")) kept(path, request.requestHeaders.entries.firstOrNull { it.key.equals("range", true) }?.value) else file(path)
            }
            override fun onRenderProcessGone(view: WebView, detail: RenderProcessGoneDetail): Boolean { window.again(); return true }
        }
        loadUrl("https://$HOME/index.html")
    }

    fun tell(event: String, value: Any? = null) = evaluateJavascript("window.phoneEvent?.('$event',${if (value is String) JSONObject.quote(value) else value ?: "null"})", null)

    private fun nothing() = WebResourceResponse("text/plain", null, 404, "Not Found", emptyMap(), ByteArrayInputStream(ByteArray(0)))
    /** A picture or a video of yours, or the part of it that is asked for. */
    private fun kept(path: String, range: String?): WebResourceResponse {
        val file: File = Something.notes.kept(path) ?: return nothing(); val all = file.length(); val kind = Notes.kind(path)
        val asked = Regex("""bytes=(\d+)-(\d*)""").matchEntire(range.orEmpty())?.destructured?.let { (a, b) -> (a.toLongOrNull() ?: 0) to minOf(b.toLongOrNull() ?: (all - 1), all - 1) }?.takeIf { (a, b) -> a <= b }
        return try {
            if (asked == null) WebResourceResponse(kind, null, 200, "OK", mapOf("Accept-Ranges" to "bytes", "Content-Length" to "$all", "Cache-Control" to "max-age=31536000, immutable"), file.inputStream())
            else { val (a, b) = asked; val from = file.inputStream().also { it.channel.position(a) }; WebResourceResponse(kind, null, 206, "Partial Content", mapOf("Accept-Ranges" to "bytes", "Content-Range" to "bytes $a-$b/$all", "Content-Length" to "${b - a + 1}"), Part(from, b - a + 1)) }
        } catch (_: IOException) { nothing() }
    }
    private class Part(private val from: InputStream, private var left: Long) : InputStream() {
        override fun read(): Int = if (left <= 0) -1 else from.read().also { if (it >= 0) left-- }
        override fun read(b: ByteArray, off: Int, len: Int): Int = if (left <= 0) -1 else from.read(b, off, minOf(len.toLong(), left).toInt()).also { if (it > 0) left -= it }
        override fun available() = minOf(left, from.available().toLong()).toInt()
        override fun close() = from.close()
    }
    private fun file(name: String): WebResourceResponse {
        val kind = KINDS[name.substringAfterLast('.')] ?: return nothing()
        val stream = try { context.assets.open(name) } catch (_: IOException) { return nothing() }
        val body = if (!name.endsWith(".html")) stream else ByteArrayInputStream(String(stream.use { it.readBytes() })
            .replace(Regex("<meta name=\"viewport\"[^>]*>"), "<meta name=\"viewport\" content=\"width=device-width,initial-scale=1,minimum-scale=1,maximum-scale=1,user-scalable=no\"><script src=\"phone.js\"></script>").toByteArray())
        return WebResourceResponse(kind, if (kind.startsWith("text")) "utf-8" else null, 200, "OK", mapOf("Content-Security-Policy" to RULES, "Cache-Control" to "no-store"), body)
    }

    private companion object {
        /** A made-up address that can never exist on the internet. Requests to it are answered from inside the app. */
        const val HOME = "something.invalid"
        const val RULES = "default-src 'self'; img-src 'self' data: https://*.giphy.com; media-src 'self' https://*.giphy.com; style-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'none'; form-action 'none'"
        val KINDS = mapOf("html" to "text/html", "js" to "text/javascript", "txt" to "text/plain", "css" to "text/css", "woff2" to "font/woff2", "jpg" to "image/jpeg")
    }
}
