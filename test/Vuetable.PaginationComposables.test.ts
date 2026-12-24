import { mount } from "@vue/test-utils";
import { describe, expect, expectTypeOf, it, vi } from "vitest";
import { defineComponent, h, nextTick, reactive, ref, toRaw } from "vue-demi";
import type { MaybeRefOrGetter } from "../src/helpers/toValue";
import CssSemanticUI from "../src/components/VuetableCssSemanticUI";
import PaginationMixin from "../src/components/VuetablePaginationMixin.vue";
import PaginationInfoMixin from "../src/components/VuetablePaginationInfoMixin.vue";
import VuetablePagination from "../src/components/VuetablePagination.vue";
import VuetablePaginationDropdown from "../src/components/VuetablePaginationDropdown.vue";
import { useVuetablePagination } from "../src/components/useVuetablePagination";
import { useVuetablePaginationInfo } from "../src/components/useVuetablePaginationInfo";

type PaginationState = {
  onEachSide: number;
  firstPage: number;
  tablePagination: { current_page: number; last_page: number } | null;
  totalPage: number;
  lastPage: number;
};

const legacyPagination = PaginationMixin as unknown as {
  props: {
    onEachSide: { default: () => number };
    firstPage: { default: number };
  };
  computed: Record<string, (this: PaginationState) => number | boolean>;
  methods: { isCurrentPage: (this: PaginationState, page: number) => boolean };
};
const paginationComputed = legacyPagination.computed;
const legacyInfo = PaginationInfoMixin as unknown as {
  props: {
    noDataTemplate: { default: string };
    infoTemplate: { default: string };
  };
  computed: {
    paginationInfo: (this: {
      noDataTemplate: string;
      infoTemplate: string;
      tablePagination: { from: number; to: number; total: number } | null;
    }) => string;
  };
};
const infoComputed = legacyInfo.computed;

const numericStringForms = (current: number, last: number) =>
  [[current, last], [String(current), String(last)], [String(current), last], [current, String(last)]] as [number, number][];

