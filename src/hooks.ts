import { useEffect, useRef, useState } from "react";

/**
 * Reveal-on-scroll. Flips `shown` true the first time the element intersects
 * the viewport, so CSS can drive an entrance transition.
 */
export function useReveal<T extends HTMLElement = HTMLDivElement>(options?: IntersectionObserverInit) {
  const ref = useRef<T>(null);
  const [shown, setShown] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el || shown) return;
    // Hidden tabs never fire IntersectionObserver — show content immediately so a
    // background-opened page is never blank when the user switches to it.
    if (typeof IntersectionObserver === "undefined" || document.visibilityState === "hidden") {
      setShown(true);
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setShown(true);
            io.disconnect();
          }
        }
      },
      { threshold: 0.18, rootMargin: "0px 0px -8% 0px", ...options },
    );
    io.observe(el);
    const onVis = () => {
      if (document.visibilityState === "hidden") setShown(true);
    };
    document.addEventListener("visibilitychange", onVis);
    return () => {
      io.disconnect();
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [shown, options]);

  return { ref, shown };
}

/** Vertical scroll position (throttled to animation frames). */
export function useScrollY(): number {
  const [y, setY] = useState(0);
  useEffect(() => {
    let frame = 0;
    const onScroll = () => {
      if (frame) return;
      frame = requestAnimationFrame(() => {
        setY(window.scrollY);
        frame = 0;
      });
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      if (frame) cancelAnimationFrame(frame);
    };
  }, []);
  return y;
}

/**
 * Normalized pointer position (-1..1 each axis) relative to viewport center.
 * Drives subtle mouse-parallax. Disabled for touch / reduced-motion users.
 */
export function usePointerParallax(): { x: number; y: number } {
  const [pos, setPos] = useState({ x: 0, y: 0 });
  useEffect(() => {
    const fine =
      typeof matchMedia !== "undefined" &&
      matchMedia("(pointer: fine)").matches &&
      !matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!fine) return;
    let frame = 0;
    const onMove = (e: PointerEvent) => {
      if (frame) return;
      frame = requestAnimationFrame(() => {
        setPos({
          x: (e.clientX / window.innerWidth - 0.5) * 2,
          y: (e.clientY / window.innerHeight - 0.5) * 2,
        });
        frame = 0;
      });
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    return () => {
      window.removeEventListener("pointermove", onMove);
      if (frame) cancelAnimationFrame(frame);
    };
  }, []);
  return pos;
}

/**
 * Count-up animation for stat numbers: eases from the previous value to
 * `target` over ~700ms whenever the target changes. Returns the display value.
 */
export function useCountUp(target: number, ms = 700): number {
  const [value, setValue] = useState(target);
  const fromRef = useRef(target);

  useEffect(() => {
    const from = fromRef.current;
    if (from === target) return;
    if (typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches) {
      fromRef.current = target;
      setValue(target);
      return;
    }
    const start = performance.now();
    let frame = 0;
    const step = (now: number) => {
      const t = Math.min(1, (now - start) / ms);
      const eased = 1 - (1 - t) ** 3; // ease-out cubic
      const v = Math.round(from + (target - from) * eased);
      setValue(v);
      if (t < 1) frame = requestAnimationFrame(step);
      else fromRef.current = target;
    };
    frame = requestAnimationFrame(step);
    // rAF is paused in hidden tabs — snap to the target so the value is never stale.
    const watchdog = setTimeout(() => {
      cancelAnimationFrame(frame);
      fromRef.current = target;
      setValue(target);
    }, ms + 120);
    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(watchdog);
    };
  }, [target, ms]);

  return value;
}
