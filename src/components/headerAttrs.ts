const nativeNames = new Set(["title", "scope", "abbr", "headers", "role", "tabindex", "lang", "dir"]);

export function sanitizeHeaderAttrs (value: unknown, includeTitle = true): Record<string, string> {
  if (value === null || typeof value !== "object") return {};
  const prototype = Object.getPrototypeOf(value);
  if (prototype !== null && prototype !== Object.prototype) return {};

  const attrs: Record<string, string> = {};
  for (const key of Object.keys(value)) {
    const name = key.toLowerCase();
    if ((!includeTitle && name === "title") || name.startsWith("data-vuetable")) continue;
    if (!nativeNames.has(name) && !/^(data|aria)-[a-z0-9_.:-]+$/.test(name)) continue;
    const attribute = (value as Record<string, unknown>)[key];
    if (typeof attribute === "string" || typeof attribute === "boolean" || (typeof attribute === "number" && Number.isFinite(attribute))) {
      attrs[name] = String(attribute);
    }
  }
  return attrs;
}
