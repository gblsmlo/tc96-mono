import { describe, expect, test } from 'bun:test'
import { existsSync, readdirSync, rmSync, statSync } from 'node:fs'
import { dirname, join, relative } from 'node:path'

// L6.4: `@tc96/ui` splits into registry output a reinstall reproduces and hand-kept code that is named as such
// (ADR-0007 §1). C228 reads the stylesheet the package exports, I85 plants a lint defect, I87 classifies every file
// under `src`. I86 (the reinstall) and I88 (the comparison report in HAND-KEPT.md) are manual.

const pkg = join(import.meta.dir, '..')
const root = join(pkg, '..', '..')
const src = join(pkg, 'src')

const read = (path: string) => Bun.file(path).text()

// What the entry stylesheet pulls in, in order, following `@import './x.css'` lines.
const resolveCss = async (path: string): Promise<string> => {
  const text = await read(path)
  const parts: string[] = []
  for (const line of text.split('\n')) {
    const match = line.match(/^@import '(\.[^']+)';/)
    parts.push(match ? await resolveCss(join(dirname(path), match[1] as string)) : line)
  }
  return parts.join('\n')
}

describe('the token stylesheet keeps the theme out of generated globals.css (AC-44, AC-45, C228)', () => {
  const entry = async () => {
    const manifest = JSON.parse(await read(join(pkg, 'package.json'))) as { exports: Record<string, string> }
    return join(pkg, manifest.exports['./styles.css'] as string)
  }

  test('@tc96/ui/styles.css carries the light and dark properties and the font-size and link hooks', async () => {
    const css = await resolveCss(await entry())
    expect(css).toMatch(/:root\s*{[^}]*--background:/)
    expect(css).toMatch(/\.dark\s*{[^}]*--background:/)
    expect(css).toContain("html[data-font-size='small']")
    expect(css).toContain("html[data-font-size='large']")
    expect(css).toContain('html[data-underline-links] a')
  })

  test('it delivers the generated globals.css and then the theme stylesheet', async () => {
    const css = await resolveCss(await entry())
    expect(css.indexOf('@custom-variant dark')).toBeGreaterThanOrEqual(0)
    expect(css.indexOf('@custom-variant dark')).toBeLessThan(css.indexOf('--sidebar-ring'))
    expect(await entry()).not.toBe(join(src, 'styles', 'globals.css'))
  })

  test('generated globals.css alone carries none of the hand-kept theme', async () => {
    const globals = await read(join(src, 'styles', 'globals.css'))
    for (const marker of [
      '--radius',
      '--background',
      '--primary',
      '--sidebar',
      '--switch-track',
      '--font-sans',
      '--chart-1',
      'data-font-size',
      'data-underline-links',
      "[data-slot='switch']",
      "[data-slot='card']",
      '@layer base',
    ]) {
      expect(globals).not.toContain(marker)
    }
  })

  test('both apps still import the shared stylesheet', async () => {
    for (const app of ['admin', 'web']) {
      expect(await read(join(root, 'apps', app, 'src', 'styles', 'globals.css'))).toContain('@tc96/ui/styles.css')
    }
  })
})

describe('the lint exception names files, not packages/ui/src/** (I85)', () => {
  const lint = async (file: string, source: string, append = false) => {
    const path = join(root, file)
    const before = append ? await read(path) : undefined
    await Bun.write(path, before === undefined ? source : before + source)
    try {
      const run = Bun.spawn([join(root, 'node_modules', '.bin', 'vp'), 'lint', '--deny-warnings', file], {
        cwd: root,
        stdout: 'pipe',
        stderr: 'pipe',
      })
      await run.exited
      return run.exitCode
    } finally {
      if (before === undefined) rmSync(path, { force: true })
      else await Bun.write(path, before)
    }
  }

  const floating =
    'export async function plantedAsync() {\n  return 1\n}\nexport function plantedCall() {\n  plantedAsync()\n}\n'
  const unused = 'export function plantedUnused() {\n  const unusedValue = 1\n}\n'

  test('the config names the files and no glob over packages/ui/src', async () => {
    const config = await read(join(root, 'vite.config.ts'))
    expect(config).not.toContain("'packages/ui/src/**'")
    expect(config).toContain("files: ['packages/ui/src/sidebar.tsx']")
    expect(config).toContain("files: ['packages/ui/src/command.tsx']")
  })

  test('a floating promise in a new file under packages/ui/src fails', async () => {
    expect(await lint('packages/ui/src/planted-floating.ts', floating)).toBe(1)
  }, 60_000)

  test('an unused variable in a new file under packages/ui/src fails', async () => {
    expect(await lint('packages/ui/src/planted-unused.ts', unused)).toBe(1)
  }, 60_000)

  test('the same floating promise in a file the exception names passes', async () => {
    expect(await lint('packages/ui/src/sidebar.tsx', floating, true)).toBe(0)
  }, 60_000)

  test('the exception keeps only its own rule: an unused variable in that file still fails', async () => {
    expect(await lint('packages/ui/src/sidebar.tsx', unused, true)).toBe(1)
  }, 60_000)
})

