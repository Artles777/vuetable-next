# Fixed Columns Implementation Plan

> **For agentic workers:** Follow the approved contract and existing implementation/review workflow. Preserve all unrelated pending changes; do not commit or publish.

**Goal:** Pin multiple columns to the left and right in all three supported Vue runtimes.

**Architecture:** User-approved `fixed: "left" | "right"` metadata uses native sticky cells, measured cumulative offsets and no cloned tables. The final user refinement selects short `fixedMode: "edges" | "in-place"` (default edges) plus per-column `fixedOrder`. Unpinned tables remain unchanged. The Tier 4 architecture review selected shared per-table geometry, split visual group fragments and explicit helpers for arbitrary slot markup.

**Tech Stack:** Vue-demi, Vue 2.6/2.7/3, native ResizeObserver with resize/update fallback. No dependencies.

## Approved Design

- Fields and VuetableColumn support optional `fixed`; explicit fields retain precedence.
- Preserve keys and caller-owned arrays. Default display partition is left/ordinary/right; `fixedMode: "in-place"` retains original order and sticky thresholds. `fixedOrder` is a positive per-side rank, nearest edge first; automatic entries fill unused ranks in pin-activation order. Initial activation follows source order. Right-side ranks run from the right edge inward. Hide/show preserves activation; unpin/re-pin or switching sides starts a new activation. Unrelated array replacement/reordering must not reset identity. Hidden columns do not consume offsets. Measure actual fractional leaf-cell widths, body first and generated headers as fallback; never parse declared widths as geometry.
- One scheduler batches measurements; no per-scroll reads, deep data watches, cloned tables or remounting. Clean up observers, frames and listeners.
- Header/body cells and built-in checkbox/sequence/handle root cells receive the shared styles. Custom component roots forward attributes explicitly.
- Preserve semantic `groups`; expose `headerGroups` fragmented at fixed-side boundaries and matching colgroups.
- Scope helpers `getCellProps(field, region)` and `getSpanProps(fields, region)` support header/body/footer. Mixed or noncontiguous spans remain unpinned.
- Right header offsets account for the gutter. Opaque CSS-variable backgrounds and opt-in stacking; no global theme or border-collapse changes.
- Non-edge fixed columns use native sticky thresholds only when reordering is disabled; combined pinned widths exceeding the viewport can overlap and are documented.

## Implementation

- [ ] Add failing geometry, rendering, group and cleanup regressions in `test/Vuetable.FixedColumns.test.ts`.
- [ ] Implement shared geometry in `src/components/useVuetableFixedColumns.ts`; integrate metadata, context, groups, generated cells and built-in component roots; update native/portable types.
- [ ] Add packed-runtime checks and interactive demo controls with horizontal scrolling, hide/reorder, mixed groups and custom totals.
- [ ] Document object and declaration APIs, slot helpers, widths, themes, resize fallback and limitations; update README/changelog.
- [ ] Run focused/full tests, lint, production typecheck, dual build/package/types/three-runtime consumer matrix and browser geometry checks.
- [ ] Complete independent Tier 4 review, fix findings, re-review. Leave uncommitted and unpublished.

## Review Focus

- Multiple fixed columns on both sides, dynamic visibility/order/side and fractional widths.
- Split fixed header alignment, gutter compensation, empty/custom component cells.
- Visual fragments preserve semantic group API and proper colgroup spans.
- Resize/reveal/content growth converge without observer loops or remounts.
- Custom slot markup opts in via helpers; mixed spans and oversized pinned regions have explicit limits.
