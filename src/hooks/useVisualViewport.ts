import { useEffect } from "react";
import { moods } from "../tricks.ts";

/**
 * Mobile keyboard: while the ask input is focused, mirror the visual viewport into --vvh/--vvt and flag
 * data-kb + moods.kb once the keyboard covers more than a quarter of the screen (the bear shrinks upward).
 */
export function useKeyboardViewport() {
  useEffect(() => {
    const vv = window.visualViewport;
    const root = document.documentElement;
    if (!vv) return;
    const upd = () => {
      const focused = document.activeElement?.id === "dito-input";
      const kb = focused && vv.height < 0.75 * window.innerHeight;
      if (kb) {
        root.style.setProperty("--vvh", `${vv.height}px`);
        root.style.setProperty("--vvt", `${vv.offsetTop}px`);
        root.dataset.kb = "1";
      } else {
        root.style.removeProperty("--vvh");
        root.style.removeProperty("--vvt");
        delete root.dataset.kb;
      }
      moods.set({ kb });
    };
    const focusEvents = ["focusin", "focusout"] as const;
    vv.addEventListener("resize", upd);
    vv.addEventListener("scroll", upd);
    focusEvents.forEach((n) => document.addEventListener(n, upd));
    return () => {
      vv.removeEventListener("resize", upd);
      vv.removeEventListener("scroll", upd);
      focusEvents.forEach((n) => document.removeEventListener(n, upd));
      root.style.removeProperty("--vvh");
      root.style.removeProperty("--vvt");
      delete root.dataset.kb;
      moods.set({ kb: false });
    };
  }, []);
}
