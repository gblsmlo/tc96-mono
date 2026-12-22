---
title: Accessibility
kind: foundation
version: 1.0.0
description: "The accessibility target (WCAG 2.2 AA), what is checked automatically and what by hand, and the A11Y-* rules."
origin: tc96-claude
local-changes: []
defines: A11Y
---
# Accessibility

Where a project checks it and its exceptions: `TESTING.md`,
"Accessibility evaluations", and `STORYBOOK.md`,
"Accessibility exceptions". Its grade: `QUALITY_SCORE.md`.

## 1. Target

[WCAG 2.2](https://www.w3.org/TR/WCAG22/) level AA, for every page and
component a person reaches. A project that needs another level records it in a
decision record and changes this line.

## 2. Rules (`A11Y-*`)

- **`A11Y-01` Native elements first.** A button is a `<button>`, a link an
  `<a href>`; ARIA only where no native element exists, following the
  [ARIA Authoring Practices](https://www.w3.org/WAI/ARIA/apg/).
- **`A11Y-02` Everything works with a keyboard**, in a visible and logical
  focus order, with no trap.
- **`A11Y-03` Every control and image has a name** a screen reader announces;
  decorative images have an empty one.
- **`A11Y-04` Contrast meets AA:** 4.5:1 for text, 3:1 for large text and for
  the parts of a control a person must see.
- **`A11Y-05` State is not only color.** Errors, selection and status also
  have text or an icon with a name.
- **`A11Y-06` A form field has a label, and its error is tied to it** and
  announced.
- **`A11Y-07` Motion respects `prefers-reduced-motion`**; nothing flashes more
  than three times a second.
- **`A11Y-08` Automated checks run on every component state in CI**; they find
  part of the problems, so each page or process also gets a manual pass
  (keyboard and a screen reader) before it ships, recorded in `TESTING.md`.
- **`A11Y-09` An exception is a registry row** with the rule, why, an owner and
  a date to remove it.
