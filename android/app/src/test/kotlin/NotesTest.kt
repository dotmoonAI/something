import com.dotmoon.something.Net
import com.dotmoon.something.Notes
import com.dotmoon.something.Problem
import org.junit.Assert.*
import org.junit.Rule
import org.junit.Test
import org.junit.rules.TemporaryFolder
import java.io.File

/** The same promises src/notes.rs makes on a computer. */
class NotesTest {
    @get:Rule val room = TemporaryFolder()
    private fun some() = Notes(File(room.root, "notes"))
    @Test fun names() {
        for ((title, name) in listOf("Movie night" to "Movie night", "What?! a/b" to "What ! a b", "  .." to "Note", "con" to "con note", "com7.x" to "com7.x note", "Café à noite…" to "Café à noite…", "commander" to "commander")) assertEquals(name, Notes.tame(title))
        assertTrue(Notes.tame("é".repeat(300)).toByteArray().size <= 120)
    }
    @Test fun writesAndRenames() {
        val n = some(); val one = n.save(null, "A", "hi").getString("file")
        assertEquals("A.md", one); assertEquals("A 2.md", n.save(null, "A", "other").getString("file")); assertEquals("B.md", n.save(one, "B", "hi there").getString("file"))
        assertFalse(File(n.folder, "A.md").exists()); assertEquals("hi there", File(n.folder, "B.md").readText())
        assertEquals(0, n.news(false).getJSONArray("notes").length()); assertEquals(3, n.folder.list()!!.size)
    }
    @Test fun neverWritesOverSomebodyElse() {
        val n = some(); n.save(null, "A", "mine"); File(n.folder, "A.md").writeText("mine\r\nand theirs")
        assertEquals("mine\nand theirs", n.save("A.md", "A", "mine too").getString("theirs")); assertEquals("mine\r\nand theirs", File(n.folder, "A.md").readText())
        assertFalse(n.save("A.md", "A", "both").has("theirs")); assertEquals("both", File(n.folder, "A.md").readText())
    }
    @Test fun otherAppsWriteToo() {
        val n = some(); val file = n.add("What?", "hm -->"); assertEquals("What.md", file)
        val news = n.news(false).getJSONArray("notes"); assertEquals(1, news.length())
        val note = n.all().single(); assertEquals("What?", note.title); assertEquals("hm -->", note.words); assertTrue(note.look.getLong("made") > 0)
        n.throwAway(file); assertEquals(0, n.all().size)
    }
    @Test fun aNoteFromTheComputerNeverEatsANewerOne() {
        val n = some(); n.save(null, "x", ""); n.throwAway("x.md"); val now = System.currentTimeMillis() + 60_000
        fun land(name: String, words: String, made: Int, time: Long, all: Boolean) = n.land(name, "$words\n\n<!-- something {\"made\":$made} -->\n", time, all)
        assertEquals("Trip.md" to "new", land("Trip.md", "one", 5, now, false)); assertEquals("same", land("Trip.md", "one", 5, now, false).second)
        assertEquals("Trip.md" to "changed", land("Trip.md", "two", 5, now + 2000, false)); assertEquals("older", land("Trip.md", "old", 5, now, true).second)
        assertEquals("Trip 2.md" to "beside", land("Trip.md", "old", 5, now, false)); assertEquals("Beach.md" to "changed", land("Beach.md", "three", 5, now + 4000, false)); assertEquals("x.md", land("../x.md", "four", 9, now, false).first)
        assertEquals(listOf("Beach.md" to "three", "Trip 2.md" to "old", "x.md" to "four"), n.all().map { it.file to it.words }.sortedBy { it.first })
    }
    @Test fun keepsPicturesAndNothingElse() {
        val n = some(); val file = n.keep("GIF", "0123".toByteArray()); assertEquals(file, n.keep("gif", "0123".toByteArray())); assertEquals("0123", n.kept(file)!!.readText())
        File(n.folder, "secret.gif").writeText("x"); for (no in listOf("pictures/../secret.gif", "secret.gif", "pictures/", "pictures/a.exe", "pictures/none.gif")) assertNull(no, n.kept(no))
        assertThrows(Problem::class.java) { n.keep("exe", ByteArray(1)) }; assertEquals(listOf(file), n.shown("a ![]($file) b ![](pictures/none.gif)").map { "pictures/" + it.name })
    }
    @Test fun hearsTheBrowser() {
        assertEquals("a+b", Net.readCallback("GET /callback?code=a%2Bb HTTP/1.1")!!.getOrThrow()); assertTrue(Net.readCallback("GET /callback?error=x HTTP/1.1")!!.isFailure)
        for (other in listOf("GET /favicon.ico HTTP/1.1", "GET /callback HTTP/1.1", "nonsense")) assertNull(Net.readCallback(other)); assertTrue(Net.newer("0.10.0", "0.9.9")); assertFalse(Net.newer("0.1.0", "0.1.0"))
    }
}
