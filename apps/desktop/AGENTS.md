# @tc96/desktop

Tauri app for Windows, macOS and Linux: one window with the deployed admin. Optional: a project without a desktop app deletes this folder.

## Rules
- It has no screen of its own but `offline/`, the notice shown while the admin does not answer. A screen is written in `apps/admin`.
- The pages it opens reach nothing of the system: no file in `src-tauri/capabilities/`, no registered command, no Tauri plugin registered. Opening one is a decision record.
- `src/navigation.rs` decides where a link opens: the project's sites in the window, the rest of the web in the system's browser, any other scheme nowhere.
- The two addresses are fixed when the app is built (`build.rs`): a release refuses to build without them or without `https`.
- The mobile targets of Tauri stay off: the phone is `apps/mobile`.
- `src-tauri/Cargo.lock` is committed; `target/` and `gen/` are not.
- Rust is formatted by `cargo fmt`, not by `bun fmt`.
- The scripts are `rust:check` and `rust:test`, not `typecheck` and `test`: the root commands and CI run those everywhere, and these need Rust and the system's webview packages.

## Commands
```sh
bun run dev:desktop                          # from the root: opens the window, with `bun run dev` already up
bun run --filter '@tc96/desktop' rust:check  # clippy
bun run --filter '@tc96/desktop' rust:test
bun run --filter '@tc96/desktop' bundle      # the installers of this system
```

## Read before changing
- [README.md](README.md): the system packages, the two addresses and what is proven.
- [Decision 0020](../../docs/decisions/0020-optional-native-apps.md): why a window onto the admin.
