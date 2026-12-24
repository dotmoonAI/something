//! Your notes are plain files in Documents/Something. The name of the file is the title, the text is the text, and how a note
//! looks is one comment at its end that nobody sees. Any other app can open them.
use percent_encoding::percent_decode_str;
use serde::Serialize;
use sha2::{Digest, Sha256};
use std::{collections::HashMap, fs, io, path::{Path, PathBuf}, sync::Mutex, time::{SystemTime, UNIX_EPOCH}};

/// Nobody writes more than this in one note.
const MOST: u64 = 4 << 20;
pub const PICTURES: &str = "pictures";
const KINDS: [(&str, &str); 12] = [("gif", "image/gif"), ("png", "image/png"), ("jpg", "image/jpeg"), ("jpeg", "image/jpeg"), ("webp", "image/webp"), ("avif", "image/avif"), ("bmp", "image/bmp"), ("mp4", "video/mp4"), ("webm", "video/webm"), ("mov", "video/quicktime"), ("m4a", "audio/mp4"), ("ogg", "audio/ogg")];

#[derive(Clone, Debug, PartialEq, Serialize)]
pub struct Note { pub file: String, pub text: String, pub time: u64 }
#[derive(Debug, PartialEq, Serialize)]
pub struct Saved { pub file: String, #[serde(skip_serializing_if = "Option::is_none")] pub theirs: Option<String> }
#[derive(Serialize)]
pub struct News { pub notes: Vec<Note>, pub gone: Vec<String> }

/// What became of a note that came from your phone.
#[derive(Clone, Copy, Debug, PartialEq, Serialize)]
#[serde(rename_all = "lowercase")]
pub enum Landed { New, Changed, Same, Beside, Older }

type Mark = [u8; 32];
fn mark(text: &str) -> Mark { Sha256::digest(text).into() }
fn time(path: &Path) -> u64 { fs::metadata(path).and_then(|m| m.modified()).unwrap_or(SystemTime::now()).duration_since(UNIX_EPOCH).map_or(0, |d| d.as_millis() as u64) }

pub struct Notes { pub folder: PathBuf, seen: Mutex<HashMap<String, Mark>> }
impl Notes {
    pub fn open(folder: PathBuf) -> Self { let _ = fs::create_dir_all(folder.join(PICTURES)); Notes { folder, seen: Mutex::default() } }
    fn names(&self) -> Vec<String> {
        fs::read_dir(&self.folder).into_iter().flatten().flatten().filter_map(|e| e.file_name().into_string().ok()).filter(|n| plain(n) && n.to_lowercase().ends_with(".md")).collect()
    }
    fn read(&self, file: &str) -> Option<String> {
        let path = self.folder.join(file);
        if fs::metadata(&path).ok().is_none_or(|m| !m.is_file() || m.len() > MOST) { return None }
        Some(String::from_utf8_lossy(&fs::read(path).ok()?).trim_start_matches('\u{feff}').replace("\r\n", "\n"))
    }
    /// Everything, or only what somebody else changed since you last looked.
    pub fn news(&self, all: bool) -> News {
        let mut seen = self.seen.lock().unwrap();
        if all { seen.clear() }
        let names = self.names();
        let gone: Vec<String> = seen.keys().filter(|f| !names.contains(f)).cloned().collect();
        for file in &gone { seen.remove(file); }
        let notes = names.into_iter().filter_map(|file| {
            let text = self.read(&file)?;
            if seen.insert(file.clone(), mark(&text)) == Some(mark(&text)) { return None }
            Some(Note { time: time(&self.folder.join(&file)), file, text })
        }).collect();
        News { notes, gone }
    }
    /// Writes a note down. If somebody else wrote in it since you last looked, nothing is written and you get theirs.
    pub fn save(&self, file: Option<&str>, name: &str, text: &str) -> io::Result<Saved> {
        let mut seen = self.seen.lock().unwrap();
        let was = file.filter(|f| plain(f) && self.folder.join(f).is_file());
        if let Some(file) = was {
            if let Some(theirs) = self.read(file).filter(|t| seen.get(file) != Some(&mark(t)) && t != text) {
                seen.insert(file.into(), mark(&theirs));
                return Ok(Saved { file: file.into(), theirs: Some(theirs) });
            }
        }
        let now = self.free(name, was);
        fs::create_dir_all(&self.folder)?;
        // First next to it, then in its place: a power cut never leaves half a note.
        let half = self.folder.join(format!(".{now}.half"));
        fs::write(&half, text)?;
        fs::rename(&half, self.folder.join(&now))?;
        if let Some(was) = was.filter(|w| *w != now) { let _ = same(was, &now).then_some(Ok(())).unwrap_or_else(|| fs::remove_file(self.folder.join(was))); seen.remove(was); }
        seen.insert(now.clone(), mark(text));
        Ok(Saved { file: now, theirs: None })
    }
    /// A file name for this title that isn't taken by another note.
    fn free(&self, name: &str, was: Option<&str>) -> String {
        let base = tame(name);
        (1..).map(|n| if n == 1 { format!("{base}.md") } else { format!("{base} {n}.md") }).find(|f| was.is_some_and(|w| same(w, f)) || !self.folder.join(f).exists()).unwrap()
    }
    // ---- what other apps do. They write like any other program would, so the page hears about it the usual way.

