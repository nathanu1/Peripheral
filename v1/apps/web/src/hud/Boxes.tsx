import { useEffect, useRef } from 'react';
import { inflate } from '../overlay/geometry';
import { scene } from '../overlay/scene';

const POOL = 3;

/**
 * Highlight boxes that follow tracked objects. `pick` is asked every frame which objects to
 * box (at most three); positions come from the same smoothed rectangles the labels use.
 * `origin` is the top-left of the container the boxes are drawn in, for a clipped HUD.
 */
export function Boxes({
  pick,
  origin = { x: 0, y: 0 },
  onCount,
}: {
  pick: () => number[];
  origin?: { x: number; y: number };
  onCount?: (count: number) => void;
}) {
  const nodes = useRef<(HTMLDivElement | null)[]>([]);
  const latest = useRef({ pick, origin, onCount });
  latest.current = { pick, origin, onCount };

  useEffect(() => {
    let frame = 0;
    let lastCount = -1;
    const loop = () => {
      frame = requestAnimationFrame(loop);
      const { pick, origin, onCount } = latest.current;
      const rects = pick()
        .map((id) => scene.rects.get(id))
        .filter((rect) => rect !== undefined)
        .slice(0, POOL);
      nodes.current.forEach((node, index) => {
        if (!node) return;
        const rect = rects[index];
        if (!rect) {
          node.style.opacity = '0';
          return;
        }
        const r = inflate(rect, 6);
        node.style.opacity = '1';
        node.style.transform = `translate3d(${(r.x - origin.x).toFixed(1)}px, ${(r.y - origin.y).toFixed(1)}px, 0)`;
        node.style.width = `${r.w.toFixed(1)}px`;
        node.style.height = `${r.h.toFixed(1)}px`;
      });
      if (rects.length !== lastCount) {
        lastCount = rects.length;
        onCount?.(rects.length);
      }
    };
    frame = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(frame);
  }, []);

  return (
    <>
      {Array.from({ length: POOL }, (_, index) => (
        <div
          key={index}
          ref={(el) => {
            nodes.current[index] = el;
          }}
          data-testid="highlight"
          aria-hidden
          className="border-relevant pointer-events-none absolute top-0 left-0 rounded-2xl border-2 opacity-0 transition-opacity duration-200 will-change-transform"
        />
      ))}
    </>
  );
}
