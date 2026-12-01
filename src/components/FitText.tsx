import { useLayoutEffect, useRef, type ReactNode } from "react";

/** Never shrink below this share of the box's own font size. */
const MIN_SCALE = 0.35;

/**
 * Fills a fixed-size box (a 3 in a Row or OXO square, a Pelmanism card…)
 * and shrinks its text until it fits inside, so a long word such as
 * "mayoritariamente" can't spill over the edge. Text that already fits is
 * left at the box's own size; nothing is ever enlarged.
 *
 * Words are only broken mid-word as a last resort, once the text has
 * shrunk as far as is still readable.
 */
export function FitText({ children, className = "" }: { children: ReactNode; className?: string }) {
  const box = useRef<HTMLDivElement>(null);
  const inner = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const outer = box.current;
    const content = inner.current;
    if (!outer || !content) return;

    const overflows = () =>
      content.scrollWidth > outer.clientWidth + 0.5 ||
      content.scrollHeight > outer.clientHeight + 0.5;

    function fit() {
      if (!outer || !content) return;
      content.style.fontSize = "";
      content.style.overflowWrap = "";
      if (!overflows()) return;
      // Bisect the largest scale that fits.
      let lo = MIN_SCALE;
      let hi = 1;
      content.style.fontSize = `${lo}em`;
      if (overflows()) {
        // Still too big at the smallest readable size: let it break.
        content.style.overflowWrap = "anywhere";
        return;
      }
      for (let i = 0; i < 7; i++) {
        const mid = (lo + hi) / 2;
        content.style.fontSize = `${mid}em`;
        if (overflows()) hi = mid;
        else lo = mid;
      }
      content.style.fontSize = `${lo}em`;
    }

    fit();
    // Refit when the box changes size, e.g. as the game scales to the screen.
    const observer = new ResizeObserver(fit);
    observer.observe(outer);
    return () => observer.disconnect();
  });

  return (
    <div ref={box} className={`w-full h-full min-w-0 overflow-hidden flex items-center justify-center ${className}`}>
      <div ref={inner} className="max-w-full max-h-full">
        {children}
      </div>
    </div>
  );
}
