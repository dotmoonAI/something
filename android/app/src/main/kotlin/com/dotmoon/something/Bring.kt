package com.dotmoon.something

import org.json.JSONArray
import org.json.JSONException
import org.json.JSONObject
import java.io.ByteArrayOutputStream
import java.io.DataInputStream
import java.io.File
import java.io.IOException
import java.io.InputStream
import java.io.OutputStream
import java.math.BigInteger
import java.net.DatagramPacket
import java.net.DatagramSocket
import java.net.InetAddress
import java.net.InetSocketAddress
import java.net.NetworkInterface
import java.net.ServerSocket
import java.net.Socket
import java.nio.ByteBuffer
import java.security.AlgorithmParameters
import java.security.GeneralSecurityException
import java.security.KeyFactory
import java.security.KeyPairGenerator
import java.security.MessageDigest
import java.security.SecureRandom
import java.security.interfaces.ECPublicKey
import java.security.spec.ECGenParameterSpec
import java.security.spec.ECParameterSpec
import java.security.spec.ECPoint
import java.security.spec.ECPublicKeySpec
import java.util.Base64
import java.util.concurrent.LinkedBlockingQueue
import java.util.concurrent.TimeUnit
import java.util.concurrent.atomic.AtomicInteger
import java.util.concurrent.atomic.AtomicLong
import javax.crypto.Cipher
import javax.crypto.KeyAgreement
import javax.crypto.Mac
import javax.crypto.spec.GCMParameterSpec
import javax.crypto.spec.SecretKeySpec
import kotlin.concurrent.thread

/**
 * Bring: a note goes from this phone to your computer, or the other way around, straight there over your own Wi-Fi, a cable, or its address.
 * The computer always calls and the phone answers, only while Something is open. Both have to know each other first: they show the same three
 * signs, and you say so on both. From then on everything between them is locked with a key only those two have. The computer's side is src/bring.rs.
 */
class Bring(private val file: File, private val notes: Notes, private val tell: (JSONObject) -> Unit) {
    @Volatile private var meeting = false
    @Volatile private var line: Line? = null
    private val next = AtomicLong()
    private var told = 0L
    private val known: JSONObject = try { JSONObject(file.readText()) } catch (_: IOException) { JSONObject() } catch (_: JSONException) { JSONObject() }
    private val friends: JSONObject = known.optJSONObject("friends") ?: JSONObject().also { known.put("friends", it) }
    private val me: String = known.optString("me").ifEmpty { text(ByteArray(16).also(RANDOM::nextBytes)).also { known.put("me", it); save() } }
    private fun save() { val new = File(file.path + ".new"); new.writeText(known.toString()); new.renameTo(file) }

    /** Each one has a number, because a reply can reach the page after news that are newer. */
    @Synchronized fun state(): JSONObject {
        val line = line
        return JSONObject().put("known", friends.length() > 0).put("near", line?.sure == true).put("see", if (line != null && !line.sure) JSONArray(line.see.map { it.toInt() and 255 }) else JSONObject.NULL).put("said", line?.mine == true).put("address", address() ?: JSONObject.NULL).put("n", ++told)
    }
    private fun news() = tell(state().put("do", "line"))

