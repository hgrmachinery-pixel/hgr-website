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

function loadComponent(relativePath, mocks = {}) {
  const filename = new URL(relativePath, import.meta.url).pathname;
  const source = readFileSync(filename, "utf8");
  const compiled = ts.transpileModule(source, { compilerOptions: { jsx: ts.JsxEmit.ReactJSX, module: ts.ModuleKind.CommonJS } }).outputText;
  const loaded = new Module(filename);
  loaded.filename = filename;
  loaded.paths = Module._nodeModulePaths(new URL("../", import.meta.url).pathname);
  loaded.require = (id) => mocks[id] ?? require(id);
  loaded._compile(compiled, filename);
  return loaded.exports;
}

const { MachineHeroGallery } = loadComponent("../src/components/site/MachineHeroGallery.tsx");
const { MachineGallery } = loadComponent("../src/components/site/MachineGallery.tsx", {
  "./MachineHeroGallery": { MachineHeroGallery },
  "./InventoryGallery": { InventoryGallery: () => null },
  "../../lib/machines/publicInventory": { publicImageSrcSet: () => undefined },
});
const images = [
  { url: "/photo-1.webp", thumbnailUrl: "/thumb-1.webp", largeUrl: "/large-1.webp", altText: "Front view", category: "Exterior" },
  { url: "/photo-2.webp", thumbnailUrl: "/thumb-2.webp", altText: "Cab view", category: "Cabin" },
  { url: "/photo-3.webp", altText: "Engine view", category: "Engine" },
];

function setup(element) {
  const names = ["window", "document", "Element", "HTMLElement", "IS_REACT_ACT_ENVIRONMENT"];
  const previous = new Map(names.map((name) => [name, Object.getOwnPropertyDescriptor(globalThis, name)]));
  const window = new Window({ url: "https://local.test/machines/sample" });
  globalThis.window = window;
  globalThis.document = window.document;
  globalThis.Element = window.Element;
  globalThis.HTMLElement = window.HTMLElement;
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  act(() => root.render(element));
  const button = (label) => [...host.querySelectorAll("button")].find((item) => item.getAttribute("aria-label") === label);
  const click = (item) => act(() => item.click());
  const key = (item, value) => {
    item.focus();
    act(() => item.dispatchEvent(new window.KeyboardEvent("keydown", { key: value, bubbles: true })));
    // happy-dom does not implement native button key activation; browser QA covers it.
  };
  const cleanup = () => {
    try { act(() => root.unmount()); window.close(); host.remove(); }
    finally { for (const [name, descriptor] of previous) {
      if (descriptor) Object.defineProperty(globalThis, name, descriptor);
      else delete globalThis[name];
    } }
  };
  return { host, button, click, key, cleanup };
}

test("zero images retain the parent empty state", () => {
  const ui = setup(React.createElement(MachineGallery, { groups: [] }));
  try {
    assert.match(ui.host.textContent, /Machine photos are not currently available/);
    assert.equal(ui.button("Previous photo"), undefined);
    assert.equal(ui.button("Next photo"), undefined);
  } finally { ui.cleanup(); }
});

test("one image retains zoom and thumbnails without arrow controls", () => {
  const ui = setup(React.createElement(MachineHeroGallery, { images: images.slice(0, 1) }));
  try {
    assert.equal(ui.button("Previous photo"), undefined);
    assert.equal(ui.button("Next photo"), undefined);
    assert.equal(ui.button("Show photo 1, Exterior").getAttribute("aria-pressed"), "true");
    assert.equal(ui.host.querySelector(".machine-gallery__active img").getAttribute("alt"), "Front view");
    ui.click(ui.button("Zoom machine photo"));
    assert.ok(ui.button("Reduce machine photo"));
  } finally { ui.cleanup(); }
});

test("arrows, thumbnails, category and count share one active image", () => {
  const ui = setup(React.createElement(MachineHeroGallery, { images }));
  try {
    assert.equal(ui.button("Previous photo").disabled, true);
    assert.equal(ui.button("Next photo").disabled, false);
    assert.equal(ui.host.querySelector(".machine-gallery__hero-caption").textContent.includes("1 / 3"), true);
    ui.click(ui.button("Zoom machine photo"));
    ui.click(ui.button("Next photo"));
    assert.ok(ui.button("Zoom machine photo"), "image change resets zoom");
    assert.equal(ui.host.querySelector(".machine-gallery__active img").getAttribute("src"), "/photo-2.webp");
    assert.equal(ui.host.querySelector(".machine-gallery__active img").getAttribute("alt"), "Cab view");
    assert.equal(ui.button("Show photo 2, Cabin").getAttribute("aria-pressed"), "true");
    assert.equal(ui.host.querySelector("#machine-photos-title").textContent, "Cabin");
    assert.match(ui.host.querySelector(".machine-gallery__hero-caption").textContent, /2 \/ 3/);
    ui.click(ui.button("Next photo"));
    assert.equal(ui.button("Next photo").disabled, true);
    assert.match(ui.host.querySelector(".machine-gallery__hero-caption").textContent, /3 \/ 3/);
    ui.click(ui.button("Previous photo"));
    assert.equal(ui.button("Next photo").disabled, false);
    ui.click(ui.button("Show photo 1, Exterior"));
    assert.equal(ui.button("Previous photo").disabled, true);
    assert.equal(ui.button("Show photo 1, Exterior").getAttribute("aria-pressed"), "true");
  } finally { ui.cleanup(); }
});

test("arrow controls are separate from zoom and have native keyboard focus", () => {
  const ui = setup(React.createElement(MachineHeroGallery, { images }));
  try {
    const next = ui.button("Next photo");
    const previous = ui.button("Previous photo");
    assert.equal(next.tagName, "BUTTON");
    assert.equal(next.type, "button");
    assert.equal(next.closest(".machine-gallery__active"), null);
    assert.equal(previous.closest(".machine-gallery__active"), null);
    ui.key(next, "Enter");
    assert.equal(document.activeElement, next);
    ui.click(next);
    assert.equal(document.activeElement, next);
    assert.equal(previous.disabled, false);
  } finally { ui.cleanup(); }
});

test("CSS keeps 44px controls inside the existing responsive image layout", () => {
  const css = readFileSync(new URL("../src/app/(site)/site.css", import.meta.url), "utf8");
  assert.match(css, /\.machine-gallery__arrow \{[^}]*width: 44px; height: 44px/);
  assert.match(css, /\.machine-gallery__arrow--previous \{ left: 12px; \}/);
  assert.match(css, /\.machine-gallery__arrow--next \{ right: 12px; \}/);
  assert.match(css, /\.machine-gallery__hero-grid \{ grid-template-columns: minmax\(0, 1fr\); \}/);
  assert.match(css, /\.machine-gallery__thumbs \{ flex-direction: row; max-height: none; overflow-x: auto; flex-wrap: nowrap;/);
});
