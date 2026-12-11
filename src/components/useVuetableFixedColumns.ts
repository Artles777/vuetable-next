import { computed, onBeforeUnmount, onMounted, onUpdated, shallowRef, watch } from "vue-demi";

export type VuetableFixedSide = "left" | "right";
export type VuetableCellRegion = "header" | "body" | "footer";

export interface VuetableCellProps {
  class: string[];
  style: Record<string, string>;
  "data-vuetable-column"?: string;
}

export interface VuetableFixedField {
  visible: boolean;
  fixed?: VuetableFixedSide;
  fixedOrder?: number;
  $_columnKey?: string;
  $_index?: number;
  name?: string | object;
}

export function fixedSide (field: { fixed?: unknown }): VuetableFixedSide | undefined {
  return field.fixed === "left" || field.fixed === "right" ? field.fixed : undefined;
}

function sameWidths (previous: Record<string, number>, next: Record<string, number>) {
  const keys = Object.keys(next);
  return keys.length === Object.keys(previous).length && keys.every(key => previous[key] === next[key]);
}

function identityOf (field: VuetableFixedField, index: number) {
  return field.$_columnKey || (typeof field.name === "string" ? field.name : field.name || index);
}

export function useVuetableFixedColumnOrder<Field extends VuetableFixedField> (options: {
  fields: { value: Field[] };
  order?: { value: string[] | undefined };
  mode: { value: "edges" | "in-place" };
  warn: (message: string) => void;
}) {
  interface Activation {
    key: number;
    side?: VuetableFixedSide;
    sequence: number;
    invalidOrder: boolean;
  }
  const activation = new Map<unknown, Activation[]>();
  let byField = new Map<Field, Activation>();
  let nextKey = 0;
  let nextSequence = 0;
  const validOrder = (order: unknown): order is number => typeof order === "number" && Number.isInteger(order) && order >= 1;

  watch(() => options.fields.value.map((field, index) => ({ field, identity: identityOf(field, index), side: fixedSide(field), order: field.fixedOrder })), fields => {
    const occurrences = new Map<unknown, number>();
    const nextByField = new Map<Field, Activation>();
    for (const { field, identity, side, order } of fields) {
      const occurrence = occurrences.get(identity) || 0;
      occurrences.set(identity, occurrence + 1);
      const states = activation.get(identity) || [];
      const state = states[occurrence] || { key: nextKey++, sequence: 0, invalidOrder: false };
      states[occurrence] = state;
      activation.set(identity, states);
      if (state.side !== side) {
        state.side = side;
        state.sequence = side ? nextSequence++ : 0;
      }
      const invalid = order !== undefined && !validOrder(order);
      if (invalid && !state.invalidOrder) options.warn(`fixedOrder for ${String(field.name)} must be a positive integer; treating it as automatic.`);
      state.invalidOrder = invalid;
      nextByField.set(field, state);
    }
    byField = nextByField;
  }, { immediate: true, flush: "sync" });

  watch(() => options.fields.value.map(identityOf), identities => {
    const occurrences = new Map<unknown, number>();
    for (const identity of identities) occurrences.set(identity, (occurrences.get(identity) || 0) + 1);
    for (const [identity, states] of activation) {
      const count = occurrences.get(identity);
      if (count === undefined) activation.delete(identity);
      else states.length = count;
    }
  });

  const orderedFields = computed(() => {
    let candidates = options.fields.value;
    const order = options.order?.value;
    if (order !== undefined) {
      const ranks = new Map<string, number>();
      for (const name of order) {
        if (!ranks.has(name)) ranks.set(name, ranks.size);
      }
      const rankOf = (field: Field) => typeof field.name === "string" ? ranks.get(field.name) ?? ranks.size : ranks.size;
      candidates = [...candidates].sort((first, second) => rankOf(first) - rankOf(second));
    }
    if (options.mode.value === "in-place" || !candidates.some(field => fixedSide(field))) return candidates;
    const left: Field[] = [];
    const normal: Field[] = [];
    const right: Field[] = [];
    const orderSide = (fields: Field[], side: VuetableFixedSide) => {
      const entries = fields.map(field => ({ field, order: validOrder(field.fixedOrder) ? field.fixedOrder : undefined, sequence: byField.get(field)?.sequence || 0 }));
      const reserved = new Set(entries.filter(entry => entry.order !== undefined).map(entry => entry.order));
      const automatic = entries.filter(entry => entry.order === undefined).sort((first, second) => first.sequence - second.sequence);
      let nextOrder = 1;
      for (const entry of automatic) {
        while (reserved.has(nextOrder)) nextOrder++;
        entry.order = nextOrder++;
      }
      const ordered = entries.sort((first, second) => first.order! - second.order! || first.sequence - second.sequence).map(entry => entry.field);
      return side === "right" ? ordered.reverse() : ordered;
    };
    for (const field of candidates) {
      const side = fixedSide(field);
      if (side === "left") left.push(field);
      else if (side === "right") right.push(field);
      else normal.push(field);
    }
    return [...orderSide(left, "left"), ...normal, ...orderSide(right, "right")];
  });

  return { orderedFields, getColumnKey: (field: Field) => field.$_columnKey ?? byField.get(field)?.key ?? field.$_index ?? 0 };
}

