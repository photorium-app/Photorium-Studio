// Prevents extra console window on Windows release builds.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use tauri::Manager;

fn is_allowed_navigation(url: &tauri::Url) -> bool {
  let scheme = url.scheme();
  if scheme == "tauri" || scheme == "about" || scheme == "blob" || scheme == "data" {
    return true;
  }
  if scheme == "http" || scheme == "https" {
    if let Some(host) = url.host_str() {
      let h = host.to_ascii_lowercase();
      return h == "localhost"
        || h == "127.0.0.1"
        || h == "tauri.localhost"
        || h.ends_with(".photorium.app")
        || h == "photorium.app"
        || h.ends_with(".firebaseapp.com")
        || h == "whop.com"
        || h.ends_with(".whop.com")
        || h == "photorium-verify.kiroemad374.workers.dev";
    }
  }
  false
}

fn main() {
  tauri::Builder::default()
    .plugin(tauri_plugin_dialog::init())
    .plugin(tauri_plugin_fs::init())
    .setup(|app| {
      if let Some(win) = app.get_webview_window("main") {
        let _ = win.set_title("Photorium Studio");
      }
      Ok(())
    })
    .on_page_load(|window, payload| {
      let url = payload.url();
      if !is_allowed_navigation(url) {
        eprintln!("[photorium-security] Blocked navigation to untrusted origin: {}", url);
        let _ = window.eval("window.location.replace('/');");
      }
    })
    .run(tauri::generate_context!())
    .expect("error while running Photorium Studio desktop shell");
}
