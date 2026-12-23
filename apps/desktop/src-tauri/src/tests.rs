use std::path::Path;

use url::Url;

use crate::addresses::project_url;
use crate::navigation::{Destination, destination};

const NAME: &str = "DESKTOP_ADMIN_URL";
const DEVELOPMENT: &str = "http://localhost:4000";

fn project() -> [Url; 2] {
    ["https://admin.example.com", "https://example.com"].map(|site| Url::parse(site).unwrap())
}

fn destination_of(url: &str) -> Destination {
    destination(&Url::parse(url).unwrap(), &project())
}

#[test]
fn a_release_takes_only_an_https_address() {
    assert!(project_url(NAME, Some("https://admin.example.com"), DEVELOPMENT, true).is_ok());
    for refused in [
        None,
        Some(""),
        Some("http://admin.example.com"),
        Some("file:///etc"),
        Some("admin"),
    ] {
        assert!(
            project_url(NAME, refused, DEVELOPMENT, true).is_err(),
            "{refused:?}"
        );
    }
}

#[test]
fn a_development_build_falls_back_to_the_local_address() {
    let url = project_url(NAME, None, DEVELOPMENT, false).unwrap();
    assert_eq!(url.as_str(), "http://localhost:4000/");
    assert!(project_url(NAME, Some("javascript:alert(1)"), DEVELOPMENT, false).is_err());
}

#[test]
fn the_sites_of_the_project_open_in_the_window() {
    assert_eq!(
        destination_of("https://admin.example.com/tasks?page=2"),
        Destination::Window
    );
    assert_eq!(
        destination_of("https://example.com/sign-in"),
        Destination::Window
    );
    assert_eq!(
        destination_of("tauri://localhost/index.html"),
        Destination::Window
    );
}

#[test]
fn any_other_site_opens_in_the_browser() {
    for other in [
        "https://example.org",
        "http://example.com",
        "https://example.com:8443",
        "https://evil.example.com",
        "https://example.com.evil.org",
        "https://example.com@evil.org",
    ] {
        assert_eq!(destination_of(other), Destination::Browser, "{other}");
    }
}

#[test]
fn a_link_that_is_not_of_the_web_opens_nowhere() {
    for refused in [
        "file:///etc/passwd",
        "javascript:alert(1)",
        "data:text/html,x",
        "ssh://host",
        "tauri://other",
    ] {
        assert_eq!(destination_of(refused), Destination::Nowhere, "{refused}");
    }
}

#[test]
fn no_capability_gives_a_page_access_to_the_system() {
    let folder = Path::new(env!("CARGO_MANIFEST_DIR")).join("capabilities");
    assert!(
        !folder.exists(),
        "every file in capabilities/ is enabled by itself"
    );
    let config: serde_json::Value =
        serde_json::from_str(include_str!("../tauri.conf.json")).unwrap();
    assert!(config["app"]["security"]["capabilities"].is_null());
}
