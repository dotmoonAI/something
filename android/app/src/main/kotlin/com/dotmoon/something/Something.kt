package com.dotmoon.something

import android.app.Application
import android.content.ActivityNotFoundException
import android.content.Intent
import android.net.Uri
import android.net.wifi.WifiManager
import android.os.VibrationEffect
import android.os.Vibrator
import android.webkit.MimeTypeMap
import kotlinx.coroutines.*
import org.json.JSONArray
import org.json.JSONException
import org.json.JSONObject
import java.io.File
import java.io.IOException
import java.util.Base64
import java.util.Locale

class SomethingApp : Application() { override fun onCreate() { super.onCreate(); Something.begin(this) } }

/** What the page can ask for, the same commands as on a computer. */
object Something {
    val scope = CoroutineScope(SupervisorJob() + Dispatchers.Main.immediate)
    lateinit var app: Application private set
    val notes by lazy { Notes(File(app.filesDir, "notes")) }
    private val settingsFile by lazy { File(app.filesDir, "settings.json") }
    private val settings by lazy { read(settingsFile) ?: JSONObject() }
    private val meFile by lazy { File(app.filesDir, "me.json") }
    private var me = listOf<String>()
    private lateinit var net: Net
    private var front: MainActivity? = null
    private val bring by lazy { Bring(File(app.filesDir, "computer"), notes) { said -> scope.launch { if (said.optString("do") == "came") front?.tell("changed"); front?.tell("bring", said) } } }
    /** Some phones don't hear what is for everybody in the network, unless an app says that it listens. */
    private val ear by lazy { app.getSystemService(WifiManager::class.java).createMulticastLock("bring").apply { setReferenceCounted(false) } }
    private var hidden: Job? = null
    private val portuguese get() = Locale.getDefault().language == "pt"

    fun begin(app: Application) {
        this.app = app
        net = Net(BuildConfig.SERVER, "sb_publishable_Y5QWrq6JsFb824tDzddhzQ_rqTtEWPU", File(app.filesDir, "account"), ::browse, ::landing)
        me = try { JSONArray(meFile.readText()).texts() } catch (_: IOException) { listOf() } catch (_: JSONException) { listOf() }
    }
    private fun read(file: File) = try { JSONObject(file.readText()) } catch (_: IOException) { null } catch (_: JSONException) { null }
    private fun JSONArray.texts() = (0 until length()).map { getString(it) }
    private fun write(file: File, text: String) { val new = File(file.path + ".new"); new.writeText(text); new.renameTo(file) }
    private fun know(now: List<String>): JSONArray { me = now; return JSONArray(now).also { write(meFile, it.toString()) } }

    /** Your computer only finds this phone while you look at Something, and a moment longer for what is on its way. */
    fun seen(window: MainActivity?) {
        val was = hidden
        if (window != null) { front = window; scope.launch { checked() }; hidden = null; scope.launch(Dispatchers.IO) { was?.cancelAndJoin(); ear.acquire(); bring.open() } }
        else hidden = scope.launch(Dispatchers.IO) { delay(4000); bring.shut(); ear.release() }
    }
    fun closed(window: MainActivity) { if (front === window) front = null }
    /** Whether the sign-in from last time still counts. Without internet it does. */
    private suspend fun checked() { if (net.saved() == null) return; try { if (net.restore() == null) front?.tell("account") } catch (_: Problem) {} }

    /** Another app gives it words or a picture. */
    fun given(intent: Intent?) {
        if (intent?.action != Intent.ACTION_SEND) return
        val words = intent.getStringExtra(Intent.EXTRA_TEXT).orEmpty().trim(); val title = intent.getStringExtra(Intent.EXTRA_SUBJECT).orEmpty().trim()
        @Suppress("DEPRECATION") val picture = intent.getParcelableExtra<Uri>(Intent.EXTRA_STREAM)
        intent.action = Intent.ACTION_MAIN
        scope.launch {
            val file = withContext(Dispatchers.IO) {
                try {
                    val shown = picture?.takeIf { it.scheme == "content" }?.let { from ->
                        val kind = MimeTypeMap.getSingleton().getExtensionFromMimeType(app.contentResolver.getType(from)).orEmpty()
                        app.contentResolver.openInputStream(from)?.use { "![](${notes.keep(kind, it.readBytes())})" }
                    }
                    val text = listOfNotNull(shown, words.ifEmpty { null }).joinToString("\n\n")
                    if (text.isEmpty()) null else notes.add(title.ifEmpty { words.lineSequence().firstOrNull().orEmpty().take(48).trim() }.ifEmpty { if (portuguese) "Uma foto" else "A picture" }, text)
                } catch (_: IOException) { null } catch (_: SecurityException) { null } catch (_: Problem) { null }
            } ?: return@launch
            front?.tell("changed"); front?.tell("given", file)
        }
    }