describe("useVuetablePagination public contract", () => {
  it("exposes the newly required methods", () => {
    const pagination = useVuetablePagination(2, 1);
    expect(pagination.loadPage).toBeTypeOf("function");
    expect(pagination.mergeCss).toBeTypeOf("function");
  });

  it("adds the default CSS, event metadata and methods without dropping existing members", () => {
    const pagination = useVuetablePagination();

    expect(pagination.windowSize.value).toBe(legacyPagination.props.onEachSide.default() * 2 + 1);
    expect(pagination.eventPrefix.value).toBe("vuetable-pagination:");
    expect(pagination.customCss.value).toEqual(CssSemanticUI.pagination);
    expect(pagination.mergeCss).toBeTypeOf("function");
    expect(pagination.loadPage).toBeTypeOf("function");
    expect(pagination.tablePagination.value).toBeNull();
    expect(pagination.lastPage.value).toBe(0);
    expect(pagination.totalPage.value).toBe(0);
    expect(pagination.windowStart.value).toBe(1);
    expect(pagination.notEnoughPages.value).toBe(true);
    expect(pagination.isOnFirstPage.value).toBe(false);
    expect(pagination.isOnLastPage.value).toBe(false);
    expect(pagination.isCurrentPage(1)).toBe(false);
    expect(() => pagination.loadPage("next")).not.toThrow();
    pagination.setPaginationData({ current_page: legacyPagination.props.firstPage.default, last_page: 3 });
    expect(pagination.isOnFirstPage.value).toBe(true);
  });

  it.each([
    [undefined, undefined], [0, 0], [1, 1], [2, 1], [3, 5]
  ])("matches every legacy computed value for side=%s, first=%s", (side, first) => {
    const onEachSide = side === undefined ? 2 : side;
    const firstPage = first === undefined ? 1 : first;
    const pagination = useVuetablePagination(side, first);
    const payloads = [null, { current_page: null as unknown as number, last_page: 3 }, ...[1, 4, 7, 8, 9, 20].flatMap(last =>
      [0, 1, 2, 3, 5, last - 2, last - 1, last].flatMap(current =>
        numericStringForms(current, last).map(([current_page, last_page]) => ({ current_page, last_page }))))];

    for (const tablePagination of payloads) {
      pagination.setPaginationData(tablePagination);
      const state: PaginationState = {
        onEachSide, firstPage, tablePagination,
        totalPage: tablePagination ? tablePagination.last_page - firstPage + 1 : 0,
        lastPage: tablePagination ? tablePagination.last_page : 0
      };
      for (const name of ["lastPage", "totalPage", "isOnFirstPage", "isOnLastPage", "notEnoughPages", "windowSize", "windowStart"] as const) {
        expect(pagination[name].value, `${ name }: ${ JSON.stringify(state) }`)
          .toBe(paginationComputed[name].call(state));
      }
      for (const page of [0, 1, firstPage, Number(tablePagination?.current_page), Number(tablePagination?.last_page)]) {
        expect(pagination.isCurrentPage(page), `isCurrentPage(${ page }): ${ JSON.stringify(state) }`)
          .toBe(legacyPagination.methods.isCurrentPage.call(state, page));
      }
    }
  });

  it("reacts to positional refs and getters rather than mistaking refs for options", () => {
    const onEachSide = ref(1);
    const firstPage = ref(0);
    const pagination = useVuetablePagination(onEachSide, () => firstPage.value);
    pagination.setPaginationData({ current_page: 5, last_page: 10 });
    expect(pagination.windowSize.value).toBe(3);
    expect(pagination.totalPage.value).toBe(11);
    onEachSide.value = 3;
    firstPage.value = 2;
    expect(pagination.windowSize.value).toBe(7);
    expect(pagination.windowStart.value).toBe(2);
    expect(pagination.totalPage.value).toBe(9);
    const getterPagination = useVuetablePagination(() => onEachSide.value, firstPage);
    expect(getterPagination.windowSize.value).toBe(7);
  });

  it("supports reactive options without normalizing zero or the legacy window offsets", () => {
    const options = reactive({ onEachSide: 0, firstPage: 0 });
    const pagination = useVuetablePagination(options);
    pagination.setPaginationData({ current_page: 0, last_page: 10 });
    expect(pagination.windowSize.value).toBe(1);
    expect(pagination.totalPage.value).toBe(11);
    expect(pagination.isOnFirstPage.value).toBe(true);
    options.onEachSide = 2;
    options.firstPage = 5;
    pagination.setPaginationData({ current_page: 10, last_page: 10 });
    expect(pagination.totalPage.value).toBe(6);
    expect(pagination.windowStart.value).toBe(2);
    const firstPage = ref(0);
    const refOptions = useVuetablePagination({ onEachSide: ref(1), firstPage: () => firstPage.value });
    refOptions.setPaginationData({ current_page: 0, last_page: 10 });
    expect(refOptions.windowSize.value).toBe(3);
    expect(refOptions.totalPage.value).toBe(11);
    firstPage.value = 1;
    expect(refOptions.totalPage.value).toBe(10);
  });

  it("defaults only undefined values, including a missing positional first argument", () => {
    const pagination = useVuetablePagination(undefined, 0);
    pagination.setPaginationData({ current_page: 0, last_page: 10 });
    expect(pagination.windowSize.value).toBe(5);
    expect(pagination.isOnFirstPage.value).toBe(true);
    expect(useVuetablePagination({ onEachSide: undefined, firstPage: undefined, css: undefined }).windowSize.value).toBe(5);
  });

  it("emits exactly once per call using the literal legacy event and exact page", () => {
    const emit = vi.fn();
    const pagination = useVuetablePagination({ emit });
    pagination.eventPrefix.value = "metadata-only:";
    for (const page of [0, 2, "next", "prev", ""]) {
      pagination.loadPage(page);
    }
    expect(emit.mock.calls).toEqual([0, 2, "next", "prev", ""].map(page =>
      ["vuetable-pagination:change-page", page]));
  });

  it("accepts minimal and full payloads, null assignment and reset", () => {
    const pagination = useVuetablePagination();
    pagination.setPaginationData({ current_page: 3, last_page: 3 });
    expect(pagination.isCurrentPage(3)).toBe(true);
    expect(pagination.isOnLastPage.value).toBe(true);
    pagination.setPaginationData({ current_page: 2, last_page: 3, from: 11, to: 20, total: 30 });
    pagination.setPaginationData(null);
    expect(pagination.isCurrentPage(2)).toBe(false);
    pagination.setPaginationData({ current_page: 2, last_page: 3 });
    pagination.resetData();
    expect(pagination.tablePagination.value).toBeNull();
    expect(pagination.totalPage.value).toBe(0);
    expect(pagination.windowStart.value).toBe(1);
  });
});

