"use client";

import { useEffect } from "react";

const INTERACTIVE_TARGETS = 'a, button, summary, label, video, [role="button"]';
const CURSOR_MARKUP = ["ambient", "bloom", "core", "face"]
  .map((layer) => `<span class="neon-cursor__layer neon-cursor__layer--${layer}"></span>`)
  .join("");

// Replaces the mouse pointer with a neon dot built from the hero sign's
// glow stack. Mouse-only, and the native cursor stays until the first real
// mouse movement. Mirrored by prepareNeonCursor in public/static-pages.js.
export function NeonCursor() {
  useEffect(() => {
    if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;

    const root = document.documentElement;
    const cursor = document.createElement("div");
    cursor.className = "neon-cursor";
    cursor.setAttribute("aria-hidden", "true");
    cursor.innerHTML = CURSOR_MARKUP;
    document.body.appendChild(cursor);
    let hovered: Element | null = null;
    let shown = false;

    const hide = () => {
      root.classList.remove("has-neon-cursor");
      cursor.classList.remove("is-visible", "is-hovering", "is-pressed");
      hovered = null;
      shown = false;
    };

    const handlePointerMove = (event: PointerEvent) => {
      if (event.pointerType !== "mouse") {
        hide();
        return;
      }
      cursor.style.transform = `translate3d(${event.clientX}px, ${event.clientY}px, 0)`;
      if (!shown) {
        shown = true;
        root.classList.add("has-neon-cursor");
        cursor.classList.add("is-visible", "is-igniting");
      }

      // (it grows a little over things that can be pressed; it no longer strikes, so nothing is restarted here)
      const target = event.target instanceof Element ? event.target.closest(INTERACTIVE_TARGETS) : null;
      if (target === hovered) return;
      hovered = target;
      cursor.classList.toggle("is-hovering", Boolean(target));
    };

    const handlePointerDown = (event: PointerEvent) => {
      if (event.pointerType === "mouse") cursor.classList.add("is-pressed");
    };
    const handlePointerUp = () => cursor.classList.remove("is-pressed");

    window.addEventListener("pointermove", handlePointerMove, { passive: true });
    window.addEventListener("pointerdown", handlePointerDown, { passive: true });
    window.addEventListener("pointerup", handlePointerUp, { passive: true });
    root.addEventListener("pointerleave", hide);
    window.addEventListener("blur", hide);

    return () => {
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("pointerdown", handlePointerDown);
      window.removeEventListener("pointerup", handlePointerUp);
      root.removeEventListener("pointerleave", hide);
      window.removeEventListener("blur", hide);
      root.classList.remove("has-neon-cursor");
      cursor.remove();
    };
  }, []);

  return null;
}
