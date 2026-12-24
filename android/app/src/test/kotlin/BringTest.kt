import com.dotmoon.something.Bring
import com.dotmoon.something.Notes
import org.json.JSONObject
import org.junit.Assert.*
import org.junit.Test
import java.io.File
import java.util.concurrent.TimeUnit
import kotlin.io.path.createTempDirectory

class BringTest {
    /** The whole way, with a computer that calls. tests/other.mjs plays the computer. */
    @Test fun withAComputer() {
        val d = createTempDirectory().toFile(); val notes = Notes(File(d, "notes")); lateinit var bring: Bring
        val told = java.util.Collections.synchronizedList(mutableListOf<String>())
        bring = Bring(File(d, "computer"), notes) { said -> told += said.optString("do") + said.optString("how") + said.optString("file"); if (said.optString("do") == "line" && !said.isNull("see") && !said.getBoolean("said")) kotlin.concurrent.thread { bring.same(true) } }
        val gif = notes.keep("gif", ByteArray(600_001) { 7 }); notes.save(null, "Movie", "popcorn ![]($gif)")
        val port = bring.open(0); assertTrue(port > 0); bring.meet(true)
        val code = """
            import { computer } from ${JSONObject.quote(File("../../tests/other.mjs").canonicalFile.toURI().toString())};
            const wait = async (ask, what) => { for (let i = 0; i < 400; i++) { if (ask()) return; await new Promise(r => setTimeout(r, 20)); } throw new Error('never: ' + what); };
            const friends = new Map(), me = 'the-computer'; let line = computer($port, { me, friends }); await line.ready; console.log('sure');
            line.note(1, 'From.md', 'look ![](pictures/other.png)\\n\\n<!-- something {"made":9} -->\\n', { pictures: [['other.png', Buffer.alloc(300000, 9)]] }); await wait(() => line.said.some(s => s.do === 'caught' && s.how === 'new'), 'caught'); console.log('caught');
            await wait(() => line.caught.length, 'a note'); console.log(line.caught[0].file, line.caught[0].files.map(f => f.length).join(), line.caught[0].files[0][600000]);
            // One that stops halfway leaves nothing behind.
            line.note(2, 'Half.md', 'half', { pictures: [['half.png', Buffer.alloc(900000, 5)]], whole: false }); await new Promise(r => setTimeout(r, 200)); line.end();
            line = computer($port, { me, friends, meet: false, yes: () => { throw new Error('asked again'); } }); await line.ready; console.log('again'); line.end();
            line = computer($port, { me: 'somebody', meet: true }); await line.ready.then(() => console.log('LET IN'), () => console.log('kept out'));
            // Somebody who only says it is the computer.
            line = computer($port, { me, friends: new Map([...friends].map(([k]) => [k, Buffer.alloc(32)])) }); await line.ready.then(() => console.log('LET IN'), () => console.log('kept out')); process.exit(0);
        """.trimIndent()
        val run = ProcessBuilder("node", "--input-type=module", "-e", code).redirectErrorStream(true).start(); val out = mutableListOf<String>()
        run.inputStream.bufferedReader().forEachLine { out += it; if (it == "caught") bring.send("Movie.md") }
        assertTrue(run.waitFor(30, TimeUnit.SECONDS)); bring.shut()
        assertEquals(listOf("sure", "caught", "Movie.md 600001 7", "again", "kept out", "kept out"), out)
        val here = notes.whole("From.md")!!; assertArrayEquals(ByteArray(300_000) { 9 }, notes.shown(here.text).single().readBytes())
        assertEquals(listOf("From.md", "Movie.md"), notes.all().map { it.file }.sorted()); assertTrue(told.toString(), "camenewFrom.md" in told && "therenew" in told)
    }
}
