use std::env;

#[path = "src/addresses.rs"]
mod addresses;

fn main() {
    let release = env::var("PROFILE").as_deref() == Ok("release");
    for (name, development) in [
        ("DESKTOP_ADMIN_URL", "http://localhost:4000"),
        ("DESKTOP_WEB_URL", "http://localhost:3000"),
    ] {
        println!("cargo:rerun-if-env-changed={name}");
        let given = env::var(name).ok();
        match addresses::project_url(name, given.as_deref(), development, release) {
            Ok(url) => println!("cargo:rustc-env={name}={url}"),
            Err(reason) => panic!("{reason}"),
        }
    }
    tauri_build::build();
}
