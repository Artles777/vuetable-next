import { isVue2, toRaw } from "vue-demi";
import { sanitizeHeaderAttrs } from "./headerAttrs";
import { isColumnFilter, sameFilterMetadata } from "./vuetableFilters";

interface Declaration {
  field: Record<string, any>;
  cellClassInput: any;
  commonClassKey: string | undefined;
  cell?: (scope: any) => any;
  header?: (scope: any) => any;
  filter?: (scope: any) => any;
}

function booleanProp (value: unknown, name: string, fallback: boolean) {
  return value === undefined ? fallback : value === "" || value === name || Boolean(value);
}

function templateSlot (template: any) {
  if (typeof template !== "function") return undefined;
  return (scope: any) => {
    const result = template(scope);
    return Array.isArray(result) ? result : result == null ? [] : [result];
  };
}

export function useVuetableColumns (options: {
  fields: { value: any[] };
  normalize: (field: any, index: number) => any;
  warn: (message: string) => void;
}) {
  let declarations = new Map<string, Declaration>();
  let previousMetadata = new Map<string, Record<string, any>>();
  let previousWarnings = new Set<string>();
  let declared = false;
  let inputEpoch: object | undefined;
  let previousInputEpoch: object | undefined;

  function discover (nodes: any, epoch?: object) {
    inputEpoch = epoch;
    const found = new Map<string, Declaration>();
    const warnings = new Set<string>();
    function visit (node: any) {
      if (Array.isArray(node)) {
        node.forEach(visit);
        return;
      }
      if (!node || typeof node !== "object") return;
      const component = isVue2 ? node.componentOptions?.Ctor?.options : node.type;
      if (component?.__vuetableColumn === true) {
        const raw = isVue2
          ? { ...node.data?.attrs, ...node.componentOptions?.propsData }
          : node.props || {};
        const fixedField = component.__vuetableColumnField;
        const field = fixedField ?? raw.field;
        if (typeof field !== "string" || !field) {
          warnings.add("VuetableColumn requires a non-empty field.");
          return;
        }
        if (found.has(field)) {
          warnings.add(`Duplicate VuetableColumn field: ${field}. The first declaration wins.`);
          return;
        }
        const value = (camel: string, kebab: string) => raw[camel] ?? raw[kebab];
        const headerAttrs = value("headerAttrs", "header-attrs");
        const cellClass = raw.cellClass !== undefined ? raw.cellClass : raw["cell-class"];
        const commonClass = isVue2 ? [node.data?.staticClass, node.data?.class] : raw.class;
        const commonClassKey = JSON.stringify(commonClass);
        const previous = declarations.get(field);
        const templates = isVue2 ? node.data?.scopedSlots || {} : node.children || {};
        const children = isVue2 ? node.componentOptions?.children : Array.isArray(templates) ? templates : undefined;
        const resolvedCellClass = typeof cellClass === "function"
          ? previous && previous.cellClassInput === cellClass && previous.commonClassKey === commonClassKey
            ? previous.field.cellClass
            : (value: any, row: any, rowIndex: number, normalizedField: any) => [commonClass, cellClass(value, row, rowIndex, normalizedField)]
          : [commonClass, cellClass];
        found.set(field, {
          cellClassInput: cellClass,
          commonClassKey,
          field: {
            name: field,
            filter: fixedField ? undefined : raw.filter,
            title: raw.label,
            sortField: !fixedField && booleanProp(raw.sortable, "sortable", false) ? value("sortField", "sort-field") || field : null,
            width: raw.width ?? null,
            fixed: raw.fixed,
            fixedOrder: Object.prototype.hasOwnProperty.call(raw, "fixedOrder") ? raw.fixedOrder : raw["fixed-order"],
            group: raw.group ?? null,
            visible: booleanProp(raw.visible, "visible", true),
            titleClass: [commonClass, value("headerClass", "header-class")],
            headerAttrs: headerAttrs == null ? null : sanitizeHeaderAttrs(headerAttrs),
            cellClass: resolvedCellClass,
            dataClass: resolvedCellClass,
            $_columnKey: field
          },
          cell: templateSlot(templates.default) || (children?.length ? () => children : undefined),
          header: templateSlot(templates.header),
          filter: templateSlot(templates.filter)
        });
        return;
      }
      if (typeof node.type === "symbol" && Array.isArray(node.children)) visit(node.children);
    }
    visit(nodes);
    warnings.forEach(message => {
      if (!previousWarnings.has(message)) options.warn(message);
    });
    previousWarnings = warnings;
    declarations = found;
    declared = found.size > 0;
  }

  function reconcile () {
    const nextMetadata = new Map<string, Record<string, any>>();
    const next = [...declarations].map(([name, declaration], index) => {
      const metadata = options.normalize(declaration.field, index);
      const previous = previousMetadata.get(name);
      if (inputEpoch !== undefined && inputEpoch === previousInputEpoch &&
        isColumnFilter(metadata.filter) && isColumnFilter(previous?.filter) &&
        typeof metadata.filter.predicate === "function" && typeof previous.filter.predicate === "function" &&
        metadata.filter.predicate !== previous.filter.predicate) {
        metadata.filter = { ...metadata.filter, predicate: previous.filter.predicate };
      }
      nextMetadata.set(name, metadata);
      const existing = options.fields.value.find(field => field.$_columnKey === name);
      if (!previous || !existing) return { ...metadata };
      for (const key of Object.keys(metadata)) {
        if (key === "filter") {
          if (!sameFilterMetadata(metadata.filter, toRaw(existing).filter)) existing.filter = metadata.filter;
          continue;
        }
        const changed = typeof metadata[key] === "function" || typeof previous[key] === "function"
          ? metadata[key] !== previous[key]
          : JSON.stringify(metadata[key]) !== JSON.stringify(previous[key]);
        if (changed) existing[key] = metadata[key];
      }
      return existing;
    });
    if (next.length !== options.fields.value.length || next.some((field, index) => field !== options.fields.value[index])) {
      options.fields.value = next;
    }
    previousMetadata = nextMetadata;
    previousInputEpoch = inputEpoch;
  }

  return {
    discover,
    reconcile,
    hasDeclarations: () => declared,
    getColumnSlot: (name: string, header = false) => header ? declarations.get(name)?.header : declarations.get(name)?.cell,
    getColumnFilterSlot: (name: string) => declarations.get(name)?.filter
  };
}
