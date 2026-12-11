import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import Module, { createRequire } from "node:module";
import test from "node:test";
import { Window } from "happy-dom";
import ts from "typescript";

const require = createRequire(import.meta.url);
const React = require("react");
const { createRoot } = require("react-dom/client");
const { act } = React;
const source = readFileSync(new URL("../src/components/site/NavigationToggle.tsx", import.meta.url), "utf8");
const compiled = ts.transpileModule(source, { compilerOptions: { jsx: ts.JsxEmit.ReactJSX, module: ts.ModuleKind.CommonJS } }).outputText;

let pathname = "/about";
const componentModule = new Module("NavigationToggle.tsx");
componentModule.filename = new URL("../src/components/site/NavigationToggle.tsx", import.meta.url).pathname;
componentModule.paths = Module._nodeModulePaths(new URL("../", import.meta.url).pathname);
componentModule.require = (id) => id === "next/navigation"
  ? { usePathname: () => pathname }
  : require(id);
componentModule._compile(compiled, componentModule.filename);
const { NavigationToggle } = componentModule.exports;

function setup({ focusDestination = false } = {}) {
  const globalNames = ["window", "document", "Element", "HTMLElement", "IS_REACT_ACT_ENVIRONMENT"];
  const previousGlobals = new Map(globalNames.map((name) => [name, Object.getOwnPropertyDescriptor(globalThis, name)]));
  const window = new Window({ url: "https://local.test/about" });
  globalThis.window = window;
  globalThis.document = window.document;
  globalThis.Element = window.Element;
  globalThis.HTMLElement = window.HTMLElement;
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  pathname = "/about";
  const host = document.createElement("div");
  document.body.append(host);
  const destination = document.createElement("div");
  destination.tabIndex = -1;
  document.body.append(destination);
  const root = createRoot(host);
  const links = [
    ["Other", "/contact"], ["Current", "/about"],
    ["Anchor", "/about#details"], ["Query", "/about?view=grid"],
  ];
  const render = () => React.createElement(NavigationToggle, null,
    React.createElement("nav", null, links.map(([label, href]) =>
      React.createElement("a", { key: label, href, onClick: (event) => {
        event.preventDefault();
        if (focusDestination && label === "Anchor") destination.focus();
      } }, label))));
  const rerender = () => act(() => root.render(render()));
  rerender();
  const button = host.querySelector("button");
  const menu = host.querySelector("#primary-navigation");
  const click = (element, options = {}) => act(() => element.dispatchEvent(new window.MouseEvent("click", { bubbles: true, cancelable: true, button: 0, ...options })));
  const open = () => { if (button.getAttribute("aria-expanded") === "false") click(button); };
  const cleanup = () => {
    act(() => root.unmount());
    window.close();
    host.remove();
    destination.remove();
    for (const [name, descriptor] of previousGlobals) {
      if (descriptor) Object.defineProperty(globalThis, name, descriptor);
      else delete globalThis[name];
    }
  };
  return { window, host, button, menu, destination, click, open, rerender, cleanup };
}

test("toggle opens and closes with accurate state and labels", () => {
  const ui = setup();
  try {
    assert.equal(ui.button.getAttribute("aria-expanded"), "false");
    assert.match(ui.button.textContent, /Menu/);
    ui.open();
    assert.equal(ui.button.getAttribute("aria-expanded"), "true");
    assert.match(ui.menu.className, /site-nav-wrap--open/);
    assert.match(ui.button.textContent, /Close/);
    ui.click(ui.button);
    assert.equal(ui.button.getAttribute("aria-expanded"), "false");
  } finally { ui.cleanup(); }
});

for (const label of ["Other", "Current", "Anchor", "Query"]) {
  test(`${label.toLowerCase()} link closes the menu`, () => {
    const ui = setup();
    try {
      ui.open();
      const link = [...ui.menu.querySelectorAll("a")].find((item) => item.textContent === label);
      link.focus();
      ui.click(link);
      assert.equal(ui.button.getAttribute("aria-expanded"), "false");
      if (label !== "Other") assert.equal(document.activeElement, ui.button);
    } finally { ui.cleanup(); }
  });
}

test("modified clicks leave the menu open", () => {
  const ui = setup();
  try {
    ui.open();
    ui.click(ui.menu.querySelector("a"), { ctrlKey: true });
    assert.equal(ui.button.getAttribute("aria-expanded"), "true");
  } finally { ui.cleanup(); }
});

test("anchor destination keeps focus when navigation moves it outside the menu", () => {
  const ui = setup({ focusDestination: true });
  try {
    ui.open();
    const link = [...ui.menu.querySelectorAll("a")].find((item) => item.textContent === "Anchor");
    link.focus();
    ui.click(link);
    assert.equal(ui.button.getAttribute("aria-expanded"), "false");
    assert.equal(document.activeElement, ui.destination);
  } finally { ui.cleanup(); }
});

test("pathname changes close an open menu, including Back/Forward updates", () => {
  const ui = setup();
  try {
    ui.open();
    pathname = "/contact";
    ui.rerender();
    assert.equal(ui.button.getAttribute("aria-expanded"), "false");
    ui.open();
    pathname = "/about";
    ui.rerender();
    assert.equal(ui.button.getAttribute("aria-expanded"), "false");
  } finally { ui.cleanup(); }
});

test("browser globals are restored after each render test", () => {
  const names = ["window", "document", "Element", "HTMLElement", "IS_REACT_ACT_ENVIRONMENT"];
  const before = names.map((name) => Object.getOwnPropertyDescriptor(globalThis, name));
  const ui = setup();
  ui.cleanup();
  assert.deepEqual(names.map((name) => Object.getOwnPropertyDescriptor(globalThis, name)), before);
});

test("Escape closes the menu and returns focus to its button", () => {
  const ui = setup();
  try {
    ui.open();
    ui.menu.querySelector("a").focus();
    act(() => ui.menu.dispatchEvent(new ui.window.KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true })));
    assert.equal(ui.button.getAttribute("aria-expanded"), "false");
    assert.equal(document.activeElement, ui.button);
  } finally { ui.cleanup(); }
});

test("desktop navigation markup and responsive CSS remain unchanged", () => {
  const css = readFileSync(new URL("../src/app/(site)/site.css", import.meta.url), "utf8");
  assert.match(css, /\.site-menu-toggle \{ display: none; \}/);
  assert.match(css, /@media \(max-width: 1100px\)/);
  const ui = setup();
  try { assert.equal(ui.menu.querySelectorAll("a").length, 4); }
  finally { ui.cleanup(); }
});