    // ---- being found
    private var door: ServerSocket? = null
    private var ear: DatagramSocket? = null
    private val wanted get() = meeting || synchronized(this) { friends.length() > 0 }
    /** Only what is joined to this phone by you: Wi-Fi, a hotspot, a cable, or a private network between your things. Never through the mobile network. */
    private fun close(who: InetAddress?, here: InetAddress?): Boolean {
        if (who == null) return false
        if (who.isLoopbackAddress) return true
        val way = here?.takeIf { !it.isAnyLocalAddress }?.let { NetworkInterface.getByInetAddress(it) }
        if (way != null) return !mobile(way) && (who.isSiteLocalAddress || who.isLinkLocalAddress || way.name.startsWith("tun"))
        return ways().any { (_, one) -> val bits = one.networkPrefixLength.toInt(); same(who.address, one.address.address, bits) }
    }
    private fun same(a: ByteArray, b: ByteArray, bits: Int) = a.size == b.size && BigInteger(1, a).xor(BigInteger(1, b)).shiftRight(a.size * 8 - bits).signum() == 0
    private fun mobile(way: NetworkInterface) = listOf("rmnet", "ccmni", "pdp", "wwan", "clat", "v4-", "ppp").any(way.name::startsWith)
    private fun ways() = try { NetworkInterface.getNetworkInterfaces().toList().filter { it.isUp && !it.isLoopback && !mobile(it) }.flatMap { way -> way.interfaceAddresses.filter { it.address is java.net.Inet4Address }.map { way.name to it } } } catch (_: IOException) { listOf() }
    /** Where a computer finds this phone when it has to be told. */
    fun address(): String? = ways().sortedBy { (name, _) -> listOf("wlan", "rndis", "usb", "ncm", "ap", "tun").indexOfFirst(name::startsWith).let { if (it < 0) 9 else it } }.firstOrNull()?.second?.address?.hostAddress
    @Synchronized fun open(port: Int = PORT): Int {
        door?.let { return it.localPort }
        val door = try { ServerSocket().apply { reuseAddress = true; bind(InetSocketAddress(port)) } } catch (_: IOException) { return 0 }
        this.door = door
        thread(name = "bring", isDaemon = true) {
            val guests = AtomicInteger()
            while (true) {
                val socket = try { door.accept() } catch (_: IOException) { break }
                if (!wanted || !close(socket.inetAddress, socket.localAddress) || guests.get() > 3) { socket.close(); continue }
                guests.incrementAndGet()
                thread(isDaemon = true) { try { serve(socket) } catch (_: IOException) {} catch (_: GeneralSecurityException) {} catch (_: JSONException) {} finally { guests.decrementAndGet(); try { socket.close() } catch (_: IOException) {} } }
            }
        }
        val ear = try { DatagramSocket(null as java.net.SocketAddress?).apply { reuseAddress = true; bind(InetSocketAddress(door.localPort)) } } catch (_: IOException) { null }
        this.ear = ear
        if (ear != null) thread(isDaemon = true) {
            val said = DatagramPacket(ByteArray(64), 64)
            while (!ear.isClosed) try {
                said.length = 64; ear.receive(said)
                if (wanted && close(said.address, null) && ASK.contentEquals(said.data.copyOf(said.length))) ear.send(DatagramPacket(ANSWER, ANSWER.size, said.socketAddress))
            } catch (_: IOException) {}
        }
        return door.localPort
    }
    @Synchronized fun shut() { try { door?.close() } catch (_: IOException) {}; ear?.close(); door = null; ear = null; line?.end() }

    // ---- what the page can ask for
    fun meet(on: Boolean): JSONObject { meeting = on; if (!on) line?.takeIf { !it.sure }?.end(); return state() }
    /** Whether the three signs are the same on both. */
    fun same(yes: Boolean) {
        val line = line?.takeIf { !it.sure } ?: return
        line.say(JSONObject().put("do", if (yes) "yes" else "no"))
        if (yes) { line.mine = true; agree(line) } else thread(isDaemon = true) { Thread.sleep(200); line.end() }
        news()
    }
    @Synchronized private fun agree(line: Line) {
        if (line.sure || !line.mine || !line.theirs) return
        line.sure = true; meeting = false
        friends.put(line.id, text(line.keep)); save()
    }
    /** One note, or all of them. */
    fun send(file: String?): Int {
        val line = line?.takeIf { it.sure } ?: throw Problem(AWAY)
        val files = if (file != null) listOf(file) else notes.all().map { it.file }
        files.forEach { line.out.put(Job(next.incrementAndGet(), it, file == null)) }
        return files.size
    }
    fun forget() { synchronized(this) { friends.keys().asSequence().toList().forEach(friends::remove); save() }; line?.end(); news() }

