package com.dotmoon.something

import org.json.JSONArray
import org.json.JSONException
import org.json.JSONObject
import java.io.File
import java.io.IOException
import java.security.MessageDigest

/** Something to tell the person, in words that ui/say.js knows. */
class Problem(val text: String) : Exception(text)
const val FAILED = "That didn’t work."

/**
 * Your notes are plain files. The name of the file is the title, the text is the text, and how a note looks is one comment at its end
 * that nobody sees. The same as on a computer, where src/notes.rs does this.
 */
class Notes(val folder: File) {
    class Note(val file: String, val text: String, val time: Long) {
        fun json(): JSONObject = JSONObject().put("file", file).put("text", text).put("time", time)
        private val cut = text.lastIndexOf("<!-- something {").takeIf { it >= 0 && text.trimEnd().endsWith("-->") }
        val words get() = (if (cut == null) text else text.substring(0, cut)).trimEnd()
        val look: JSONObject get() = if (cut == null) JSONObject() else try { JSONObject(text.substring(cut).trimEnd().removePrefix("<!-- something ").removeSuffix("-->")) } catch (_: JSONException) { JSONObject() }
        val title: String get() = look.optString("title").ifEmpty { file.removeSuffix(".md") }
    }
    private val seen = HashMap<String, String>()
    init { File(folder, PICTURES).mkdirs() }

    private fun names() = folder.list().orEmpty().filter { plain(it) && it.lowercase().endsWith(".md") }
    private fun read(file: String): String? {
        val at = File(folder, file)
        if (!at.isFile || at.length() > MOST) return null
        return try { at.readText().removePrefix("\uFEFF").replace("\r\n", "\n") } catch (_: IOException) { null }
    }
    @Synchronized fun all(): List<Note> = names().mapNotNull { file -> read(file)?.let { Note(file, it, File(folder, file).lastModified()) } }.sortedByDescending { it.time }
    /** Everything, or only what somebody else changed since you last looked. */
    @Synchronized fun news(all: Boolean): JSONObject {
        if (all) seen.clear()
        val names = names(); val gone = seen.keys.filter { it !in names }; gone.forEach(seen::remove)
        val new = names.mapNotNull { file -> val text = read(file) ?: return@mapNotNull null; if (seen.put(file, mark(text)) == mark(text)) null else Note(file, text, File(folder, file).lastModified()).json() }
        return JSONObject().put("notes", JSONArray(new)).put("gone", JSONArray(gone))
    }
    /** Writes a note down. If somebody else wrote in it since you last looked, nothing is written and you get theirs. */
    @Synchronized fun save(file: String?, name: String, text: String): JSONObject {
        val was = file?.takeIf { plain(it) && File(folder, it).isFile }
        if (was != null) read(was)?.takeIf { seen[was] != mark(it) && it != text }?.let { theirs -> seen[was] = mark(theirs); return JSONObject().put("file", was).put("theirs", theirs) }
        val now = free(name, was)
        put(now, text)
        if (was != null && was != now) { File(folder, was).delete(); seen.remove(was) }
        seen[now] = mark(text)
        return JSONObject().put("file", now)
    }
    private fun free(name: String, was: String?): String { val base = tame(name); return generateSequence(1) { it + 1 }.map { if (it == 1) "$base.md" else "$base $it.md" }.first { it == was || !File(folder, it).exists() } }
    /** First next to it, then in its place: an empty battery never leaves half a note. */
    private fun put(file: String, text: String) { folder.mkdirs(); val half = File(folder, ".$file.half"); half.writeText(text); if (!half.renameTo(File(folder, file))) throw IOException(file) }
    /** A new one from another app. The page hears about it the usual way. */
    @Synchronized fun add(title: String, text: String): String {
        val file = free(title, null)
        val look = JSONObject().put("made", System.currentTimeMillis()).apply { if (file.removeSuffix(".md") != title) put("title", title) }
        put(file, "${text.trimEnd()}\n\n<!-- something ${look.toString().replace(">", "\\u003e")} -->\n")
        return file
    }
    /** One file as it is. */
    @Synchronized fun whole(file: String): Note? = if (!plain(file)) null else read(file)?.let { Note(file, it, File(folder, file).lastModified()) }
    /** One that comes from your computer. The same note takes the place of the one that is here, but never of a newer one: then both stay, or with all of them at once it is left alone. */
    @Synchronized fun land(name: String, text: String, time: Long, all: Boolean): Pair<String, String> {
        fun made(text: String) = Note(name, text, 0).look.optLong("made")
        val new = made(text); val was = if (new <= 0) null else names().firstOrNull { file -> read(file)?.let(::made) == new }
        if (was != null && read(was) == text) return was to "same"
        val newer = was != null && File(folder, was).lastModified() > time
        if (newer && all) return was!! to "older"
        val now = free(name.removeSuffix(".md"), if (newer) null else was)
        // Beside the other one it is a note of its own.
        put(now, if (newer) text.replaceFirst("\"made\":$new", "\"made\":${new + 1}") else text)
        if (time > 0) File(folder, now).setLastModified(time)
        if (was != null && !newer && was != now) File(folder, was).delete()
        return now to (if (was == null) "new" else if (newer) "beside" else "changed")
    }
    @Synchronized fun throwAway(file: String) { if (!plain(file)) throw Problem(FAILED); seen.remove(file); File(folder, file).delete() }

