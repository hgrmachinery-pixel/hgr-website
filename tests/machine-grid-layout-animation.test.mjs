import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import Module, { createRequire } from "node:module";
import test from "node:test";
import { Window } from "happy-dom";
import ts from "typescript";

const require = createRequire(import.meta.url);
const React = require("react");
const { act } = React;
const { createRoot } = require("react-dom/client");
const { renderToStaticMarkup } = require("react-dom/server");
const source = readFileSync(new URL("../src/components/site/MachineCardGrid.tsx", import.meta.url), "utf8");
const compiled = ts.transpileModule(source, { compilerOptions: { jsx: ts.JsxEmit.ReactJSX, module: ts.ModuleKind.CommonJS } }).outputText;
const loaded = new Module("MachineCardGrid.tsx");
loaded.filename = new URL("../src/components/site/MachineCardGrid.tsx", import.meta.url).pathname;
loaded.paths = Module._nodeModulePaths(new URL("../", import.meta.url).pathname);
loaded.require = require;
loaded._compile(compiled, loaded.filename);
const { MachineCardGrid } = loaded.exports;
const cards = [1, 2].map((number) => React.createElement("article", { className: "machine-card", key: number },
  React.createElement("a", { className: "machine-card__link", href: `/machines/${number}` }, `Machine ${number}`)));

function setup({ reducedMotion = false, observerAvailable = true } = {}) {
  const names = ["window", "document", "Element", "HTMLElement", "IntersectionObserver", "IS_REACT_ACT_ENVIRONMENT"];
  const previous = new Map(names.map((name) => [name, Object.getOwnPropertyDescriptor(globalThis, name)]));
  const window = new Window({ url: "https://local.test/used-excavators" });
  window.matchMedia = () => ({ matches: reducedMotion });
  globalThis.window = window;
  globalThis.document = window.document;
  globalThis.Element = window.Element;
  globalThis.HTMLElement = window.HTMLElement;
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  const observers = [];
  if (observerAvailable) globalThis.IntersectionObserver = class {
    observed = new Set();
    removed = new Set();
    disconnected = false;
    constructor(callback, options) { this.callback = callback; this.options = options; observers.push(this); }
    observe(element) { this.observed.add(element); }
    unobserve(element) { this.observed.delete(element); this.removed.add(element); }
    disconnect() { this.disconnected = true; }
    enter(element) { this.callback([{ target: element, isIntersecting: true }]); }
  };
  else delete globalThis.IntersectionObserver;
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  act(() => root.render(React.createElement(MachineCardGrid, { id: "available" }, cards)));
  const cleanup = () => {
    try { act(() => root.unmount()); window.close(); host.remove(); }
    finally { for (const [name, descriptor] of previous) {
      if (descriptor) Object.defineProperty(globalThis, name, descriptor);
      else delete globalThis[name];
    } }
  };
  return { host, observers, cleanup };
}

test("server-rendered cards are visible before JavaScript runs", () => {
  const html = renderToStaticMarkup(React.createElement(MachineCardGrid, { id: "available" }, cards));
  assert.match(html, /machine-grid machine-grid--machines/);
  assert.match(html, /Machine 1/);
  assert.doesNotMatch(html, /machine-card--entered|opacity:0|visibility:hidden/);
});

test("one observer per grid reveals each card only once and disconnects", () => {
  const ui = setup();
  try {
    const items = [...ui.host.querySelectorAll(".machine-card")];
    assert.equal(ui.observers.length, 1);
    assert.equal(ui.observers[0].observed.size, 2);
    assert.equal(ui.observers[0].options.threshold, 0.1);
    assert.equal(items[0].classList.contains("machine-card--entered"), false);
    ui.observers[0].enter(items[0]);
    assert.equal(items[0].classList.contains("machine-card--entered"), true);
    assert.equal(ui.observers[0].observed.has(items[0]), false);
    ui.observers[0].enter(items[1]);
    assert.equal(ui.observers[0].removed.size, 2);
    assert.equal(items[1].classList.contains("machine-card--entered"), true);
  } finally { ui.cleanup(); }
  assert.equal(ui.observers[0].disconnected, true);
});

for (const options of [{ reducedMotion: true }, { observerAvailable: false }]) {
  test(`cards stay visible with ${options.reducedMotion ? "reduced motion" : "no observer"}`, () => {
    const ui = setup(options);
    try {
      assert.equal(ui.observers.length, 0);
      assert.equal(ui.host.querySelectorAll(".machine-card").length, 2);
      assert.equal(ui.host.querySelectorAll(".machine-card--entered").length, 0);
    } finally { ui.cleanup(); }
  });
}

test("only machine grids use the wrapper and responsive styling", () => {
  const css = readFileSync(new URL("../src/app/(site)/site.css", import.meta.url), "utf8");
  const listing = readFileSync(new URL("../src/app/(site)/used-excavators/page.tsx", import.meta.url), "utf8");
  const home = readFileSync(new URL("../src/app/(site)/page.tsx", import.meta.url), "utf8");
  const card = readFileSync(new URL("../src/components/site/MachineCard.tsx", import.meta.url), "utf8");
  assert.match(listing, /<MachineCardGrid id="available">/);
  assert.match(home, /<MachineCardGrid className="home-machine-grid">/);
  assert.match(css, /\.machine-grid--machines \{ grid-template-columns: repeat\(2, minmax\(0, 1fr\)\)/);
  assert.match(css, /@keyframes machine-card-enter \{ from \{ opacity: 0; transform: translateY\(16px\)/);
  assert.match(css, /prefers-reduced-motion: reduce[\s\S]*?\.machine-card--entered \.machine-card__link \{ animation: none/);
  assert.match(card, /sizes="\(max-width: 900px\) 50vw, 33vw"/);
});