    // ---- one line to one computer
    private class Job(val id: Long, val file: String, val all: Boolean)
    private inner class Line(val socket: Socket, val id: String, val see: ByteArray, val keep: ByteArray, @Volatile var sure: Boolean) {
        @Volatile var mine = false
        @Volatile var theirs = false
        val out = LinkedBlockingQueue<Any>()
        fun say(what: JSONObject) { out.put(what) }
        fun end() { out.put(Unit); try { socket.close() } catch (_: IOException) {} }
    }

    private fun serve(socket: Socket) {
        socket.tcpNoDelay = true; socket.soTimeout = 5000
        val from = DataInputStream(socket.getInputStream().buffered(1 shl 16)); val to = socket.getOutputStream()
        val keys = greet(from, to) ?: return
        val mouth = Mouth(to, keys("phone")); val ear = Ear(from, keys("computer"))
        val hello = ear.words()
        val meet = meeting
        mouth.say(JSONObject().put("id", me).put("meet", meet))
        val id = hello.optString("id").takeIf { it.length in 1..63 } ?: return
        val key = synchronized(this) { friends.optString(id) }.takeIf { it.isNotEmpty() }?.let(::bytes)
        val proof = ear.words().optString("proof").takeIf { it.isNotEmpty() && it != "null" }?.let { try { bytes(it) } catch (_: IllegalArgumentException) { null } }
        mouth.say(JSONObject().put("proof", key?.let { text(mac(it, "phone".toByteArray(), keys.all)) } ?: JSONObject.NULL))
        val sure = key != null && proof != null && MessageDigest.isEqual(mac(key, "computer".toByteArray(), keys.all), proof)
        if (!sure && !(meet && hello.optBoolean("meet"))) return
        val line = Line(socket, id, keys("see").copyOf(3), keys("keep"), sure)
        synchronized(this) {
            // A computer we know takes the place of the last one. Somebody new has to wait for a free moment.
            val old = this.line
            if (old != null && !sure) return
            this.line = line; old?.end()
        }
        socket.soTimeout = PATIENCE
        thread(isDaemon = true) { try { speak(line, mouth) } catch (_: IOException) {} catch (_: GeneralSecurityException) {} finally { line.end() } }
        news()
        try { listen(line, ear) } finally {
            line.end()
            synchronized(this) { if (this.line === line) this.line = null }
            news()
        }
    }

    private fun speak(line: Line, mouth: Mouth) {
        while (true) when (val next = line.out.poll(4, TimeUnit.SECONDS) ?: JSONObject().put("do", "here")) {
            is JSONObject -> mouth.say(next)
            is Job -> {
                val note = notes.whole(next.file)
                if (note == null) { tell(JSONObject().put("do", "missed").put("id", next.id).put("why", "It’s gone.")); continue }
                // Pictures that are gone are left out. The words still go.
                val pictures = notes.shown(note.text).filter { it.length() <= BIG }.mapNotNull { try { it.name to it.readBytes() } catch (_: IOException) { null } }
                mouth.say(note.json().put("do", "note").put("id", next.id).put("all", next.all).put("pictures", JSONArray(pictures.map { (name, bytes) -> JSONObject().put("name", name).put("size", bytes.size) })))
                for ((_, bytes) in pictures) for (at in bytes.indices step PIECE) mouth.send(1, bytes.copyOfRange(at, minOf(at + PIECE, bytes.size)))
            }
            else -> return
        }
    }
    private fun listen(line: Line, ear: Ear) {
        var coming: Coming? = null
        ear.most = LONG
        while (true) {
            val (kind, bytes) = ear.hear()
            if (kind == 1) (coming ?: return).piece(bytes) else {
                val said = JSONObject(bytes.decodeToString()); val id = said.optLong("id")
                when (said.optString("do")) {
                    "yes" -> if (!line.sure) { line.theirs = true; agree(line); news() }
                    "no" -> return
                    "note" -> if (line.sure && coming == null) coming = Coming(said)
                    "caught" -> tell(JSONObject().put("do", "there").put("id", id).put("how", said.optString("how")))
                    "missed" -> tell(JSONObject().put("do", "missed").put("id", id).put("why", said.optString("why", LOST)))
                }
            }
            val done = coming?.takeIf { it.whole() } ?: continue
            coming = null
            line.say(try {
                val (file, how) = done.land(notes)
                if (how != "same" && how != "older") tell(JSONObject().put("do", "came").put("file", file).put("all", done.all).put("how", how))
                JSONObject().put("do", "caught").put("id", done.id).put("how", how)
            } catch (e: Problem) { JSONObject().put("do", "missed").put("id", done.id).put("why", e.text) } catch (_: IOException) { JSONObject().put("do", "missed").put("id", done.id).put("why", FAILED) })
        }
    }