    /** Keeps a picture or a video next to the notes. The same one is kept once. */
    fun keep(kind: String, bytes: ByteArray): String {
        val end = kind.lowercase(); if (end !in KINDS) throw Problem("I can’t keep that kind of file.")
        val file = "$PICTURES/${MessageDigest.getInstance("SHA-256").digest(bytes).take(8).joinToString("") { "%02x".format(it) }}.$end"
        File(folder, PICTURES).mkdirs(); val at = File(folder, file)
        if (!at.exists()) { val half = File(at.path + ".half"); half.writeBytes(bytes); if (!half.renameTo(at)) throw IOException(file) }
        return file
    }
    /** A kept file, if this really is one. */
    fun kept(path: String): File? { val name = path.removePrefix("$PICTURES/"); return if (name == path || !plain(name) || kind(name) == null) null else File(folder, path).takeIf { it.isFile } }
    /** What is kept that this text shows. */
    fun shown(text: String) = Regex("""pictures/[\w.-]+""").findAll(text).mapNotNull { kept(it.value) }.distinct().toList()

    companion object {
        /** Nobody writes more than this in one note. */
        private const val MOST = 4L shl 20
        const val PICTURES = "pictures"
        private val KINDS = mapOf("gif" to "image/gif", "png" to "image/png", "jpg" to "image/jpeg", "jpeg" to "image/jpeg", "webp" to "image/webp", "avif" to "image/avif", "bmp" to "image/bmp", "mp4" to "video/mp4", "webm" to "video/webm", "mov" to "video/quicktime", "m4a" to "audio/mp4", "ogg" to "audio/ogg")
        fun kind(name: String) = KINDS[name.substringAfterLast('.').lowercase()]
        private fun mark(text: String) = MessageDigest.getInstance("SHA-256").digest(text.toByteArray()).joinToString("") { "%02x".format(it) }
        /** Only a name, never a way somewhere else. */
        fun plain(name: String) = name.isNotEmpty() && !name.startsWith(".") && name.none { it in "/\\:\u0000" }
        /** A title as a file name that Windows takes too. */
        fun tame(title: String): String {
            var name = title.map { if (it.isISOControl() || it in "<>:\"/\\|?*") ' ' else it }.joinToString("").split(Regex("\\s+")).filter { it.isNotEmpty() }.joinToString(" ")
            while (name.toByteArray().size > 120) name = name.substring(0, name.offsetByCodePoints(name.length, -1))
            name = name.trim('.', ' ')
            val first = name.substringBefore('.').trim().uppercase()
            return when { name.isEmpty() -> "Note"; first in listOf("CON", "PRN", "AUX", "NUL") || Regex("(COM|LPT)[0-9]").matches(first) -> "$name note"; else -> name }
        }
    }
}
