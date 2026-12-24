//! Bring: a note goes from this computer to your phone, or the other way around, straight there over your own Wi-Fi, a cable, or a name you type.
//! The computer always calls and the phone answers, so nothing on the computer waits for strangers. Both have to know each other first:
//! they show the same three signs, and you say so on both. From then on everything between them is locked with a key only those two have.
use crate::{notes::{Landed, Notes}, os, words, App, Reply};
use base64::{prelude::BASE64_STANDARD, Engine};
use ring::{aead, agreement, digest, hmac, rand::{SecureRandom, SystemRandom}};
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use std::{collections::HashMap, fs, io::{self, Read, Write}, net::{IpAddr, Ipv4Addr, Shutdown, SocketAddr, TcpStream, ToSocketAddrs, UdpSocket}, path::{Path, PathBuf}, sync::{atomic::{AtomicBool, AtomicU64, Ordering::SeqCst}, mpsc, Arc, Condvar, Mutex}, time::{Duration, Instant}};
use tauri::State;

pub const PORT: u16 = 47654;
const HELLO: &[u8] = b"SMTH1";
const ASK: &[u8] = b"something here 1?";
const ANSWER: &[u8] = b"something here 1!";
/// How much of a picture goes in one piece, how long a note may be on its way, and how big one picture.
const PIECE: usize = 256 * 1024;
const LONG: usize = 16 << 20;
const BIG: u64 = 64 << 20;
const PATIENCE: Duration = Duration::from_secs(15);
const AWAY: &str = "Your phone isn’t here right now.";
const LOST: &str = "It got lost on the way.";

// ---- the lock

fn oops<T>(why: &str) -> io::Result<T> { Err(io::Error::new(io::ErrorKind::InvalidData, why.to_owned())) }
fn mac(key: &[u8], parts: &[&[u8]]) -> [u8; 32] {
    let mut all = hmac::Context::with_key(&hmac::Key::new(hmac::HMAC_SHA256, key));
    for part in parts { all.update(part) }
    all.sign().as_ref().try_into().unwrap()
}
fn sum(parts: &[&[u8]]) -> [u8; 32] {
    let mut all = digest::Context::new(&digest::SHA256);
    for part in parts { all.update(part) }
    all.finish().as_ref().try_into().unwrap()
}
/// One direction of the line. Every piece has its own number, so none can be left out, repeated or swapped.
struct Lock { key: aead::LessSafeKey, n: u64 }
impl Lock {
    fn new(key: &[u8]) -> Self { Lock { key: aead::LessSafeKey::new(aead::UnboundKey::new(&aead::AES_256_GCM, key).unwrap()), n: 0 } }
    fn number(&mut self) -> aead::Nonce { let mut out = [0; 12]; out[4..].copy_from_slice(&self.n.to_be_bytes()); self.n += 1; aead::Nonce::assume_unique_for_key(out) }
}
struct Mouth { line: TcpStream, lock: Lock }
impl Mouth {
    /// `kind` is 0 for words and 1 for a piece of a picture.
    fn send(&mut self, kind: u8, bytes: &[u8]) -> io::Result<()> {
        let mut out = Vec::with_capacity(bytes.len() + 21);
        out.extend_from_slice(&[0; 4]); out.push(kind); out.extend_from_slice(bytes);
        let number = self.lock.number();
        let tag = self.lock.key.seal_in_place_separate_tag(number, aead::Aad::empty(), &mut out[4..]).map_err(|_| io::ErrorKind::InvalidData)?;
        out.extend_from_slice(tag.as_ref());
        let long = (out.len() - 4) as u32;
        out[..4].copy_from_slice(&long.to_be_bytes());
        self.line.write_all(&out)
    }
    fn say(&mut self, what: &Value) -> io::Result<()> { self.send(0, what.to_string().as_bytes()) }
}
struct Ear { line: TcpStream, lock: Lock, most: usize }
impl Ear {
    fn hear(&mut self) -> io::Result<(u8, Vec<u8>)> {
        let mut long = [0; 4];
        self.line.read_exact(&mut long)?;
        let long = u32::from_be_bytes(long) as usize;
        if !(17..=self.most).contains(&long) { return oops("too long") }
        let mut bytes = vec![0; long];
        self.line.read_exact(&mut bytes)?;
        let number = self.lock.number();
        let Ok(plain) = self.lock.key.open_in_place(number, aead::Aad::empty(), &mut bytes) else { return oops("not from them") };
        let n = plain.len();
        bytes.truncate(n);
        Ok((bytes.remove(0), bytes))
    }
    fn words(&mut self) -> io::Result<Value> { match self.hear()? { (0, bytes) => Ok(serde_json::from_slice(&bytes)?), _ => oops("not words") } }
}
struct Keys { all: [u8; 32], root: [u8; 32] }
impl Keys { fn get(&self, what: &str) -> [u8; 32] { mac(&self.root, &[what.as_bytes(), &[1]]) } }
/// Both make a new secret for every line. The computer first says which one it is going to show, so nobody in between can look for one that fits.
fn greet(line: &mut TcpStream) -> io::Result<Keys> {
    let own = agreement::EphemeralPrivateKey::generate(&agreement::ECDH_P256, &SystemRandom::new()).map_err(|_| io::ErrorKind::Other)?;
    let shown = own.compute_public_key().map_err(|_| io::ErrorKind::Other)?;
    let promise = sum(&[shown.as_ref()]);
    line.write_all(&[HELLO, &promise].concat())?;
    let mut theirs = [0; 65];
    line.read_exact(&mut theirs)?;
    line.write_all(shown.as_ref())?;
    let all = sum(&[HELLO, &promise, &theirs, shown.as_ref()]);
    let root = agreement::agree_ephemeral(own, &agreement::UnparsedPublicKey::new(&agreement::ECDH_P256, theirs), |both| mac(&all, &[both])).or_else(|_| oops("no key"))?;
    Ok(Keys { all, root })
}

