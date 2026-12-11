import { computed } from "vue-demi";
import type { VuetableColumnDefinition } from "./VuetableColumn";
import { fixedSide } from "./useVuetableFixedColumns";

export interface VuetableCellSpan {
  rowspan?: number;
  colspan?: number;
}

export interface VuetableCellSpanContext<Row = Record<string, any>, Field = VuetableColumnDefinition> {
  row: Row;
  rowIndex: number;
  field: Field;
  columnIndex: number;
  readonly rows: readonly Row[];
  readonly visibleFields: readonly Field[];
}

export type VuetableCellSpanCallback<Row = Record<string, any>, Field = VuetableColumnDefinition> =
  (context: VuetableCellSpanContext<Row, Field>) => VuetableCellSpan | null | undefined;

export interface BodySpan<Field> {
  fields: Field[];
  attrs: { rowspan?: number; colspan?: number };
}

export function useVuetableSpans<Row, Field extends { visible: boolean; fixed?: "left" | "right" }> (options: {
  rows: { value: Row[] | null };
  fields: { value: Field[] };
  callback: () => VuetableCellSpanCallback<Row, Field> | undefined;
  groups: () => { fields: Field[] }[];
  isBarrier: (field: Field) => boolean;
  hasDetail: (row: Row) => boolean;
  warn: (message: string) => void;
}) {
  const plan = computed(() => {
    const callback = options.callback();
    if (!callback) return null;
    const rows = Object.freeze([...(options.rows.value || [])]);
    const visibleFields = Object.freeze(options.fields.value.filter(field => field.visible));
    const cells = new Map<number, Map<Field, BodySpan<Field> | null>>();
    const groupEnds = new Set(options.groups().map(group => group.fields[group.fields.length - 1]));
    const barriers = visibleFields.map(options.isBarrier);
    const horizontalLimits: number[] = [];
    const verticalLimits: number[] = [];
    for (let columnIndex = visibleFields.length - 1; columnIndex >= 0; columnIndex--) {
      const field = visibleFields[columnIndex];
      horizontalLimits[columnIndex] = barriers[columnIndex] || barriers[columnIndex + 1] || groupEnds.has(field) ||
        columnIndex === visibleFields.length - 1 || fixedSide(field) !== fixedSide(visibleFields[columnIndex + 1])
        ? 1 : 1 + horizontalLimits[columnIndex + 1];
    }
    for (let rowIndex = rows.length - 1; rowIndex >= 0; rowIndex--) {
      verticalLimits[rowIndex] = options.hasDetail(rows[rowIndex]) ? 1 : 1 + (verticalLimits[rowIndex + 1] || 0);
    }
    let active = false;
    for (let rowIndex = 0; rowIndex < rows.length; rowIndex++) {
      for (let columnIndex = 0; columnIndex < visibleFields.length; columnIndex++) {
        const field = visibleFields[columnIndex];
        if (barriers[columnIndex] || cells.get(rowIndex)?.has(field)) continue;
        let rowspan: number;
        let colspan: number;
        try {
          const request = callback({ row: rows[rowIndex], rowIndex, field, columnIndex, rows, visibleFields });
          if (request == null) continue;
          if (typeof request !== "object") throw new Error("Invalid span result");
          rowspan = request.rowspan === undefined ? 1 : request.rowspan;
          colspan = request.colspan === undefined ? 1 : request.colspan;
          if (![rowspan, colspan].every(extent => Number.isInteger(extent) && extent > 0)) {
            throw new Error("Invalid span extent");
          }
        } catch {
          options.warn(`vuetable: cellSpan at (${rowIndex}, ${columnIndex}) must return positive integer spans; rendering a singleton.`);
          continue;
        }
        rowspan = Math.min(rowspan, verticalLimits[rowIndex], 65534);
        colspan = Math.min(colspan, horizontalLimits[columnIndex], 1000);
        if (rowspan === 1 && colspan === 1) continue;
        const fields = visibleFields.slice(columnIndex, columnIndex + colspan);
        let overlaps = false;
        for (let coveredRow = rowIndex; coveredRow < rowIndex + rowspan && !overlaps; coveredRow++) {
          overlaps = fields.some(coveredField => cells.get(coveredRow)?.has(coveredField));
        }
        if (overlaps) {
          options.warn(`vuetable: cellSpan at (${rowIndex}, ${columnIndex}) overlaps an earlier span; rendering a singleton.`);
          continue;
        }
        for (let coveredRow = rowIndex; coveredRow < rowIndex + rowspan; coveredRow++) {
          let coveredCells = cells.get(coveredRow);
          if (!coveredCells) cells.set(coveredRow, coveredCells = new Map());
          for (const coveredField of fields) coveredCells.set(coveredField, null);
        }
        cells.get(rowIndex)!.set(field, {
          fields,
          attrs: { ...(rowspan > 1 ? { rowspan } : {}), ...(colspan > 1 ? { colspan } : {}) }
        });
        active = true;
      }
    }
    return { cells, active };
  });
  const active = computed(() => plan.value?.active || false);
  const getSpan = (rowIndex: number, field: Field) => plan.value?.cells.get(rowIndex)?.get(field);
  return { plan, active, getSpan };
}
