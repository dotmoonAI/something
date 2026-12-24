#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]
mod account;
mod bring;
mod chain;
mod notes;
mod os;
mod think;
mod update;

use base64::{prelude::BASE64_STANDARD, Engine};
use notes::{News, Notes, Saved};
use notify::{RecursiveMode, Watcher};
use serde_json::{json, Value};
use std::{fs, path::PathBuf, sync::{mpsc, Arc, Mutex}, time::{Duration, Instant}};
use tauri::{http::Response, ipc::{InvokeBody, Request}, AppHandle, Emitter, Manager, State, WebviewUrl, WebviewWindowBuilder};

type Reply<T> = Result<T, String>;
pub fn words(e: std::io::Error) -> String {
    use std::io::ErrorKind::*;
    match e.kind() { NotFound => "It’s gone.", PermissionDenied => "I’m not allowed to do that here.", StorageFull => "There’s no room left on this disk.", Unsupported => "I can’t keep that kind of file.", _ => "That didn’t work." }.into()
}

pub struct App { data: PathBuf, settings: Mutex<Value>, notes: Arc<Notes>, bring: bring::Bring, watcher: Mutex<Option<notify::RecommendedWatcher>>, portuguese: bool, next: Mutex<Option<PathBuf>>, account: account::Account, chain: chain::Chain, think: think::Think }
impl App {
    fn bare(data: PathBuf, notes: PathBuf, tell: impl Fn(Value) + Send + Sync + 'static) -> Self { let notes = Arc::new(Notes::open(notes)); App { bring: bring::Bring::open(&data, notes.clone(), Box::new(tell)), account: account::Account::open(&data), chain: Default::default(), think: think::Think::open(&data), data, notes, settings: Mutex::new(json!({})), watcher: Mutex::default(), portuguese: false, next: Mutex::default() } }
}

#[tauri::command(async)]
fn start(state: State<App>) -> Value { json!({ "settings": *state.settings.lock().unwrap(), "portuguese": state.portuguese, "version": env!("CARGO_PKG_VERSION"), "updated": update::spot(std::env::args()).is_some(), "account": state.account.name(), "notes": state.notes.news(true).notes, "gifs": think::gifs_here(), "me": state.think.me() }) }
#[tauri::command]
fn set(state: State<App>, name: String, value: Value) {
    let mut all = state.settings.lock().unwrap();
    all[name] = value;
    let _ = fs::write(state.data.join("settings.json"), all.to_string());
}
#[tauri::command(async)]
fn news(state: State<App>) -> News { state.notes.news(false) }
#[tauri::command(async)]
fn save(state: State<App>, file: Option<String>, name: String, text: String) -> Reply<Saved> { state.notes.save(file.as_deref(), &name, &text).map_err(words) }
#[tauri::command(async)]
fn throw(state: State<App>, file: String) -> Reply<()> { state.notes.throw(&file).map_err(words) }
/// The bytes come as they are. Where that isn't possible they come as text.
#[tauri::command(async)]
fn keep(state: State<App>, request: Request) -> Reply<String> {
    let kind = request.headers().get("kind").and_then(|k| k.to_str().ok()).unwrap_or("");
    match request.body() {
        InvokeBody::Raw(bytes) => state.notes.keep(kind, bytes),
        InvokeBody::Json(body) => state.notes.keep(kind, &body["data"].as_str().and_then(|d| BASE64_STANDARD.decode(d).ok()).ok_or("That didn’t work.")?),
    }.map_err(words)
}
#[tauri::command(async)]
fn folder(state: State<App>) -> Reply<()> { os::open(&state.notes.folder) }
#[tauri::command(async)]
fn browse(link: String) -> Reply<()> { if link.starts_with("https://") || link.starts_with("http://") { os::browse(&link) } else { Err("That didn’t work.".into()) } }

/// Says when somebody else changes your notes, but not more than a few times a second.
fn watch(app: &AppHandle) {
    let (state, (tell, hear), handle) = (app.state::<App>(), mpsc::channel(), app.clone());
    let watcher = notify::recommended_watcher(move |event: notify::Result<notify::Event>| if event.is_ok_and(|e| !e.kind.is_access()) { let _ = tell.send(()); });
    let Ok(mut watcher) = watcher else { return };
    if watcher.watch(&state.notes.folder, RecursiveMode::NonRecursive).is_err() { return }
    *state.watcher.lock().unwrap() = Some(watcher);
    std::thread::spawn(move || while hear.recv().is_ok() {
        let from = Instant::now();
        while from.elapsed() < Duration::from_millis(900) && hear.recv_timeout(Duration::from_millis(160)).is_ok() {}
        let _ = handle.emit_to("main", "changed", ());
    });
}

/// The version that is newer than this one, if there is one.
#[tauri::command]
async fn newest() -> Reply<Option<String>> { Ok(update::newer().await?.map(|n| n.version)) }
/// Brings the newest version and puts it where this one is. It runs from the next start on.
#[tauri::command]
async fn renew(app: AppHandle, state: State<'_, App>) -> Reply<()> {
    let new = update::newer().await?.ok_or("You have the newest.")?;
    let file = update::bring(&new, |far| { let _ = app.emit_to("main", "far", far); }).await?;
    let exe = std::env::current_exe().map_err(|e| e.to_string())?;
    update::swap(&exe, &file)?;
    // From now on this one goes by another name, so remember the right one.
    *state.next.lock().unwrap() = Some(exe);
    Ok(())
}
/// Makes room for the version that was just put in place. It opens exactly where this one stands.
#[tauri::command]
fn reopen(app: AppHandle, state: State<App>) -> Reply<()> {
    let Some(exe) = state.next.lock().unwrap().clone() else { return Ok(()) };
    let spot = app.get_webview_window("main").and_then(|w| { let (at, size) = (w.outer_position().ok()?, w.inner_size().ok()?); Some((at.x, at.y, size.width, size.height, w.is_maximized().unwrap_or(false))) }).unwrap_or_default();
    std::process::Command::new(exe).arg(update::flag(spot)).env("SOMETHING_AFTER", std::process::id().to_string()).spawn().map_err(|e| e.to_string())?;
    app.exit(0);
    Ok(())
}
/// The window waits until the page is drawn, so that you never see it empty.
#[tauri::command]
fn shown(app: AppHandle) { appear(&app) }
fn appear(app: &AppHandle) { if let Some(window) = app.get_webview_window("main") { let _ = window.show(); let _ = window.unminimize(); let _ = window.set_focus(); } }

/// Lets the tests on Linux look inside the page. Windows has this built in. Never in the app we ship.
#[cfg(all(feature = "driven", unix))]
fn driven(app: AppHandle) {
    use std::{io::{Read, Write}, net::TcpListener};
    let door = TcpListener::bind("127.0.0.1:9222").expect("the test needs port 9222");
    for mut line in door.incoming().flatten() {
        let mut code = String::new();
        let _ = line.read_to_string(&mut code);
        let mut answer = String::from("null");
        if let Some(window) = app.get_webview_window("main") {
            let _ = window.eval(format!("window.said=null;(async()=>{{{code}\n}})().then(v=>{{window.said={{ok:v??null}}}},e=>{{window.said={{error:String(e)}}}})"));
            for _ in 0..400 {
                let (send, hear) = mpsc::channel();
                let _ = window.eval_with_callback("window.said", move |said| { let _ = send.send(said); });
                answer = hear.recv_timeout(Duration::from_secs(3)).unwrap_or_default();
                if answer.starts_with('{') { break }
                std::thread::sleep(Duration::from_millis(20));
            }
        }
        let _ = line.write_all(answer.as_bytes());
    }
}

const BLACK: tauri::window::Color = tauri::window::Color(0, 0, 0, 255);
fn main() {
    // Started by an AI app: then it only passes on what that one wants.
    if std::env::args().nth(1).as_deref() == Some("--mcp") { return chain::bridge() }
    update::clean_up();
    tauri::Builder::default()
        .plugin(tauri_plugin_single_instance::init(|app, _, _| appear(app)))
        .register_asynchronous_uri_scheme_protocol("kept", |context, request, answer| {
            let app = context.app_handle().clone();
            tauri::async_runtime::spawn_blocking(move || {
                let range = request.headers().get("range").and_then(|r| r.to_str().ok());
                let reply = match app.state::<App>().notes.kept(request.uri().path(), range) {
                    Some(k) => {
                        let mut reply = Response::builder().status(if k.part.is_some() { 206 } else { 200 }).header("content-type", k.kind).header("accept-ranges", "bytes").header("cache-control", "max-age=31536000, immutable");
                        if let Some(part) = k.part { reply = reply.header("content-range", part) }
                        reply.body(k.bytes)
                    }
                    None => Response::builder().status(404).body(vec![]),
                };
                if let Ok(reply) = reply { answer.respond(reply) }
            });
        })
        .invoke_handler(tauri::generate_handler![start, set, news, save, throw, keep, folder, browse, newest, renew, reopen, shown, think::finish, think::learn, think::forget, think::gifs, chain::chain, bring::bring, account::sign_in, account::sign_in_stop, account::sign_out])
        .setup(|app| {
            let data = app.path().app_data_dir()?;
            fs::create_dir_all(&data)?;
            let settings = fs::read(data.join("settings.json")).ok().and_then(|b| serde_json::from_slice(&b).ok()).filter(Value::is_object).unwrap_or_else(|| json!({}));
            let notes = dirs::document_dir().or_else(dirs::home_dir).unwrap_or_else(|| data.clone()).join("Something");
            app.manage(App { settings: Mutex::new(settings), portuguese: os::portuguese(), ..App::bare(data, notes, { let app = app.handle().clone(); move |what| { let _ = app.emit_to("main", "bring", what); } }) });
            let mut args = String::from("--disable-features=msWebOOUI,msPdfOOUI,msSmartScreenProtection --disable-background-networking --autoplay-policy=no-user-gesture-required");
            if cfg!(feature = "driven") { args += " --remote-debugging-port=9222 --remote-allow-origins=*" }
            let window = WebviewWindowBuilder::new(app, "main", WebviewUrl::App("index.html".into()))
                .title("Something").inner_size(1200.0, 750.0).min_inner_size(480.0, 420.0).center().visible(false)
                .decorations(false).shadow(true).background_color(BLACK)
                // The page takes what you drop on it.
                .disable_drag_drop_handler()
                .additional_browser_args(&args)
                .on_navigation(|url| url.host_str() == Some("tauri.localhost") || url.scheme() == "tauri")
                .build()?;
            if let Some((x, y, w, h, full)) = update::spot(std::env::args()).filter(|s| s.2 > 200 && s.3 > 200) {
                let _ = window.set_position(tauri::PhysicalPosition::new(x, y));
                let _ = window.set_size(tauri::PhysicalSize::new(w, h));
                if full { let _ = window.maximize(); }
            }
            // But it never waits for long. An app that runs and shows nothing is worse than an empty window.
            let late = app.handle().clone();
            std::thread::spawn(move || { std::thread::sleep(Duration::from_secs(4)); if late.get_webview_window("main").is_some_and(|w| !w.is_visible().unwrap_or(false)) { appear(&late) } });
            watch(app.handle());
            { let app = app.handle().clone(); std::thread::spawn(move || app.state::<App>().bring.seek()); }
            if app.state::<App>().settings.lock().unwrap()["chain"] == true { let _ = chain::listen(app.handle()); }
            tauri::async_runtime::spawn(account::check(app.handle().clone()));
            #[cfg(all(feature = "driven", unix))]
            { let handle = app.handle().clone(); std::thread::spawn(move || driven(handle)); }
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("Something could not start");
}
