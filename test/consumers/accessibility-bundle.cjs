const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { createRequire } = require("node:module");
const { join } = require("node:path");

const tooling = createRequire(join(process.argv[2], "package.json"));
const directory = process.argv[3];
const { JSDOM, VirtualConsole } = tooling("jsdom");
const failures = [];
const virtualConsole = new VirtualConsole();
virtualConsole.on("jsdomError", error => failures.push(error.message));
const dom = new JSDOM(readFileSync(join(directory, "index.html"), "utf8"), {
  url: "http://localhost/", pretendToBeVisual: true, runScripts: "outside-only", virtualConsole
});
const browserDocument = dom.window.document;
const onUnhandledRejection = error => failures.push(error.message || String(error));

async function stateAtPage (page) {
  for (let attempt = 0; attempt < 100; attempt++) {
    await new Promise(resolve => setTimeout(resolve, 10));
    const text = browserDocument.getElementById("accessibility-result").textContent;
    const state = text ? JSON.parse(text) : null;
    if (state) assert.deepEqual(state.failures, [], "BROWSER001: accessibility fixture must mount without setup/render errors");
    assert.deepEqual(failures, [], "BROWSER001: browser bundle must execute without uncaught errors");
    if (state?.page === page && state.rows.length === 3) return state;
  }
  assert.fail(`BROWSER001: accessibility fixture did not render page ${page}`);
}

async function verify () {
  process.on("unhandledRejection", onUnhandledRejection);
  try {
    dom.window.eval(readFileSync(join(directory, "browser.js"), "utf8"));
    const initial = await stateAtPage(1);
    const section = browserDocument.getElementById("accessibility-section");
    const dropdown = section.querySelector('select[aria-label="Select page"]');
    assert.ok(dropdown, "BROWSER001: packed browser dropdown must exist and have an accessible name");
    assert.equal(dropdown.disabled, false);
    assert.equal(dropdown.options.length, 2);
    assert.equal(dropdown.value, "1");
    const navigation = dropdown.closest('[role="navigation"]');
    assert.equal(navigation.getAttribute("aria-label"), "Accessibility demo pages");
    const status = section.querySelector('[role="status"]');
    assert.ok(status, "BROWSER001: pagination status must exist");
    assert.equal(status.getAttribute("aria-atomic"), "true");
    assert.equal(status.textContent.trim(), "Displaying 1 to 3 of 6 items");
    assert.deepEqual(initial.rows.map(row => row.id), [1, 2, 3]);

    dropdown.value = "2";
    dropdown.dispatchEvent(new dom.window.Event("change", { bubbles: true }));
    const second = await stateAtPage(2);
    assert.deepEqual(second.rows.map(row => row.id), [4, 5, 6]);
    assert.equal(dropdown.value, "2");
    assert.equal(status.textContent.trim(), "Displaying 4 to 6 of 6 items");

    const previous = navigation.querySelector('[aria-label="Previous page"]');
    assert.equal(previous.getAttribute("aria-disabled"), "false");
    const keyboard = new dom.window.KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true });
    previous.dispatchEvent(keyboard);
    assert.equal(keyboard.defaultPrevented, true);
    const returned = await stateAtPage(1);
    assert.deepEqual(returned.rows.map(row => row.id), [1, 2, 3]);
    assert.equal(dropdown.value, "1");
    assert.equal(status.textContent.trim(), "Displaying 1 to 3 of 6 items");
    assert.deepEqual(failures, []);
    console.log(`PASS BROWSER001 browser-bundled packed accessibility on Vue ${initial.vue}: no fixture failures, named dropdown selection/keyboard navigation and populated atomic status.`);
  } finally {
    dom.window.close();
    process.off("unhandledRejection", onUnhandledRejection);
  }
}

verify().catch(error => { console.error(error); process.exitCode = 1; });
