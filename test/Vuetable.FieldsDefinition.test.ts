import { createApp, defineComponent, h, nextTick } from "vue";
import { shallowMount, mount } from "@vue/test-utils";
import Vuetable from "../src/components/Vuetable.vue";
import VuetableColumn from "../src/components/VuetableColumn";
import VuetableFieldHandle from "../src/components/VuetableFieldHandle.vue";

describe("Vuetable - Fields Definition", () => {

  beforeAll( () => {
    // @ts-ignore
    global.console.error = vitest.fn( msg => msg);
    // @ts-ignore
    global.console.warn = vitest.fn( msg => msg);
  });

  afterAll( () => {
    // @ts-ignore
    global.console.error.mockReset();
    // @ts-ignore
    global.console.error.mockRestore();
    // @ts-ignore
    global.console.warn.mockReset();
    // @ts-ignore
    global.console.warn.mockRestore();
  });

  const expectedResult = [
    {
      name: "code",
      title: "Code",
      titleClass: "",
      dataClass: "",
      sortField: null,
      formatter: null,
      visible: true,
      width: null,
      headerAttrs: null,
      $_index: 0
    },
    {
      name: "description",
      title: "Description",
      titleClass: "",
      dataClass: "",
      sortField: null,
      formatter: null,
      visible: true,
      width: null,
      headerAttrs: null,
      $_index: 1
    }
  ];

  const shallowVuetable = (fields) => shallowMount(Vuetable, {
    propsData: {
      loadOnStart: false,
      fields
    }
  });

  // Setting `loadOnStart` to `false` will prevent Vuetable from
  // loading data from API endpoint, so we can test for functionalities
  // that do not relate to AJAX request
  it("should parse basic array correctly", () => {
    const wrapper = shallowVuetable(["code", "description"]);

    expect(wrapper.vm.tableFields).toEqual(expectedResult);
  });

  it("should parse array of object correctly", () => {
    const wrapper = shallowVuetable([
      { name: "code" },
      { name: "description" }
    ]);

    expect(wrapper.vm.tableFields).toEqual(expectedResult);
  });

  it("should parse mix declaration of string and object correctly", () => {
    const wrapper = shallowVuetable([
      "code",
      { name: "description" }
    ]);

    expect(wrapper.vm.tableFields).toEqual(expectedResult);
  });

  it("should accept (VueComponent) Object in \"name\" option", () => {
    const wrapper = shallowVuetable([
      { name: VuetableFieldHandle }
    ]);

    expect(wrapper.vm.tableFields[0].name instanceof Object).toBe(true);
  });

  /**
     *  title option
     */
  it("should set field title to capitalized field name if title is not provided", () => {
    const wrapper = shallowVuetable(["full name"]);

    expect(wrapper.vm.tableFields[0].title).toEqual("Full Name");
  });

  it("should override field title with given value", () => {
    const wrapper = shallowVuetable([
      { name: "code", title: "My Title" }
    ]);

    expect(wrapper.vm.tableFields[0].title).toEqual("My Title");
  });

  /**
     * titleClass option
     */
  it("should use the given titleClass to render field title", () => {
    const wrapper = mount(Vuetable, {
      propsData: {
        apiMode: false,
        fields: [
          { name: "code", titleClass: "foo-bar" }
        ]
      }
    });

    expect(wrapper.vm.tableFields[0].titleClass).toEqual("foo-bar");

    const el = wrapper.findAll("th")[0];
    expect(el.attributes().id).toEqual("_code");
    expect(el.classes()).toContain("foo-bar");
    expect(el.classes()).toContain("vuetable-th-code");
  });

  /**
     * dataClass option
     *
     * `apiMode` needs to be set to false to manually set the data for the test
     */
  it("should use the given dataClass to render field title", context => new Promise(done => {
    const app = createApp({});
    const wrapper = shallowMount(Vuetable, {
      global: { stubs: { RenderBoundary: false, SlotOutlet: false } },
      propsData: {
        apiMode: false,
        fields: [
          {
            name: "code",
            dataClass: "foo-baz"
          }
        ],
        data: [
          { code: "MYCODEDATA" }
        ]
      }
    });

    expect(wrapper.vm.tableFields[0].dataClass).toEqual("foo-baz");
    expect(wrapper.vm.tableData.length).toEqual(1);

    app.config.errorHandler = done;
    nextTick( () => {
      const el = wrapper.findAll("tbody tr td")[0];
      expect(el.classes()).toContain("vuetable-td-code");
      expect(el.classes()).toContain("foo-baz");
      done(context);
    });
  }));

  /**
     * sortField option - given
     */
  it("should set sortField to the given value when specified", () => {
    const wrapper = shallowVuetable([
      { name: "code", sortField: "aaa" }
    ]);

    expect(wrapper.vm.tableFields[0].sortField).toEqual("aaa");
  });

  /**
     * visible option
     */
  it("should set visible to the given value when specified", () => {
    const wrapper = shallowVuetable([
      { name: "code", visible: false }
    ]);

    expect(wrapper.vm.tableFields[0].visible).toEqual(false);
  });

  /**
     * formatter option
     */
  it("should give warning when the formatter is not a function", () => {
    const wrapper = shallowVuetable([
      { name: "code", formatter: "myFormatter" }
    ]);

    expect(wrapper.vm.tableFields[0].formatter).toBe(null);
    expect(console.error).toBeCalledWith("code field formatter must be a function");
  });

  it("should call the formatter function to format the column value", context => new Promise(done => {
    const app = createApp({});
    const myFormatter = (value) => {
      return value.toUpperCase();
    };

    const wrapper = shallowMount(Vuetable, {
      global: { stubs: { RenderBoundary: false, SlotOutlet: false } },
      propsData: {
        apiMode: false,
        fields: [
          { name: "code", formatter: myFormatter }
        ],
        data: [
          { code: "mycode" }
        ]
      }
    });

    expect(wrapper.vm.tableFields[0].formatter).toEqual(myFormatter);

    app.config.errorHandler = done;
    nextTick( () => {
      expect(wrapper.find("tbody tr td.vuetable-td-code").text()).toBe("MYCODE");
      done(context);
    });
  }));

  it("passes the row and field to formatter callbacks", () => {
    const row = { code: "A1", status: "ready" };
    const field = { name: "code", formatter: vitest.fn((value, table, formatterRow, formatterField) => `${value}:${formatterRow.status}:${formatterField.name}`) };
    const wrapper = mount(Vuetable, { propsData: { apiMode: false, fields: [field], data: [row] } });

    expect(wrapper.find("tbody td").text()).toBe("A1:ready:code");
    expect(field.formatter).toHaveBeenCalledWith("A1", expect.anything(), row, expect.objectContaining({ name: "code" }));
  });

  it("resolves conditional cell classes for each row", () => {
    const wrapper = mount(Vuetable, {
      propsData: {
        apiMode: false,
        fields: [{ name: "code", dataClass: (value, row) => ({ ready: row.status === "ready", archived: value === "A2" }) }],
        data: [{ code: "A1", status: "ready" }, { code: "A2", status: "closed" }]
      }
    });

    expect(wrapper.findAll("tbody td")[0].classes()).toContain("ready");
    expect(wrapper.findAll("tbody td")[1].classes()).toContain("archived");
  });

  it("resolves conditional classes for component-backed fields without reading a path", () => {
    const fieldComponent = defineComponent({
      props: { rowData: { type: Object, required: true } },
      setup: () => () => h("td")
    });
    const dataClass = vitest.fn((value, row) => value === null && row.status === "ready" ? "component-ready" : "component-other");
    const wrapper = mount(Vuetable, {
      propsData: {
        apiMode: false,
        fields: [{ name: fieldComponent, dataClass }],
        data: [{ code: "A1", status: "ready" }]
      }
    });

    expect(wrapper.find("tbody td").classes()).toContain("component-ready");
    expect(dataClass).toHaveBeenCalledWith(null, { code: "A1", status: "ready" }, 0, expect.objectContaining({ name: fieldComponent }));
  });

  it("resolves conditional cell classes on declarative columns", () => {
    const wrapper = mount(Vuetable, {
      propsData: {
        apiMode: false,
        data: [{ code: "A1", status: "ready" }, { code: "A2", status: "closed" }]
      },
      slots: {
        default: () => h(VuetableColumn, {
          field: "code",
          class: "shared",
          cellClass: (value, row) => ({ ready: row.status === "ready", archived: value === "A2" })
        })
      }
    });

    expect(wrapper.findAll("tbody td")[0].classes()).toContain("ready");
    expect(wrapper.findAll("tbody td")[0].classes()).toContain("shared");
    expect(wrapper.findAll("tbody td")[1].classes()).toContain("archived");
  });

  /**
     * width option
     */
  it("should set width to the given value when specified", () => {
    const wrapper = shallowVuetable([
      { name: "code", width: "100px" }
    ]);

    expect(wrapper.vm.tableFields[0].width).toEqual("100px");
  });
});