    suspend fun invoke(window: MainActivity, name: String, a: JSONObject): Any? = withContext(Dispatchers.IO) {
        when (name) {
            "start" -> JSONObject().put("settings", settings).put("portuguese", portuguese).put("version", BuildConfig.VERSION_NAME).put("updated", false).put("account", net.saved()?.name ?: JSONObject.NULL).put("notes", notes.news(true).getJSONArray("notes")).put("gifs", BuildConfig.GIPHY_KEY.isNotEmpty()).put("me", JSONArray(me))
            "set" -> synchronized(settings) { settings.put(a.getString("name"), a.get("value")); write(settingsFile, settings.toString()) }
            "news" -> notes.news(false)
            "save" -> notes.save(a.optString("file").takeIf { !a.isNull("file") }, a.getString("name"), a.getString("text"))
            "throw" -> notes.throwAway(a.getString("file"))
            "keep" -> notes.keep(a.getString("kind"), Base64.getDecoder().decode(a.getString("data")))
            "sign_in" -> net.signIn(a.getString("provider")).name
            "sign_in_stop" -> net.stop()
            "sign_out" -> { withContext(Dispatchers.Main) { window.tell("account") }; net.signOut() }
            "finish" -> net.ask(JSONObject().put("title", a.getString("title")).put("before", a.getString("before")).put("after", a.getString("after")).put("about", JSONArray(me))).optString("text")
            "learn" -> {
                val was = me; val said = net.ask(JSONObject().put("learn", a.getString("text")).put("about", JSONArray(was))).optJSONArray("about")
                // If you erased something while it was reading, that stays erased.
                val erased = was - me.toSet(); if (said == null) JSONArray(me) else know(said.texts() - erased.toSet())
            }
            "forget" -> know(if (a.isNull("fact")) listOf() else me - a.getString("fact"))
            "gifs" -> net.gifs(a.getString("text"), a.getInt("from"), a.getString("tongue"))
            "bring" -> when (a.getString("what")) {
                "meet" -> bring.meet(a.optBoolean("on"))
                "same" -> { bring.same(a.optBoolean("on")); bring.state() }
                "note" -> bring.send(a.getString("file"))
                "all" -> bring.send(null)
                "forget" -> { bring.forget(); bring.state() }
                else -> bring.state()
            }
            "newest" -> net.newest()
            // Android puts it in place itself, after asking you.
            "renew" -> browse("${Net.RELEASES}/Something.apk")
            "browse" -> a.getString("link").let { if (it.startsWith("https://dotmoon.vercel.app/")) browse(it) else throw Problem(FAILED) }
            "share" -> withContext(Dispatchers.Main) { try { window.startActivity(Intent.createChooser(Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_SUBJECT, a.getString("title")).putExtra(Intent.EXTRA_TEXT, a.getString("text")), null)) } catch (_: ActivityNotFoundException) { throw Problem(FAILED) } }
            "keyboard" -> withContext(Dispatchers.Main) { window.keyboard() }
            "buzz" -> app.getSystemService(Vibrator::class.java).vibrate(VibrationEffect.createPredefined(VibrationEffect.EFFECT_TICK))
            "leave" -> withContext(Dispatchers.Main) { window.moveTaskToBack(true) }
            else -> throw Problem("unknown command $name")
        }
    }

    private fun browse(link: String) = try { app.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(link)).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)) } catch (_: ActivityNotFoundException) { throw Problem("This phone has no browser.") }
    /** What the browser shows after signing in. It takes you back by itself. */
    private fun landing(worked: Boolean): ByteArray {
        fun bytes(name: String) = app.assets.open(name).use { it.readBytes() }
        val (title, text) = when {
            portuguese && worked -> "Pronto, entrou." to "Voltando para o Something."
            portuguese -> "Não deu certo." to "Volte para o Something e tente de novo."
            worked -> "You’re in." to "Taking you back to Something."
            else -> "That didn’t work." to "Go back to Something and try again."
        }
        return String(bytes("landing.html"))
            .replace("{{font}}", Base64.getEncoder().encodeToString(bytes("hanken-latin.woff2"))).replace("{{ink}}", "url(#ink)")
            .replace("{{state}}", if (worked) "in" else "out").replace("{{lang}}", if (portuguese) "pt-BR" else "en").replace("{{title}}", title).replace("{{text}}", text)
            .replace("</html>", "<a href=\"something://back\" style=\"position:fixed;inset:0\" aria-label=\"Something\"></a><script>setTimeout(() => { location.href = 'something://back'; }, 1800)</script></html>").toByteArray()
    }
}