    /** A note that is coming, with its pictures. Nothing is written before all of it is there. */
    private class Coming(said: JSONObject) {
        val id = said.optLong("id"); val all = said.optBoolean("all")
        private val file = said.getString("file"); private val text = said.getString("text"); private val time = said.optLong("time")
        private val list = said.optJSONArray("pictures").let { all -> (0 until (all?.length() ?: 0)).map { all!!.getJSONObject(it) }.map { it.getString("name") to it.getLong("size") } }
        private val got = list.map { ByteArrayOutputStream() }
        private var at = 0
        init { if (list.size > 500 || list.any { it.second !in 0..BIG }) throw IOException("too much"); on() }
        private fun on() { while (at < list.size && got[at].size().toLong() == list[at].second) at++ }
        fun piece(bytes: ByteArray) { if (at == list.size || got[at].size() + bytes.size > list[at].second) throw IOException("too much"); got[at].write(bytes); on() }
        fun whole() = at == list.size
        fun land(notes: Notes): Pair<String, String> {
            var text = text
            // They are called by what is in them, so the same one gets the same name here.
            for ((i, one) in list.withIndex()) { val here = notes.keep(one.first.substringAfterLast('.', ""), got[i].toByteArray()); if (Notes.plain(one.first)) text = text.replace("pictures/${one.first}", here) }
            return notes.land(file, text, time, all)
        }
    }

    // ---- the lock
    /** One direction of the line. Every piece has its own number, so none can be left out, repeated or swapped. */
    private class Lock(key: ByteArray, private val how: Int) {
        private val key = SecretKeySpec(key, "AES"); private var n = 0L
        fun turn(): Cipher = Cipher.getInstance("AES/GCM/NoPadding").apply { init(how, key, GCMParameterSpec(128, ByteBuffer.allocate(12).putInt(0).putLong(n++).array())) }
    }
    private class Mouth(private val to: OutputStream, key: ByteArray) {
        private val lock = Lock(key, Cipher.ENCRYPT_MODE)
        /** `kind` is 0 for words and 1 for a piece of a picture. */
        fun send(kind: Int, bytes: ByteArray, n: Int = bytes.size) {
            val plain = ByteArray(n + 1); plain[0] = kind.toByte(); bytes.copyInto(plain, 1, 0, n)
            val shut = lock.turn().doFinal(plain)
            to.write(ByteBuffer.allocate(4 + shut.size).putInt(shut.size).put(shut).array())
        }
        fun say(what: JSONObject) = send(0, what.toString().toByteArray())
    }
    private class Ear(private val from: DataInputStream, key: ByteArray) {
        private val lock = Lock(key, Cipher.DECRYPT_MODE); var most = 4096
        fun hear(): Pair<Int, ByteArray> {
            val n = from.readInt()
            if (n !in 17..most) throw IOException("too long")
            val plain = lock.turn().doFinal(ByteArray(n).also(from::readFully))
            return plain[0].toInt() to plain.copyOfRange(1, plain.size)
        }
        fun words(): JSONObject { val (kind, bytes) = hear(); if (kind != 0) throw IOException("not words"); return JSONObject(bytes.decodeToString()) }
    }
    private class Keys(val all: ByteArray, private val root: ByteArray) { operator fun invoke(what: String) = mac(root, what.toByteArray(), byteArrayOf(1)) }

