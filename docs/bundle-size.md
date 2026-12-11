# Bundle size and selective imports

[Documentation index](README.md) · [Package overview](../README.md)

## Contents

- [Choose an entry](#choose-an-entry)
- [When Axios loads](#when-axios-loads)
- [Package size](#measured-configurations)
- [Optional drag and drop](#named-dnd-imports)
- [Check your build](#reproduce-the-measurements)

## Choose an entry

| Import | Use it for |
| --- | --- |
| `vuetable-next` | Automatic Vue selection and the full API, including the plugin |
| `vuetable-next/vue2`, `vuetable-next/vue3` | The full API for a specific Vue runtime |
| `vuetable-next/vue2/table`, `vuetable-next/vue3/table` | The table and column declarations, registered locally without the plugin |
| `vuetable-next/themes/tailwind` | The optional Tailwind class preset |
| `vuetable-dnd` | Optional drag-and-drop components and composables |

Existing root imports need no changes. For a smaller build, choose the entry
for your application's Vue runtime. For example, with local registration in Vue 3:

```js
import Vuetable from "vuetable-next/vue3/table";
```

Use `/vue2/table` for Vue 2.6 or Vue 2.7. Table-only entries are not plugins:
register components locally rather than passing them to `app.use` or `Vue.use`.
Unlike the full entry, they do not supply a legacy Promise polyfill.

## When Axios loads

Axios is installed with the package and loads when the table makes its first
API request. Local tables and tables using a custom `http-fetch` do not need
the default transport. Existing Axios defaults and interceptors still work.

The download saving depends on your bundler's support for code splitting.
A remote table using the default transport still downloads Axios when needed.
See [requests and custom transports](data-and-requests.md).

Latest package releases: [Vue](https://www.npmjs.com/package/vue/v/latest) ·
[Axios](https://www.npmjs.com/package/axios/v/latest).
For Vue 2 applications, keep the Vue 2 runtime; `vue@latest` targets Vue 3.

<a id="measured-configurations"></a>

## Package size

Latest measurements, rounded to decimal kB (1 kB = 1,000 bytes).
Browser figures are minified JavaScript compressed with gzip, excluding Vue and CSS.

| Configuration | Initial download | With default HTTP transport |
| --- | ---: | ---: |
| Automatic Vue selection | 48.1 kB | 70.5 kB |
| Explicit Vue 3 entry | 23.6 kB | 46.2 kB |
| Vue 3 table-only entry | 19.2 kB | 41.8 kB |

The core npm archive is approximately **126 kB**. It contains the supported builds
and TypeScript declarations. Source files, tests, demos, build tools and the
documentation site are not included. Development dependencies are installed
only when working on this repository, not when installing the library.
Types stay included so TypeScript works without an extra package.
Installation size is not the amount downloaded by a browser; your imports
and bundler determine that.

<a id="named-dnd-imports"></a>

## Optional drag and drop

DnD is a separate package: ordinary installations of `vuetable-next` contain
neither its code nor SortableJS. Install `vuetable-dnd` and `sortablejs`
when you need dragging, then import only the tools you use:

```js
import { useRowDrag } from "vuetable-dnd";
```

`useColumnDrag` enables column dragging; `VuetableDraggable` includes the table
and both controllers. Install SortableJS only when using DnD. See
[drag and drop](drag-and-drop.md) for setup and examples.

<a id="reproduce-the-measurements"></a>

## Check your build

To measure a consumer application's installed package:

```sh
node scripts/measure-bundle.mjs /absolute/path/to/consumer /absolute/path/to/results
```

The script measures a production browser build with Vue excluded. Actual
application sizes depend on imports, styles and bundler settings. Optimizing
the package does not require changing existing table props, fields or events.