export function useVuetableFixedColumns<Field extends VuetableFixedField> (options: {
  fields: { value: Field[] };
  root: () => HTMLElement | undefined;
  isFixedHeader: { value: boolean };
  scrollVisible: { value: boolean };
  scrollBarWidth: { value: string };
}) {
  const widths = shallowRef<Record<string, number>>({});
  const headerWidths = shallowRef<Record<string, number>>({});
  const headerTableWidth = shallowRef<string>();
  const measuredGutter = shallowRef<number>();
  const renderedGutter = shallowRef<number>();
  const fieldIndices = computed(() => new Map(options.fields.value.map((field, index) => [field, index])));
  const visibleFields = computed(() => options.fields.value.filter(field => field.visible));
  const visibleIndices = computed(() => new Map(visibleFields.value.map((field, index) => [field, index])));
  const enabled = computed(() => visibleFields.value.some(field => fixedSide(field)));
  const geometryEnabled = computed(() => enabled.value || options.isFixedHeader.value);
  const hasFixedRightColumn = computed(() => visibleFields.value.some(field => fixedSide(field) === "right"));
  const headerGutterWidth = computed(() => options.isFixedHeader.value && measuredGutter.value !== undefined
    ? `${measuredGutter.value}px` : options.scrollBarWidth.value);
  const offsets = computed(() => {
    const result = new Map<Field, number>();
    for (const side of ["left", "right"] as const) {
      let offset = 0;
      const fields = side === "left" ? visibleFields.value : [...visibleFields.value].reverse();
      for (const field of fields) {
        if (fixedSide(field) !== side) continue;
        result.set(field, offset);
        offset += widths.value[String(fieldIndices.value.get(field))] || 0;
      }
    }
    return result;
  });
  let mounted = false;
  let disposed = false;
  let pending: ReturnType<typeof setTimeout> | number | undefined;
  let animationFrame = false;
  let observer: ResizeObserver | undefined;
  const observed = new Set<Element>();

  function getProps (field: Field, region: VuetableCellRegion): VuetableCellProps {
    const side = fixedSide(field);
    if (!field.visible || !side) return { class: [], style: {} };
    const gutter = side === "right" && region === "header" && options.isFixedHeader.value && options.scrollVisible.value
      ? renderedGutter.value ?? (Number.parseFloat(headerGutterWidth.value) || 0) : 0;
    return {
      class: ["vuetable-fixed-column", `vuetable-fixed-${side}`, `vuetable-fixed-${region}`],
      style: { position: "sticky", [side]: `${(offsets.value.get(field) || 0) + gutter}px` }
    };
  }

  function getCellProps (field: Field, region: VuetableCellRegion = "body"): VuetableCellProps {
    if (!enabled.value || !field.visible || !fixedSide(field)) return { class: [], style: {} };
    const index = fieldIndices.value.get(field);
    if (index === undefined) return { class: [], style: {} };
    const props = getProps(field, region);
    props["data-vuetable-column"] = String(index);
    return props;
  }

  function getSpanProps (fields: Field[], region: VuetableCellRegion = "header"): VuetableCellProps {
    if (!enabled.value) return { class: [], style: {} };
    const first = visibleIndices.value.get(fields[0]);
    const side = fields.length ? fixedSide(fields[0]) : undefined;
    if (!side || first === undefined || !fields.every((field, index) => visibleFields.value[first + index] === field && fixedSide(field) === side)) {
      return { class: [], style: {} };
    }
    return getProps(side === "left" ? fields[0] : fields[fields.length - 1], region);
  }

  function getHeaderWidth (field: Field) {
    if (!options.isFixedHeader.value) return undefined;
    const width = headerWidths.value[String(fieldIndices.value.get(field))];
    return width === undefined ? undefined : `${width}px`;
  }

  function measure () {
    pending = undefined;
    if (disposed || !mounted) return;
    const root = options.root();
    const bodyWrapper = root && geometryEnabled.value ? root.querySelector<HTMLElement>(":scope > .vuetable-body-wrapper") : null;
    const headWrapper = root && geometryEnabled.value ? root.querySelector<HTMLElement>(":scope > .vuetable-head-wrapper") : null;
    const bodyTable = bodyWrapper?.querySelector<HTMLTableElement>(":scope > table.vuetable");
    const headTable = headWrapper?.querySelector<HTMLTableElement>(":scope > table.vuetable");
    const targets = new Set<Element>(geometryEnabled.value ? [root, bodyWrapper, headWrapper, bodyTable, headTable].filter((element): element is HTMLElement => !!element) : []);
    const measuredCells = new Map<Element, number>();
    const nextHeaderWidths: Record<string, number> = {};
    let nextGutter: number | undefined;
    let nextRenderedGutter: number | undefined;
    let nextHeaderTableWidth: string | undefined;
    if (options.isFixedHeader.value) {
      let cells: HTMLCollectionOf<HTMLTableCellElement> | undefined;
      for (const row of bodyTable?.tBodies[0]?.rows || []) {
        if (row.hasAttribute("item-index") && row.cells.length === visibleFields.value.length &&
          Array.from(row.cells).every(cell => cell.colSpan === 1 && !cell.classList.contains("vuetable-empty-result"))) {
          cells = row.cells;
          break;
        }
      }
      if (cells) {
        visibleFields.value.forEach((field, index) => {
          const cell = cells[index];
          const width = cell.getBoundingClientRect().width;
          measuredCells.set(cell, width);
          if (Number.isFinite(width) && width > 0) {
            nextHeaderWidths[String(fieldIndices.value.get(field))] = width;
            targets.add(cell);
          }
        });
      }
      if (options.scrollVisible.value && bodyWrapper && bodyWrapper.offsetWidth > 0) {
        const style = window.getComputedStyle(bodyWrapper);
        nextGutter = Math.max(0, bodyWrapper.offsetWidth - bodyWrapper.clientWidth - (Number.parseFloat(style.borderLeftWidth) || 0) - (Number.parseFloat(style.borderRightWidth) || 0));
      }
      if (bodyTable && visibleFields.value.length > 0 && Object.keys(nextHeaderWidths).length === visibleFields.value.length) {
        const tableWidth = bodyTable.getBoundingClientRect().width;
        if (Number.isFinite(tableWidth) && tableWidth > 0) {
          const style = window.getComputedStyle(bodyTable);
          const spacing = style.borderCollapse === "collapse" ? 0 : Number.parseFloat(style.borderSpacing) || 0;
          const gutter = options.scrollVisible.value ? (nextGutter ?? (Number.parseFloat(options.scrollBarWidth.value) || 0)) + spacing : 0;
          nextHeaderTableWidth = `${tableWidth + gutter}px`;
        }
      }
      const gutter = headTable?.querySelector<HTMLElement>(":scope > thead > tr > .vuetable-th-gutter");
      const gutterWidth = gutter?.getBoundingClientRect().width;
      if (gutter && gutterWidth !== undefined && Number.isFinite(gutterWidth) && gutterWidth > 0) {
        nextRenderedGutter = gutterWidth;
        targets.add(gutter);
      }
    }
    const next: Record<string, number> = {};
    for (const field of visibleFields.value) {
      if (!fixedSide(field)) continue;
      const key = String(fieldIndices.value.get(field));
      const leaf = `[data-vuetable-column="${key}"]`;
      const selectors = [
        `:scope > .vuetable-body-wrapper > table.vuetable > tbody > tr > ${leaf}:not([colspan])`,
        `:scope > .vuetable-head-wrapper > table.vuetable > thead > tr > ${leaf}, :scope > .vuetable-body-wrapper > table.vuetable > thead > tr > ${leaf}`
      ];
      for (const selector of selectors) {
        const cell = root && enabled.value ? root.querySelector<HTMLElement>(selector) : null;
        const width = cell ? measuredCells.get(cell) ?? cell.getBoundingClientRect().width : undefined;
        if (cell && width !== undefined && Number.isFinite(width) && width > 0) {
          next[key] = width;
          targets.add(cell);
          break;
        }
      }
    }
    for (const target of observed) {
      if (!targets.has(target)) {
        observer?.unobserve(target);
        observed.delete(target);
      }
    }
    for (const target of targets) {
      if (!observed.has(target)) {
        observer?.observe(target);
        observed.add(target);
      }
    }
    if (!sameWidths(widths.value, next)) widths.value = next;
    const headerChanged = !sameWidths(headerWidths.value, nextHeaderWidths);
    const gutterChanged = measuredGutter.value !== nextGutter;
    if (headerChanged) headerWidths.value = nextHeaderWidths;
    if (gutterChanged) measuredGutter.value = nextGutter;
    if (headerTableWidth.value !== nextHeaderTableWidth) headerTableWidth.value = nextHeaderTableWidth;
    renderedGutter.value = nextRenderedGutter;
    if (headerChanged || gutterChanged) schedule();
  }

  function schedule () {
    if (!mounted || disposed || pending !== undefined) return;
    if (!geometryEnabled.value && observed.size === 0 && Object.keys(widths.value).length === 0) return;
    animationFrame = typeof requestAnimationFrame === "function";
    pending = animationFrame ? requestAnimationFrame(measure) : setTimeout(measure, 0);
  }

  onMounted(() => {
    mounted = true;
    if (typeof ResizeObserver !== "undefined") observer = new ResizeObserver(schedule);
    window.addEventListener("resize", schedule);
    schedule();
  });
  onUpdated(schedule);
  onBeforeUnmount(() => {
    disposed = true;
    mounted = false;
    observer?.disconnect();
    observed.clear();
    window.removeEventListener("resize", schedule);
    if (pending !== undefined) {
      if (animationFrame) cancelAnimationFrame(pending as number);
      else clearTimeout(pending);
    }
  });

  return { enabled, hasFixedRightColumn, headerGutterWidth, headerTableWidth, getHeaderWidth, getCellProps, getSpanProps, schedule };
}