    /** Both make a new secret for every line. The computer first says which one it is going to show, so nobody in between can look for one that fits. */
    private fun greet(from: InputStream, to: OutputStream): Keys? {
        val read = DataInputStream(from)
        if (!ByteArray(HELLO.size).also(read::readFully).contentEquals(HELLO)) return null
        val promise = ByteArray(32).also(read::readFully)
        val own = KeyPairGenerator.getInstance("EC").apply { initialize(ECGenParameterSpec("secp256r1")) }.generateKeyPair()
        val shown = (own.public as ECPublicKey).w.let { byteArrayOf(4) + fixed(it.affineX) + fixed(it.affineY) }
        to.write(shown); to.flush()
        val theirs = ByteArray(65).also(read::readFully)
        if (theirs[0] != 4.toByte() || !sum(theirs).contentEquals(promise)) return null
        val point = ECPoint(BigInteger(1, theirs.copyOfRange(1, 33)), BigInteger(1, theirs.copyOfRange(33, 65)))
        val curve = AlgorithmParameters.getInstance("EC").apply { init(ECGenParameterSpec("secp256r1")) }.getParameterSpec(ECParameterSpec::class.java)
        if (!on(point, curve)) return null
        val both = KeyAgreement.getInstance("ECDH").apply { init(own.private); doPhase(KeyFactory.getInstance("EC").generatePublic(ECPublicKeySpec(point, curve)), true) }.generateSecret()
        val all = sum(HELLO, promise, shown, theirs)
        return Keys(all, mac(all, both))
    }
    /** Whether it really is a point of the curve. Anything else could give our secret away. */
    private fun on(point: ECPoint, curve: ECParameterSpec): Boolean {
        val p = (curve.curve.field as java.security.spec.ECFieldFp).p; val (x, y) = point.affineX to point.affineY
        return x < p && y < p && y.multiply(y).mod(p) == x.multiply(x).add(curve.curve.a).multiply(x).add(curve.curve.b).mod(p)
    }

    companion object {
        const val PORT = 47654
        private const val AWAY = "Your computer isn’t here right now."
        private const val LOST = "It got lost on the way."
        private const val PIECE = 256 * 1024
        private const val LONG = 16 shl 20
        private const val BIG = 64L shl 20
        private const val PATIENCE = 15_000
        private val HELLO = "SMTH1".toByteArray()
        private val ASK = "something here 1?".toByteArray()
        private val ANSWER = "something here 1!".toByteArray()
        private val RANDOM = SecureRandom()
        private fun mac(key: ByteArray, vararg parts: ByteArray): ByteArray = Mac.getInstance("HmacSHA256").run { init(SecretKeySpec(key, "HmacSHA256")); parts.forEach(::update); doFinal() }
        private fun sum(vararg parts: ByteArray): ByteArray = MessageDigest.getInstance("SHA-256").run { parts.forEach(::update); digest() }
        private fun text(bytes: ByteArray): String = Base64.getEncoder().encodeToString(bytes)
        private fun bytes(text: String): ByteArray = Base64.getDecoder().decode(text)
        private fun fixed(n: BigInteger): ByteArray { val raw = n.toByteArray(); return if (raw.size >= 32) raw.copyOfRange(raw.size - 32, raw.size) else ByteArray(32 - raw.size) + raw }
    }
}