    pub fn all(&self) -> Vec<Note> { let mut all: Vec<Note> = self.names().into_iter().filter_map(|file| Some(Note { text: self.read(&file)?, time: time(&self.folder.join(&file)), file })).collect(); all.sort_by_key(|n| std::cmp::Reverse(n.time)); all }
    /// The one they mean: by its file, or by its name however they wrote it.
    pub fn one(&self, name: &str) -> Option<Note> { let want = name.trim().to_lowercase(); self.all().into_iter().find(|n| [n.file.to_lowercase(), n.title().to_lowercase(), n.file.trim_end_matches(".md").to_lowercase()].contains(&want)) }
    pub fn add(&self, title: &str, text: &str) -> io::Result<String> {
        let _turn = self.seen.lock().unwrap();
        let file = self.free(title, None);
        let look = if file.trim_end_matches(".md") == title { String::new() } else { format!("\n\n<!-- something {} -->", serde_json::json!({ "title": title }).to_string().replace('>', "\\u003e")) };
        self.put(&file, &format!("{}{look}\n", text.trim_end()))?;
        Ok(file)
    }
    pub fn append(&self, note: &Note, text: &str) -> io::Result<()> {
        let _turn = self.seen.lock().unwrap();
        let now = self.read(&note.file).ok_or(io::ErrorKind::NotFound)?;
        let (words, look) = split(&now);
        self.put(&note.file, &format!("{}\n{}\n{}", words.trim_end(), text.trim(), if look.is_empty() { String::new() } else { format!("\n{look}\n") }))
    }
    /// One file as it is.
    pub fn whole(&self, file: &str) -> Option<Note> { if !plain(file) { return None } Some(Note { text: self.read(file)?, time: time(&self.folder.join(file)), file: file.into() }) }
    /// One that comes from your phone. The same note takes the place of the one that is here, but never of a newer one: then both stay, or with all of them at once it is left alone.
    pub fn land(&self, name: &str, text: &str, when: u64, all: bool) -> io::Result<(String, Landed)> {
        let _turn = self.seen.lock().unwrap();
        let made = |text: &str| look(text)["made"].as_u64().filter(|m| *m > 0);
        let new = made(text);
        let was = new.and_then(|_| self.names().into_iter().find_map(|file| { let own = self.read(&file)?; (made(&own) == new).then_some((file, own)) }));
        let name = name.trim_end_matches(".md");
        let (file, how) = match &was {
            None => (self.free(name, None), Landed::New),
            Some((file, own)) if own == text => return Ok((file.clone(), Landed::Same)),
            Some((file, _)) if time(&self.folder.join(file)) > when => {
                if all { return Ok((file.clone(), Landed::Older)) }
                (self.free(name, None), Landed::Beside)
            }
            Some((file, _)) => (self.free(name, Some(file)), Landed::Changed),
        };
        // Beside the other one it is a note of its own.
        let text = if how == Landed::Beside { let own = new.unwrap_or(0); text.replacen(&format!("\"made\":{own}"), &format!("\"made\":{}", own + 1), 1) } else { text.into() };
        self.put(&file, &text)?;
        if when > 0 { let _ = fs::File::options().append(true).open(self.folder.join(&file)).and_then(|f| f.set_modified(UNIX_EPOCH + std::time::Duration::from_millis(when))); }
        if let Some((old, _)) = was.filter(|(old, _)| how == Landed::Changed && !same(old, &file)) { let _ = fs::remove_file(self.folder.join(old)); }
        Ok((file, how))
    }
    /// What is kept that this text shows.
    pub fn shown(&self, text: &str) -> Vec<PathBuf> {
        let mut all = vec![];
        for part in text.split("pictures/").skip(1) {
            let name: String = part.chars().take_while(|c| c.is_ascii_alphanumeric() || "._-".contains(*c)).collect();
            let path = self.folder.join(PICTURES).join(&name);
            if self.plain_picture(&name) && path.is_file() && !all.contains(&path) { all.push(path) }
        }
        all
    }
    pub fn plain_picture(&self, name: &str) -> bool { plain(name) && KINDS.iter().any(|k| name.rsplit('.').next().is_some_and(|e| e.eq_ignore_ascii_case(k.0))) }
    fn put(&self, file: &str, text: &str) -> io::Result<()> { fs::create_dir_all(&self.folder)?; let half = self.folder.join(format!(".{file}.half")); fs::write(&half, text)?; fs::rename(half, self.folder.join(file)) }

