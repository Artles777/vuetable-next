import CssSemanticUI from "./VuetableCssSemanticUI";

export function resolveVuetableCss (section: keyof typeof CssSemanticUI, css: Record<string, any> = {}, unstyled = false): Record<string, any> {
  const defaults = CssSemanticUI[section];
  const base = unstyled ? Object.fromEntries(Object.entries(defaults).map(([key, value]) => [key,
    typeof value === "object" ? Object.fromEntries(Object.keys(value).map(name => [name, ""])) : ""
  ])) : defaults;
  const resolved: Record<string, any> = { ...base, ...css };
  if (section === "table" && !unstyled) {
    for (const key of ["tableClass", "ascendingIcon", "descendingIcon", "sortableIcon", "handleIcon"]) {
      if (!Object.prototype.hasOwnProperty.call(css || {}, key)) {
        resolved[key] += key === "tableClass" ? " vuetable-semantic-table" : " vuetable-semantic-icon";
      }
    }
  }
  return resolved;
}
