//! The desktop app: one window with the project's admin. It registers no command and no capability, so the pages it
//! opens reach nothing of the system.

#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

#[cfg_attr(not(test), allow(dead_code))]
mod addresses;
mod navigation;
#[cfg(test)]
mod tests;

use navigation::{Destination, destination, is_bundled_page};
use tauri::webview::{NewWindowResponse, PageLoadEvent};
use tauri::{Manager, WebviewUrl, WebviewWindowBuilder};
use url::Url;

const MAIN: &str = "main";

fn open_in_browser(url: &Url) {
    if let Err(error) = tauri_plugin_opener::open_url(url.as_str(), None::<&str>) {
        eprintln!("the browser did not open: {error}");
    }
}

fn main() {
    let admin = env!("DESKTOP_ADMIN_URL");
    let project =
        [admin, env!("DESKTOP_WEB_URL")].map(|site| Url::parse(site).expect("checked by build.rs"));
    let project_of_new_window = project.clone();

    tauri::Builder::default()
        .setup(move |app| {
            let handle = app.handle().clone();
            WebviewWindowBuilder::new(app, MAIN, WebviewUrl::App("index.html".into()))
                .title("tc96")
                .inner_size(1280.0, 800.0)
                .on_navigation(move |url| match destination(url, &project) {
                    Destination::Window => true,
                    Destination::Browser => {
                        open_in_browser(url);
                        false
                    }
                    Destination::Nowhere => false,
                })
                .on_new_window(move |url, _| {
                    match destination(&url, &project_of_new_window) {
                        Destination::Window => {
                            if let Some(window) = handle.get_webview_window(MAIN) {
                                let _ = window.navigate(url);
                            }
                        }
                        Destination::Browser => open_in_browser(&url),
                        Destination::Nowhere => {}
                    }
                    NewWindowResponse::Deny
                })
                .on_page_load(move |window, page| {
                    if page.event() == PageLoadEvent::Finished && is_bundled_page(page.url()) {
                        let _ = window.eval(format!("openAdmin({})", serde_json::json!(admin)));
                    }
                })
                .build()?;
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("the desktop app did not start");
}
