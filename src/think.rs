//! What finishes your sentences, and what it knows about you. What it knows is one small file on this computer that you can read
//! and erase. The server only passes your text on to a model and keeps none of it.
use crate::{account, update::OFFLINE, App, Reply};
use serde_json::{json, Value};
use std::{fs, path::{Path, PathBuf}, sync::Mutex, time::Duration};
use tauri::{AppHandle, Manager, State};

pub struct Think { file: PathBuf, me: Mutex<Vec<String>> }
impl Think {
    pub fn open(data: &Path) -> Self { let file = data.join("me.json"); Think { me: Mutex::new(fs::read(&file).ok().and_then(|b| serde_json::from_slice(&b).ok()).unwrap_or_default()), file } }
    pub fn me(&self) -> Vec<String> { self.me.lock().unwrap().clone() }
    fn keep(&self, now: Vec<String>) { let _ = serde_json::to_vec_pretty(&now).map(|b| fs::write(&self.file, b)); *self.me.lock().unwrap() = now; }
}

async fn ask(app: &AppHandle, wish: Value, patience: u64) -> Reply<Value> {
    let pass = account::pass(app).await?;
    let answer = account::http()?.post(format!("{}/functions/v1/notes", account::server())).header("apikey", account::KEY).bearer_auth(pass).timeout(Duration::from_secs(patience)).json(&wish).send().await.map_err(|_| OFFLINE)?;
    let status = answer.status().as_u16();
    let said: Value = answer.json().await.unwrap_or_default();
    if status < 400 { Ok(said) } else { Err(said["error"].as_str().unwrap_or("That didn’t work.").into()) }
}
/// What comes next at the cursor. Often that is nothing.
#[tauri::command]
pub async fn finish(app: AppHandle, title: String, before: String, after: String) -> Reply<String> {
    let me = app.state::<App>().think.me();
    Ok(ask(&app, json!({ "title": title, "before": before, "after": after, "about": me }), 7).await?["text"].as_str().unwrap_or("").into())
}
/// Reads a note once more to know you a little better.
#[tauri::command]
pub async fn learn(app: AppHandle, text: String) -> Reply<Vec<String>> {
    let was = app.state::<App>().think.me();
    let said = ask(&app, json!({ "learn": text, "about": was }), 35).await?;
    let think = &app.state::<App>().think;
    // If you erased something while it was reading, that stays erased.
    let erased: Vec<String> = { let now = think.me(); was.into_iter().filter(|f| !now.contains(f)).collect() };
    if let Some(new) = said["about"].as_array() { think.keep(new.iter().filter_map(|f| f.as_str()).filter(|f| !erased.iter().any(|e| e == f)).map(String::from).collect()) }
    Ok(think.me())
}
/// Without a fact it forgets everything.
#[tauri::command]
pub fn forget(state: State<App>, fact: Option<String>) -> Vec<String> { let think = &state.think; think.keep(match fact { Some(fact) => think.me().into_iter().filter(|f| *f != fact).collect(), None => vec![] }); think.me() }

// ---- GIFs, from GIPHY. Only the word you look for goes there, straight from this computer.

const GIPHY: &str = "https://api.giphy.com";
fn key() -> Option<String> { if cfg!(feature = "driven") { if let Ok(key) = std::env::var("GIPHY_KEY") { return Some(key) } } option_env!("GIPHY_KEY").filter(|k| !k.is_empty()).map(String::from) }
pub fn gifs_here() -> bool { key().is_some() }
#[tauri::command]
pub async fn gifs(text: String, from: u32, tongue: String) -> Reply<Value> {
    let there = if cfg!(feature = "driven") { std::env::var("SOMETHING_GIFS").unwrap_or(GIPHY.into()) } else { GIPHY.into() };
    let key = key().ok_or("There are no GIFs in this version yet.")?;
    let what = if text.trim().is_empty() { "trending" } else { "search" };
    let mut link = reqwest::Url::parse(&format!("{there}/v1/gifs/{what}")).map_err(|_| "That didn’t work.")?;
    link.query_pairs_mut().append_pair("api_key", &key).append_pair("limit", "24").append_pair("offset", &from.to_string()).append_pair("rating", "pg-13");
    if what == "search" { link.query_pairs_mut().append_pair("q", &text.trim().chars().take(50).collect::<String>()).append_pair("lang", &tongue); }
    // Its address has the key in it, so an error never shows it.
    let answer = account::http()?.get(link).send().await.map_err(|_| OFFLINE)?;
    if answer.status().as_u16() == 429 { return Err("Too many GIFs for now. Try again later.".into()) }
    answer.error_for_status().map_err(|_| "That didn’t work.")?.json().await.map_err(|_| "That didn’t work.".into())
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn remembers_and_forgets() {
        let folder = tempfile::tempdir().unwrap();
        let think = Think::open(folder.path()); assert!(think.me().is_empty());
        think.keep(vec!["Ana is a friend".into(), "Has a dog".into()]); assert_eq!(Think::open(folder.path()).me().len(), 2);
        think.keep(vec![]); assert!(Think::open(folder.path()).me().is_empty());
        fs::write(folder.path().join("me.json"), "broken").unwrap(); assert!(Think::open(folder.path()).me().is_empty());
    }
}
