import { vi } from "vitest";

/** jsdom has no native top layer; real keyboard containment is browser-tested. */
export function installNativeDialogDouble() {
  const prototype = HTMLDialogElement.prototype;
  const previousShow = Object.getOwnPropertyDescriptor(prototype, "showModal");
  const previousClose = Object.getOwnPropertyDescriptor(prototype, "close");
  const show = vi.fn(function(this: HTMLDialogElement) {
    this.setAttribute("open", ""); this.querySelector<HTMLButtonElement>("button")?.focus();
  });
  Object.defineProperty(prototype, "showModal", { configurable: true, value: show });
  Object.defineProperty(prototype, "close", { configurable: true, value: function(this: HTMLDialogElement) { this.removeAttribute("open"); } });
  return { show, restore() {
    if (previousShow) Object.defineProperty(prototype, "showModal", previousShow); else Reflect.deleteProperty(prototype, "showModal");
    if (previousClose) Object.defineProperty(prototype, "close", previousClose); else Reflect.deleteProperty(prototype, "close");
  } };
}