// ---- who knows whom

#[derive(Serialize, Deserialize, Default)]
struct Known { me: String, friends: HashMap<String, String>, #[serde(default)] at: Option<SocketAddr>, /** What you typed, when it can't be found by itself. */ #[serde(default)] name: Option<String> }
struct Line { say: mpsc::Sender<Out>, socket: TcpStream, sure: bool, see: [u8; 3], mine: bool, theirs: bool, id: String, keep: [u8; 32] }
enum Out { Say(Value), Note(u64, String, bool) }
type Tell = Box<dyn Fn(Value) + Send + Sync>;
pub struct Bring { file: PathBuf, notes: Arc<Notes>, tell: Tell, known: Mutex<Known>, meeting: AtomicBool, wake: Condvar, asleep: Mutex<()>, line: Mutex<Option<Line>>, next: AtomicU64, told: AtomicU64, #[cfg(test)] near: Option<SocketAddr> }

impl Bring {
    pub fn open(data: &Path, notes: Arc<Notes>, tell: Tell) -> Self {
        let file = data.join("phone");
        let mut known: Known = fs::read(&file).ok().and_then(|b| os::unseal(&b)).and_then(|b| serde_json::from_slice(&b).ok()).unwrap_or_default();
        if known.me.is_empty() { let mut me = [0; 16]; let _ = SystemRandom::new().fill(&mut me); known.me = BASE64_STANDARD.encode(me) }
        Bring { file, notes, tell, known: Mutex::new(known), meeting: Default::default(), wake: Default::default(), asleep: Default::default(), line: Default::default(), next: Default::default(), told: Default::default(), #[cfg(test)] near: None }
    }
    fn save(&self, known: &Known) { if let Some(sealed) = serde_json::to_vec(known).ok().and_then(|b| os::seal(&b)) { let new = self.file.with_extension("new"); if fs::write(&new, sealed).is_ok() { let _ = fs::rename(new, &self.file); } } }
    /// Each one has a number, because a reply can reach the page after news that are newer.
    pub fn state(&self) -> Value {
        let line = self.line.lock().unwrap();
        let known = self.known.lock().unwrap();
        json!({ "known": !known.friends.is_empty(), "near": line.as_ref().is_some_and(|l| l.sure), "see": line.as_ref().filter(|l| !l.sure).map(|l| l.see), "said": line.as_ref().is_some_and(|l| l.mine), "name": known.name, "n": self.told.fetch_add(1, SeqCst) + 1 })
    }
    fn news(&self) { let mut state = self.state(); state["do"] = "line".into(); (self.tell)(state) }
    fn wake(&self) { let _guard = self.asleep.lock().unwrap(); self.wake.notify_all() }
    /// Once you have said yes on both, they know each other.
    fn agree(&self, line: &mut Line) {
        if line.sure || !line.mine || !line.theirs { return }
        line.sure = true;
        self.meeting.store(false, SeqCst);
        let mut known = self.known.lock().unwrap();
        known.friends.insert(line.id.clone(), BASE64_STANDARD.encode(line.keep));
        self.save(&known);
    }
    fn hang_up(&self) { if let Some(line) = self.line.lock().unwrap().as_ref() { let _ = line.socket.shutdown(Shutdown::Both); } }

    // ---- what the page can ask for
    fn meet(&self, on: bool, name: Option<String>) -> Value {
        if let Some(name) = name { let mut known = self.known.lock().unwrap(); known.name = Some(name.trim().to_owned()).filter(|n| !n.is_empty()); self.save(&known) }
        self.meeting.store(on, SeqCst);
        if !on && self.line.lock().unwrap().as_ref().is_some_and(|l| !l.sure) { self.hang_up() }
        self.wake(); self.state()
    }
    /// Whether the three signs are the same on both.
    fn same(&self, yes: bool) {
        if let Some(line) = self.line.lock().unwrap().as_mut().filter(|l| !l.sure) {
            let _ = line.say.send(Out::Say(json!({ "do": if yes { "yes" } else { "no" } })));
            if yes { line.mine = true; self.agree(line) } else { let socket = line.socket.try_clone(); std::thread::spawn(move || { std::thread::sleep(Duration::from_millis(200)); if let Ok(s) = socket { let _ = s.shutdown(Shutdown::Both); } }); }
        }
        self.news()
    }
    /// One note, or all of them.
    fn send(&self, file: Option<String>) -> Reply<usize> {
        let line = self.line.lock().unwrap();
        let line = line.as_ref().filter(|l| l.sure).ok_or(AWAY)?;
        let all = file.is_none();
        let files = file.map_or_else(|| self.notes.all().into_iter().map(|n| n.file).collect(), |f| vec![f]);
        for file in &files { line.say.send(Out::Note(self.next.fetch_add(1, SeqCst) + 1, file.clone(), all)).map_err(|_| AWAY)? }
        Ok(files.len())
    }
    fn forget(&self) { { let mut known = self.known.lock().unwrap(); known.friends.clear(); known.at = None; self.save(&known) } self.hang_up(); self.news() }

    // ---- finding the phone
    fn look_around(&self, last: Option<SocketAddr>) -> Vec<SocketAddr> {
        #[cfg(test)]
        if let Some(near) = self.near { return vec![near] }
        #[cfg(feature = "driven")]
        if let Ok(at) = std::env::var("SOMETHING_NEAR") { return at.parse().into_iter().collect() }
        look_around(last)
    }
    /// Runs as long as the window does.
    pub fn seek(&self) {
        let mut strangers: HashMap<SocketAddr, Instant> = HashMap::new();
        loop {
            let meeting = self.meeting.load(SeqCst);
            let (alone, last, name) = { let known = self.known.lock().unwrap(); (known.friends.is_empty(), known.at, known.name.clone()) };
            if meeting || !alone {
                strangers.retain(|_, when| when.elapsed() < Duration::from_secs(if meeting { 2 } else { 45 }));
                let mut found = self.look_around(last);
                for at in name.iter().flat_map(|n| named(n)).take(4) { if !found.contains(&at) { found.push(at) } }
                for at in found {
                    if strangers.contains_key(&at) { continue }
                    let was_sure = self.call(at).unwrap_or(false);
                    let had = self.line.lock().unwrap().take();
                    if let Some(line) = had { let _ = line.socket.shutdown(Shutdown::Both); self.news() }
                    if !was_sure { strangers.insert(at, Instant::now()); }
                }
            }
            let guard = self.asleep.lock().unwrap();
            // Asking is cheap, but a phone that isn't there doesn't have to be asked all the time.
            let _ = self.wake.wait_timeout(guard, Duration::from_millis(if meeting { 700 } else if alone { 3_600_000 } else { 3500 }));
        }
    }
    /// One line to one phone, until it ends. Says whether it was one we know.
    fn call(&self, at: SocketAddr) -> io::Result<bool> {
        let mut socket = TcpStream::connect_timeout(&at, Duration::from_secs(3))?;
        socket.set_nodelay(true)?; socket.set_read_timeout(Some(Duration::from_secs(5)))?; socket.set_write_timeout(Some(PATIENCE))?;
        let keys = greet(&mut socket)?;
        let mut mouth = Mouth { line: socket.try_clone()?, lock: Lock::new(&keys.get("computer")) };
        let mut ear = Ear { line: socket.try_clone()?, lock: Lock::new(&keys.get("phone")), most: 4096 };
        // First who we are, then that we really are the one from last time.
        let meeting = self.meeting.load(SeqCst);
        mouth.say(&json!({ "id": self.known.lock().unwrap().me, "meet": meeting }))?;
        let hello = ear.words()?;
        let Some(id) = hello["id"].as_str().filter(|id| !id.is_empty() && id.len() < 64).map(str::to_owned) else { return oops("nobody") };
        let key = self.known.lock().unwrap().friends.get(&id).and_then(|k| BASE64_STANDARD.decode(k).ok());
        mouth.say(&json!({ "proof": key.as_ref().map(|k| BASE64_STANDARD.encode(mac(k, &[b"computer", &keys.all]))) }))?;
        let proof = ear.words()?["proof"].as_str().and_then(|p| BASE64_STANDARD.decode(p).ok());
        let sure = match (&key, &proof) { (Some(key), Some(proof)) => hmac::verify(&hmac::Key::new(hmac::HMAC_SHA256, key), &[b"phone".as_slice(), &keys.all].concat(), proof).is_ok(), _ => false };
        if !sure && !(meeting && hello["meet"] == true) { return Ok(false) }
        let (say, hear) = mpsc::channel();
        let see = keys.get("see");
        *self.line.lock().unwrap() = Some(Line { say: say.clone(), socket: socket.try_clone()?, sure, see: [see[0], see[1], see[2]], mine: false, theirs: false, id, keep: keys.get("keep") });
        if sure { let mut known = self.known.lock().unwrap(); if known.at != Some(at) { known.at = Some(at); self.save(&known) } }
        socket.set_read_timeout(Some(PATIENCE))?; ear.line.set_read_timeout(Some(PATIENCE))?;
        self.news();
        ear.most = LONG;
        let over = socket.try_clone()?;
        let end = std::thread::scope(|s| {
            s.spawn(move || { let _ = self.speak(mouth, hear); let _ = over.shutdown(Shutdown::Both); });
            let end = self.listen(&mut ear, &say);
            // The one that speaks ends with the line.
            if let Some(line) = self.line.lock().unwrap().as_mut() { line.say = mpsc::channel().0; }
            drop(say); let _ = socket.shutdown(Shutdown::Both);
            end
        });
        let sure = self.line.lock().unwrap().as_ref().is_some_and(|l| l.sure);
        end.map(|()| sure).or(Ok(sure))
    }

    // ---- what is on its way
    fn speak(&self, mut mouth: Mouth, hear: mpsc::Receiver<Out>) -> io::Result<()> {
        loop {
            match hear.recv_timeout(Duration::from_secs(4)) {
                Ok(Out::Say(what)) => mouth.say(&what)?,
                Ok(Out::Note(id, file, all)) => {
                    let Some(note) = self.notes.whole(&file) else { (self.tell)(json!({ "do": "missed", "id": id, "why": "It’s gone." })); continue };
                    // Pictures that are gone are left out. The words still go.
                    let pictures: Vec<(String, Vec<u8>)> = self.notes.shown(&note.text).into_iter().filter(|p| fs::metadata(p).is_ok_and(|m| m.len() <= BIG)).filter_map(|p| Some((p.file_name()?.to_str()?.to_owned(), fs::read(&p).ok()?))).collect();
                    mouth.say(&json!({ "do": "note", "id": id, "file": note.file, "text": note.text, "time": note.time, "all": all, "pictures": pictures.iter().map(|(name, bytes)| json!({ "name": name, "size": bytes.len() })).collect::<Vec<_>>() }))?;
                    for (_, bytes) in &pictures { for piece in bytes.chunks(PIECE) { mouth.send(1, piece)? } }
                }
                Err(mpsc::RecvTimeoutError::Timeout) => mouth.say(&json!({ "do": "here" }))?,
                Err(mpsc::RecvTimeoutError::Disconnected) => return Ok(()),
            }
        }
    }
    fn listen(&self, ear: &mut Ear, say: &mpsc::Sender<Out>) -> io::Result<()> {
        let mut coming: Option<Coming> = None;
        loop {
            match ear.hear()? {
                (1, bytes) => match &mut coming { Some(c) => c.piece(&bytes)?, None => return oops("nobody asked") },
                (_, bytes) => {
                    let said: Value = serde_json::from_slice(&bytes)?;
                    let (id, mut guard) = (said["id"].as_u64().unwrap_or(0), self.line.lock().unwrap());
                    let Some(line) = guard.as_mut() else { return Ok(()) };
                    match said["do"].as_str().unwrap_or("") {
                        "yes" if !line.sure => { line.theirs = true; self.agree(line); drop(guard); self.news() }
                        "no" => return Ok(()),
                        "note" if line.sure && coming.is_none() => coming = Some(Coming::new(&said)?),
                        "caught" => (self.tell)(json!({ "do": "there", "id": id, "how": said["how"] })),
                        "missed" => (self.tell)(json!({ "do": "missed", "id": id, "why": said["why"].as_str().unwrap_or(LOST) })),
                        _ => {}
                    }
                }
            }
            if let Some(done) = coming.take_if(|c| c.whole()) {
                let (id, all) = (done.id, done.all);
                let answer = match done.land(&self.notes) {
                    Ok((file, how)) => { if how != Landed::Same && how != Landed::Older { (self.tell)(json!({ "do": "came", "file": file, "all": all, "how": how })) } json!({ "do": "caught", "id": id, "how": how }) }
                    Err(e) => json!({ "do": "missed", "id": id, "why": words(e) }),
                };
                let _ = say.send(Out::Say(answer));
            }
        }
    }
}

/// A note that is coming, with its pictures. Nothing is written before all of it is there.
struct Coming { id: u64, all: bool, file: String, text: String, time: u64, pictures: Vec<(String, usize, Vec<u8>)>, at: usize }
impl Coming {
    fn new(said: &Value) -> io::Result<Self> {
        let word = |name: &str| said[name].as_str().map(str::to_owned).ok_or(io::ErrorKind::InvalidData);
        let pictures: Vec<_> = said["pictures"].as_array().into_iter().flatten().map(|p| (p["name"].as_str().unwrap_or("").to_owned(), p["size"].as_u64().unwrap_or(u64::MAX), vec![])).collect();
        if pictures.len() > 500 || pictures.iter().any(|p| p.1 > BIG) { return oops("too much") }
        let mut new = Coming { id: said["id"].as_u64().unwrap_or(0), all: said["all"] == true, file: word("file")?, text: word("text")?, time: said["time"].as_u64().unwrap_or(0), pictures: pictures.into_iter().map(|(n, s, b)| (n, s as usize, b)).collect(), at: 0 };
        new.on(); Ok(new)
    }
    fn on(&mut self) { while self.pictures.get(self.at).is_some_and(|p| p.2.len() == p.1) { self.at += 1 } }
    fn piece(&mut self, bytes: &[u8]) -> io::Result<()> {
        let Some(p) = self.pictures.get_mut(self.at).filter(|p| p.2.len() + bytes.len() <= p.1) else { return oops("too much") };
        p.2.extend_from_slice(bytes); self.on(); Ok(())
    }
    fn whole(&self) -> bool { self.at == self.pictures.len() }
    fn land(self, notes: &Notes) -> io::Result<(String, Landed)> {
        let mut text = self.text;
        for (name, _, bytes) in &self.pictures {
            // They are called by what is in them, so the same one gets the same name here.
            let here = notes.keep(name.rsplit('.').next().unwrap_or(""), bytes)?;
            let there = format!("pictures/{name}");
            if here != there && notes.plain_picture(name) { text = text.replace(&there, &here) }
        }
        notes.land(&self.file, &text, self.time, self.all)
    }
}

/// Every address this computer has in a network at home.
fn mine() -> Vec<Ipv4Addr> {
    let mut all = vec![];
    // Nothing is sent by this. It only says which way it would go.
    if let Ok(IpAddr::V4(ip)) = UdpSocket::bind("0.0.0.0:0").and_then(|s| { s.connect("192.0.2.1:9")?; s.local_addr() }).map(|a| a.ip()) { all.push(ip) }
    #[cfg(windows)]
    if let Ok(name) = std::env::var("COMPUTERNAME") { for at in (name.as_str(), 0).to_socket_addrs().into_iter().flatten() { if let IpAddr::V4(ip) = at.ip() { if !all.contains(&ip) { all.push(ip) } } } }
    all.retain(|ip| ip.is_private() || ip.is_link_local());
    all
}
/// Asks everybody in the network whether they are a phone with Something open. Only phones that know somebody, or want to, say yes.
fn look_around(last: Option<SocketAddr>) -> Vec<SocketAddr> {
    let mut found: Vec<SocketAddr> = vec![];
    let ears: Vec<UdpSocket> = mine().into_iter().filter_map(|ip| {
        let ear = UdpSocket::bind((ip, 0)).ok()?;
        ear.set_broadcast(true).ok()?; ear.set_read_timeout(Some(Duration::from_millis(40))).ok()?;
        let [a, b, c, _] = ip.octets();
        let _ = ear.send_to(ASK, (Ipv4Addr::BROADCAST, PORT)); let _ = ear.send_to(ASK, (Ipv4Addr::new(a, b, c, 255), PORT));
        // Some routers don't pass on what is for everybody.
        if let Some(last) = last { let _ = ear.send_to(ASK, last); }
        Some(ear)
    }).collect();
    let from = Instant::now();
    while !ears.is_empty() && from.elapsed() < Duration::from_millis(900) {
        for ear in &ears { let mut said = [0; 64]; if let Ok((n, who)) = ear.recv_from(&mut said) { let at = SocketAddr::new(who.ip(), PORT); if &said[..n] == ANSWER && !found.contains(&at) { found.push(at) } } }
    }
    found
}
/// Where something is that you typed: an address, or a name that this computer or its network knows.
fn named(name: &str) -> Vec<SocketAddr> {
    if let Ok(at) = name.parse::<SocketAddr>() { return vec![at] }
    (name, PORT).to_socket_addrs().map(|all| all.collect()).unwrap_or_default()
}

/// What is going on between the two, and everything you can do about it.
#[tauri::command(async)]
pub fn bring(state: State<App>, what: String, file: Option<String>, on: Option<bool>, name: Option<String>) -> Reply<Value> {
    let bring = &state.bring;
    match what.as_str() {
        "meet" => return Ok(bring.meet(on.unwrap_or(false), name)),
        "same" => bring.same(on.unwrap_or(false)),
        "note" => return bring.send(Some(file.ok_or("It’s gone.")?)).map(Value::from),
        "all" => return bring.send(None).map(Value::from),
        "forget" => bring.forget(),
        _ => {}
    }
    Ok(bring.state())
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::process::{Command, Stdio};
    /// The whole way, with a phone that answers. tests/other.mjs plays the phone.
    #[test]
    fn with_a_phone() {
        let mut phone = Command::new("node").arg("tests/phone.mjs").stdin(Stdio::null()).stdout(Stdio::piped()).spawn().expect("the test needs node");
        let out = phone.stdout.take().unwrap();
        let (tell, lines) = mpsc::channel::<String>();
        std::thread::spawn(move || for line in io::BufRead::lines(io::BufReader::new(out)).map_while(Result::ok) { let _ = tell.send(line); });
        let next = || lines.recv_timeout(Duration::from_secs(20)).expect("the phone said nothing");
        let port: u16 = next().parse().unwrap();
        let d = tempfile::tempdir().unwrap();
        let notes = Arc::new(Notes::open(d.path().join("Something")));
        let gif = notes.keep("gif", &vec![7; 600_001]).unwrap();
        let own = format!("popcorn ![]({gif})\n\n<!-- something {{\"made\":5}} -->\n");
        fs::write(notes.folder.join("Movie.md"), &own).unwrap();
        let (tell, told) = mpsc::channel();
        let tell = Mutex::new(tell);
        let mut bring = Bring::open(d.path(), notes.clone(), Box::new(move |v| { let _ = tell.lock().unwrap().send(v); }));
        bring.near = Some(SocketAddr::from(([127, 0, 0, 1], port)));
        let bring: &'static Bring = Box::leak(Box::new(bring));
        std::thread::spawn(|| bring.seek());
        let wait = |what: &str| loop { let v = told.recv_timeout(Duration::from_secs(20)).unwrap_or_else(|_| panic!("never: {what}")); if v["do"] == what || what == "see" && v["see"].is_array() || what == "near" && v["near"] == true { return v } };
        assert_eq!(bring.send(None), Err(AWAY.into()));
        bring.meet(true, None);
        let see = wait("see")["see"].to_string();
        assert_eq!(next(), format!("see {see}"));
        bring.same(true); wait("near");
        assert_eq!(bring.send(Some("Movie.md".into())), Ok(1));
        assert_eq!(next(), format!("got Movie.md {} 600001", own.len()));
        assert_eq!(wait("there")["how"], "new");
        // The phone brings one back, with a picture under another name.
        let came = wait("came");
        assert_eq!((came["file"].as_str(), came["how"].as_str()), (Some("From the phone.md"), Some("new")));
        let here = fs::read_to_string(notes.folder.join("From the phone.md")).unwrap();
        assert_eq!(fs::read(notes.shown(&here).remove(0)).unwrap(), vec![9; 300_000]);
        // Next time they know each other, without anybody saying yes.
        assert_eq!(next(), "bye"); wait("near");
        assert_eq!(next(), "again");
        bring.forget(); assert_eq!(bring.state()["known"], false);
        let _ = phone.kill(); let _ = phone.wait();
    }
}
