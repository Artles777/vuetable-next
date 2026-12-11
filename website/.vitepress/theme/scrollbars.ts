import type { OverlayScrollbars } from "overlayscrollbars";

type ScrollbarModule = { OverlayScrollbars: typeof OverlayScrollbars };

export function createSiteScrollbars (
  document: Document,
  forcedColors: MediaQueryList,
  load: () => Promise<ScrollbarModule> = () => import("overlayscrollbars")
) {
  const instances = new Map<HTMLElement, OverlayScrollbars>();
  let loading: Promise<ScrollbarModule> | undefined;
  let disposed = false;
  let failed = false;

  function isBodyLocked () {
    return (document.body.style.overflowY || document.body.style.overflow) === "hidden";
  }

  let bodyLocked = isBodyLocked();
  const observer = new document.defaultView!.MutationObserver(() => {
    const locked = isBodyLocked();
    if (disposed || failed || locked === bodyLocked) return;
    bodyLocked = locked;
    if (locked) {
      instances.get(document.body)?.destroy();
      instances.delete(document.body);
    } else void reconcile();
  });
  observer.observe(document.body, { attributes: true, attributeFilter: ["style"] });

  function clear () {
    for (const instance of instances.values()) instance.destroy();
    instances.clear();
  }

  async function reconcile () {
    if (disposed || failed || forcedColors.matches) return;
    let initializing: HTMLElement | undefined;
    let factory: ScrollbarModule["OverlayScrollbars"] | undefined;
    try {
      loading ??= load();
      const loaded = await loading;
      if (disposed || failed || forcedColors.matches) return;
      factory = loaded.OverlayScrollbars;
      const targets = new Set([
        ...(isBodyLocked() ? [] : [document.body]),
        ...document.querySelectorAll<HTMLElement>(".site-layout .vp-doc pre.vp-code, .site-layout .VPSidebar")
      ]);
      for (const [target, instance] of instances) {
        if (!targets.has(target)) {
          instance.destroy();
          instances.delete(target);
        }
      }
      for (const target of targets) {
        const retained = instances.get(target);
        if (retained) {
          retained.update();
          continue;
        }
        initializing = target;
        const code = target.matches("pre.vp-code");
        const instance = factory({ target, elements: { viewport: target } }, {
          overflow: code ? { x: "scroll", y: "hidden" } : { x: "hidden", y: "scroll" },
          scrollbars: { theme: "os-theme-site", autoHide: "never" }
        });
        instances.set(target, instance);
        if (instance.state().destroyed) throw new Error("Scrollbar initialization canceled");
        initializing = undefined;
      }
    } catch {
      failed = true;
      if (initializing && factory) factory(initializing)?.destroy();
      clear();
    }
  }

  function onForcedColorsChange () {
    if (forcedColors.matches) clear();
    else void reconcile();
  }

  forcedColors.addEventListener("change", onForcedColorsChange);
  return {
    reconcile,
    destroy () {
      disposed = true;
      observer.disconnect();
      forcedColors.removeEventListener("change", onForcedColorsChange);
      clear();
    }
  };
}
