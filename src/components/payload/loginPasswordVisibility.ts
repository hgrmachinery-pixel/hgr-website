export function findLoginPasswordInput(root: Document): HTMLInputElement | null {
  const forms = root.querySelectorAll<HTMLFormElement>("form.login__form");
  if (forms.length !== 1) return null;
  const inputs = forms[0].querySelectorAll<HTMLInputElement>('input#field-password[name="password"]');
  if (inputs.length !== 1) return null;
  const input = inputs[0];
  return input.type === "password" || input.type === "text" ? input : null;
}

export function hideLoginPassword(root: Document): boolean {
  const input = findLoginPasswordInput(root);
  if (!input) return false;
  input.type = "password";
  return true;
}

export function toggleLoginPassword(root: Document): boolean | null {
  const input = findLoginPasswordInput(root);
  if (!input) return null;
  input.type = input.type === "password" ? "text" : "password";
  input.focus({ preventScroll: true });
  return input.type === "text";
}