describe('every file under packages/ui/src is registry output, hand-kept or hand-written (I87)', () => {
  const handWritten = ['index.ts', 'styles/index.css', 'styles/theme.css']
  const stylesheet = 'styles/globals.css'

  const files = (dir: string): string[] =>
    readdirSync(dir).flatMap((name) => {
      const path = join(dir, name)
      return statSync(path).isDirectory() ? files(path) : [relative(src, path)]
    })

  const handKept = async () => {
    const list = await read(join(pkg, 'HAND-KEPT.md'))
    return [...list.matchAll(/^- `src\/([^`]+)` — /gm)].map((match) => match[1] as string)
  }

  test('the hand-kept list names files that exist, once each', async () => {
    const kept = await handKept()
    expect(kept.length).toBeGreaterThan(0)
    expect(new Set(kept).size).toBe(kept.length)
    expect(kept.filter((file) => !existsSync(join(src, file)))).toEqual([])
  })

  test('nothing under src is outside the three kinds', async () => {
    const kept = new Set(await handKept())
    const known = new Set([...handWritten, stylesheet])
    // Registry output: a COSS component directly under `src`, written by `shadcn add @coss/<name>`.
    const stray = files(src).filter((file) => !kept.has(file) && !known.has(file) && !/^[a-z-]+\.tsx$/.test(file))
    expect(stray).toEqual([])
  })

  test('registry output is formatted by the registry, not by the template', async () => {
    const kept = new Set(await handKept())
    const registry = files(src).filter((file) => /^[a-z-]+\.tsx$/.test(file) && !kept.has(file))
    expect(registry.length).toBeGreaterThanOrEqual(40)
    // oxfmt writes single quotes and no semicolons; the registry's own output has neither.
    const reformatted = []
    for (const file of registry) if (!(await read(join(src, file))).includes(';\n')) reformatted.push(file)
    expect(reformatted).toEqual([])
  })

  // The names each kept component exported before the reconciliation. A reinstall may add exports, never drop one.
  const exported: Record<string, string[]> = {
    alert: ['Alert', 'AlertAction', 'AlertDescription', 'AlertTitle'],
    'alert-dialog': [
      'AlertDialog',
      'AlertDialogBackdrop',
      'AlertDialogClose',
      'AlertDialogContent',
      'AlertDialogCreateHandle',
      'AlertDialogDescription',
      'AlertDialogFooter',
      'AlertDialogHeader',
      'AlertDialogOverlay',
      'AlertDialogPopup',
      'AlertDialogPortal',
      'AlertDialogPrimitive',
      'AlertDialogTitle',
      'AlertDialogTrigger',
      'AlertDialogViewport',
    ],
    autocomplete: [
      'Autocomplete',
      'AutocompleteClear',
      'AutocompleteCollection',
      'AutocompleteEmpty',
      'AutocompleteGroup',
      'AutocompleteGroupLabel',
      'AutocompleteInput',
      'AutocompleteItem',
      'AutocompleteList',
      'AutocompletePopup',
      'AutocompletePrimitive',
      'AutocompleteRow',
      'AutocompleteSeparator',
      'AutocompleteStatus',
      'AutocompleteTrigger',
      'AutocompleteValue',
      'useAutocompleteFilter',
    ],
    breadcrumb: [
      'Breadcrumb',
      'BreadcrumbEllipsis',
      'BreadcrumbItem',
      'BreadcrumbLink',
      'BreadcrumbList',
      'BreadcrumbPage',
      'BreadcrumbSeparator',
    ],
    command: [
      'Command',
      'CommandCollection',
      'CommandCreateHandle',
      'CommandDialog',
      'CommandDialogBackdrop',
      'CommandDialogPopup',
      'CommandDialogPortal',
      'CommandDialogPrimitive',
      'CommandDialogTrigger',
      'CommandDialogViewport',
      'CommandEmpty',
      'CommandFooter',
      'CommandGroup',
      'CommandGroupLabel',
      'CommandInput',
      'CommandItem',
      'CommandList',
      'CommandPanel',
      'CommandSeparator',
      'CommandShortcut',
    ],
    'context-menu': [
      'ContextMenu',
      'ContextMenuCheckboxItem',
      'ContextMenuGroup',
      'ContextMenuGroupLabel',
      'ContextMenuItem',
      'ContextMenuLinkItem',
      'ContextMenuPopup',
      'ContextMenuPortal',
      'ContextMenuPrimitive',
      'ContextMenuRadioGroup',
      'ContextMenuRadioItem',
      'ContextMenuSeparator',
      'ContextMenuShortcut',
      'ContextMenuSub',
      'ContextMenuSubPopup',
      'ContextMenuSubTrigger',
      'ContextMenuTrigger',
    ],
    group: [
      'ButtonGroup',
      'ButtonGroupSeparator',
      'ButtonGroupText',
      'Group',
      'GroupSeparator',
      'GroupText',
      'groupVariants',
    ],
    label: ['Label'],
    'number-field': [
      'CursorGrowIcon',
      'NumberField',
      'NumberFieldContext',
      'NumberFieldDecrement',
      'NumberFieldGroup',
      'NumberFieldIncrement',
      'NumberFieldInput',
      'NumberFieldPrimitive',
      'NumberFieldScrubArea',
    ],
    progress: ['Progress', 'ProgressIndicator', 'ProgressLabel', 'ProgressPrimitive', 'ProgressTrack', 'ProgressValue'],
    'radio-group': ['Radio', 'RadioGroup', 'RadioGroupItem', 'RadioGroupPrimitive', 'RadioPrimitive'],
    sidebar: [
      'Sidebar',
      'SidebarContent',
      'SidebarContext',
      'SidebarFooter',
      'SidebarGroup',
      'SidebarGroupAction',
      'SidebarGroupContent',
      'SidebarGroupLabel',
      'SidebarHeader',
      'SidebarInput',
      'SidebarInset',
      'SidebarMenu',
      'SidebarMenuAction',
      'SidebarMenuBadge',
      'SidebarMenuButton',
      'SidebarMenuItem',
      'SidebarMenuSkeleton',
      'SidebarMenuSub',
      'SidebarMenuSubButton',
      'SidebarMenuSubItem',
      'SidebarProvider',
      'SidebarRail',
      'SidebarSeparator',
      'SidebarTrigger',
      'useSidebar',
    ],
    tabs: ['Tabs', 'TabsContent', 'TabsList', 'TabsPanel', 'TabsPrimitive', 'TabsTab', 'TabsTrigger'],
    toast: ['AnchoredToastProvider', 'ToastPrimitive', 'ToastProvider', 'anchoredToastManager', 'toastManager'],
    'segmented-control': [
      'SegmentedControl',
      'SegmentedControlItem',
      'segmentedControlIndicatorSurfaceClassName',
      'segmentedControlItemLayoutClassName',
      'segmentedControlItemSizeClassNames',
    ],
    composer: [
      'Composer',
      'ComposerActionGroup',
      'ComposerActions',
      'ComposerInput',
      'ComposerItem',
      'ComposerList',
      'ComposerPopup',
      'ComposerStatus',
      'ComposerSubmit',
      'ComposerToken',
      'getComposerText',
      'useComposerContext',
      'useComposerFilter',
    ],
    'chat/chat-bubble': ['ChatBubble', 'ChatBubbleReactions'],
    'chat/chat-collapsible-message': ['ChatCollapsibleMessage', 'splitChatMessagePreview'],
    'chat/chat-conversation': ['ChatConversation'],
    'chat/chat-date-pill': ['ChatDatePill'],
    'chat/chat-delivery-indicator': ['ChatDeliveryIndicator'],
    'chat/chat-jump-to-latest-button': ['ChatJumpToLatestButton'],
    'chat/chat-members': ['ChatMemberList', 'ChatMemberSection'],
    'chat/chat-message-actions': ['ChatMessageActionToolbar'],
    'chat/chat-message-bubble': ['ChatMessageBubble'],
    'chat/chat-message-info': ['ChatMessageInfo'],
    'chat/chat-message-layout': [
      'ChatMessageAvatar',
      'ChatMessageContent',
      'ChatMessageFooter',
      'ChatMessageHeader',
      'ChatMessageLayout',
    ],
    'chat/chat-message-text': ['ChatMessageText'],
    'chat/chat-message': ['ChatMessage'],
    'chat/chat-reaction-chip': ['ChatReactionChip'],
    'chat/chat-reaction-picker': ['ChatReactionPicker'],
    'chat/chat-reply-preview': ['ChatReplyPreview'],
    'chat/chat-reply-reference': ['ChatReplyReference'],
    'chat/chat-states': ['ChatEmptyState', 'ChatLoadingState', 'ChatStatusBar'],
    'chat/chat-typing-indicator': ['ChatTypingIndicator'],
    'chat/chat-unread-divider': ['ChatUnreadDivider'],
  }

  for (const [module, names] of Object.entries(exported)) {
    test(`${module} still exists and exports the names it exported before`, async () => {
      expect(existsSync(join(src, `${module}.tsx`))).toBe(true)
      const loaded = (await import(join(src, `${module}.tsx`))) as Record<string, unknown>
      expect(names.filter((name) => !(name in loaded))).toEqual([])
    })
  }
})
