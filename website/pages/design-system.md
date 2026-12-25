---
title: Design system
description: Shared buttons, tabs, fields, panels and colors for the documentation site and live demos.
---

# Design system

The documentation site and live demos share one stylesheet:
`website/design-system/design-system.css`. Change a button, tab or color there,
and every page that uses it follows.

It is documentation tooling, not part of the npm package. To style your own
table, see [Themes and unstyled mode](/guide/theming).

## Gallery

Both color schemes are shown side by side. Hover over a control or press
<kbd>Tab</kbd> to see its hover and focus states.

<DesignSystemGallery />

## Classes

| Class | Use it for |
| --- | --- |
| `ds-button` | Actions and on/off toggles |
| `ds-tab` inside `ds-tabs` | Version switches, tabs and navigation links |
| `ds-compact` | A smaller button or tab for dense toolbars |
| `ds-actions` | A wrapping row of buttons |
| `ds-label`, `ds-field` | A labelled input, select or textarea |
| `ds-panel` | A glass card; safe around a table |
| `ds-band`, `ds-toolbar` | A tinted strip and its row layout; never around a table |
| `ds-heading`, `ds-note`, `ds-eyebrow` | Panel titles, secondary text and small capital labels |
| `ds-page` | The `body` of a standalone page: background, text and focus rings |

## States

The active look comes from the accessibility attribute, so no extra class is
needed. All three attributes share one rule.

| Control | Active state |
| --- | --- |
| Toggle button | `aria-pressed="true"` |
| Tab with `role="tab"` | `aria-selected="true"` |
| Navigation link or page number | `aria-current="page"` |

Use `disabled` on buttons and fields, and `aria-invalid="true"` on a field with
an error.

## Effects

Effects come with the classes. Pages do not add their own.

| Effect | Where | Recipe |
| --- | --- | --- |
| Lift on hover | `ds-button`, `ds-tab` | Rises 2 px and the border turns violet; pressing sets it back down |
| Shine on hover and keyboard focus | `ds-button`, `ds-tab` | The same 650 ms sweep as the homepage buttons |
| Smooth state change | `ds-button`, `ds-tab`, `ds-field` | Color, border, shadow and position, 180 ms |
| Glass | `ds-panel`, `ds-band` | A translucent panel; only the band blurs what is behind it |
| Turning star | `ds-heading-mark` | A quarter turn at a time, 16 s |
| Background drift | `ds-motion-orbit`, `ds-motion-drift` | Decorative background only, 28 s and 23 s |

With `prefers-reduced-motion: reduce`, all of this movement stops and the violet
border stays. Disabled controls do not react to hover. Without `backdrop-filter`
support, panels are opaque.

## Add it to a page

Site components can use the classes directly:

```html
<div class="ds-tabs" role="group" aria-label="Vue version">
  <button type="button" class="ds-tab" aria-pressed="true">Vue 3</button>
  <button type="button" class="ds-tab" aria-pressed="false">Vue 2.7</button>
</div>
```

A standalone page in `demo/` links the source once, before its own styles:

```html
<html lang="en" data-ds-scheme="auto">
<link rel="stylesheet" href="../website/design-system/design-system.css" data-design-system>
<body class="ds-page">
```

The demo build replaces that link with the stylesheet itself, so the finished
page needs no extra file and works under any base path. The documentation export
adds the same source to every example page.

## Color schemes

Light is the default. A `light` or `dark` class sets the scheme for an element
and everything inside it. `data-ds-scheme="auto"` on `html` follows the system
setting. Embedded examples follow the site's theme switch.

Use the `--ds-*` variables for colors, for example `var(--ds-muted)`. Define new
ones only in the shared stylesheet.

## Keep it shared

- Page styles may set layout: width, margins, order. Colors, borders and states
  of buttons and tabs belong in the shared stylesheet.
- Do not add `ds-band`, `backdrop-filter`, `transform` or `contain` to an element
  that contains a table. They change how fixed columns and drag previews are positioned.
- The [Themes](/demos/themes) example keeps its own styles on purpose: it compares
  default, unstyled and Tailwind tables.

`npm run docs:test` fails when a page redefines these controls or misses the
shared stylesheet.