describe("useVuetablePagination numeric string metadata", () => {
  it.each([
    { firstPage: 1, current: 1, last: 3 },
    { firstPage: 1, current: 2, last: 3 },
    { firstPage: 1, current: 3, last: 3 },
    { firstPage: 1, current: 1, last: 12 },
    { firstPage: 1, current: 6, last: 12 },
    { firstPage: 1, current: 10, last: 12 },
    { firstPage: 1, current: 12, last: 12 },
    { firstPage: 0, current: 0, last: 2 },
    { firstPage: 0, current: 2, last: 2 },
    { firstPage: 0, current: 0, last: 12 },
    { firstPage: 0, current: 6, last: 12 },
    { firstPage: 0, current: 12, last: 12 }
  ])("resolves page $current of $last from firstPage $firstPage like numbers", ({ firstPage, current, last }) => {
    const numeric = useVuetablePagination(2, firstPage);
    numeric.setPaginationData({ current_page: current, last_page: last });
    const pages = Array.from({ length: last - firstPage + 1 }, (_, index) => index + firstPage);

    for (const [currentPage, lastPage] of numericStringForms(current, last)) {
      const label = JSON.stringify([currentPage, lastPage]);
      const data = { current_page: currentPage, last_page: lastPage };
      const pagination = useVuetablePagination(2, firstPage);
      pagination.setPaginationData(data as any);
      expect(pagination.isOnFirstPage.value, label).toBe(current === firstPage);
      expect(pagination.isOnLastPage.value, label).toBe(current === last);
      expect(pages.filter(page => pagination.isCurrentPage(page)), label).toEqual([current]);
      for (const name of ["totalPage", "notEnoughPages", "windowSize", "windowStart"] as const) {
        expect(pagination[name].value, `${ name }: ${ label }`).toBe(numeric[name].value);
      }
      expect(pagination.lastPage.value, label).toBe(lastPage);
      expect(toRaw(pagination.tablePagination.value), label).toBe(data);
      expect(data, label).toEqual({ current_page: currentPage, last_page: lastPage });
    }
  });

  it("matches a page argument taken from the raw lastPage value", () => {
    const pagination = useVuetablePagination();
    pagination.setPaginationData({ current_page: 10, last_page: "10" } as any);
    expect(pagination.isCurrentPage(pagination.lastPage.value)).toBe(true);
    expect(pagination.isCurrentPage(1)).toBe(false);
  });

  it.each([0, 1])("does not treat missing or reset pages as firstPage %i", firstPage => {
    const pagination = useVuetablePagination(2, firstPage);
    const expectNoCurrentPage = () => {
      expect(pagination.isOnFirstPage.value).toBe(false);
      expect(pagination.isOnLastPage.value).toBe(false);
      expect([0, 1, 2].some(page => pagination.isCurrentPage(page))).toBe(false);
    };
    expectNoCurrentPage();
    pagination.setPaginationData({ current_page: null, last_page: "2" } as any);
    expectNoCurrentPage();
    pagination.setPaginationData({ last_page: "2" } as any);
    expectNoCurrentPage();
    pagination.setPaginationData({ current_page: String(firstPage), last_page: "2" } as any);
    expect(pagination.isOnFirstPage.value).toBe(true);
    pagination.setPaginationData(null);
    expectNoCurrentPage();
    pagination.setPaginationData({ current_page: "2", last_page: "2" } as any);
    expect(pagination.isOnLastPage.value).toBe(true);
    pagination.resetData();
    expectNoCurrentPage();
  });

  it("drives native disabled buttons and the current page in a standalone pager", async () => {
    let pagination!: ReturnType<typeof useVuetablePagination>;
    const wrapper = mount(defineComponent({
      setup () {
        pagination = useVuetablePagination();
        return () => h("nav", [
          h("button", { disabled: pagination.isOnFirstPage.value }, "Previous"),
          ...[1, 2, 3].map(page => h("a", { "aria-current": pagination.isCurrentPage(page) ? "page" : undefined }, page)),
          h("button", { disabled: pagination.isOnLastPage.value }, "Next")
        ]);
      }
    }));
    const state = () => ({
      disabled: wrapper.findAll("button").map(button => (button.element as HTMLButtonElement).disabled),
      current: wrapper.findAll('[aria-current="page"]').map(link => link.text())
    });
    for (const [current, last, disabled] of [["1", "3", [true, false]], ["2", 3, [false, false]], [3, "3", [false, true]]] as const) {
      pagination.setPaginationData({ current_page: current, last_page: last } as any);
      await nextTick();
      expect(state()).toEqual({ disabled, current: [String(current)] });
    }
    wrapper.unmount();
  });

  it.each([
    { firstPage: 1, current: 1, last: 12 },
    { firstPage: 1, current: 6, last: 12 },
    { firstPage: 1, current: 12, last: 12 },
    { firstPage: 0, current: 0, last: 12 },
    { firstPage: 0, current: 6, last: 12 },
    { firstPage: 0, current: 12, last: 12 }
  ])("agrees across the legacy mixin, composable and pagers for page $current of $last from firstPage $firstPage", async ({ firstPage, current, last }) => {
    const legacy = mount(defineComponent({ mixins: [PaginationMixin as any], render: () => h("nav") }) as any, { props: { firstPage } });
    const pagers = [VuetablePagination, VuetablePaginationDropdown].map(component => mount(component as any, { props: { firstPage } }));
    const composable = reactive(useVuetablePagination(2, firstPage));
    const consumers = [legacy.vm, ...pagers.map(pager => pager.vm), composable] as any[];
    const pages = Array.from({ length: last - firstPage + 1 }, (_, index) => index + firstPage);
    const states = () => consumers.map(consumer =>
      [consumer.isOnFirstPage, consumer.isOnLastPage, pages.filter(page => consumer.isCurrentPage(page))]);
    const inert = consumers.map(() => [false, false, []]);
    expect(states()).toEqual(inert);
    for (const [currentPage, lastPage] of numericStringForms(current, last)) {
      const data = { current_page: currentPage, last_page: lastPage };
      consumers.forEach(consumer => consumer.setPaginationData(data));
      await nextTick();
      expect(states(), JSON.stringify(data)).toEqual(consumers.map(() => [current === firstPage, current === last, [current]]));
      expect(consumers.map(consumer => consumer.lastPage)).toEqual(consumers.map(() => lastPage));
      expect(consumers.every(consumer => toRaw(consumer.tablePagination) === data)).toBe(true);
      expect(data).toEqual({ current_page: currentPage, last_page: lastPage });
      (legacy.vm as any).loadPage(lastPage);
      expect(legacy.emitted("vuetable-pagination:change-page")!.at(-1)).toEqual([lastPage]);
    }
    consumers.forEach(consumer => consumer.setPaginationData({ current_page: null, last_page: String(last) }));
    expect(states()).toEqual(inert);
    consumers.forEach(consumer => consumer.resetData());
    expect(states()).toEqual(inert);
    [legacy, ...pagers].forEach(wrapper => wrapper.unmount());
  });
});

