import { ChevronLeft, ChevronRight } from "lucide-react";
import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";
import { useReveal } from "./hooks";

/* ── Reveal-on-scroll wrapper ────────────────────────────────────────── */

export function Reveal({ children, delay = 0, as = "div" }: { children: ReactNode; delay?: 0 | 1 | 2 | 3 | 4; as?: "div" | "li" }) {
  const { ref, shown } = useReveal();
  const cls = `rv${delay ? ` d${delay}` : ""}${shown ? " on" : ""}`;
  if (as === "li") {
    return (
      <li ref={ref as never} className={cls}>
        {children}
      </li>
    );
  }
  return (
    <div ref={ref} className={cls}>
      {children}
    </div>
  );
}

/* ── copy-to-clipboard button ────────────────────────────────────────── */

export function CopyBtn({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      className={`copyBtn${copied ? " ok" : ""}`}
      aria-label="copy command"
      onClick={() => {
        void navigator.clipboard?.writeText(text);
        setCopied(true);
        setTimeout(() => setCopied(false), 1600);
      }}
    >
      {copied ? "copied!" : "copy"}
    </button>
  );
}

/* ── terminal window chrome ──────────────────────────────────────────── */

/**
 * A macOS-style terminal frame. Optional tabs switch between command sets
 * (e.g. the curl bootstrap vs the npx path) — each tab is a list of lines.
 */
export type TermLine =
  | { kind: "cmd"; text: string; copy?: boolean }
  | { kind: "comment"; text: string }
  | { kind: "out"; text: string };

export function Terminal({ title, tabs }: { title: string; tabs: { label: string; lines: TermLine[] }[] }) {
  const [active, setActive] = useState(0);
  const tab = tabs[Math.min(active, tabs.length - 1)];
  return (
    <div className="term">
      <div className="termBar">
        <span className="termDots">
          <i /><i /><i />
        </span>
        <span className="termTitle">{title}</span>
        {tabs.length > 1 && (
          <div className="termTabs" role="tablist">
            {tabs.map((t, i) => (
              <button
                key={t.label}
                role="tab"
                aria-selected={i === active}
                className={i === active ? "on" : ""}
                onClick={() => setActive(i)}
              >
                {t.label}
              </button>
            ))}
          </div>
        )}
      </div>
      <div className="termBody">
        {tab.lines.map((l, i) =>
          l.kind === "cmd" ? (
            <div className="termCmd" key={i}>
              <span className="prompt">$</span>
              <code>{l.text}</code>
              {l.copy !== false && <CopyBtn text={l.text} />}
            </div>
          ) : (
            <div className={l.kind === "comment" ? "termComment" : "termOut"} key={i}>
              {l.text}
            </div>
          ),
        )}
      </div>
    </div>
  );
}

/* ── gameplay screenshot slider ──────────────────────────────────────── */

export type Shot = { src: string; alt: string; tag: string; caption: string };

const AUTOPLAY_MS = 5200;

/**
 * Full-width gameplay slider: drag/swipe, arrow + keyboard nav, thumbnail
 * rail, and autoplay that pauses on hover/interaction and respects
 * prefers-reduced-motion.
 */
export function ShotSlider({ shots }: { shots: Shot[] }) {
  const [index, setIndex] = useState(0);
  const [drag, setDrag] = useState<{ startX: number; dx: number } | null>(null);
  const [paused, setPaused] = useState(false);
  const viewRef = useRef<HTMLDivElement>(null);
  const go = useCallback((i: number) => setIndex(((i % shots.length) + shots.length) % shots.length), [shots.length]);

  // autoplay — skipped entirely for reduced-motion users
  useEffect(() => {
    if (paused || drag) return;
    if (typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = setInterval(() => setIndex((i) => (i + 1) % shots.length), AUTOPLAY_MS);
    return () => clearInterval(t);
  }, [paused, drag, shots.length]);

  const onPointerDown = (e: ReactPointerEvent) => {
    // Capturing a pointer that went down on the arrows would retarget the
    // pointerup and swallow their click — let buttons handle it themselves.
    if ((e.target as HTMLElement).closest("button")) return;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    setDrag({ startX: e.clientX, dx: 0 });
  };
  const onPointerMove = (e: ReactPointerEvent) => {
    if (drag) setDrag({ ...drag, dx: e.clientX - drag.startX });
  };
  const endDrag = () => {
    if (!drag) return;
    const w = viewRef.current?.clientWidth ?? 600;
    if (Math.abs(drag.dx) > w * 0.14) go(index + (drag.dx < 0 ? 1 : -1));
    setDrag(null);
  };

  const dragPct = drag ? (drag.dx / (viewRef.current?.clientWidth ?? 600)) * 100 : 0;

  return (
    <div
      className="slider"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onKeyDown={(e) => {
        if (e.key === "ArrowLeft") go(index - 1);
        if (e.key === "ArrowRight") go(index + 1);
      }}
    >
      <div
        ref={viewRef}
        className={`sliderView${drag ? " dragging" : ""}`}
        role="region"
        aria-roledescription="carousel"
        aria-label="gameplay screenshots"
        tabIndex={0}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
      >
        <div
          className="sliderTrack"
          style={{ transform: `translateX(calc(${-index * 100}% + ${dragPct}%))` }}
        >
          {shots.map((s, i) => (
            <figure className="slide" key={s.src} aria-hidden={i !== index}>
              <img src={s.src} alt={s.alt} loading={i === 0 ? "eager" : "lazy"} draggable={false} />
              <figcaption>
                <span className="slideTag">{s.tag}</span>
                {s.caption}
              </figcaption>
            </figure>
          ))}
        </div>
        <button type="button" className="sliderArrow prev" aria-label="previous screenshot" onClick={() => go(index - 1)}>
          <ChevronLeft size={22} />
        </button>
        <button type="button" className="sliderArrow next" aria-label="next screenshot" onClick={() => go(index + 1)}>
          <ChevronRight size={22} />
        </button>
      </div>
      <div className="sliderThumbs" role="tablist" aria-label="screenshot selector">
        {shots.map((s, i) => (
          <button
            key={s.src}
            role="tab"
            aria-selected={i === index}
            className={`thumb${i === index ? " on" : ""}`}
            onClick={() => go(i)}
          >
            <img src={s.src} alt="" loading="lazy" draggable={false} />
            <span>{s.tag}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
