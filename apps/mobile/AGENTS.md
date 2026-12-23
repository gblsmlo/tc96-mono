# @tc96/mobile

Expo app for iOS and Android: sign-in and the tasks of the active organization. Optional: a project without a mobile app deletes this folder.

## Rules
- Imports contracts and isomorphic entries, `@tc96/auth-actions`, and the api only by `import type`. Never `@tc96/ui`, `react-dom` or a server package: `.oxlintrc.json` refuses them.
- `react` equals the version React Native embeds; it changes only together with the Expo SDK.
- Only `src/config/env.ts` reads `process.env`, with dot notation. An `EXPO_PUBLIC_` value is public: it ships in the bundle.
- The session lives in `expo-secure-store`, through `src/features/auth/lib/auth-client.ts`.
- A request to the api sends the session cookie by hand (`src/features/tasks/lib/api-client.ts`).
- A file in `src/app/` is a route: it composes a feature's screen, with no logic.
- `ios/` and `android/` are generated and ignored by git: a native change is a plugin in `app.json`.
- Words live in `src/config/vocabulary.ts`.
- The root `dev:mobile` uses `--cwd`: with `--filter`, Expo gets no terminal and hides the QR code and the shortcuts.
- `bun test` covers what imports no React Native; a screen has no automated test yet.

## Commands
```sh
bun run dev:mobile                         # from the root: Metro; open it in a device or an emulator
bun run --filter '@tc96/mobile' bundle     # the Android and iOS bundles, with no device
bun run --filter '@tc96/mobile' typecheck
bun run --filter '@tc96/mobile' test
```

## Read before changing
- [README.md](README.md): the variables, the scheme and how to run it against the local api.
- [Decision 0020](../../docs/decisions/0020-optional-native-apps.md): why Expo here and Tauri on the desktop.
