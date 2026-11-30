import { shallowMount } from "@vue/test-utils";
import Vuetable from "../src/components/Vuetable.vue";
import { createApp, nextTick, defineComponent } from "vue";
import type { TaskContext } from "vitest";

describe("Vuetable - Methods", () => {
  beforeAll(() => {
    // @ts-ignore
    global.console.error = vitest.fn((msg: string) => msg);
  });

  afterAll( () => {
    // @ts-ignore
    global.console.error.mockReset();
    // @ts-ignore
    global.console.error.mockRestore();
  });

  const shallowVuetable = (fields: any[]) => shallowMount(Vuetable, {
    propsData: {
      loadOnStart: false,
      fields
    }
  });

  describe("normalizeFields", () => {

    it("copies additional options to fields definition as well", () => {
      const wrapper = shallowVuetable([
        { name: "code", title: "Product Code", options: {} },
        { name: "description", foo: "bar", formatter: () => "bee" }
      ]);

      const fields = wrapper.vm.tableFields;
      expect(fields.length).toEqual(2);
      expect(fields[0].name).toEqual("code");
      expect(fields[0].title).toEqual("Product Code");
      expect(typeof(fields[0].options)).toBe("object");

      expect(fields[1].name).toEqual("description");
      expect(fields[1].title).toEqual("Description");
      expect(fields[1].foo).toEqual("bar");
      expect(typeof(fields[1].formatter)).toBe("function");
      expect(fields[1].formatter()).toEqual("bee");
    });
  });

  describe("checkIfRowIdentifierExists", () => {

    const mountVuetable = (trackBy = "id") => shallowMount(Vuetable, {
      propsData: {
        apiMode: false,
        fields: ["code"],
        data: [{ code: "AAA" }],
        trackBy
      }
    });

    it("gives warning when row identifier is invalid", () => {
      const wrapper = mountVuetable();

      expect(wrapper.vm.checkIfRowIdentifierExists()).toBe(false);
      expect(console.error).toHaveBeenCalledTimes(1);
    });

    it("returns true when row identifier is valid", (context: TaskContext) => new Promise(done => {
      const app = createApp({});
      const wrapper = mountVuetable("code");

      expect(wrapper.vm.trackBy).toEqual("code");

      app.config.errorHandler = done;
      nextTick( () => {
        expect(wrapper.vm.checkIfRowIdentifierExists()).toBe(true);
        done(context);
      });
    }));
  });

  describe("setData", () => {
    const data = [{ code: "AAA" }];
    const pagination = { "total": 0 };

    it("emits loading and loaded events when argument is Array", () => {
      const wrapper = shallowVuetable(["code"]);

      wrapper.vm.setData(data);

      const emitted = wrapper.emitted();
      expect(emitted).toHaveProperty("vuetable:loading");
      expect(emitted).toHaveProperty("vuetable:loaded");
      expect(wrapper.vm.tableData).toStrictEqual(data);
    });

    it("emits loading and loaded events when argument is Object", (context: TaskContext) => new Promise((done) => {
      const app = createApp({});
      const wrapper = shallowVuetable(["code"]);

      wrapper.vm.setData({ pagination, data });

      app.config.errorHandler = done;
      nextTick( () => {
        const emitted = wrapper.emitted();
        expect(emitted).toHaveProperty("vuetable:loading");
        expect(emitted).toHaveProperty("vuetable:loaded");
        expect(wrapper.vm.tableData).toStrictEqual(data);
        done(context);
      });
    }));

    it("set tableData when argument is Array", () => {
      const wrapper = shallowVuetable(["code"]);

      wrapper.vm.setData(data);

      expect(wrapper.vm.tableData).toStrictEqual(data);
    });

    it("set tableData and tablePagination when argument is Object", () => {
      const wrapper = shallowMount(Vuetable, {
        propsData: {
          apiMode: false,
          fields: ["code"],
          dataPath: "data",
          paginationPath: "pagination"
        }
      });

      wrapper.vm.setData({  pagination, data });

      expect(wrapper.vm.tableData).toStrictEqual(data);
      expect(wrapper.vm.tablePagination).toStrictEqual(pagination);
    });
  });

  describe("normalizeFieldName", () => {
    const dummyComponent = defineComponent({
      template: "<div></div>"
    });

    const wrapper = shallowVuetable([
      "code",
      "__checkbox",
      { name: dummyComponent },
    ]);

    it("returns string name if the field is normal string", () => {
      expect(wrapper.vm.tableFields[0].name).toEqual("code");
    });

    it("returns expanded string name if it is field component", () => {
      expect(wrapper.vm.tableFields[1].name).toEqual(wrapper.vm.fieldPrefix + "checkbox");
    });

    it("returns the Object if field name is an Object", () => {
      expect(wrapper.vm.tableFields[2].name).toStrictEqual(dummyComponent);
    });
  });

  describe("isFieldComponent", () => {
    const wrapper = shallowVuetable(["code"]);

    it("returns true if given name is of type Object (VueComponent)", () => {
      expect(wrapper.vm.isFieldComponent(Object)).toBe(true);
    });

    it("returns true if it starts with field-prefix", () => {
      expect(wrapper.vm.isFieldComponent(wrapper.vm.fieldPrefix)).toBe(true);
    });

    it("returns true if it begins with __ char", () => {
      expect(wrapper.vm.isFieldComponent("__name")).toBe(true);
    });

    it("returns false in other cases", () => {
      expect(wrapper.vm.isFieldComponent("name")).toBe(false);
      expect(wrapper.vm.isFieldComponent("_name")).toBe(false);
    });
  });

  describe("makeTitle", () => {
    const dummyComponent = defineComponent({
      template: "<div></div>"
    });

    const wrapper = shallowVuetable(["code"]);

    it("returns empty string if the given name is field component", () => {
      expect(wrapper.vm.makeTitle(dummyComponent)).toBe("");
      expect(wrapper.vm.makeTitle("__checkbox")).toBe("");
    });

    it("returns string replacing . with space", () => {
      expect(wrapper.vm.makeTitle("Hello.World")).toEqual("Hello World");
    });

    it("returns capitalized string", () => {
      expect(wrapper.vm.makeTitle("hello")).toEqual("Hello");
      expect(wrapper.vm.makeTitle("hello world")).toEqual("Hello World");
      expect(wrapper.vm.makeTitle("hello.world")).toEqual("Hello World");
    });
  });

  describe("getFieldTitle", () => {
    const wrapper = shallowVuetable([
      "code",
      {
        name: "description",
        title: () => "DUMMY"
      }
    ]);

    it("returns predefined field title", () => {
      expect(wrapper.vm.getFieldTitle(wrapper.vm.tableFields[0])).toEqual("Code");
    });

    it("calls field title function if it is defined as Funcation", () => {
      expect(wrapper.vm.getFieldTitle(wrapper.vm.tableFields[1])).toEqual("DUMMY");
    });
  });

  describe("getAllQueryParams", () => {

    const q1 = (sortOrder: string[], currentPage: number, perPage: number) => {
      // return object
      return { sortOrder, currentPage, perPage };
    };

    const q2 = () => {
      // return something else which is not an object
      return "dummy";
    };

    const mountVuetable = (queryParams: any) => shallowMount(Vuetable, {
      propsData: {
        apiMode: false,
        fields: ["code"],
        queryParams
      }
    });

    it("calls `query-params` if it is a Function", () => {
      const wrapper = mountVuetable(q1);

      expect(wrapper.vm.getAllQueryParams()).toEqual({
        sortOrder: [], currentPage: 1, perPage: 10
      });
    });

    it("returns empty object if the given Function does not return an Object", () => {
      const wrapper = mountVuetable(q2);

      expect(wrapper.vm.getAllQueryParams()).toEqual({});
    });
  });

  describe("isSortable", () => {

    it("returns false if the given field did not define \"sortField\" option", () => {
      const wrapper = shallowVuetable(["code"]);
      const field = wrapper.vm.tableFields[0];

      expect(wrapper.vm.isSortable(field)).toEqual(false);
    });

    it("returns true if the given field defined \"sortField\" option", () => {
      const wrapper = shallowVuetable([
        { name: "code", sortField: "code" }
      ]);
      const field = wrapper.vm.tableFields[0];

      expect(wrapper.vm.isSortable(field)).toBe(true);
    });
  });

  describe("getDefaultSortParam", () => {

    const mountVuetable = (sortOrder) => shallowMount(Vuetable, {
      propsData: {
        apiMode: false,
        fields: ["code"],
        sortOrder
      }
    });

    it("returns single sortOrder into sort params", () => {
      const wrapper = mountVuetable([
        { field: "code", sortField: "code", direction: "asc" },
      ]);

      expect(wrapper.vm.getDefaultSortParam()).toEqual("code|asc");
    });

    it("returns consolidated multiple sortOrder into sort param", () => {
      const wrapper = mountVuetable([
        { field: "code", sortField: "code", direction: "asc" },
        { field: "group.description", sortField: "group_id", direction: "desc" }
      ]);

      expect(wrapper.vm.getDefaultSortParam()).toEqual("code|asc,group_id|desc");
    });
  });

  describe("T4-VUETABLE-003 makePagination", () => {
    it("uses explicit page size and page consistently despite conflicting props and state", () => {
      const wrapper = shallowMount(Vuetable, { props: { fields: [], loadOnStart: false, perPage: 10, initialPage: 7 } });
      wrapper.vm.currentPage = 6;
      expect(wrapper.vm.makePagination(100, 25, 2)).toEqual({
        total: 100, per_page: 25, current_page: 2, last_page: 4,
        next_page_url: "", prev_page_url: "", from: 26, to: 50
      });
      expect(wrapper.vm.currentPage).toBe(6);
      expect(wrapper.vm.perPage).toBe(10);
      wrapper.unmount();
    });

    it("caps a partial final page using the resolved explicit arguments", () => {
      const wrapper = shallowVuetable([]);
      expect(wrapper.vm.makePagination(93, 25, 4)).toEqual({
        total: 93, per_page: 25, current_page: 4, last_page: 4,
        next_page_url: "", prev_page_url: "", from: 76, to: 93
      });
      wrapper.unmount();
    });

    it("preserves omitted and null defaults, empty totals and zero-based page conventions", () => {
      const wrapper = shallowMount(Vuetable, { props: { fields: [], loadOnStart: false, perPage: 20, initialPage: 3 } });
      expect(wrapper.vm.makePagination()).toEqual({
        total: 0, per_page: 20, current_page: 3, last_page: 0,
        next_page_url: "", prev_page_url: "", from: 41, to: 0
      });
      expect(wrapper.vm.makePagination(null, null, null)).toEqual(wrapper.vm.makePagination());
      expect(wrapper.vm.makePagination(93)).toMatchObject({ per_page: 20, current_page: 3, last_page: 5, from: 41, to: 60 });
      expect(wrapper.vm.makePagination(93, null, 4)).toMatchObject({ per_page: 20, current_page: 4, last_page: 5, from: 61, to: 80 });
      expect(wrapper.vm.makePagination(0, 25, 0)).toMatchObject({ per_page: 25, current_page: 0, last_page: 0, from: -24, to: 0 });
      wrapper.unmount();
    });
  });

  describe("getObjectValue", () => {
    const obj = {
      code: "aaa",
      address: {
        primary: {
          street: "somewhere",
          zip: 12345
        },
        dummy: "zzzzz"
      }
    };
    const cmp = shallowVuetable(["code"]).vm;

    it("returns value inside the given object", () => {
      expect(
        cmp.getObjectValue(obj, "code")
      ).toEqual("aaa");
    });

    it("returns null when given path does not exist and no default value is given", () => {
      expect(
        cmp.getObjectValue(obj, "foo")
      ).toEqual(null);
    });

    it("returns default value when the given path does not exist and default value is given", () => {
      expect(
        cmp.getObjectValue(obj, "foo", "bar")
      ).toEqual("bar");
    });

    it("returns the object when an empty path is given without default value", () => {
      expect(
        cmp.getObjectValue(obj, "")
      ).toEqual(obj);
    });

    it("returns the object when an empty path is given eventhough the default value is given", () => {
      expect(
        cmp.getObjectValue(obj, "", "foo")
      ).toEqual(obj);
    });

    it("returns null when given object is null and no default value is given", () => {
      expect(
        cmp.getObjectValue(null, "foo")
      ).toEqual(null);

      expect(
        cmp.getObjectValue(null, "")
      ).toEqual(null);
    });

    it("returns default value when given object is null and default value is given", () => {
      expect(
        cmp.getObjectValue(null, "foo", "baz")
      ).toEqual("baz");
    });

    it("returns value for nested object", () => {
      expect(
        cmp.getObjectValue(obj, "address.dummy")
      ).toEqual("zzzzz");

      expect(
        cmp.getObjectValue(obj, "address.primary.zip")
      ).toEqual(12345);
    });
  });
});
