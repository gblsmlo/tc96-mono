# Hand-kept files of `@tc96/ui`

Everything under `src/` is one of three kinds (`test/hand-kept.test.ts` checks it, L6.4 I87):

1. **Registry output.** The COSS components in `src/*.tsx`, written by `bunx shadcn add @coss/<name>` through the
   `@coss` registry of the root `components.json`. They are never edited and are excluded from formatting
   (ADR-0007 §1, §2). A reinstall leaves them identical (I86).
2. **Hand-written.** `src/index.ts` and `src/styles/index.css` and `src/styles/theme.css`.
   `src/styles/globals.css` is registry output: the CSS variables, `@theme inline` entries and keyframes the COSS
   components ask for.
3. **Hand-kept**, listed below: files the registry no longer ships (or ships elsewhere). They stay, they are never
   deleted, and a hand edit here is allowed because no registry reproduces them.

Each line is `path` — where it came from. Origin of all of them: the owner's tracking commit `52b400a` ("track
@tc96/ui and @tc96/utils"), from origin/main.

## Components

- `src/composer.tsx` — `Composer` and its parts (rich composer input). Not in the registry's `rich-text-editor`.
- `src/chat/chat-bubble.tsx` — chat bubble. Not in the registry's `chats-panel`.
- `src/chat/chat-collapsible-message.tsx` — collapsible chat message.
- `src/chat/chat-conversation.tsx` — conversation container.
- `src/chat/chat-date-pill.tsx` — date separator pill.
- `src/chat/chat-delivery-indicator.tsx` — delivery state icon.
- `src/chat/chat-jump-to-latest-button.tsx` — jump-to-latest button.
- `src/chat/chat-members.tsx` — members list.
- `src/chat/chat-message-actions.tsx` — message action menu.
- `src/chat/chat-message-bubble.tsx` — message bubble.
- `src/chat/chat-message-info.tsx` — message sender and time.
- `src/chat/chat-message-layout.tsx` — message layout.
- `src/chat/chat-message-text.tsx` — message text.
- `src/chat/chat-message.tsx` — message root.
- `src/chat/chat-reaction-chip.tsx` — reaction chip.
- `src/chat/chat-reaction-picker.tsx` — reaction picker.
- `src/chat/chat-reply-preview.tsx` — reply preview.
- `src/chat/chat-reply-reference.tsx` — reply reference.
- `src/chat/chat-states.tsx` — empty, loading and error states of a conversation.
- `src/chat/chat-typing-indicator.tsx` — typing indicator.
- `src/chat/chat-unread-divider.tsx` — unread divider.

## Hooks and lib

- `src/chat/hooks/use-chat-popup-dismissal.ts` — chat popup dismissal.
- `src/chat/hooks/use-chat-scroll.ts` — chat scroll anchoring.
- `src/chat/lib/split-chat-message-preview.ts` — message preview splitting.
- `src/hooks/use-composer-editor.ts` — editor state of `composer.tsx`.
- `src/hooks/use-copy-to-clipboard.ts` — the registry's `@coss/use-copy-to-clipboard`, same code modulo formatting. The
  registry writes hooks to `packages/ui/hooks/`, outside `src/`, so this copy stays where the `./hooks/*` export
  reads it.
- `src/hooks/use-media-query.ts` — the registry's `@coss/use-media-query`, which it writes to `packages/ui/hooks/`.
  This copy differs from the registry's current one and stays where the `./hooks/*` export reads it.
- `src/lib/composer-clipboard.ts` — clipboard helpers of `composer.tsx`.
- `src/lib/composer-document.ts` — document model of `composer.tsx`.
- `src/lib/composer-editor.ts` — editor core of `composer.tsx`.
- `src/lib/composer-query.ts` — query helpers of `composer.tsx`.

## Comparison with the registry (I88)

Compared on 2026-11-02 against `@tc96/parttens` 0.19.0, items `chats-panel` and `rich-text-editor`.

| Ours | Registry | Result |
| --- | --- | --- |
| `src/chat/*.tsx` (20 files) | `chats-panel`: `patterns/src/chat/chats-panel/**` (13 files: item, list, skeleton, panel, context, variants) | absent. The registry ships the list of conversations, we keep the conversation view (messages, reactions, replies). No file or exported name is shared |
| `src/chat/hooks/*` (2) and `src/chat/lib/*` (1) | `chats-panel`: `core.ts`, `store/`, `lib/variants.ts` | absent. No shared name |
| `src/composer.tsx` | `rich-text-editor`: `patterns/src/rich-text-editor/*.tsx` (Plate editor, 9 files) and `helpers/src/rich-text.ts` | absent. The registry ships a Plate-based editor, ours is a standalone composer; no shared name |
| `src/hooks/use-composer-editor.ts`, `src/lib/composer-*.ts` (4) | `rich-text-editor` | absent. No shared name |

Nothing was resolved by a hand edit of registry output. The registry's `chats-panel` and `rich-text-editor` are
already installed in `packages/patterns`.