    pub fn throw(&self, file: &str) -> io::Result<()> {
        if !plain(file) { return Err(io::ErrorKind::InvalidInput.into()) }
        self.seen.lock().unwrap().remove(file);
        let path = self.folder.join(file);
        // Some places have no bin.
        if path.exists() { trash::delete(&path).or_else(|_| fs::remove_file(&path))? }
        Ok(())
    }
    /// Keeps a picture, a video or your voice next to the notes. The same one is kept once.
    pub fn keep(&self, kind: &str, bytes: &[u8]) -> io::Result<String> {
        let kind = kind.to_lowercase();
        if !KINDS.iter().any(|k| k.0 == kind) { return Err(io::ErrorKind::Unsupported.into()) }
        let name: String = Sha256::digest(bytes)[..8].iter().map(|b| format!("{b:02x}")).collect();
        let file = format!("{PICTURES}/{name}.{kind}");
        fs::create_dir_all(self.folder.join(PICTURES))?;
        if !self.folder.join(&file).exists() { fs::write(self.folder.join(&file), bytes)? }
        Ok(file)
    }
    /// What the page asks for: a kept file, and which part of it.
    pub fn kept(&self, path: &str, range: Option<&str>) -> Option<Kept> {
        let path = percent_decode_str(path.trim_start_matches('/')).decode_utf8().ok()?;
        let name = path.strip_prefix(PICTURES)?.strip_prefix('/').filter(|n| plain(n))?;
        let kind = KINDS.iter().find(|k| name.rsplit('.').next().is_some_and(|e| e.eq_ignore_ascii_case(k.0)))?.1;
        let bytes = fs::read(self.folder.join(PICTURES).join(name)).ok()?;
        let (all, part) = (bytes.len(), range.and_then(|r| r.strip_prefix("bytes=")).and_then(|r| r.split_once('-')));
        let Some((from, to)) = part.and_then(|(a, b)| Some((a.parse::<usize>().ok()?, b.parse::<usize>().unwrap_or(all.saturating_sub(1)).min(all.saturating_sub(1))))).filter(|(a, b)| a <= b && *b < all) else { return Some(Kept { kind, bytes, part: None }) };
        Some(Kept { kind, bytes: bytes[from..=to].to_vec(), part: Some(format!("bytes {from}-{to}/{all}")) })
    }
}
/// What it says, and the line that says how it looks.
fn split(text: &str) -> (&str, &str) { match text.rfind("<!-- something {") { Some(at) if text.trim_end().ends_with("-->") => (text[..at].trim_end(), text[at..].trim_end()), _ => (text.trim_end(), "") } }
fn look(text: &str) -> serde_json::Value { serde_json::from_str(split(text).1.trim_start_matches("<!-- something ").trim_end_matches("-->")).unwrap_or_default() }
impl Note {
    pub fn words(&self) -> &str { split(&self.text).0 }
    pub fn title(&self) -> String {
        look(&self.text)["title"].as_str().map(String::from).unwrap_or_else(|| self.file.trim_end_matches(".md").into())
    }
}
pub struct Kept { pub kind: &'static str, pub bytes: Vec<u8>, pub part: Option<String> }

/// Only a name, never a way somewhere else.
fn plain(name: &str) -> bool { !name.is_empty() && !name.starts_with('.') && !name.contains(['/', '\\', ':', '\0']) }
fn same(a: &str, b: &str) -> bool { a == b || cfg!(windows) && a.to_lowercase() == b.to_lowercase() }
/// A title as a file name that Windows and phones take too.
fn tame(title: &str) -> String {
    let mut name: String = title.chars().map(|c| if c.is_control() || "<>:\"/\\|?*".contains(c) { ' ' } else { c }).collect::<String>().split_whitespace().collect::<Vec<_>>().join(" ");
    while name.len() > 120 { name.pop(); }
    let name = name.trim_matches(['.', ' ']);
    let first = name.split('.').next().unwrap_or("").trim().to_uppercase();
    let taken = ["CON", "PRN", "AUX", "NUL"].contains(&first.as_str()) || first.len() == 4 && (first.starts_with("COM") || first.starts_with("LPT")) && first.ends_with(|c: char| c.is_ascii_digit());
    if name.is_empty() { "Note".into() } else if taken { format!("{name} note") } else { name.into() }
}

#[cfg(test)]
mod tests {
    use super::*;
    fn some() -> (tempfile::TempDir, Notes) { let d = tempfile::tempdir().unwrap(); let n = Notes::open(d.path().join("Something")); (d, n) }
    #[test]
    fn names() { for (title, name) in [("Movie night", "Movie night"), ("What?! a/b", "What ! a b"), ("  ..", "Note"), ("con", "con note"), ("com7.x", "com7.x note"), ("Café à noite…", "Café à noite…"), ("commander", "commander")] { assert_eq!(tame(title), name) } assert!(tame(&"é".repeat(300)).len() <= 120); }
    #[test]
    fn writes_and_renames() {
        let (_d, n) = some();
        let one = n.save(None, "A", "hi").unwrap().file;
        assert_eq!(one, "A.md");
        assert_eq!(n.save(None, "A", "other").unwrap().file, "A 2.md");
        assert_eq!(n.save(Some(&one), "B", "hi there").unwrap().file, "B.md");
        assert!(!n.folder.join("A.md").exists() && fs::read_to_string(n.folder.join("B.md")).unwrap() == "hi there");
        assert_eq!(n.save(Some("A 2.md"), "A", "same place").unwrap().file, "A.md");
        assert!(n.news(false).notes.is_empty());
        assert_eq!(fs::read_dir(&n.folder).unwrap().count(), 3);
    }
    #[test]
    fn never_writes_over_somebody_else() {
        let (_d, n) = some();
        n.save(None, "A", "mine").unwrap();
        fs::write(n.folder.join("A.md"), "mine\r\nand theirs").unwrap();
        assert_eq!(n.save(Some("A.md"), "A", "mine too").unwrap().theirs.as_deref(), Some("mine\nand theirs"));
        assert_eq!(fs::read_to_string(n.folder.join("A.md")).unwrap(), "mine\r\nand theirs");
        assert_eq!(n.save(Some("A.md"), "A", "both").unwrap().theirs, None);
        assert_eq!(fs::read_to_string(n.folder.join("A.md")).unwrap(), "both");
    }
    #[test]
    fn other_apps_write_too() {
        let (_d, n) = some();
        n.save(None, "A", "a\n\n<!-- something {\"color\":3} -->\n").unwrap();
        n.append(&n.one("a").unwrap(), "b").unwrap();
        assert_eq!(fs::read_to_string(n.folder.join("A.md")).unwrap(), "a\nb\n\n<!-- something {\"color\":3} -->\n");
        assert_eq!((n.add("What?", "hm").unwrap().as_str(), n.add("Plain", "x").unwrap().as_str()), ("What.md", "Plain.md"));
        assert_eq!((n.one("what?").unwrap().title().as_str(), n.one("What?").unwrap().words()), ("What?", "hm"));
        assert_eq!(fs::read_to_string(n.folder.join("Plain.md")).unwrap(), "x\n");
        assert_eq!(n.news(false).notes.len(), 3); assert!(n.one("nope").is_none());
    }
    #[test]
    fn a_note_from_the_phone_never_eats_a_newer_one() {
        let (_d, n) = some(); let text = |words: &str, made: u64| format!("{words}\n\n<!-- something {{\"made\":{made}}} -->\n");
        let now = time(&n.folder) + 60_000; let land = |name: &str, words: &str, made, when, all| n.land(name, &text(words, made), when, all).unwrap();
        assert_eq!(land("Trip.md", "one", 5, now, false), ("Trip.md".into(), Landed::New));
        assert_eq!(land("Trip.md", "one", 5, now, false).1, Landed::Same);
        assert_eq!(land("Trip.md", "two", 5, now + 10, false), ("Trip.md".into(), Landed::Changed));
        assert_eq!(land("Trip.md", "old", 5, now, true), ("Trip.md".into(), Landed::Older));
        assert_eq!(land("Trip.md", "old", 5, now, false), ("Trip 2.md".into(), Landed::Beside));
        assert_eq!(land("Beach.md", "three", 5, now + 20, false), ("Beach.md".into(), Landed::Changed));
        assert_eq!(land("../x.md", "four", 9, now, false).0, "x.md");
        let mut all: Vec<_> = n.all().iter().map(|n| (n.file.clone(), n.words().to_owned())).collect(); all.sort();
        assert_eq!(all, [("Beach.md", "three"), ("Trip 2.md", "old"), ("x.md", "four")].map(|(a, b)| (a.to_owned(), b.to_owned())));
    }
    #[test]
    fn hears_the_news() {
        let (_d, n) = some();
        n.save(None, "A", "a").unwrap();
        fs::write(n.folder.join("New.md"), "x").unwrap(); fs::write(n.folder.join("photo.png"), "x").unwrap();
        let news = n.news(false); assert_eq!((news.notes.len(), news.notes[0].file.as_str(), news.gone.len()), (1, "New.md", 0));
        fs::remove_file(n.folder.join("A.md")).unwrap();
        assert_eq!(n.news(false).gone, ["A.md"]); assert_eq!(n.news(true).notes.len(), 1);
    }
    #[test]
    fn keeps_pictures_and_nothing_else() {
        let (_d, n) = some();
        let file = n.keep("GIF", b"0123456789").unwrap();
        assert_eq!(n.keep("gif", b"0123456789").unwrap(), file);
        assert_eq!(n.kept(&format!("/{file}"), None).unwrap().bytes, b"0123456789");
        let part = n.kept(&file, Some("bytes=2-4")).unwrap(); assert_eq!((part.bytes.as_slice(), part.part.as_deref()), (&b"234"[..], Some("bytes 2-4/10")));
        assert_eq!(n.kept(&file, Some("bytes=8-")).unwrap().bytes, b"89"); assert_eq!(n.kept(&file, Some("bytes=50-")).unwrap().bytes.len(), 10);
        fs::write(n.folder.join("secret.gif"), "x").unwrap();
        for no in ["pictures/../secret.gif", "pictures/..%2Fsecret.gif", "secret.gif", "pictures/", "pictures/a.exe"] { assert!(n.kept(no, None).is_none(), "{no}") }
        assert!(n.keep("exe", b"x").is_err());
    }
}
