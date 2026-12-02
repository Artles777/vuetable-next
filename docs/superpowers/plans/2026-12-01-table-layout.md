# Table layout slots and column groups implementation plan

**Goal:** Add opt-in grouped columns and additive header/footer rows without changing existing table contracts on Vue 2.6, Vue 2.7 or Vue 3.

**Architecture:** Derive contiguous runs from normalized visible fields. Reuse existing slot outlets and render boundaries, preserve legacy replacements and keep application theme styling outside the library. The user requested autonomous implementation; Tier 4 architecture reviewed the contract.

## Contract

- `groupBy: string | null = null` selects one own field metadata key. Declaration markers add `group?: string | number | null`; explicit fields remain authoritative.
- `beforeHeader`, `afterHeader`, `beforeFooter`, `afterFooter` accept zero or more table rows. Header slots surround the existing `tableHeader` replacement/fallback; footer slots surround `tableFooter`.
- In the standard header fallback, grouping adds a default row before existing `headerRows`. Present `tableHeaderGroups`, including an empty template, replaces only that group row. Custom `tableHeader` continues replacing the full standard header. Existing empty `tableHeader` semantics remain unchanged.
- Common scope: all `fields`, `visibleFields`, `groups`, `columnCount` excluding gutter, `isFixedHeader`, `scrollVisible`, `scrollBarWidth`. Consumers own custom row markup and gutter cells.
- Groups expose `key`, `value`, original field references, `colspan`, inclusive visible `startIndex`/`endIndex`. Merge adjacent equal normalized values only. Strings and finite numbers are labels; empty/unsupported values become null. Numeric and string values stay distinct. Disabled groups are empty; zero visible columns produce no group row.
- Generate real per-run colgroups, separate fixed-header gutter colgroup, escaped `th scope="colgroup"` labels. Preserve original full-array index CSS names. Add opt-in semantic `vuetable-group-start`/`vuetable-group-end` classes on col/header/body cells, not colors or borders.
- No nested grouping, aggregation, sticky redesign, automatic resize observer, new dependencies or application migration.

## Implementation and gates

- [ ] Add failing group-model and slot-rendering tests, fixed and nonfixed, before implementation.
- [ ] Add `useVuetableColumnGroups.ts`; integrate Vuetable, RowHeader, ColGroup and declaration metadata without touching unrelated sort/prefix logic.
- [ ] Export portable/native group and table scope types; add compiled packed-consumer coverage on all three supported runtimes.
- [ ] Document slot order, spans, dynamic visibility/reorder, separators and examples; add an interactive packed demo.
- [ ] Run focused/full tests, lint, dual builds, package checks, compiler/type/packed matrix and embedded browser QA.
- [ ] Run independent Tier 4 review, fix confirmed findings and re-review. Leave changes uncommitted and unpublished.

## Review focus

1. Repeated separated labels must never merge across visible intervening groups.
2. Empty override slots differ from absent slots, including conditional/forwarded templates.
3. Fixed headers add rows once and keep gutters aligned; footers remain in body table.
4. Hide/reorder/group changes refresh structure without remounting stateful cells or breaking listener-only optimization.
5. Legacy fields, declarations, component fields and named cell slots retain their precedence and behavior.