describe("useVuetablePaginationInfo public contract", () => {
  it("exposes the newly required merge method", () => {
    expect(useVuetablePaginationInfo("none", "{total}").mergeCss).toBeTypeOf("function");
  });

  it("adds default CSS and mergeCss while preserving every existing return member", () => {
    const info = useVuetablePaginationInfo();
    expect(info.paginationInfo.value).toBe(legacyInfo.props.noDataTemplate.default);
    expect(info.customCss.value).toEqual(CssSemanticUI.paginationInfo);
    expect(info.mergeCss).toBeTypeOf("function");
    expect(info.tablePagination.value).toBeNull();
    expect(info.isCurrentPage(1)).toBe(false);
    info.setPaginationData({ from: 1, to: 10, total: 30 });
    expect(info.paginationInfo.value).toBe(infoComputed.paginationInfo.call({
      noDataTemplate: legacyInfo.props.noDataTemplate.default,
      infoTemplate: legacyInfo.props.infoTemplate.default,
      tablePagination: { from: 1, to: 10, total: 30 }
    }));
  });

  it.each([
    null,
    { from: 0, to: 0, total: 0 },
    { from: 1, to: 10, total: 30 },
    { from: NaN, to: NaN, total: NaN }
  ])("matches the legacy sequential replacements and value || 0 for %j", tablePagination => {
    const noDataTemplate = "empty";
    const infoTemplate = "{from}/{from} → {to}/{to} of {total}/{total}";
    const info = useVuetablePaginationInfo({ noDataTemplate, infoTemplate });
    info.setPaginationData(tablePagination);
    expect(info.paginationInfo.value).toBe(infoComputed.paginationInfo.call({
      noDataTemplate, infoTemplate, tablePagination
    }));
    if (tablePagination?.total) {
      expect(info.paginationInfo.value).toBe("1/{from} → 10/{to} of 30/{total}");
    }
  });

  it.each([
    [{ from: 0, to: 0, total: 0 }, "empty"],
    [{ from: 0, to: 0, total: "0" }, "empty"],
    [{ from: 0, to: 0, total: "00" }, "empty"],
    [{ from: 0, to: 0, total: "0.0" }, "empty"],
    [{ from: null, to: null, total: "0" }, "empty"],
    [{ from: 1, to: 10, total: 30 }, "1-10/30"],
    [{ from: "1", to: "10", total: "30" }, "1-10/30"],
    [{ from: null, to: null, total: null }, "0-0/0"],
    [{}, "0-0/0"],
    [null, "empty"]
  ])("shows the same info text in the mixin and composable for %j", (payload, expected) => {
    const noDataTemplate = "empty";
    const infoTemplate = "{from}-{to}/{total}";
    const tablePagination = payload as any;
    const received = payload && { ...payload };
    const info = useVuetablePaginationInfo({ noDataTemplate, infoTemplate });
    info.setPaginationData(tablePagination);
    expect(info.paginationInfo.value).toBe(expected);
    expect(infoComputed.paginationInfo.call({ noDataTemplate, infoTemplate, tablePagination })).toBe(expected);
    expect(toRaw(info.tablePagination.value)).toBe(payload);
    expect(payload).toEqual(received);
  });

  it.each([
    [{ from: 0, to: 0, total: "" }, "0-0/0"],
    [{ from: 0, to: 0, total: "  " }, "0-0/  "],
    [{ from: 0, to: 0, total: false }, "0-0/0"]
  ])("keeps the legacy mixin text for the invalid total in %j, unlike the composable's loose zero check", (payload, expected) => {
    const noDataTemplate = "empty";
    const infoTemplate = "{from}-{to}/{total}";
    const tablePagination = payload as any;
    const info = useVuetablePaginationInfo({ noDataTemplate, infoTemplate });
    info.setPaginationData(tablePagination);
    expect(infoComputed.paginationInfo.call({ noDataTemplate, infoTemplate, tablePagination })).toBe(expected);
    expect(info.paginationInfo.value).toBe("empty");
  });

  it("preserves empty positional strings and updates positional refs and getters", () => {
    const noDataTemplate = ref("");
    const infoTemplate = ref("{total}");
    const info = useVuetablePaginationInfo(noDataTemplate, () => infoTemplate.value);
    expect(info.paginationInfo.value).toBe("");
    noDataTemplate.value = "none";
    expect(info.paginationInfo.value).toBe("none");
    info.setPaginationData({ from: 1, to: 2, total: 2 });
    expect(info.paginationInfo.value).toBe("2");
    infoTemplate.value = "";
    expect(info.paginationInfo.value).toBe("");
    expect(useVuetablePaginationInfo("", "").paginationInfo.value).toBe("");
    const getterInfo = useVuetablePaginationInfo(() => "getter empty", ref("ref data"));
    expect(getterInfo.paginationInfo.value).toBe("getter empty");
    getterInfo.setPaginationData({ from: 1, to: 1, total: 1 });
    expect(getterInfo.paginationInfo.value).toBe("ref data");
  });

  it("supports reactive options, refs and getters for both templates", () => {
    const noDataTemplate = ref("none");
    const infoTemplate = ref("{from}-{to}/{total}");
    const info = useVuetablePaginationInfo({ noDataTemplate, infoTemplate: () => infoTemplate.value });
    noDataTemplate.value = "empty";
    expect(info.paginationInfo.value).toBe("empty");
    info.setPaginationData({ from: 1, to: 2, total: 2 });
    expect(info.paginationInfo.value).toBe("1-2/2");
    infoTemplate.value = "total {total}";
    expect(info.paginationInfo.value).toBe("total 2");
    const options = reactive({ noDataTemplate: "", infoTemplate: "" });
    const reactiveInfo = useVuetablePaginationInfo(options);
    expect(reactiveInfo.paginationInfo.value).toBe("");
    options.noDataTemplate = "updated";
    expect(reactiveInfo.paginationInfo.value).toBe("updated");
    reactiveInfo.setPaginationData({ from: 1, to: 1, total: 1 });
    expect(reactiveInfo.paginationInfo.value).toBe("");
    options.infoTemplate = "{total}";
    expect(reactiveInfo.paginationInfo.value).toBe("1");
  });

  it("defaults undefined templates and retains the optional current-page predicate", () => {
    const info = useVuetablePaginationInfo({ noDataTemplate: undefined, infoTemplate: undefined, css: undefined });
    expect(info.paginationInfo.value).toBe("No relevant data");
    info.setPaginationData({ current_page: 2, last_page: 3, from: 11, to: 20, total: 30 });
    expect(info.isCurrentPage(2)).toBe(true);
    expect(info.paginationInfo.value).toBe("Displaying 11 to 20 of 30 items");
    info.setPaginationData(null);
    expect(info.isCurrentPage(2)).toBe(false);
    info.setPaginationData({ from: 0, to: 0, total: 0 });
    expect(info.paginationInfo.value).toBe("No relevant data");
    info.resetData();
    expect(info.tablePagination.value).toBeNull();
    expect(info.paginationInfo.value).toBe("No relevant data");
    const positional = useVuetablePaginationInfo(undefined, "");
    expect(positional.paginationInfo.value).toBe("No relevant data");
    positional.setPaginationData({ from: 1, to: 1, total: 1 });
    expect(positional.paginationInfo.value).toBe("");
  });

  it.each([[0, 2], [2, 2], [1, 3], [10, 12]])("matches page %i of %i for numeric string metadata without changing it", (current, last) => {
    const info = useVuetablePaginationInfo();
    const matches = () => Array.from({ length: last + 1 }, (_, page) => page).filter(page => info.isCurrentPage(page));
    for (const [current_page, last_page] of numericStringForms(current, last)) {
      const data = { current_page, last_page, from: 1, to: 10, total: 30 };
      info.setPaginationData(data);
      expect(matches(), JSON.stringify(data)).toEqual([current]);
      expect(toRaw(info.tablePagination.value)).toBe(data);
      expect(data).toEqual({ current_page, last_page, from: 1, to: 10, total: 30 });
    }
    info.setPaginationData({ current_page: null as unknown as number, from: 1, to: 10, total: 30 });
    expect(matches()).toEqual([]);
    info.setPaginationData({ from: 1, to: 10, total: 30 });
    expect(matches()).toEqual([]);
    info.setPaginationData(null);
    expect(matches()).toEqual([]);
    info.resetData();
    expect(matches()).toEqual([]);
  });
});

