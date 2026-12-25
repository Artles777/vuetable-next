# Packed-library showcases

[Package overview](../README.md) · [Documentation index](../docs/README.md)

## Contents

- [Declarative columns](#declarative-columns)
- [Unstyled and Tailwind playground](#unstyled-and-tailwind-playground)
- [Factory playground](#factory-playground)
- [Opening the demo and troubleshooting links](#opening-the-demo-and-troubleshooting-links)
- [Grouped layout playground](#grouped-layout-playground)
- [Pinned columns playground](#pinned-columns-playground)
- [Optional drag-and-drop playground](#optional-drag-and-drop-playground)
- [Source code for site examples](#source-code-for-site-examples)
- [Detail rows playground](#detail-rows-playground)
- [Column filters playground](#column-filters-playground)

---

Run `npm run demo` from the repository root for the Vue 2.6, Vue 2.7 and Vue 3
showcases. This is the recommended demo command for all three runtimes.

The runner reserves `127.0.0.1:8000` before building or installing packages, runs
`npm pack` once (including its rebuild/check prepack hook), and passes that same
archive and a separately packed DnD addon through `scripts/verify-consumers.mjs`.
Keep the addon checkout next to this repository, or set `VUETABLE_DND_ARCHIVE`
to its local npm archive. If neither is available, the runner requests the
published addon from npm. Three fresh temporary consumers
install their own Vue runtime and verify mounting and public TypeScript types
before their browser bundles are served:

- `/vue-2.6/`
- `/vue-2.7/`
- `/vue-3/` (also the root redirect)
- `/vue-2.6/themes/`, `/vue-2.7/themes/`, `/vue-3/themes/` (styling playgrounds)
- `/vue-3/factory/` (interactive Vue 3 factory playground)
- `/vue-2.6/dnd/`, `/vue-2.7/dnd/`, `/vue-3/dnd/` (optional drag-and-drop)

**Vue runtime** is the first navigation group. **Feature demos** is a separate
set of links to Overview, Unstyled + Tailwind and the Vue 3-only Factory
playground. Links open in the same browser tab. Switching runtime on a theme
page keeps the theme example, but mounts a fresh application with fresh state.

Select another port with `npm run demo -- --port 8001` or `PORT=8001 npm run demo`.
An occupied or invalid port fails without starting a build, selecting another
port automatically, or stopping another server. Startup requires the repository's
existing installed build tools and npm registry access for the fresh consumers.

The five buttons call the real table fixture's replace/select/clear/reload/detail
APIs. The state panel reports actual rows, selection, custom-event counts and
runtime errors. The surrounding layout and green theme use demo-specific CSS,
not the library's default appearance.

## Source code for site examples

The **GitHub** link below each example opens its `App.vue` on `main`
for the selected Vue version.
Newly added files become available there after the changes are pushed.

Vue 2.6 and Vue 2.7 examples use the Options API; Vue 3 examples use
`<script setup>`. Open `App.vue` to see the imports, data, props and template
you would use in your own application. The factory example is Vue 3-only.
The sorting examples sort local rows with `local-sort` and demonstrate the
default two-state cycle and optional `sort-reset` three-state cycle. The detail
rows example combines `detail-row-mode="accordion"` with `local-sort`.

**StackBlitz** opens a standalone copy of that example for the selected
Vue version, not a project containing the other demos.
It includes the example source, its build setup and a snapshot of the table
library used by this site. It does not depend on a local demo server, GitHub
`main` or an unpublished npm release. Vue 2.6 includes the Composition API
plugin; Vue 2.7 and Vue 3 use their built-in Composition API. The factory
example remains Vue 3-only.

To keep your changes, sign in to StackBlitz with GitHub and save/fork the
project into your account. Opening an example alone does not save it. Saved
copies keep their own library snapshot instead of following future releases.
They still need StackBlitz and npm access to install the remaining dependencies;
network restrictions and browser support can affect startup.

If the terminal says the server is ready but the preview is blank, use
StackBlitz's **Open Preview in new tab** button. If that tab asks to connect,
choose **Connect to Project**. This connects the preview to the running
StackBlitz project; it does not change the example code.

To run a downloaded StackBlitz project locally, run `npm ci` and `npm start`
inside that project. Edit `App.vue`, then refresh the preview after rebuilding.
To browse the repository's full regression playground instead, run `npm run demo`
from the repository root.

## Optional drag-and-drop playground

Open the **Drag-and-drop** feature link for the selected runtime. The wrapper
example manages its own ref; the composable example attaches to a normal table.
Examples use fresh packed-library imports and independent row arrays. Columns
use internal order by default; enable **Externally controlled columns** to test
optional bindings. The third example uses declarative column components and
retains its custom cell slot after reordering.

Switch between the three API examples inside the playground; only the selected
table is displayed. Usage snippets and the full diagnostic state can be expanded
when needed, without leaving the page.

- Drag a row handle, or use Alt + Up/Down after focusing it.
- Hold a dragged row over a destination: the insertion marker may move, but
  records and open details must stay in their original positions until drop.
- Drag header handles, or use Alt + Left/Right. Header, cells and totals must
  follow the accepted column order together.
- In the default example, all four data columns can move. Enable **Group/fixed
  constraints** to restrict movement to the Traffic group and pin Revenue.
  The row-handle and selection columns never have column-drag handles.
- Switch the custom-icon example to compare the default grip with
  application-provided `css.handleIcon` / `css.columnDragIcon` classes.
- Select records/open details before moving rows: identity must remain attached
  to the same record.
- Test fixed headers and the disabled/loading states. In externally controlled
  mode, rejected drops must preserve the original order; in automatic mode,
  column moves need no application handler. Using a handle must not sort the table.
- Repeat on Vue 2.6, Vue 2.7 and Vue 3 using the runtime navigation.

See [the full guide](../docs/drag-and-drop.md) for controlled updates, column
group/fixed barriers and local-data restrictions. These demos install the
optional engine separately; ordinary demos do not import the DnD module.

## Rendering and accessibility

The **Rendering and accessibility** card (`#accessibility-section`) runs from
the freshly packed library on Vue 2.6, Vue 2.7 and Vue 3. Use Tab, Enter and Space
to sort, select records and change pages. Inspect `aria-sort` on the primary
sorted header, accessible checkbox labels, native mixed state, `aria-current`,
disabled navigation, the named dropdown and pagination-info status.

Toggle unstyled mode, Russian `ariaLabels` or custom icons with `sortIndex`.
The Header action button increments the action counter without sorting. Class
callbacks return nested arrays, conditional false/null values and canonical
`cellClass`; Amount formats the numeric raw value. JSON below the table records
the order, selected IDs, page and action count. See [Accessibility](../docs/accessibility.md)
for custom-component responsibilities and screen-reader testing limitations.

## Declarative columns

The **Declarative columns** card appears on all three shared runtime pages
(`/vue-2.6/`, `/vue-2.7/`, `/vue-3/`). It mounts a second real table using the
packed library's `VuetableColumn`, without replacing the legacy Orders overview.
See [the API guide](../docs/declarative-columns.md) for setup and precedence.

- **Reorder columns:** swaps the keyed Customer/Amount declarations and their
  numbered headers; each custom cell must remain under its matching header.
- **Show Amount column:** active when Amount is visible; hides/restores it through `visible`, including
  after reorder. Customer remains visible. The button exposes its pressed state.
- **Update caption + rows:** increments the Customer caption in both its header
  and cell template, changes Alex's name, and adds $10 to every amount. Repeat
  while Amount is hidden, then restore it: updated values must appear.
- Click a sortable header and inspect its sort icon and the live `sortOrder`.
  This local fixture demonstrates sort state, not application-owned data sorting.
  Inspect the compact live JSON (`order` is the
  normalized field order, including fields hidden with `visible`; `rows` are
  actual table data). Verify the older selection/detail/replace controls still
  operate only on Orders overview. Switch runtimes to repeat with fresh state.

New QA selectors all start with `columns-`: `columns-section`, `columns-table`,
`columns-reorder`, `columns-toggle`, `columns-update`, `columns-status`,
`columns-result`, `columns-header-name`, `columns-header-amount`, and
`columns-cell-<field>-<row id>`. The card reports an unavailable export rather
than pretending to pass when served with an older library build.

`test/consumers/browser.cjs` uses Vue 2 `scopedSlots` versus Vue 3 slot children;
`demo/vue2/index.vue` and `demo/vue3/index.vue` show declarative SFC syntax.
These source examples do not replace the recommended packed-runtime demo runner.
The controls and status display are manual QA aids, not a substitute for consumer
and browser tests. Build and pack only after integrating the runtime implementation.

## Unstyled and Tailwind playground

Follow **Unstyled + Tailwind** for your selected runtime. Three independent
tables demonstrate default classes, native unstyled appearance and the optional
Tailwind preset. The page deliberately does not load the complete Semantic UI
theme; the first table demonstrates the default class names, not the full theme.

- **All tables → Fixed headers / More rows:** compare header/body alignment and
  internal scrolling across all three tables.
- **Raw table: unstyled:** affects only the native-appearance table.
- **Tailwind preview: dark mode:** affects only the Tailwind card, including its
  readable heading, controls, pinned-cell surfaces and table rows.
- Sort a sortable header and select rows in the Tailwind table; inspect the
  state panel for row count, selection and runtime errors. As in the overview,
  these local examples demonstrate sort state, not automatic local sorting.

Raw HTML header text may be centered by the browser while body text is
left-aligned; compare cell boundaries, not text alignment. Unstyled does not
remove browser or application styles. See [theming](../docs/theming.md) for
application setup and generating Tailwind utilities.

## Factory playground

Follow **Factory playground** from the Vue 3 page. The factory is created once at
module scope with the fixed `orders:` prefix and the additional `row-action`
event. The same fresh installed package supplies all components and composables.

- Sort Customer or Amount, change rows per page, and use Previous/Next. The
  application sorts and slices 12 local records through the real `dataManager`
  callback and the table’s pagination API.
- Select one row or the entire visible page with the checkbox composable, then
  clear selection. Open Details to inspect row information and parent/ref
  compatibility; Send action emits the declared custom event with the row.
- Run five parent updates. Two separate two-row tables receive fresh inline
  listeners with stable data/fields/other props. Displayed deltas are measured
  `rowClass` calls: zero for both the standard table and factory. Click a comparison row to
  inspect the actual listener revision; repeating the run advances it again.
- Inspect the bounded event list, public body ref status and runtime errors.
  The layout is responsive; wide order columns scroll inside their card.

`demo/factory.html` and `test/consumers/factory-showcase.cjs` are build inputs,
not standalone local-file pages. The existing minimal `factory.html` test fixture
inside generated consumers remains separate and is not the interactive demo.

Press Ctrl+C to stop. The runner cleans up only its own generated temporary root,
including its archive, consumers and manifest. It does not publish or commit.
The server is loopback-only and serves only each manifest consumer's `index.html`,
`browser.js` and `browser.css`, each theme route's mapped HTML, `themes.js` and
`themes.css`, plus the Vue 3 factory route’s explicitly mapped
`factory-showcase.html`, `factory-showcase.js` and `factory-showcase.css`; never
its installed dependencies or other files.

Run `npm run test:demo` for focused Node built-in tests of manifest validation,
port arguments, route allowlisting and the expected HTML fixture structure. These tests do
not pack the library or start a long-running server. The packed consumer verifier
also runs the interactive factory DOM smoke test against the freshly generated
Vue 3 browser bundle. Run that smoke test separately with
`VUETABLE_FACTORY_CONSUMER=/path/to/fresh/vue-3-consumer npm run test:demo`.

For manual use, `VUETABLE_DEMO_MANIFEST=/existing/temp/root/consumers.json node
scripts/verify-consumers.mjs /path/to/archive.tgz` writes a manifest only when the
environment variable is supplied. Its parent directory must already exist;
generated consumers are placed inside it. Without that variable the verifier
retains its usual standalone temporary-consumer behavior. Serving just one such
directory with a generic static server works for that runtime, but the absolute
cross-runtime navigation links require the multi-runtime demo runner.

The older `npm run dev` source demo remains a separate Vue 3/Vite workflow.
`dev:2` is an unchanged legacy command, not the supported packed Vue 2 demo path.

## Opening the demo and troubleshooting links

For a fresh checkout, use Node.js 22 and run these commands from the repository
root:

```sh
npm install --legacy-peer-deps --package-lock=false
npm run demo
```

Wait for **three verified applications** in the terminal before opening its HTTP
URL. During preparation the reserved port returns HTTP 503 with a preparation
message; refresh after startup completes. Keep the terminal process running.
Stopping it makes its local URLs unavailable.

The Vue 3 default page is intentional: `/` redirects to `/vue-3/`. The version
links then load `/vue-2.6/`, `/vue-2.7/` or `/vue-3/` on the **same origin and
port**. Each page runs a separate installed Vue version, not a label switch on
one Vue 3 application. An explicitly selected port also applies to every link.

- **Connection refused / site cannot be reached:** check that `npm run demo` is
  still running and open the exact HTTP URL it printed. This message alone does
  not establish a Vue runtime error.
- **Port already in use:** preserve the existing server and explicitly choose a
  free port, for example `npm run demo -- --port 8001`.
- **Local file or wrong server:** do not double-click either HTML source file,
  use `file://` URLs, or serve only one generated runtime directory when testing
  the version switcher. Use the multi-runtime runner instead.
- **Installation/build failure:** inspect the first terminal error. The demo is
  ready only after all three consumers pass. A fresh install needs
  npm registry access and the development peer-resolution flag shown above.

The printed loopback URLs work only on the computer running the command. There
is no hosted public demo in this workflow. Repository changes must also be
pushed before a new clone from GitHub can contain them.

## Grouped layout playground

Each runtime page also contains **Grouped headers, subheaders and totals**.
It uses the regular `fields` API with `group-by="headerName"`, not a special
demo-only wrapper. The title/subheader and totals/footnote use the additive
header/footer slots; separators use semantic group boundary classes.

1. **Show Leads:** active means the column is visible. Turn it off: Leads
   disappears, Traffic shrinks from two columns to one and totals align.
2. **Split / join Traffic:** Revenue moves between Clicks and Leads. Traffic
   becomes two independent spans instead of incorrectly crossing Finance.
3. **Rename Traffic:** group captions refresh without changing field names.
4. **Toggle fixed header:** custom header rows stay above the body, once only.
5. **Toggle many rows:** enable fixed mode first, then test scrollbar/gutter
   alignment with two versus twenty rows. Check both header and footer widths.

Repeat on Vue 2.6, Vue 2.7 and Vue 3. Inspect the live JSON for visible field
order, group spans and runtime errors. These features are being prepared for
the next package release; use the fresh locally built package when testing.

Toggle controls are highlighted while active and expose `aria-pressed` for
assistive technology. For **Show Leads**, active means the Leads column is
visible; the other controls mean split groups, renamed labels, fixed header and
many rows respectively. Press again to restore the previous mode.

See [the layout guide](../docs/table-layout.md) for slot and field examples,
override precedence and custom-component class forwarding.

## Pinned columns playground

The **Pinned columns · left and right** section starts with two columns pinned
on each side. Scroll inside the table; their headers, cells, custom subheader
and totals should stay aligned. All controls expose their current state.

1. Disable/re-enable each side: only that side should stop/start sticking.
2. Hide/show Customer: the left offsets close the gap and restore it.
3. Interleave source columns: fixed columns still collect at their edges by
   default. Enable Keep source order: the interleaved order is now preserved
   while sticky positioning remains enabled. Disable it to restore edge groups.
4. Toggle fixed header: horizontal scrolling keeps header/body/totals aligned.
5. Narrow the container: right-fixed cells follow the new viewport edge. This
   example uses explicit widths, so its cell widths and cumulative offsets stay
   the same; content-driven resize is covered by the library's geometry tests.
6. Switch to VuetableColumn: the same metadata/visibility/order applies.
7. Enable Custom pin order: explicit per-side ranks override automatic pinning
   order. Keep source order ignores relocation while retaining sticky cells.

Repeat on all three Vue runtimes. On a small viewport, hide Customer or disable
one side so the pinned areas fit. See [the complete guide](../docs/fixed-columns.md)
for templates, custom component forwarding, groups, themes and limitations.

## Merged cells playground

The overview's **Merged cells · rowspan + colspan** section contains three
independent examples: object fields with vertical regions and two-row totals,
named-slot content spanning report columns, and declarations with a 2×2 body
block (`createVuetable` on Vue 3; the standard table on Vue 2).
Covered cells are omitted, not merely hidden with CSS.

Hide Leads, swap the first columns, reverse rows, toggle a fixed header, and
disable/re-enable merging. Each grid must remain rectangular, with no duplicate
cells or gaps. Repeat on Vue 2.6, Vue 2.7 and Vue 3. Header/footer slots use native
HTML spans; body cells use the [cellSpan callback](../docs/cell-spans.md).

## Detail rows playground

The overview's **Detail rows · accordion + local sorting** section renders one
table with `detail-row-mode="accordion"`, `local-sort`, `sort-reset` and
`multi-sort` (`createVuetable` on Vue 3; the standard table on Vue 2).

1. Click two rows: only the second detail stays open.
2. Click **Open every detail**: in accordion mode only the last record stays open.
3. Turn **Accordion mode** off and open every detail, then turn it back on: only
   the most recently opened detail remains.
4. Click **Name** three times: ascending, descending, then the input order.
   Alt+click a second heading to add a sort column.
5. Click **Rotate source rows**: the replaced array is re-sorted and the open
   detail stays with its record. The source array keeps its own order.

Repeat on Vue 2.6, Vue 2.7 and Vue 3. See
[accordion detail rows](../docs/table-basics.md#accordion-detail-rows) and
[automatic local sorting](../docs/table-basics.md#automatic-local-sorting).

## Column filters playground

The overview's **Column filters · local, API and data manager** section uses the
general `filter` slot with checkboxes owned by the demo page. One set of controls
filters a local array, a mock API or a `dataManager`.

1. Select **New** and **Confirmed** under Status, then **Europe** under Region.
   Values within a column use OR; different columns use AND.
2. Click **Amount** twice. The complete filtered source is sorted, not just the
   visible page.
3. Change **Data mode** to **Mock API**. Each accepted change makes one simulated
   request with array parameters and returns to page 1.
4. Under **Advanced settings**, turn on **Controlled state**, then turn off
   **Accept proposals**. New selections are rejected and the rows do not change.
5. Hide the Status column while it is filtered. Its filter stays active until you
   use **Clear filters**.
6. Turn on **Fixed header**. The filter row stays with the header while the body scrolls.

Repeat on Vue 2.6, Vue 2.7 and Vue 3. See the [column filters guide](../docs/filtering.md)
for state, API parameters and [drag-and-drop requirements](../docs/filtering.md#drag-and-drop).
