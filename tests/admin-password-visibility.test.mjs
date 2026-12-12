import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { Window } from "happy-dom";

import { findLoginPasswordInput, hideLoginPassword, toggleLoginPassword } from "../src/components/payload/loginPasswordVisibility.ts";

function loginDocument() {
  const window = new Window();
  window.document.body.innerHTML = '<form class="login__form"><input id="field-password" name="password" type="password" value="test-only-value"><button type="submit">Log in</button></form><form class="other"><input name="password" type="password" value="other"></form>';
  return window.document;
}

test("visibility changes only Payload's login password and preserves its value and focus", () => {
  const document = loginDocument();
  const input = findLoginPasswordInput(document);
  assert.ok(input);
  const other = document.querySelector("form.other input");
  assert.equal(input.type, "password");
  assert.equal(toggleLoginPassword(document), true);
  assert.equal(input.type, "text");
  assert.equal(input.value, "test-only-value");
  assert.equal(document.activeElement, input);
  assert.equal(other.type, "password");
  assert.equal(toggleLoginPassword(document), false);
  assert.equal(input.type, "password");
  assert.equal(input.value, "test-only-value");
  assert.equal(document.querySelector('form.login__form button[type="submit"]').type, "submit");
});

test("fresh mount hides a previously revealed password and missing or ambiguous inputs fail closed", () => {
  const document = loginDocument();
  assert.equal(toggleLoginPassword(document), true);
  assert.equal(hideLoginPassword(document), true);
  assert.equal(findLoginPasswordInput(document).type, "password");
  document.querySelector("form.login__form").remove();
  assert.equal(toggleLoginPassword(document), null);
  assert.equal(hideLoginPassword(document), false);
  document.body.innerHTML = '<form class="login__form"><input id="field-password" name="password" type="password"></form><form class="login__form"><input id="field-password" name="password" type="password"></form>';
  assert.equal(toggleLoginPassword(document), null);
});

test("Admin uses Payload's native login view with an accessible non-submit toggle", () => {
  const config = readFileSync(new URL("../src/payload.config.ts", import.meta.url), "utf8");
  const importMap = readFileSync(new URL("../src/app/(payload)/admin/importMap.js", import.meta.url), "utf8");
  const component = readFileSync(new URL("../src/components/payload/LoginPasswordVisibility.tsx", import.meta.url), "utf8");
  const adminPage = readFileSync(new URL("../src/app/(payload)/admin/[[...segments]]/page.tsx", import.meta.url), "utf8");
  const adminLayout = readFileSync(new URL("../src/app/(payload)/layout.tsx", import.meta.url), "utf8");
  const styles = readFileSync(new URL("../src/app/(payload)/login-password-visibility.css", import.meta.url), "utf8");
  assert.match(config, /afterLogin: \["@\/components\/payload\/LoginPasswordVisibility#LoginPasswordVisibility"\]/);
  assert.match(importMap, /LoginPasswordVisibility#LoginPasswordVisibility/);
  assert.match(adminPage, /RootPage\(/);
  assert.match(component, /type="button"/);
  assert.match(component, /Show password/);
  assert.match(component, /Hide password/);
  assert.match(component, /aria-pressed=\{visible\}/);
  assert.doesNotMatch(component, /onKeyDown|onKeyUp/);
  assert.match(adminLayout, /login-password-visibility\.css/);
  assert.match(styles, /\.hgr-login-password-visibility:focus-visible/);
});

test("rendered control updates labels, keeps the native form, and resets on remount", async () => {
  const { act, createElement } = await import("react");
  const window = new Window();
  const previous = { window: globalThis.window, document: globalThis.document, IS_REACT_ACT_ENVIRONMENT: globalThis.IS_REACT_ACT_ENVIRONMENT };
  globalThis.window = window;
  globalThis.document = window.document;
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  try {
    const { createRoot } = await import("react-dom/client");
    const { tsImport } = await import("tsx/esm/api");
    const { LoginPasswordVisibility } = await tsImport("../src/components/payload/LoginPasswordVisibility.tsx", import.meta.url);
    window.document.body.innerHTML = '<form class="login__form"><input id="field-password" name="password" type="password" value="test-only-value"><button type="submit">Log in</button></form><div id="after-login"></div>';
    const host = window.document.getElementById("after-login");
    const input = findLoginPasswordInput(window.document);
    let root = createRoot(host);
    await act(async () => root.render(createElement(LoginPasswordVisibility)));
    let button = host.querySelector("button");
    assert.equal(button.type, "button");
    assert.equal(button.form, null);
    assert.ok(window.document.querySelector("form.login__form").compareDocumentPosition(button) & window.Node.DOCUMENT_POSITION_FOLLOWING);
    button.focus();
    assert.equal(window.document.activeElement, button);
    assert.equal(button.getAttribute("aria-label"), "Show password");
    assert.equal(button.getAttribute("aria-pressed"), "false");
    assert.equal(input.type, "password");
    await act(async () => button.click());
    assert.equal(input.type, "text");
    assert.equal(input.value, "test-only-value");
    assert.equal(window.document.activeElement, input);
    button = host.querySelector("button");
    assert.equal(button.getAttribute("aria-label"), "Hide password");
    assert.equal(button.getAttribute("aria-pressed"), "true");
    await act(async () => root.unmount());
    assert.equal(input.type, "password");
    root = createRoot(host);
    await act(async () => root.render(createElement(LoginPasswordVisibility)));
    assert.equal(host.querySelector("button").getAttribute("aria-label"), "Show password");
    assert.equal(input.type, "password");
    assert.equal(window.document.querySelector('form.login__form button[type="submit"]').type, "submit");
    await act(async () => root.unmount());
  } finally {
    globalThis.window = previous.window;
    globalThis.document = previous.document;
    globalThis.IS_REACT_ACT_ENVIRONMENT = previous.IS_REACT_ACT_ENVIRONMENT;
    window.close();
  }
});