describe.each([
  { name: "pagination", defaults: CssSemanticUI.pagination,
    create: (css: MaybeRefOrGetter<Record<string, any>>) => useVuetablePagination({ css }) },
  { name: "pagination info", defaults: CssSemanticUI.paginationInfo,
    create: (css: MaybeRefOrGetter<Record<string, any>>) => useVuetablePaginationInfo({ css }) }
])("$name CSS contract", ({ create, defaults }) => {
  it("initializes a shallow copy without mutating overrides or semantic defaults", () => {
    const originalDefaults = { ...defaults };
    const overrides = { wrapperClass: "custom", infoClass: "info", icons: { next: "next" } };
    const pagination = create(overrides);
    expect(pagination.customCss.value).toEqual({ ...defaults, ...overrides });
    expect(pagination.customCss.value).not.toBe(overrides);
    expect(pagination.customCss.value.icons).toEqual({ next: "next" });
    pagination.customCss.value.wrapperClass = "local";
    expect(overrides.wrapperClass).toBe("custom");
    expect(defaults).toEqual(originalDefaults);
  });

  it("refreshes ref overrides only when mergeCss is explicitly called", async () => {
    const css = ref<Record<string, any>>({ infoClass: "initial", extra: "old" });
    const pagination = create(css);
    const originalCopy = pagination.customCss.value;
    css.value.infoClass = "mutated";
    await nextTick();
    expect(pagination.customCss.value.infoClass).toBe("initial");
    pagination.mergeCss();
    expect(pagination.customCss.value.infoClass).toBe("mutated");
    expect(pagination.customCss.value).not.toBe(originalCopy);
    css.value = { infoClass: "replaced" };
    await nextTick();
    expect(pagination.customCss.value.infoClass).toBe("mutated");
    expect(pagination.mergeCss()).toBeUndefined();
    expect(pagination.customCss.value).toEqual({ ...defaults, infoClass: "replaced" });
    expect(pagination.customCss.value).not.toHaveProperty("extra");
  });

  it("resolves getter overrides once at initialization and once per manual merge", () => {
    const css = ref({ infoClass: "initial" });
    const getter = vi.fn(() => css.value);
    const pagination = create(getter);
    expect(getter).toHaveBeenCalledTimes(1);
    css.value = { infoClass: "updated" };
    expect(pagination.customCss.value.infoClass).toBe("initial");
    pagination.mergeCss();
    expect(getter).toHaveBeenCalledTimes(2);
    expect(pagination.customCss.value.infoClass).toBe("updated");
  });
});

it("exposes plain result types and accepts minimal legacy-compatible payloads", () => {
  const pagination = useVuetablePagination();
  const info = useVuetablePaginationInfo();
  expectTypeOf(pagination.loadPage).toEqualTypeOf<(page: number | string) => void>();
  expectTypeOf(pagination.mergeCss).toEqualTypeOf<() => void>();
  expectTypeOf(info.mergeCss).toEqualTypeOf<() => void>();
  expectTypeOf(pagination.setPaginationData).toBeCallableWith({ current_page: 1, last_page: 2 });
  expectTypeOf(info.setPaginationData).toBeCallableWith({ from: 1, to: 10, total: 20 });
});
