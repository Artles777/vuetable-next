import { mount } from "@vue/test-utils";
import Vuetable from "@/components/Vuetable.vue";

function withoutWhitespaceOnlyTextNodes (node: Node) {
  for (const child of Array.from(node.childNodes)) {
    if (child.nodeType === Node.TEXT_NODE && !child.textContent?.trim()) {
      node.removeChild(child);
    } else if (child.nodeType === Node.ELEMENT_NODE) {
      withoutWhitespaceOnlyTextNodes(child);
    }
  }
}

describe("Vuetable - HTML structure", () => {
  const mountVuetable = (fields: string[]) => mount(Vuetable, {
    propsData: {
      loadOnStart: false,
      fields
    }
  });

  it("renders the HTML table", () => {
    const wrapper = mountVuetable(["code", "describe"]);
    const snapshotElement = wrapper.element.cloneNode(true) as HTMLElement;
    withoutWhitespaceOnlyTextNodes(snapshotElement);
    expect(snapshotElement).toMatchSnapshot();
  });
});
