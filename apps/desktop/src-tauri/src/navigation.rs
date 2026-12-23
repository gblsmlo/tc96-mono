//! Where a link of the window opens: the project's sites in the window, the rest of the web in the system's browser.

use url::{Host, Url};

#[derive(Debug, PartialEq)]
pub enum Destination {
    Window,
    Browser,
    Nowhere,
}

/// The app's own page, which Tauri serves as `tauri://localhost`, or `http://tauri.localhost` on Windows.
pub fn is_bundled_page(url: &Url) -> bool {
    match url.scheme() {
        "tauri" => url.host_str() == Some("localhost"),
        "http" => cfg!(windows) && url.host() == Some(Host::Domain("tauri.localhost")),
        _ => false,
    }
}

/// Only http and https reach the browser: any other scheme would let a page start a program of the machine.
pub fn destination(url: &Url, project: &[Url]) -> Destination {
    let of_project = project.iter().any(|site| site.origin() == url.origin());
    if is_bundled_page(url) || of_project {
        return Destination::Window;
    }
    match url.scheme() {
        "http" | "https" => Destination::Browser,
        _ => Destination::Nowhere,
    }
}
